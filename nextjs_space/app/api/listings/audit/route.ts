export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { runVisibilityAudit } from '@/lib/listings/audit';
import { loadMasterProfile } from '@/lib/listings/server';

const DAILY_LIMIT = 3;

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;

    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const today = await prisma.visibilityAudit.count({ where: { userId, createdAt: { gte: since } } });
    if (today >= DAILY_LIMIT) return NextResponse.json({ error: `You can run ${DAILY_LIMIT} audits a day. Try again tomorrow.` }, { status: 429 });

    const body = await req.json().catch(() => ({}));
    const { mp, raw } = await loadMasterProfile(userId);
    // Known profile URLs are verified directly (cheapest and most precise signal).
    const rows = await prisma.listingStatus.findMany({ where: { userId }, select: { platform: true, profileUrl: true, status: true } });
    const knownUrls: Record<string, string> = {};
    for (const r of rows) if (r.profileUrl && /^https?:\/\//i.test(r.profileUrl)) knownUrls[r.platform] = r.profileUrl;
    if (!knownUrls.psychologytoday && typeof raw.ptProfileUrl === 'string' && /^https?:\/\//i.test(raw.ptProfileUrl)) knownUrls.psychologytoday = raw.ptProfileUrl;
    const input = {
      name: String(body?.name || mp.displayName || '').trim(),
      credential: String(body?.credential || mp.credential || ''),
      city: String(body?.city || mp.city || ''),
      state: String(body?.state || mp.states?.[0] || ''),
      practiceName: String(body?.practiceName || raw.practiceName || ''),
      website: mp.website || undefined,
      phone: mp.phone || undefined,
      address: typeof raw.address === 'string' ? raw.address : undefined,
      zip: typeof raw.zip === 'string' ? raw.zip : undefined,
      knownUrls,
    };
    if (!input.name || input.name === 'Provider') return NextResponse.json({ error: 'Add your name to your profile first.' }, { status: 400 });

    const result = await runVisibilityAudit(input);

    const saved = await prisma.visibilityAudit.create({
      data: {
        userId, name: input.name, credential: input.credential || null, city: input.city || null, state: input.state || null,
        results: result as any, score: result.score, queries: result.queries, method: result.method, evidence: result.evidence as any,
      },
    });

    // Reflect findings on each directory row (never downgrade a live listing,
    // never mark "not found" for a directory no engine could actually check).
    const now = new Date();
    const evidenceBy = Object.fromEntries(result.evidence.map((e) => [e.publisher, e]));
    for (const hit of result.hits) {
      const key = { userId_platform: { userId, platform: hit.publisher } };
      const existing = rows.find((r) => r.platform === hit.publisher);
      const ev = evidenceBy[hit.publisher];
      if (hit.found) {
        const verified = { verifiedAt: now, verifiedBy: 'audit', napScore: hit.napScore ?? null, evidence: (ev ?? null) as any };
        if (!existing) {
          await prisma.listingStatus.create({ data: { userId, platform: hit.publisher, status: 'live', lane: 'self', profileUrl: hit.url || null, markedLiveAt: now, lastAuditAt: now, lastAuditFound: true, notes: 'Found by visibility audit', ...verified } });
        } else {
          await prisma.listingStatus.update({ where: key, data: { lastAuditAt: now, lastAuditFound: true, ...verified, ...(existing.status === 'not_started' ? { status: 'live', markedLiveAt: now, profileUrl: existing.profileUrl || hit.url || null, notes: 'Found by visibility audit' } : {}) } });
        }
      } else if (existing && hit.checked) {
        await prisma.listingStatus.update({ where: key, data: { lastAuditAt: now, lastAuditFound: false, evidence: (ev ?? null) as any } });
      }
    }

    return NextResponse.json({ id: saved.id, at: saved.createdAt, ...result });
  } catch (e: any) {
    console.error('[listings audit]', e);
    return NextResponse.json({ error: e?.message || 'Audit failed' }, { status: 500 });
  }
}
