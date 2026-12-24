export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { researchPractice } from '@/lib/mail/practice-research';
import { prisma } from '@/lib/db';
import { validateLetter } from '@/lib/compliance/hipaa';
import { mailTier, postcardSize } from '@/lib/postcards';
import { generateNotecard } from '@/lib/mail/notecard';
import { loadSiteNarrative } from '@/lib/listings/server';

/**
 * POST /api/mail/preview
 * Generate a letter preview using LLM, personalized for the recipient.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const { contactId, templateType = 'introduction', format = 'letter', size = '4x6', contactIds, tier } = await req.json();
    const isPostcard = format === 'postcard';
    const tierOption = mailTier(tier);
    const sizeOption = postcardSize(size);
    // Premium real-pen note cards have a flat 500-character limit and flat credits per piece.
    const pieceMaxChars = tierOption.id === 'premium' ? tierOption.maxChars : sizeOption.maxChars;
    const pieceCredits = tierOption.id === 'premium' ? tierOption.credits : sizeOption.credits;
    // For a multi-recipient postcard, personalise around the first recipient; the message must
    // still read well for everyone in the batch, so we ask for a name-agnostic greeting.
    const resolvedContactId: string | undefined =
      contactId || (Array.isArray(contactIds) && contactIds.length === 1 ? contactIds[0] : undefined);
    const batchSize = Array.isArray(contactIds) ? contactIds.length : contactId ? 1 : 0;

    // Fetch contact if provided
    let contact = null;
    if (resolvedContactId) {
      contact = await prisma.referralContact.findFirst({
        where: { id: resolvedContactId, userId: user.id },
      });
    }

    if (resolvedContactId && !contact) return NextResponse.json({ error: 'Practice not found.' }, { status: 404 });
    const profile = user.practiceProfile;

    // Premium note card (§4B): grounded, strict-schema copy with lint + retry, no links.
    if (isPostcard && tierOption.id === 'premium') {
      if (!contact || batchSize > 1) return NextResponse.json({ error: 'Choose one practice for a personalized AI introduction. For a batch, choose a shared message or write your own.' }, { status: 400 });
      const research = await researchPractice(contact.website);
      const p = profile;
      const narrative = await loadSiteNarrative(user.id).catch(() => null);
      const result = await generateNotecard(
        {
          senderName: user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Your psychiatric nurse practitioner',
          credentials: p?.credentials?.join(', ') || p?.certifications?.[0] || '',
          practiceName: p?.practiceName || '',
          city: p?.serviceCities?.[0] || '',
          state: p?.states?.[0] || '',
          specialties: (p?.topSpecialties?.length ? p.topSpecialties : p?.specialties || []).slice(0, 3),
          insurances: [],
          narrative,
          bookingLink: '',
          phone: p?.phone || '',
          introUrl: '',
        },
        {
          name: contact?.name || 'Colleague',
          practiceName: contact?.practiceName,
          specialty: contact?.specialty,
          partnerType: contact?.practiceType,
          city: contact?.city,
        },
        { websiteText: research.text },
      );
      const compliance = validateLetter(result.text);
      return NextResponse.json({
        content: result.text,
        compliance,
        copyIssues: result.issues,
        research: { status: research.status, url: research.url, note: research.note }, 
        attempts: result.attempts,
        recipientName: contact?.name || '[Recipient Name]',
        recipientAddress: contact?.address || '[Address needed]',
        estimatedCredits: pieceCredits * Math.max(batchSize, 1),
        maxChars: pieceMaxChars,
        templateType,
      });
    }

    // Build letter content using LLM
    const prompt = buildLetterPrompt({
      senderName: user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
      practiceName: profile?.practiceName || '',
      specialties: profile?.specialties || [],
      bookingLink: profile?.bookingLink || '',
      recipientName: contact?.name || '[Recipient Name]',
      recipientPractice: contact?.practiceName || '[Practice Name]',
      recipientSpecialty: contact?.specialty || '',
      templateType,
      postcard: isPostcard ? { maxChars: pieceMaxChars, batch: batchSize > 1 } : undefined,
    });

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'LLM API not configured' }, { status: 500 });
    }

    const llmResponse = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-5.4-mini',
        messages: [
          { role: 'system', content: 'You are an expert healthcare marketing copywriter. Write warm, professional referral introduction letters between healthcare providers. Keep the tone collegial and respectful. Never include patient information or clinical details.' },
          { role: 'user', content: prompt },
        ],
        max_tokens: isPostcard ? 300 : 800,
        temperature: isPostcard ? 0.6 : 0.7,
      }),
    });

    if (!llmResponse.ok) {
      console.error('[Mail Preview] LLM error:', await llmResponse.text());
      return NextResponse.json({ error: 'Failed to generate letter' }, { status: 500 });
    }

    const llmData = await llmResponse.json();
    const letterContent = llmData.choices?.[0]?.message?.content || '';

    // Run HIPAA compliance check
    const compliance = validateLetter(letterContent);

    return NextResponse.json({
      content: letterContent,
      compliance,
      recipientName: contact?.name || '[Recipient Name]',
      recipientAddress: contact?.address || '[Address needed]',
      estimatedCredits: isPostcard ? pieceCredits * Math.max(batchSize, 1) : undefined,
      maxChars: isPostcard ? pieceMaxChars : undefined,
      templateType,
    });
  } catch (error) {
    console.error('[Mail Preview] Error:', error);
    return NextResponse.json({ error: 'Could not finish a valid AI draft within the card limit. Your existing message is unchanged. Please try again or choose a ready-made introduction.' }, { status: 500 });
  }
}

function buildLetterPrompt(params: {
  senderName: string;
  practiceName: string;
  specialties: string[];
  bookingLink: string;
  recipientName: string;
  recipientPractice: string;
  recipientSpecialty: string;
  templateType: string;
  postcard?: { maxChars: number; batch: boolean };
}): string {
  if (params.postcard) {
    const goal: Record<string, string> = {
      introduction: 'introduce the sender\'s psychiatric practice and invite the recipient to refer patients who need medication management or psychiatric evaluation',
      followup: 'warmly follow up on earlier outreach and offer to meet for coffee or a quick call',
      thankyou: 'thank the recipient for a recent referral and affirm the sender\'s commitment to great care',
    };
    return `Write the handwritten back of a postcard from a psychiatric nurse practitioner (PMHNP) to a fellow healthcare provider.

Sender: ${params.senderName}${params.practiceName ? `, ${params.practiceName}` : ''}
Sender specialties: ${params.specialties.join(', ') || 'General psychiatric care'}
Recipient: ${params.postcard.batch ? 'several providers (use a greeting that works for anyone, e.g. "Hello neighbor," or "Dear colleague,")' : `${params.recipientName}, ${params.recipientPractice}${params.recipientSpecialty ? ` (${params.recipientSpecialty})` : ''}`}
Purpose: ${goal[params.templateType] || goal.introduction}

Rules:
- Plain text only, no subject line, no markdown, no placeholders in brackets.
- Maximum ${params.postcard.maxChars} characters including spaces. Short sentences. Aim for 3 to 5 sentences.
- Warm, collegial, human. Not salesy. No exclamation-mark overload.
- End with a friendly sign-off and the sender's first name or full name.
- Never mention any patient, diagnosis, medication or clinical detail about a specific person.
- Do not invent credentials, years of experience, insurance panels or outcomes.`;
  }
  const templates: Record<string, string> = {
    introduction: `Write a professional introduction letter from a PMHNP to a potential referral partner.

Sender: ${params.senderName}, ${params.practiceName}
Specialties: ${params.specialties.join(', ') || 'General psychiatric care'}
Booking: ${params.bookingLink || '[booking link]'}

Recipient: ${params.recipientName}, ${params.recipientPractice}
Their specialty: ${params.recipientSpecialty || 'General practice'}

The letter should:
- Be warm and collegial, not salesy
- Mention shared interest in patient care
- Briefly describe what kinds of patients the sender works with
- Suggest a brief meet-and-greet or lunch
- Be under 250 words
- NOT include any patient information`,

    followup: `Write a follow-up letter from a PMHNP to a referral partner they've already contacted once.

Sender: ${params.senderName}, ${params.practiceName}
Recipient: ${params.recipientName}, ${params.recipientPractice}

The letter should:
- Reference the previous outreach warmly
- Share a helpful resource or insight related to ${params.recipientSpecialty || 'their field'}
- Reiterate availability for collaboration
- Be under 200 words`,

    thankyou: `Write a thank-you letter from a PMHNP to a referral partner who has sent them a referral.

Sender: ${params.senderName}, ${params.practiceName}
Recipient: ${params.recipientName}, ${params.recipientPractice}

The letter should:
- Express genuine gratitude
- Affirm commitment to excellent patient care
- Suggest continued collaboration
- Be under 150 words
- NOT mention any specific patient names or conditions`,
  };

  return templates[params.templateType] || templates.introduction;
}
