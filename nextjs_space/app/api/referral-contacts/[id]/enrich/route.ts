export const dynamic = 'force-dynamic';
export const maxDuration = 120;

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser, getEnrichmentView } from '@/lib/enrichment/server';
import { getEnrichmentQuota } from '@/lib/enrichment/quota';
import { runEnrichmentNow } from '@/lib/enrichment/queue';
import { getEnrichmentSettings, serperConfigured } from '@/lib/enrichment/config';

/** NPIs from "Who works here" that the member already has as contacts. */
async function existingNpis(userId: string, result: unknown): Promise<string[]> {
  const people = (result as { people?: { npi?: string }[] } | null)?.people;
  const npis = Array.isArray(people) ? people.map((p) => p?.npi).filter((n): n is string => typeof n === 'string' && n.length > 0) : [];
  if (!npis.length) return [];
  const rows = await prisma.referralContact.findMany({ where: { userId, npi: { in: npis } }, select: { npi: true } });
  return rows.map((r) => r.npi).filter((n): n is string => Boolean(n));
}

/** GET — details found so far for this contact, the latest run and today's allowance. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const contact = await prisma.referralContact.findFirst({ where: { id, userId: user.id }, select: { id: true, enrichedAt: true, enrichmentStatus: true, leadGrade: true } });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    const [view, quota, settings] = await Promise.all([getEnrichmentView(id), getEnrichmentQuota(user.id, user.plan), getEnrichmentSettings()]);
    const inList = await existingNpis(user.id, view.lastResult);
    return NextResponse.json({ ...view, contact, quota, enabled: settings.enabled, webSearchAvailable: serperConfigured(), existingNpis: inList });
  } catch (error) {
    console.error('[enrich] GET error', error);
    return NextResponse.json({ error: 'Could not load contact details right now.' }, { status: 500 });
  }
}

/** POST — run "Find contact details" now. Body: { force?: boolean } to repeat a recent search. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const contact = await prisma.referralContact.findFirst({ where: { id, userId: user.id }, select: { id: true, isSample: true } });
    if (!contact) return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    if (contact.isSample) return NextResponse.json({ error: 'Sample contacts are for practice only — add a real contact to find their details.' }, { status: 400 });

    const settings = await getEnrichmentSettings();
    if (!settings.enabled) return NextResponse.json({ error: 'Finding contact details is turned off right now.' }, { status: 503 });

    const quota = await getEnrichmentQuota(user.id, user.plan);
    if (quota.remaining !== null && quota.remaining <= 0) {
      return NextResponse.json({ error: `You've used all ${quota.limit} contact-detail searches for today. They reset tomorrow.`, quota }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const { runId, summary } = await runEnrichmentNow(user.id, id, 'manual', { force: body?.force === true });
    const [view, after] = await Promise.all([getEnrichmentView(id), getEnrichmentQuota(user.id, user.plan)]);
    if (!runId) return NextResponse.json({ error: 'Your daily lead allowance has been used. It resets at 00:00 UTC.', quota: after }, { status: 429 });
    if (!summary) return NextResponse.json({ error: 'The search did not finish. Please try again in a few minutes.', runId, ...view, quota: after }, { status: 502 });
    const inList = await existingNpis(user.id, view.lastResult);
    return NextResponse.json({ runId, summary, ...view, quota: after, webSearchAvailable: serperConfigured(), existingNpis: inList });
  } catch (error) {
    console.error('[enrich] POST error', error);
    return NextResponse.json({ error: 'Could not search for contact details right now.' }, { status: 500 });
  }
}
