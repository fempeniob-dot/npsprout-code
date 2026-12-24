export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { runVisibilityAudit } from '@/lib/listings/audit';

// Public lead magnet — no login. Light rate limits so a stray bot cannot burn search credits.
const PER_EMAIL_PER_DAY = 2;
const GLOBAL_PER_HOUR = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const name = String(body?.name || '').trim().slice(0, 80);
    const credential = String(body?.credential || '').trim().slice(0, 30);
    const city = String(body?.city || '').trim().slice(0, 60);
    const state = String(body?.state || '').trim().toUpperCase().slice(0, 2);
    const email = String(body?.email || '').trim().toLowerCase().slice(0, 120);
    const practiceName = String(body?.practiceName || '').trim().slice(0, 100);
    if (name.length < 3 || !name.includes(' ')) return NextResponse.json({ error: 'Enter your full name as it appears on your license.' }, { status: 400 });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email — that is where we send the full report.' }, { status: 400 });
    if (!state) return NextResponse.json({ error: 'Pick the state you practice in.' }, { status: 400 });

    const hourAgo = new Date(Date.now() - 3600 * 1000);
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
    const [perEmail, global] = await Promise.all([
      prisma.visibilityAudit.count({ where: { email, createdAt: { gte: dayAgo } } }),
      prisma.visibilityAudit.count({ where: { userId: null, createdAt: { gte: hourAgo } } }),
    ]);
    if (perEmail >= PER_EMAIL_PER_DAY) return NextResponse.json({ error: 'You have already run your free audits for today. Create a free account to run more from your dashboard.' }, { status: 429 });
    if (global >= GLOBAL_PER_HOUR) return NextResponse.json({ error: 'The free audit is busy right now — please try again in a little while.' }, { status: 429 });

    const result = await runVisibilityAudit({ name, credential, city, state, practiceName });
    const saved = await prisma.visibilityAudit.create({
      data: { email, name, credential: credential || null, city: city || null, state, results: result as any, evidence: result.evidence as any, method: result.method, score: result.score, queries: result.queries },
    });

    // Store the email as a lead for follow-up (best effort — never block the audit on it).
    try {
      const admin = await prisma.user.findFirst({ where: { role: 'admin' }, select: { id: true } });
      if (admin) {
        await prisma.lead.create({ data: { userId: admin.id, type: 'visibility_audit', source: 'directory-listings', sourceDetail: `score ${result.score}`, name, email, notes: `${credential} · ${city}, ${state}` } as any });
      }
    } catch { /* lead capture is optional */ }

    return NextResponse.json({
      id: saved.id,
      score: result.score,
      hits: result.hits.map((h) => ({ publisher: h.publisher, found: h.found, checked: h.checked, url: h.found ? h.url : undefined })),
      ownSiteFound: result.ownSiteFound,
      otherMentions: result.otherMentions.slice(0, 5),
      queries: result.queries,
      method: result.method,
      checkedCount: result.checkedCount,
      npi: result.npi ? { found: true, name: result.npi.name, city: result.npi.city, state: result.npi.state } : { found: false },
    });
  } catch (e: any) {
    console.error('[public audit]', e);
    return NextResponse.json({ error: 'The audit could not finish. Please try again.' }, { status: 500 });
  }
}
