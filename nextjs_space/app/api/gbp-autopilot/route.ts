export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';

async function callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('LLM API key not configured');
  const res = await fetch('https://apps.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 1500,
    }),
  });
  if (!res.ok) throw new Error(`LLM API error: ${await res.text()}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

function parseJSON(text: string): any {
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\{[\s\S]*\})/);
  const s = m ? m[1].trim() : text.trim();
  try { return JSON.parse(s); } catch { return null; }
}

const SEASONAL_CONTEXT: Record<number, string> = {
  0: 'New Year resolutions, fresh starts, setting mental health goals',
  1: 'Relationship stress, seasonal depression, self-care',
  2: 'Spring anxiety, seasonal transitions',
  3: 'Stress Awareness Month, spring renewal',
  4: 'Mental Health Awareness Month, maternal mental health',
  5: 'PTSD Awareness Month, men\'s mental health, summer transitions',
  6: 'Summer self-care, social anxiety around gatherings',
  7: 'Back-to-school anxiety, late-summer burnout',
  8: 'Suicide Prevention Month, fall routine building',
  9: 'World Mental Health Day, ADHD Awareness Month, seasonal depression onset',
  10: 'Holiday anxiety starting, gratitude practices',
  11: 'Holiday stress, seasonal affective disorder, year-end reflection',
};

async function generateMonthlyDraft(user: any): Promise<any> {
  const p = user.practiceProfile;
  const month = new Date().getMonth();
  const monthName = new Date().toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
  const providerName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'your provider';
  const specialties = (p?.specialties || []).join(', ') || 'mental health care';
  const city = p?.serviceCities?.[0] || p?.states?.[0] || 'your community';

  const systemPrompt = `You write a single Google Business Profile post for a psychiatric mental health nurse practitioner (PMHNP) private practice. Keep it 150-300 characters, warm, patient-facing, no jargon, no hashtags, no URLs or phone numbers, no PHI. Front-load value in the first 80 characters. End with a natural call to action.

Return ONLY valid JSON: {"text": string, "cta": one of "Book"|"Call"|"Learn More", "angle": short description}`;
  const userPrompt = `Provider: ${providerName} (PMHNP)\nSpecialties: ${specialties}\nCity: ${city}\nMonth: ${monthName}\nSeasonal context: ${SEASONAL_CONTEXT[month] || ''}\n\nWrite one timely, engaging post for this month.`;

  const raw = await callLLM(systemPrompt, userPrompt);
  const parsed = parseJSON(raw);
  if (!parsed?.text) return null;
  return {
    text: parsed.text,
    cta: parsed.cta || 'Learn More',
    angle: parsed.angle || '',
    charCount: (parsed.text || '').length,
    month: monthName,
  };
}

function currentMonthKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const auto = await prisma.gbpAutopilot.findUnique({ where: { userId: user.id } });
    return NextResponse.json({
      enabled: auto?.enabled || false,
      setup: {
        primaryCategory: auto?.primaryCategory || null,
        attributes: auto?.attributes || [],
        qaItems: auto?.qaItems || null,
        photoReminderDone: auto?.photoReminderDone || false,
        setupCompleted: auto?.setupCompleted || false,
      },
      lastPostGeneratedAt: auto?.lastPostGeneratedAt || null,
      currentDraft: auto?.currentDraft || null,
      currentDraftMonth: auto?.currentDraftMonth || null,
      currentDraftApproved: auto?.currentDraftApproved || false,
      reviewRequestsQueued: auto?.reviewRequestsQueued ?? 3,
    });
  } catch (e: any) {
    console.error('gbp-autopilot GET error:', e);
    return NextResponse.json({ error: e?.message || 'Internal error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const action = body?.action;

    // ---- toggle on/off ----
    if (action === 'toggle') {
      const enabled = !!body.enabled;
      let draft: any = undefined;
      let draftMonth: string | undefined = undefined;

      const existing = await prisma.gbpAutopilot.findUnique({ where: { userId: user.id } });
      const monthKey = currentMonthKey();

      if (enabled && (!existing?.currentDraft || existing?.currentDraftMonth !== monthKey)) {
        draft = await generateMonthlyDraft(user);
        draftMonth = monthKey;
      }

      const auto = await prisma.gbpAutopilot.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          enabled,
          currentDraft: draft ?? undefined,
          currentDraftMonth: draftMonth ?? null,
          currentDraftApproved: false,
          lastPostGeneratedAt: draft ? new Date() : null,
        },
        update: {
          enabled,
          ...(draft ? { currentDraft: draft, currentDraftMonth: draftMonth, currentDraftApproved: false, lastPostGeneratedAt: new Date() } : {}),
        },
      });

      if (enabled) {
        await prisma.userMilestone.upsert({
          where: { userId_milestone: { userId: user.id, milestone: 'gbp_autopilot_enabled' } },
          create: { userId: user.id, milestone: 'gbp_autopilot_enabled' },
          update: {},
        });
      }

      return NextResponse.json({
        enabled: auto.enabled,
        currentDraft: auto.currentDraft,
        currentDraftMonth: auto.currentDraftMonth,
        currentDraftApproved: auto.currentDraftApproved,
      });
    }

    // ---- save setup wizard ----
    if (action === 'setup') {
      const { primaryCategory, attributes, qaItems, photoReminderDone } = body;
      const setupCompleted = !!primaryCategory && Array.isArray(qaItems) && qaItems.length > 0;
      const auto = await prisma.gbpAutopilot.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          primaryCategory: primaryCategory ?? null,
          attributes: Array.isArray(attributes) ? attributes : [],
          qaItems: qaItems ?? undefined,
          photoReminderDone: !!photoReminderDone,
          setupCompleted,
        },
        update: {
          primaryCategory: primaryCategory ?? undefined,
          attributes: Array.isArray(attributes) ? attributes : undefined,
          qaItems: qaItems ?? undefined,
          photoReminderDone: photoReminderDone !== undefined ? !!photoReminderDone : undefined,
          setupCompleted,
        },
      });
      return NextResponse.json({ ok: true, setupCompleted: auto.setupCompleted });
    }

    // ---- AI-suggest category + attributes + 3 Q&As ----
    if (action === 'generate_qa') {
      const p = user.practiceProfile;
      const specialties = (p?.specialties || []).join(', ') || 'psychiatric mental health care';
      const city = p?.serviceCities?.[0] || p?.states?.[0] || 'the local area';
      const telehealth = p?.hasVideo ? 'offers telehealth' : 'in-person and/or telehealth';

      const systemPrompt = `You help a psychiatric mental health nurse practitioner optimize their Google Business Profile. Suggest the best primary category, useful attributes, and 3 pre-written FAQ Q&As that patients commonly ask. Answers must be warm, accurate, HIPAA-safe, no PHI.

Return ONLY valid JSON:
{
  "primaryCategory": string (a real Google Business category, e.g. "Mental health service" or "Psychiatric hospital" — pick the most accurate),
  "suggestedCategories": [string] (3-4 alternates),
  "attributes": [string] (5-7 relevant GBP attributes, e.g. "Accepts new patients", "Telehealth available", "LGBTQ+ friendly"),
  "qaItems": [{"question": string, "answer": string}] (exactly 3)
}`;
      const userPrompt = `Practice specialties: ${specialties}\nCity/area: ${city}\nTelehealth: ${telehealth}\nInsurances: ${(p?.insurances || []).join(', ') || 'Not specified'}`;
      const raw = await callLLM(systemPrompt, userPrompt);
      const parsed = parseJSON(raw);
      if (!parsed) return NextResponse.json({ error: 'Could not generate suggestions. Please try again.' }, { status: 502 });
      return NextResponse.json({
        primaryCategory: parsed.primaryCategory || 'Mental health service',
        suggestedCategories: Array.isArray(parsed.suggestedCategories) ? parsed.suggestedCategories : [],
        attributes: Array.isArray(parsed.attributes) ? parsed.attributes : [],
        qaItems: Array.isArray(parsed.qaItems) ? parsed.qaItems.slice(0, 3) : [],
      });
    }

    // ---- approve current draft ----
    if (action === 'approve_post') {
      const auto = await prisma.gbpAutopilot.update({
        where: { userId: user.id },
        data: { currentDraftApproved: true },
      });
      await prisma.userMilestone.upsert({
        where: { userId_milestone: { userId: user.id, milestone: 'gbp_post_approved' } },
        create: { userId: user.id, milestone: 'gbp_post_approved' },
        update: {},
      });
      return NextResponse.json({ ok: true, currentDraftApproved: auto.currentDraftApproved });
    }

    // ---- regenerate this month's draft ----
    if (action === 'regenerate_post') {
      const draft = await generateMonthlyDraft(user);
      if (!draft) return NextResponse.json({ error: 'Could not generate a post. Please try again.' }, { status: 502 });
      const auto = await prisma.gbpAutopilot.upsert({
        where: { userId: user.id },
        create: { userId: user.id, enabled: true, currentDraft: draft, currentDraftMonth: currentMonthKey(), currentDraftApproved: false, lastPostGeneratedAt: new Date() },
        update: { currentDraft: draft, currentDraftMonth: currentMonthKey(), currentDraftApproved: false, lastPostGeneratedAt: new Date() },
      });
      return NextResponse.json({ ok: true, currentDraft: auto.currentDraft });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e: any) {
    console.error('gbp-autopilot POST error:', e);
    return NextResponse.json({ error: e?.message || 'Internal error' }, { status: 500 });
  }
}
