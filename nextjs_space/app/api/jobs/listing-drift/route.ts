/**
 * Scheduled job: re-check live directory listings so "Verified live" stays honest.
 * Called weekly by the platform scheduler with the `x-jobs-secret` header.
 * - Picks live rows that have a profile URL, oldest verification first (batch ≤ 40).
 * - Re-fetches each URL and compares the page against the member's master profile.
 * - Found  → verifiedAt/evidence/napScore refreshed (verifiedBy 'drift').
 * - Gone   → status needs_np_action, `drift` event, member emailed once.
 * - Blocked/unreachable → evidence stored only; status untouched.
 * Optional `?dryRun=1` runs the checks but writes nothing and sends nothing.
 */
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { verifyProfileUrl, type EvidenceRow } from '@/lib/listings/direct-audit';
import { loadMasterProfile } from '@/lib/listings/server';
import { logListingEvents, type ListingEventInput } from '@/lib/listings/events';
import { notifyPracticeListingUpdate } from '@/lib/listings/notify';
import { getPublisher } from '@/lib/listings/registry';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const DEFAULT_BATCH = 40;
const MAX_BATCH = 120;
const CONCURRENCY = 4;

interface DriftResult {
  id: string;
  userId: string;
  publisher: string;
  url: string;
  outcome: 'found' | 'gone' | 'unchecked';
  napScore?: number;
  note?: string;
  error?: string;
}

function publisherName(slug: string): string {
  return getPublisher(slug)?.name || slug;
}

async function run(req: Request) {
  if (!isJobAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dryRun') === '1';
  const batchRaw = Number(url.searchParams.get('batch'));
  const batch = Number.isFinite(batchRaw) && batchRaw > 0 ? Math.min(Math.round(batchRaw), MAX_BATCH) : DEFAULT_BATCH;
  const onlyUser = url.searchParams.get('userId') || undefined;

  const rows = await prisma.listingStatus.findMany({
    where: { status: 'live', profileUrl: { not: null }, ...(onlyUser ? { userId: onlyUser } : {}) },
    orderBy: [{ verifiedAt: { sort: 'asc', nulls: 'first' } }, { markedLiveAt: 'asc' }],
    take: batch,
    select: { id: true, userId: true, platform: true, profileUrl: true, verifiedAt: true, napScore: true },
  });

  if (rows.length === 0) {
    const out = { ok: true, dryRun, checked: 0, found: 0, gone: 0, unchecked: 0, skipped: 'no live listings with a URL' };
    console.log('[jobs/listing-drift]', JSON.stringify(out));
    return NextResponse.json(out);
  }

  // One master profile per member (rows are grouped by user).
  const profiles = new Map<string, Awaited<ReturnType<typeof loadMasterProfile>> | null>();
  for (const r of rows) {
    if (!profiles.has(r.userId)) {
      try { profiles.set(r.userId, await loadMasterProfile(r.userId)); } catch { profiles.set(r.userId, null); }
    }
  }

  const results: DriftResult[] = [];
  const queue = [...rows];
  const worker = async () => {
    while (queue.length) {
      const r = queue.shift();
      if (!r || !r.profileUrl) continue;
      const p = profiles.get(r.userId);
      if (!p) { results.push({ id: r.id, userId: r.userId, publisher: r.platform, url: r.profileUrl, outcome: 'unchecked', error: 'no master profile' }); continue; }
      const { mp, raw } = p;
      let ev: EvidenceRow;
      try {
        ev = await verifyProfileUrl(r.platform, r.profileUrl, {
          name: mp.displayName, phone: mp.phone, address: typeof raw.address === 'string' ? raw.address : undefined,
          city: mp.city, state: mp.states?.[0], zip: typeof raw.zip === 'string' ? raw.zip : undefined,
        });
      } catch (e) {
        results.push({ id: r.id, userId: r.userId, publisher: r.platform, url: r.profileUrl, outcome: 'unchecked', error: e instanceof Error ? e.message : 'check failed' });
        continue;
      }
      const outcome: DriftResult['outcome'] = !ev.checked ? 'unchecked' : ev.found ? 'found' : 'gone';
      results.push({ id: r.id, userId: r.userId, publisher: r.platform, url: r.profileUrl, outcome, napScore: ev.napScore, note: ev.note, error: ev.error });
      if (dryRun) continue;

      const now = new Date();
      if (outcome === 'found') {
        await prisma.listingStatus.update({
          where: { id: r.id },
          data: { evidence: ev as any, verifiedAt: now, verifiedBy: 'drift', lastAuditAt: now, lastAuditFound: true, ...(typeof ev.napScore === 'number' ? { napScore: ev.napScore } : {}) },
        });
        // NAP drift: the listing is still up but its name/address/phone no longer match well.
        if (typeof ev.napScore === 'number' && typeof r.napScore === 'number' && ev.napScore < 80 && r.napScore - ev.napScore >= 15) {
          const name = publisherName(r.platform);
          const mismatch = [ev.nameMatch === 'mismatch' && 'name', ev.phoneMatch === 'mismatch' && 'phone', ev.addressMatch === 'mismatch' && 'address'].filter(Boolean).join(', ');
          await logListingEvents([{ userId: r.userId, publisher: r.platform, kind: 'drift', actor: 'listing-drift', actorType: 'system', fromStatus: 'live', toStatus: 'live', note: `NAP match fell from ${r.napScore}% to ${ev.napScore}%${mismatch ? ` (${mismatch})` : ''}` }]);
          await notifyPracticeListingUpdate({
            userId: r.userId, publisherName: name, kind: 'np_update', profileUrl: r.profileUrl,
            npUpdate: `Your ${name} profile is still live, but its ${mismatch || 'name, address or phone'} no longer matches your Practice Information (match fell from ${r.napScore}% to ${ev.napScore}%). Update it on ${name} or tell us and we will fix it.`,
          });
        }
      } else if (outcome === 'gone') {
        await prisma.listingStatus.update({
          where: { id: r.id },
          data: { evidence: ev as any, verifiedAt: now, verifiedBy: 'drift', lastAuditAt: now, lastAuditFound: false, status: 'needs_np_action', npUpdate: null },
        });
        const name = publisherName(r.platform);
        const note = `Weekly check: your ${name} profile was not found at the saved link${ev.note ? ` — ${ev.note}` : ''}`;
        const event: ListingEventInput = { userId: r.userId, publisher: r.platform, kind: 'drift', actor: 'listing-drift', actorType: 'system', fromStatus: 'live', toStatus: 'needs_np_action', note };
        await logListingEvents([event]);
        await notifyPracticeListingUpdate({
          userId: r.userId, publisherName: name, kind: 'np_update', profileUrl: r.profileUrl,
          npUpdate: `Our weekly check could not find your ${name} profile at the link we have on file. If you moved or removed it, paste the new link on your Listings page; if the directory took it down, we can help you restore it.`,
        });
      } else {
        // Blocked or unreachable: keep the status, store what we saw so staff can see why.
        await prisma.listingStatus.update({ where: { id: r.id }, data: { evidence: ev as any } });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, rows.length) }, worker));

  const out = {
    ok: true,
    dryRun,
    checked: results.length,
    found: results.filter((r) => r.outcome === 'found').length,
    gone: results.filter((r) => r.outcome === 'gone').length,
    unchecked: results.filter((r) => r.outcome === 'unchecked').length,
    results,
  };
  console.log('[jobs/listing-drift]', JSON.stringify({ ...out, results: undefined }));
  return NextResponse.json(out);
}

export async function POST(req: Request) {
  return run(req);
}

export async function GET(req: Request) {
  return run(req);
}
