export const dynamic = 'force-dynamic';
export const maxDuration = 120;

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser, getQueueCounts } from '@/lib/enrichment/server';
import { getEnrichmentQuota } from '@/lib/enrichment/quota';
import { enqueueEnrichment, processQueue } from '@/lib/enrichment/queue';
import { getEnrichmentSettings, MAX_BULK_CONTACTS } from '@/lib/enrichment/config';

/**
 * POST { contactIds: string[] } — queue up to 100 of the member's contacts and
 * start the first few right away; the rest run in the background (scheduled
 * job) within today's allowance, then continue tomorrow.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const settings = await getEnrichmentSettings();
    if (!settings.enabled) return NextResponse.json({ error: 'Finding contact details is turned off right now.' }, { status: 503 });

    const body = await req.json().catch(() => ({}));
    const raw: unknown[] = Array.isArray(body?.contactIds) ? body.contactIds : [];
    const ids = [...new Set(raw.filter((x): x is string => typeof x === 'string' && x.length > 0))];
    if (!ids.length) return NextResponse.json({ error: 'Choose at least one contact.' }, { status: 400 });
    if (ids.length > MAX_BULK_CONTACTS) return NextResponse.json({ error: `Choose up to ${MAX_BULK_CONTACTS} contacts at a time.` }, { status: 400 });

    const owned = await prisma.referralContact.findMany({ where: { id: { in: ids }, userId: user.id, isSample: false }, select: { id: true } });
    if (!owned.length) return NextResponse.json({ error: 'None of these contacts can be searched (sample or not yours).' }, { status: 400 });

    const { queued, alreadyQueued } = await enqueueEnrichment(user.id, owned.map((c) => c.id), 'bulk');
    const started = await processQueue({ userId: user.id, limit: 3, budgetMs: 45_000, concurrency: 2 });
    const [counts, quota] = await Promise.all([getQueueCounts(user.id), getEnrichmentQuota(user.id, user.plan)]);
    return NextResponse.json({ queued, alreadyQueued, skippedContacts: ids.length - owned.length, started, counts, quota });
  } catch (error) {
    console.error('[enrich-bulk] POST error', error);
    return NextResponse.json({ error: 'Could not start the contact details search right now.' }, { status: 500 });
  }
}

/** GET — queue progress for the member. `?process=1` also runs a few queued contacts. */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const runSome = new URL(req.url).searchParams.get('process') === '1';
    const processed = runSome ? await processQueue({ userId: user.id, limit: 3, budgetMs: 45_000, concurrency: 2 }) : null;
    const [counts, quota] = await Promise.all([getQueueCounts(user.id), getEnrichmentQuota(user.id, user.plan)]);
    return NextResponse.json({ counts, quota, processed });
  } catch (error) {
    console.error('[enrich-bulk] GET error', error);
    return NextResponse.json({ error: 'Could not load progress right now.' }, { status: 500 });
  }
}
