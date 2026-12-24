export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const profile = user.practiceProfile;
    const zipCode = profile?.zipCode || '';
    const specialties = profile?.specialties || [];
    const practiceName = profile?.practiceName || '';
    const states = profile?.states || [];

    if (!zipCode) {
      return NextResponse.json({
        error: 'no_zip',
        message: 'Add your ZIP code in Settings → Practice Profile so we can find providers near you.',
      }, { status: 400 });
    }

    // Get existing contacts to avoid suggesting duplicates
    const existingContacts = await prisma.referralContact.findMany({
      where: { userId: user.id },
      select: { name: true, practiceName: true, specialty: true },
    });
    const existingNames = existingContacts.map(c => (c.name || '').toLowerCase());

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'AI not configured' }, { status: 500 });
    }

    const specialtyStr = specialties.length > 0 ? specialties.join(', ') : 'psychiatric mental health';
    const stateStr = states.length > 0 ? states[0] : '';

    // Advice only: partner TYPES and how to approach them. No practice names —
    // real providers come from /discover-npi (NPI registry + Google Places).
    const systemPrompt = `You are a referral network advisor for psychiatric nurse practitioners (PMHNPs). Given a provider's location and specialty, recommend the TYPES of local healthcare providers who make good referral partners and how to approach each.

IMPORTANT: Return ONLY a valid JSON array. No markdown, no code fences, no explanation.
Each entry should have:
- "name": The partner TYPE only (e.g. "Family Medicine practices", "Clinical Psychologists", "School Counselors"). Never a practice or person name.
- "specialty": The matching NPI taxonomy or role label (e.g. "Family Medicine", "Clinical Psychologist")
- "reason": One sentence on why this type tends to refer to psychiatric NPs with this focus
- "outreach_tip": One practical sentence on how to open the conversation

Cover a mix of provider types: therapists, psychologists, primary care, pediatricians, school counselors, OB/GYNs or other providers who refer to psychiatric NPs.`;

    const userPrompt = `I'm a PMHNP${practiceName ? ` at ${practiceName}` : ''} specializing in ${specialtyStr}, located in ZIP ${zipCode}${stateStr ? `, ${stateStr}` : ''}.

${existingNames.length > 0 ? `I already have contacts with these providers: ${existingNames.slice(0, 10).join(', ')}` : 'I have no referral contacts yet.'}

Which local provider types should I prioritize, and how should I approach each?`;

    const response = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 1200,
        temperature: 0.4,
      }),
    });

    if (!response.ok) {
      console.error('LLM API error:', response.status);
      return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
    }

    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content || '[]';
    
    // Parse JSON from response (handle potential markdown fences)
    let suggestions = [];
    try {
      const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      suggestions = JSON.parse(cleaned);
    } catch {
      console.error('Failed to parse AI suggestions:', raw);
      suggestions = [];
    }

    return NextResponse.json({ suggestions, zipCode, adviceOnly: true });
  } catch (error) {
    console.error('Referral discovery error:', error);
    return NextResponse.json({ error: 'Discovery failed' }, { status: 500 });
  }
}
