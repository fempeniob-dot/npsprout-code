export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

// Phase 2 "done-for-you" assists for the Get Found on Google guided setup.
// type = 'description'  -> a ~750-char Google Business Profile description
// type = 'video-script' -> a 45-60s verification narration + shot list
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

    const body = await req.json().catch(() => ({}));
    const type: string = body?.type || 'description';
    const p = user.practiceProfile;

    const specialties = (p?.specialties ?? []).join(', ') || 'psychiatric mental health care';
    const states = (p?.states ?? []).join(', ') || 'your licensed state';
    const practiceName = p?.practiceName || 'your practice';
    const areas = [p?.officeZip, (p as any)?.listingArea1Zip, (p as any)?.listingArea2Zip]
      .filter(Boolean)
      .join(', ');

    const apiKey = process.env.ABACUSAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'AI service not configured' }, { status: 500 });
    }

    let prompt = '';
    if (type === 'video-script') {
      prompt = `You are helping a Psychiatric Mental Health Nurse Practitioner (PMHNP) pass Google Business Profile VIDEO verification for a home-based / service-area practice.

Practice name: ${practiceName}
Specialties: ${specialties}
States: ${states}

Google requires ONE continuous, unedited 30-90 second video that SHOWS (not just tells) proof of location, proof the business is real, and proof the person has authority. Talking-only clips fail.

Return ONLY raw JSON (no markdown, no code fences) with this exact shape:
{
  "script": "A friendly, natural 45-60 second first-person narration the provider can read WHILE filming one continuous shot. Reference walking outside to show a street sign/building number, then walking to the workspace, then showing proof items. Keep it warm and simple, ~110-140 words.",
  "shotList": ["5-7 short, concrete things to physically capture on camera, in order"],
  "avoid": ["3-4 short things NOT to show or do (privacy/security)"]
}`;
    } else {
      prompt = `You are an expert healthcare marketing copywriter. Write a Google Business Profile "from the business" description for a Psychiatric Mental Health Nurse Practitioner (PMHNP).

Practice name: ${practiceName}
Specialties: ${specialties}
States / areas served: ${states}${areas ? ` (ZIPs: ${areas})` : ''}

Rules:
- Maximum 750 characters (aim 650-740). Plain, warm, patient-facing.
- Describe who they help and how; mention telehealth if relevant.
- No guarantees of outcomes or results (HIPAA/FTC safe). No superlatives like "best".
- Do not fabricate credentials, years, or awards.

Return ONLY raw JSON (no markdown, no code fences) with this exact shape:
{
  "description": "the description text, <=750 characters",
  "charCount": <number of characters in description>,
  "tips": ["2-3 short tips for using it well"]
}`;
    }

    const response = await fetch('https://apps.abacus.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-5.4-mini',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 1200,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const t = await response.text();
      console.error('[google-readiness/assist] LLM error', t);
      return NextResponse.json({ error: 'AI generation failed' }, { status: 500 });
    }

    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content ?? '{}';
    let parsed: any = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = type === 'video-script' ? { script: raw, shotList: [], avoid: [] } : { description: raw, charCount: raw.length, tips: [] };
    }

    return NextResponse.json({ ok: true, type, result: parsed });
  } catch (e) {
    console.error('[google-readiness/assist] error', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
