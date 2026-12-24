export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { buildContentPrompt, validateContent, PLATFORM_CONSTRAINTS } from '@/lib/content';
import { scrubContent } from '@/lib/content-engine/scrub';

/**
 * POST /api/content/generate
 * Generate platform-specific marketing content using LLM.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const { platform, contentType, tone, additionalInstructions, context } = await req.json();

    if (!platform || !contentType) {
      return NextResponse.json({ error: 'Platform and contentType are required' }, { status: 400 });
    }

    const constraints = PLATFORM_CONSTRAINTS[platform];
    if (!constraints) {
      return NextResponse.json({ error: `Unsupported platform: ${platform}` }, { status: 400 });
    }

    const profile = user.practiceProfile;
    const prompt = buildContentPrompt({
      platform,
      contentType,
      userContext: {
        practiceName: profile?.practiceName || undefined,
        providerName: user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || undefined,
        specialties: profile?.specialties || [],
        zipCode: profile?.zipCode || undefined,
        bookingLink: profile?.bookingLink || undefined,
      },
      tone,
      additionalInstructions,
    });

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'LLM API not configured' }, { status: 500 });
    }

    // Special handling for full_profile content type (PT Profile Builder)
    const isFullProfile = contentType === 'full_profile' && platform === 'psychology_today';

    // Determine response format based on platform
    const hasMultipleFields = constraints.fields && constraints.fields.length > 1;
    let systemPrompt: string;

    if (isFullProfile) {
      systemPrompt = `You are an expert Psychology Today profile writer for PMHNPs. Generate all 3 bio sections for a Psychology Today profile. Return ONLY valid JSON with this structure:
{
  "whatIHelp": { "text": "...", "charCount": N },
  "myApproach": { "text": "...", "charCount": N },
  "aboutMe": { "text": "...", "charCount": N }
}

CRITICAL RULES:
- whatIHelp ("What can I help with?") MUST be 640 characters or less
- myApproach ("What's my approach?") MUST be 360 characters or less
- aboutMe ("About me") MUST be 360 characters or less
- charCount must equal the actual character count of the text
- Write in first person ("I" not "they")
- Be warm, empathetic, and professional
- Lead with conditions, not credentials
- Include specific populations and treatment approaches
- Make it sound human, not AI-generated
- Return ONLY valid JSON, no markdown fences`;
    } else if (hasMultipleFields) {
      systemPrompt = `Generate content for ${constraints.name}. Return a JSON object with keys matching these fields: ${constraints.fields!.map(f => f.name).join(', ')}. Each value should be a string within the specified character limit. Return ONLY valid JSON, no markdown.`;
    } else {
      systemPrompt = `Generate ${contentType} content for ${constraints.name}. Return only the content text, no JSON wrapping.`;
    }

    // Build user message
    let userMessage = prompt;
    if (isFullProfile && context) {
      userMessage = `Generate a complete Psychology Today profile for this PMHNP:

Specialties/Conditions: ${context.specialties || 'General psychiatric care'}
Populations Served: ${context.populations || 'Adults'}
Treatment Approach: ${context.approach || 'Medication management and collaborative care'}
Accepted Insurances: ${context.insurances || 'Multiple insurances accepted'}
Preferred Tone: ${context.tone || 'warm'}
Provider Name: ${user.name || 'the practitioner'}
Practice Name: ${profile?.practiceName || ''}

Generate all 3 sections within their character limits.`;
    }

    const llmResponse = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!llmResponse.ok) {
      console.error('[Content Generate] LLM error:', await llmResponse.text());
      return NextResponse.json({ error: 'Failed to generate content' }, { status: 500 });
    }

    const llmData = await llmResponse.json();
    const rawContent = llmData.choices?.[0]?.message?.content || '';

    // Parse response — strip markdown fences if the LLM wrapped the JSON
    let content: string | Record<string, unknown>;
    const cleaned = rawContent.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    try {
      content = (hasMultipleFields || isFullProfile) ? JSON.parse(cleaned) : rawContent;
    } catch {
      // Second attempt: try parsing the raw content directly
      try {
        content = (hasMultipleFields || isFullProfile) ? JSON.parse(rawContent) : rawContent;
      } catch {
        content = rawContent;
      }
    }

    // For full_profile, flatten nested { text, charCount } structure so client gets simple strings
    if (isFullProfile && typeof content === 'object' && content !== null) {
      const flat: Record<string, string> = {};
      for (const [key, val] of Object.entries(content)) {
        if (typeof val === 'object' && val !== null && 'text' in val) {
          flat[key] = (val as { text: string }).text;
        } else if (typeof val === 'string') {
          flat[key] = val;
        }
      }
      content = flat;
    }

    // Blog Best scrub tier: strip invisible characters, em dashes and AI-slop phrases (no model calls).
    const scrubStats = { invisibleRemoved: 0, emdashesReplaced: 0, aiPhrasesReplaced: 0 };
    const scrubText = (text: string) => { const r = scrubContent(text); scrubStats.invisibleRemoved += r.stats.invisibleRemoved; scrubStats.emdashesReplaced += r.stats.emdashesReplaced; scrubStats.aiPhrasesReplaced += r.stats.aiPhrasesReplaced; return r.text; };
    if (typeof content === 'string') content = scrubText(content);
    else if (content && typeof content === 'object') content = Object.fromEntries(Object.entries(content).map(([k, v]) => [k, typeof v === 'string' ? scrubText(v) : v]));

    // Validate against constraints
    const validation = validateContent(content as string | Record<string, string>, platform);

    // Store generated content
    await prisma.generatedContent.create({
      data: {
        userId: user.id,
        platform,
        contentType,
        content: typeof content === 'string' ? content : JSON.stringify(content),
        specialties: profile?.specialties || [],
        tone,
      },
    });

    return NextResponse.json({
      content,
      constraints,
      validation,
      platform,
      contentType,
      engine: { tier: 'scrub', scrub: scrubStats },
    });
  } catch (error) {
    console.error('[Content Generate] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
