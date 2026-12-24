export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { scorePartners } from '@/lib/referrals/partner-score';
import { computeReferralPool } from '@/lib/market/referral-pool';

function buildProfileContext(user: any) {
  const p = user?.practiceProfile;
  if (!p) return 'No practice profile set up yet. Use general PMHNP defaults.';
  return `
Practitioner: ${user?.name || user?.firstName || 'PMHNP Practitioner'}
Practice Name: ${p?.practiceName || 'My Practice'}
Specialties: ${(p?.specialties || []).join(', ') || 'General psychiatry'}
States/Locations: ${(p?.states || []).join(', ') || 'Not specified'}
Service Cities: ${(p?.serviceCities || []).join(', ') || 'Not specified'}
Insurance Plans: ${(p?.insurances || []).join(', ') || 'Major insurances accepted'}
Years Experience: ${p?.yearsExperience || 'Not specified'}
Education: ${p?.education || 'Not specified'}
Certifications: ${(p?.certifications || []).join(', ') || 'PMHNP-BC'}
Phone: ${p?.phone || 'Not set'}
Website: ${p?.website || 'Not set'}
Booking Link: ${p?.bookingLink || 'Not set'}
Bio: ${p?.bio || 'Not set'}
Tagline: ${p?.tagline || 'Not set'}
ZIP Code: ${p?.zipCode || 'Not set'}
`.trim();
}

async function callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('LLM API key not configured');

  const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 2000,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LLM API error: ${err}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

function parseJSON(text: string): any {
  // Try to extract JSON from markdown code blocks or raw text
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/) || text.match(/(\[[\s\S]*\])/);
  const jsonStr = jsonMatch ? jsonMatch[1].trim() : text.trim();
  try {
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        practiceProfile: true,
        referralContacts: { include: { activities: { orderBy: { createdAt: 'desc' }, take: 1 } } },
        actionLogs: { orderBy: { createdAt: 'desc' }, take: 30 },
        communityGroups: true,
      },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    const action = body?.action;
    const profileCtx = buildProfileContext(user);

    switch (action) {
      // ============= AUTO-FILL TEMPLATES =============
      case 'autofill_template': {
        const templateContent = body?.content || '';
        const recipientName = body?.recipientName || '';
        const recipientPractice = body?.recipientPractice || '';

        const prompt = `You are a template auto-fill assistant. Given a template with [bracketed placeholders], replace ALL placeholders with real data from the practitioner's profile. If a recipient name is provided, use it. Keep the exact structure and formatting.

Rules:
- Replace [Your Name] with the practitioner's name
- Replace [City/State], [City], [area] with their location
- Replace [Specialty 1/2/3] with their actual specialties
- Replace [insurance plans], [insurances] with their insurance list
- Replace [Practice Name] with their practice name
- Replace [Phone], [Email], [Website] with their contact info
- Replace [booking link] with their booking link
- Replace [Name], [Provider Name] with the recipient name if provided, or leave as "[Provider Name]" if not provided
- Replace [timeframe] with "one week" (reasonable default)
- Replace [X years] with their years of experience
- Replace [Telehealth/In-person] or [Telehealth/in-person] with both if not specified
- For any placeholder you cannot fill, keep it bracketed but add a comment
- IMPORTANT: Return ONLY the filled template text, no JSON, no explanation`;

        const userMsg = `Profile:\n${profileCtx}\n\nRecipient Name: ${recipientName || 'Not specified'}\nRecipient Practice: ${recipientPractice || 'Not specified'}\n\nTemplate to fill:\n${templateContent}`;

        const filled = await callLLM(prompt, userMsg);
        return NextResponse.json({ filled });
      }

      // ============= AI COMMUNITY POST =============
      case 'generate_post': {
        const postType = body?.postType || 'intro'; // intro, value, question, resource
        const groupContext = body?.groupContext || 'general provider group';
        const length = body?.length || 'medium';
        const groupName = body?.groupName || '';
        const platform = body?.platform || 'facebook';

        const platformNote = platform === 'linkedin'
          ? 'This is for LinkedIn: keep it professional and peer-to-peer, minimal emojis.'
          : 'This is for a Facebook group: keep it warm, casual and community-friendly.';

        const prompt = `You are a social media copywriter for healthcare professionals. Write a ${length}-length ${postType} post for a PMHNP to share${groupName ? ` specifically in the group "${groupName}"` : ` in a ${groupContext}`}.

${platformNote}

Post types:
- intro: Introduce yourself to the group, mention specialties and how you collaborate
- value: Share a helpful clinical insight or tip that positions you as an expert
- question: Ask an engaging question that starts conversation and builds relationships
- resource: Share a useful resource or article with commentary

Rules:
- Sound natural and conversational, not salesy
- Respect that many groups prohibit overt self-promotion — lead with genuine value
- Never include protected health information, never make outcome guarantees
- Use the practitioner's real details from their profile
- Tailor the tone and topic to the specific group audience described
- Include relevant emojis sparingly
- Short = ~50 words, Medium = ~100 words, Long = ~200 words
- End with a call to action (subtle for intros, direct for value posts)
- Include booking link or website if available

Return ONLY the post text, no JSON, no explanation.`;

        const userMsg = `Profile:\n${profileCtx}\n\nTarget group: ${groupName || groupContext}\nGroup audience type: ${groupContext}\nPlatform: ${platform}\nPost type: ${postType}\nLength: ${length}`;

        const post = await callLLM(prompt, userMsg);
        return NextResponse.json({ post });
      }

      // ============= AI REPLY / ENGAGEMENT ASSIST =============
      case 'draft_reply': {
        const comment = (body?.comment || '').trim();
        const groupName = body?.groupName || '';
        const tone = body?.tone || 'warm';
        const intent = body?.intent || 'helpful'; // helpful, answer_question, thank, redirect_to_dm
        if (!comment) return NextResponse.json({ error: 'No comment provided' }, { status: 400 });

        const prompt = `You are helping a PMHNP write a thoughtful, on-brand reply to a comment or question they received in a community group${groupName ? ` ("${groupName}")` : ''}.

Reply intent: ${intent}
Tone: ${tone}

Rules:
- Be genuinely helpful first; never give individualized medical advice or diagnose
- Never request or reference protected health information; if someone shares personal health details, gently suggest continuing privately
- No outcome guarantees, stay HIPAA-aware and ethical
- Sound human and warm, not corporate
- If appropriate, softly mention the practitioner can help or invite a private message — but do not be salesy
- Keep it concise (2-4 sentences unless the question needs more)
- Return 2 reply options separated by the delimiter "---OPTION---"

Return ONLY the two reply options separated by ---OPTION---, no JSON, no numbering, no extra explanation.`;

        const userMsg = `Profile:\n${profileCtx}\n\nGroup: ${groupName || 'a community group'}\nThe comment/question to reply to:\n"${comment}"`;

        const raw = await callLLM(prompt, userMsg);
        const options = raw.split('---OPTION---').map((s: string) => s.trim()).filter(Boolean);
        return NextResponse.json({ options: options.length ? options : [raw.trim()] });
      }

      // ============= AI FOLLOW-UP COACH =============
      case 'followup_coach': {
        const contacts = user.referralContacts || [];
        const scores = new Map((await scorePartners(user.id)).map((p) => [p.contactId, p]));
        const contactsSummary = contacts.map(c => ({
          contactId: c.id,
          name: c.name,
          referralsReceived: scores.get(c.id)?.referrals ?? 0,
          replies: scores.get(c.id)?.replies ?? 0,
          outreachTouches: scores.get(c.id)?.touches ?? 0,
          partnerScore: scores.get(c.id)?.score ?? 0,
          stage: c.stage,
          practiceName: c.practiceName,
          specialty: c.specialty,
          lastContacted: c.lastContactedAt?.toISOString() || null,
          created: c.createdAt.toISOString(),
          daysSinceContact: c.lastContactedAt
            ? Math.floor((Date.now() - c.lastContactedAt.getTime()) / 86400000)
            : Math.floor((Date.now() - c.createdAt.getTime()) / 86400000),
        }));

        const prompt = `You are a referral relationship coach for a PMHNP. Analyze their referral pipeline and provide specific, actionable follow-up recommendations.

Rules:
- Focus on contacts who haven't been contacted recently (>7 days in "to_contact", >14 days in "contacted", >21 days in "warm")
- For each recommendation, specify: who to contact, what action to take, and a draft message
- Use the "Seven Touches" rule (it takes ~7 meaningful touches to build a referral relationship)
- Protect top partners FIRST: anyone with referralsReceived above zero gets a thank-you or keep-warm recommendation before any cold prospect, highest partnerScore first
- Then prioritize contacts who replied (replies above zero) but have not referred yet — they are closest to becoming active referrers
- Never recommend more cold outreach to someone who already has several outreachTouches and no replies; suggest a different channel or a pause instead
- Consider the type of provider (therapists are highest-value referral partners for PMHNPs)
- Keep messages warm and professional

Return JSON: { "nudges": [{ "contactName": string, "contactId": string, "urgency": "high"|"medium"|"low", "action": string, "reason": string, "draftMessage": string }], "summary": string }`;

        // Local-demand fact injection: hand the coach the verbatim, server-computed
        // stat so any draft that cites local demand uses the exact figure and never
        // invents or alters the number.
        let demandFact = '';
        const coachZip = user?.practiceProfile?.zipCode;
        if (coachZip) {
          try {
            const pool = await computeReferralPool(coachZip);
            const sentence = pool.demandSentence('email');
            if (sentence) {
              demandFact = `\n\nVERIFIED LOCAL-DEMAND FACT (do not alter any number): "${sentence}"\nWhen a draft message references local demand or the need for psychiatric care, use this sentence verbatim. Never change, round, or invent the figure.`;
            }
          } catch { /* never block coaching on market data */ }
        }

        const userMsg = `Profile:\n${profileCtx}\n\nReferral Pipeline (${contacts.length} contacts):\n${JSON.stringify(contactsSummary, null, 2)}${demandFact}`;

        const raw = await callLLM(prompt, userMsg);
        const parsed = parseJSON(raw);
        return NextResponse.json(parsed || { nudges: [], summary: 'Unable to generate recommendations. Add some referral contacts first.' });
      }

      // ============= AI SMART DAILY MOVES =============
      case 'smart_moves': {
        const recentActions = user.actionLogs.slice(0, 20);
        const contacts = user.referralContacts || [];
        const groups = user.communityGroups || [];
        const pipelineState = {
          to_contact: contacts.filter(c => c.stage === 'to_contact').length,
          contacted: contacts.filter(c => c.stage === 'contacted').length,
          warm: contacts.filter(c => c.stage === 'warm').length,
          referring: contacts.filter(c => c.stage === 'referring').length,
        };

        const prompt = `You are a marketing coach for a PMHNP private practice. Based on their current pipeline state and recent activity, suggest 3-5 personalized "smart moves" they should do TODAY.

Rules:
- Each move should take 5-15 minutes
- Prioritize based on pipeline gaps (e.g., if "to_contact" is empty, suggest finding new contacts)
- If they haven't posted in community groups recently, suggest it
- Consider follow-up timing (contacts not reached in >7 days need attention)
- Be specific—use actual contact names and group names from their data
- Each move should have a clear, actionable description
- Assign points: easy=10, medium=15, hard=25

Return JSON: { "moves": [{ "title": string, "description": string, "category": "Referral Building"|"Content & Visibility"|"Bio & Profile Updates"|"Follow-Up", "actionType": string, "points": number, "difficulty": "easy"|"medium"|"hard", "duration": string, "link": string|null }], "insight": string }`;

        const recentSummary = recentActions.map(a => ({ action: a.actionType, title: a.title, date: a.createdAt.toISOString() }));
        const contactNames = contacts.slice(0, 10).map(c => ({ name: c.name, stage: c.stage, lastContacted: c.lastContactedAt?.toISOString() || c.createdAt.toISOString() }));
        const groupNames = groups.map(g => ({ name: g.name, platform: g.platform, posted: g.posted }));

        const userMsg = `Profile:\n${profileCtx}\n\nPipeline State: ${JSON.stringify(pipelineState)}\n\nRecent Activity (last 20):\n${JSON.stringify(recentSummary)}\n\nContacts (top 10):\n${JSON.stringify(contactNames)}\n\nCommunity Groups:\n${JSON.stringify(groupNames)}`;

        const raw = await callLLM(prompt, userMsg);
        const parsed = parseJSON(raw);
        return NextResponse.json(parsed || { moves: [], insight: 'Start by adding referral contacts to get personalized recommendations.' });
      }

      // ============= AI PT PROFILE OPTIMIZER =============
      case 'pt_optimize': {
        const optimizeType = body?.type || 'headlines'; // headlines, bio_sections, full_audit

        const prompt = `You are a Psychology Today profile optimization expert for PMHNPs. Generate optimized content for their PT profile.

Key Psychology Today rules:
- First narrative box ("What can I help you with?") = 640 characters max
- Second box ("What's my approach?") = 360 characters max  
- Third box ("About me") = 360 characters max
- Lead with client pain points, not credentials
- Use specific condition names ("generalized anxiety disorder" not just "anxiety")
- Include populations served
- Sound warm and approachable, not clinical
- The first 270 characters appear in search preview—make them count

Type: ${optimizeType}

If "headlines": Generate 5 optimized headlines tailored to their specialties
If "bio_sections": Generate all 3 narrative sections within character limits
If "full_audit": Provide a scored audit with recommendations

Return JSON:
For headlines: { "headlines": [{ "text": string, "why": string }] }
For bio_sections: { "whatIHelp": { "text": string, "charCount": number }, "myApproach": { "text": string, "charCount": number }, "aboutMe": { "text": string, "charCount": number } }
For full_audit: { "score": number, "strengths": [string], "improvements": [{ "area": string, "suggestion": string, "priority": "high"|"medium"|"low" }] }`;

        const userMsg = `Profile:\n${profileCtx}\n\nOptimization type: ${optimizeType}`;

        const raw = await callLLM(prompt, userMsg);
        const parsed = parseJSON(raw);
        return NextResponse.json({ type: optimizeType, result: parsed });
      }

      // ============= AI WEBSITE CONTENT GENERATOR =============
      case 'generate_website': {
        const prompt = `You are a healthcare website copywriter. Generate complete one-page website content for a PMHNP practice.

Rules:
- Write patient-facing content (warm, accessible, not clinical)
- Include E-E-A-T signals (expertise, experience, authoritativeness, trust)
- SEO-optimized with natural keyword usage
- Focus on patient benefits, not just services
- HIPAA-compliant (no clinical claims about outcomes)

Return JSON: {
  "heroTitle": string (compelling, patient-focused),
  "heroSubtitle": string (value proposition, 1-2 sentences),
  "aboutContent": string (2-3 paragraphs about the practitioner),
  "servicesContent": string (formatted list of services with descriptions),
  "faqItems": [{ "question": string, "answer": string }] (5 common questions)
}`;

        const userMsg = `Profile:\n${profileCtx}`;

        const raw = await callLLM(prompt, userMsg);
        const parsed = parseJSON(raw);
        return NextResponse.json({ content: parsed });
      }

      // ============= AI ANALYTICS INSIGHTS =============
      case 'analytics_insights': {
        const analyticsData = body?.analyticsData;

        const prompt = `You are a marketing analytics coach for a PMHNP private practice. Analyze their metrics and provide 3-5 specific, actionable insights in natural language.

Rules:
- Be encouraging but honest
- Compare to benchmarks (e.g., "Most successful PMHNPs aim for 5+ new contacts per month")
- Identify trends (increasing/decreasing activity)
- Suggest specific next steps
- Use conversational, supportive tone
- Keep each insight to 1-2 sentences

Return JSON: { "insights": [{ "icon": "trending_up"|"alert"|"celebration"|"tip"|"target", "text": string }], "headline": string (one-line summary like "Strong week! Here's how to keep momentum.") }`;

        const userMsg = `Profile:\n${profileCtx}\n\nAnalytics Data:\n${JSON.stringify(analyticsData)}`;

        const raw = await callLLM(prompt, userMsg);
        const parsed = parseJSON(raw);
        return NextResponse.json(parsed || { insights: [], headline: 'Keep up the great work!' });
      }

      // ============= VIDEO SCRIPT GENERATOR =============
      case 'video_script': {
        const systemPrompt = `You are a video script coach for healthcare providers. Generate exactly 3 Psychology Today intro video scripts for a PMHNP. Each script should be 70-90 words (approximately 30 seconds when spoken naturally).

Return JSON: { "scripts": [{ "tone": "warm", "script": "...", "wordCount": N, "duration": "~30s", "tips": "delivery tip" }, ...] }

Tones:
1. "warm" - Empathetic, gentle, like talking to a friend
2. "professional" - Confident, clinical authority, reassuring
3. "conversational" - Casual, relatable, like a coffee chat

Rules:
- Start with the patient's feeling, NOT credentials
- Include name and specialty naturally
- End with a soft CTA ("reach out", "I'd love to help")
- No medical jargon
- Word count must be 70-90 words each`;
        const userPrompt = `Generate 3 intro video scripts for this provider:\n${profileCtx}`;
        const scriptResult = await callLLM(systemPrompt, userPrompt);
        const parsed = parseJSON(scriptResult);
        return NextResponse.json({ result: parsed || { scripts: [] } });
      }

      // ============= PHOTO ASSESSMENT =============
      case 'photo_assess': {
        const imageData = body?.imageData;
        if (!imageData) return NextResponse.json({ error: 'No image provided' }, { status: 400 });

        const apiKey = process.env.ABACUSAI_API_KEY;
        if (!apiKey) return NextResponse.json({ error: 'LLM API not configured' }, { status: 500 });

        const photoRes = await fetch('https://apps.abacus.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            messages: [
              {
                role: 'system',
                content: `You are a professional headshot consultant for healthcare providers on Psychology Today. Analyze the uploaded headshot and evaluate it for a professional therapy/psychiatry directory listing.

Return JSON: { "score": 0-100, "strengths": ["..."], "improvements": ["..."], "verdict": "one-line summary" }

Evaluate:
1. Lighting quality (natural light preferred, no harsh shadows)
2. Background (clean, professional, not distracting)
3. Framing (head and shoulders, proper crop)
4. Expression (warm, approachable, trustworthy)
5. Professionalism (appropriate attire, grooming)
6. Image quality (resolution, not blurry)
7. Eye contact (looking at camera, inviting)

Be specific and actionable in improvements. Keep strengths and improvements to 2-4 items each.`
              },
              {
                role: 'user',
                content: [
                  { type: 'text', text: 'Please assess this headshot for a Psychology Today profile listing.' },
                  { type: 'image_url', image_url: { url: imageData } }
                ]
              }
            ],
            temperature: 0.5,
            max_tokens: 1000,
          }),
        });

        if (!photoRes.ok) throw new Error('Photo assessment API failed');
        const photoData = await photoRes.json();
        const photoText = photoData?.choices?.[0]?.message?.content || '';
        const photoParsed = parseJSON(photoText);
        return NextResponse.json({ result: photoParsed || { score: 0, strengths: [], improvements: ['Assessment unavailable'], verdict: 'Could not analyze' } });
      }

      // ============= SPECIALTY ADVISOR (Star 3) =============
      case 'specialty_advisor': {
        const specialties = user?.practiceProfile?.specialties || [];
        const zipCode = user?.practiceProfile?.zipCode || '';
        if (specialties.length === 0) {
          return NextResponse.json({ result: { error: 'no_specialties', message: 'Add your specialties in Settings first.' } });
        }

        const sysPrompt = `You are a Psychology Today profile optimization expert. Analyze a PMHNP's specialties and recommend which 3 to "star" (highlight) on their PT profile for maximum patient inquiries.

Return JSON: { "recommended": [{ "specialty": "...", "rank": 1, "reason": "why this should be starred" }], "considerations": "brief strategic note" }

Consider:
- Which conditions have highest search volume on PT
- Which conditions indicate medication management need (psych NP core service)
- Local competition (fewer providers = better opportunity)
- Patient urgency (conditions where people actively seek help NOW)
- Insurance alignment

Always return exactly 3 recommendations. If they have fewer than 3 specialties, recommend all of them and suggest what to add.`;
        const uPrompt = `Provider specialties: ${specialties.join(', ')}\nLocation: ${zipCode}\nFull profile: ${profileCtx}\n\nWhich 3 specialties should they star on Psychology Today?`;
        const advResult = await callLLM(sysPrompt, uPrompt);
        const advParsed = parseJSON(advResult);
        return NextResponse.json({ result: advParsed || { recommended: [], considerations: '' } });
      }

      // ============= INSTANT WIN (Onboarding) =============
      case 'instant_win': {
        const goal = body?.goal || 'referrals';
        const practiceName = body?.practiceName || user?.practiceProfile?.practiceName || 'My Practice';
        const specialties = body?.specialties || user?.practiceProfile?.specialties || [];
        const specStr = specialties.length > 0 ? specialties.join(', ') : 'general psychiatric care';

        const goalPrompts: Record<string, { type: string; system: string; user: string }> = {
          referrals: {
            type: 'Referral Introduction Email',
            system: `You are a concise email copywriter for healthcare referral outreach. Write a short, professional referral introduction email (under 150 words). No subject line needed. Just the email body. Use a warm, peer-to-peer tone. End with a clear call to action.`,
            user: `Write a referral introduction email for ${practiceName}, a PMHNP practice specializing in ${specStr}. The email is to introduce the practice to a potential referral partner (PCP, therapist, or specialist). Mention key specialties and how they can collaborate.`,
          },
          visibility: {
            type: 'Google Business Post',
            system: `You are a healthcare marketing writer. Write a Google Business Profile post (under 100 words). Make it engaging, patient-friendly, and include a call to action. No hashtags.`,
            user: `Write a Google Business Profile post for ${practiceName}, a PMHNP practice specializing in ${specStr}. The post should highlight their expertise and invite patients to book.`,
          },
          patients: {
            type: 'Patient-Attracting Headline',
            system: `You are a healthcare branding expert. Generate 3 compelling headlines/taglines (each under 15 words) for a PMHNP practice. Focus on patient outcomes and emotional resonance. Return just the 3 headlines, numbered.`,
            user: `Create 3 compelling headlines for ${practiceName}, specializing in ${specStr}. Focus on what makes patients choose this practice.`,
          },
          brand: {
            type: 'Professional Bio',
            system: `You are a healthcare bio writer. Write a professional bio (under 120 words) for a PMHNP. Make it warm, credible, and patient-facing. Include specialties naturally.`,
            user: `Write a professional bio for a PMHNP at ${practiceName}, specializing in ${specStr}. Make it engaging for potential patients visiting the practice website or Psychology Today profile.`,
          },
        };

        // Visibility branch: if the user told us they DON'T have a Google
        // Business Profile yet, a post is useless — draft the profile
        // description they'll need when they claim it instead.
        let prompt = goalPrompts[goal] || goalPrompts.referrals;
        if (goal === 'visibility' && body?.hasGbp === false) {
          prompt = {
            type: 'Google Business Profile Description',
            system: `You are a healthcare marketing writer. Write a Google Business Profile business description (under 750 characters, aim for ~600). Patient-friendly, warm, professional. No hashtags, no markdown. Describe the practice, who it helps, and invite patients to reach out.`,
            user: `Write a Google Business Profile description for ${practiceName}, a PMHNP practice specializing in ${specStr}. It will be used when the provider claims their Google Business Profile.`,
          };
        }
        const result = await callLLM(prompt.system, prompt.user);
        return NextResponse.json({ result, type: prompt.type });
      }

      // ============= TEST & LEARN INSIGHT =============
      case 'test_learn_insight': {
        const pulses = body?.pulses || [];
        const changesList = body?.changes || [];
        if (pulses.length < 3) {
          return NextResponse.json({ result: 'Need at least 3 months of inquiry data for meaningful analysis.' });
        }
        const sysPrompt = `You are a practice analytics advisor for psychiatric nurse practitioners. Analyze the correlation between listing area changes on Psychology Today and inquiry trends. Be concise (3-4 sentences). Note: correlations are observational, not causal. Mention seasonal patterns if relevant. Be encouraging but honest.`;
        const uPrompt = `Monthly inquiry data (buckets): ${JSON.stringify(pulses)}\nListing area changes: ${JSON.stringify(changesList)}\n\nWhat patterns do you see? Did any listing changes seem to help or hurt?`;
        const insightResult = await callLLM(sysPrompt, uPrompt);
        return NextResponse.json({ result: insightResult });
      }

      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }
  } catch (error: any) {
    console.error('AI automate error:', error);
    return NextResponse.json({ error: error?.message || 'AI generation failed' }, { status: 500 });
  }
}
