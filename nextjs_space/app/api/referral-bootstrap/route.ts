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
      max_tokens: 2500,
      temperature: 0.8,
    }),
  });
  if (!res.ok) throw new Error(`LLM API error: ${await res.text()}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

function parseArray(text: string): any[] {
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  const m = cleaned.match(/(\[[\s\S]*\])/);
  try { return JSON.parse(m ? m[1] : cleaned); } catch { return []; }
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
    const mode = body?.mode || 'discover';
    const profile = user.practiceProfile;
    const zipCode = profile?.zipCode || '';
    const specialties = profile?.specialties || [];
    const states = profile?.states || [];
    const practiceName = profile?.practiceName || '';

    // ============= DISCOVER =============
    if (mode === 'discover') {
      if (!zipCode) {
        return NextResponse.json({
          error: 'no_zip',
          message: 'Add your ZIP code in Settings → Practice Profile so we can find providers near you.',
        }, { status: 400 });
      }

      const existing = await prisma.referralContact.findMany({
        where: { userId: user.id }, select: { name: true, specialty: true },
      });
      const existingNames = existing.map((c) => (c.name || '').toLowerCase());
      const specialtyStr = specialties.length > 0 ? specialties.join(', ') : 'psychiatric mental health';
      const stateStr = states.length > 0 ? states[0] : '';

      const systemPrompt = `You are a referral network builder for psychiatric mental health nurse practitioners (PMHNPs). Given a provider's location and specialty, generate a ready-to-use list of local referral-partner provider types to reach out to.

Return ONLY a valid JSON array (no markdown, no commentary). Return EXACTLY 12 entries covering a balanced MIX of provider types who commonly refer patients to psychiatric NPs: therapists/LCSWs, clinical psychologists, primary care physicians, pediatricians, OB/GYNs, school counselors, addiction counselors, neurologists, and community clinics.

Each entry must have:
- "name": a realistic but GENERIC practice name (e.g. "Sunrise Family Therapy") — not a real business
- "specialty": their provider type (e.g. "Clinical Psychologist")
- "reason": one short sentence on why they're a strong referral partner for this PMHNP
- "draftMessage": a warm, professional 2-3 sentence outreach message the PMHNP can send to introduce themselves and open a referral relationship. Personalize to the specialty. First person, ready to send.`;

      const userPrompt = `I'm a PMHNP${practiceName ? ` at ${practiceName}` : ''} specializing in ${specialtyStr}, located in ZIP ${zipCode}${stateStr ? `, ${stateStr}` : ''}.\n${existingNames.length > 0 ? `I already have these contacts (avoid duplicating types): ${existingNames.slice(0, 12).join(', ')}` : 'I have no referral contacts yet — build my starter network.'}\n\nGenerate my 12 referral outreach targets with ready-to-send draft messages.`;

      let suggestions: any[] = [];
      try {
        suggestions = parseArray(await callLLM(systemPrompt, userPrompt));
      } catch (e) {
        console.error('bootstrap discover LLM error:', e);
      }
      if (!suggestions.length) {
        return NextResponse.json({ error: 'discovery_failed' }, { status: 502 });
      }
      return NextResponse.json({ suggestions: suggestions.slice(0, 12), zipCode });
    }

    // ============= COMMIT =============
    if (mode === 'commit') {
      const items: any[] = Array.isArray(body?.contacts) ? body.contacts : [];
      if (!items.length) return NextResponse.json({ error: 'No contacts provided' }, { status: 400 });

      // Respect free-tier contact cap
      let allowed = items;
      if (user.plan === 'free') {
        const current = await prisma.referralContact.count({ where: { userId: user.id } });
        const room = Math.max(0, 15 - current);
        if (room <= 0) {
          return NextResponse.json({ error: 'limit', message: 'Free plan limit reached (15 contacts). Upgrade to add more.' }, { status: 403 });
        }
        allowed = items.slice(0, room);
      }

      const created = [] as any[];
      for (const it of allowed) {
        const c = await prisma.referralContact.create({
          data: {
            userId: user.id,
            name: it?.name || 'New referral partner',
            specialty: it?.specialty || null,
            stage: 'to_contact',
            source: 'bootstrap',
            state: states.length > 0 ? states[0] : null,
            zipCode: zipCode || null,
            notes: it?.reason || null,
          },
        });
        created.push(c);
        if (it?.draftMessage) {
          try {
            await prisma.contactActivity.create({
              data: {
                contactId: c.id,
                type: 'draft_created',
                description: 'Starter outreach draft ready to send',
                metadata: { message: String(it.draftMessage).slice(0, 2000) },
              },
            });
          } catch {}
        }
      }

      // Milestones
      try {
        await prisma.userMilestone.upsert({
          where: { userId_milestone: { userId: user.id, milestone: 'first_referral_added' } },
          create: { userId: user.id, milestone: 'first_referral_added' },
          update: {},
        });
        const total = await prisma.referralContact.count({ where: { userId: user.id } });
        if (total >= 5) {
          await prisma.userMilestone.upsert({
            where: { userId_milestone: { userId: user.id, milestone: 'referrals_5' } },
            create: { userId: user.id, milestone: 'referrals_5' },
            update: {},
          });
        }
      } catch {}

      const skipped = items.length - created.length;
      return NextResponse.json({ success: true, createdCount: created.length, skipped });
    }

    return NextResponse.json({ error: 'Invalid mode' }, { status: 400 });
  } catch (error) {
    console.error('referral-bootstrap error:', error);
    return NextResponse.json({ error: 'Bootstrap failed' }, { status: 500 });
  }
}
