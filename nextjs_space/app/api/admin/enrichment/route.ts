export const dynamic = 'force-dynamic';
export const maxDuration = 180;

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { logAdminAction } from '@/lib/admin/audit';
import { isInternalEmail } from '@/lib/internal-access';
import { getEnrichmentSettings, saveEnrichmentSettings, serperConfigured, SERPER_COST_PER_SEARCH, type EnrichmentSettings } from '@/lib/enrichment/config';
import { getMonthSpend, monthKey } from '@/lib/enrichment/spend';
import { creditsLeft } from '@/lib/enrichment/credit-alert';
import { getQueueCounts, getEnrichmentResults } from '@/lib/enrichment/server';
import { getDiscoverBaseline } from '@/lib/lead-pool/discover-stats';
import { graphStats, rebuildGraph } from '@/lib/coref/backfill';
import { verificationStats, verifyFacts, syncSuppressionsToFacts } from '@/lib/coref/verify';
import { inferPatterns } from '@/lib/coref/infer';
import { auditSample, kpiStats, markAudit } from '@/lib/coref/kpis';
import { getTopupLastRun, runLeadTopup } from '@/lib/enrichment/topup';

const ADMIN_TOPUP_LIMIT = 8;

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const admin = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!admin || admin.role !== 'admin' || !isInternalEmail(admin.email)) return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  return { admin };
}

async function snapshot() {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  // Staged rather than all at once: the database pooler is small and shared with the live site.
  const [settings, spend, counts] = await Promise.all([getEnrichmentSettings(true), getMonthSpend('serper'), getQueueCounts()]);
  const thisMonth = await getEnrichmentResults(monthStart);
  const allTime = await getEnrichmentResults(new Date(0));
  const discoverThisMonth = await getDiscoverBaseline(monthStart);
  const discoverAllTime = await getDiscoverBaseline(new Date(0));
  const graph = await graphStats();
  const verification = await verificationStats();
  const kpis = await kpiStats(now, discoverThisMonth);
  const topupLastRun = await getTopupLastRun();
  const capUsed = settings.monthlyCapUsd > 0 ? Math.round((spend.costUsd / settings.monthlyCapUsd) * 1000) / 10 : 100;
  return {
    settings,
    webSearchAvailable: serperConfigured(),
    spend: { month: monthKey(), searches: spend.calls, costUsd: spend.costUsd, capUsedPct: capUsed, costPerSearchUsd: SERPER_COST_PER_SEARCH, overWarning: capUsed >= settings.warnAtPct,
      creditsLeft: creditsLeft(settings.monthlyCapUsd, spend.costUsd), remainingUsd: Math.max(0, Math.round((settings.monthlyCapUsd - spend.costUsd) * 100) / 100) },
    counts,
    results: { thisMonth, allTime },
    discover: { thisMonth: discoverThisMonth, allTime: discoverAllTime },
    graph,
    verification,
    kpis,
    topup: { lastRun: topupLastRun },
  };
}

/** GET — enrichment settings, this month's search spend vs the cap, queue counts and results (this month + all time). */
export async function GET() {
  try {
    const gate = await requireAdmin();
    if (gate.error) return gate.error;
    return NextResponse.json(await snapshot());
  } catch (error) {
    console.error('[admin/enrichment] GET error', error);
    return NextResponse.json({ error: 'Failed to load enrichment settings' }, { status: 500 });
  }
}

/** PUT { enabled?, monthlyCapUsd?, autoNewContacts?, warnAtPct? } */
export async function PUT(req: NextRequest) {
  try {
    const gate = await requireAdmin();
    if (gate.error) return gate.error;
    const body = await req.json().catch(() => ({}));
    const patch: Partial<EnrichmentSettings> = {};
    if (typeof body?.enabled === 'boolean') patch.enabled = body.enabled;
    if (typeof body?.autoNewContacts === 'boolean') patch.autoNewContacts = body.autoNewContacts;
    if (body?.monthlyCapUsd !== undefined && Number.isFinite(Number(body.monthlyCapUsd))) patch.monthlyCapUsd = Number(body.monthlyCapUsd);
    if (body?.warnAtPct !== undefined && Number.isFinite(Number(body.warnAtPct))) patch.warnAtPct = Number(body.warnAtPct);
    if (body?.endatoCapUsd !== undefined && Number.isFinite(Number(body.endatoCapUsd))) patch.endatoCapUsd = Number(body.endatoCapUsd);
    if (!Object.keys(patch).length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

    const before = await getEnrichmentSettings(true);
    const after = await saveEnrichmentSettings(patch);
    await logAdminAction({ id: gate.admin.id, email: gate.admin.email, name: gate.admin.name }, {
      action: 'config.update', targetType: 'config', targetId: 'enrichment',
      summary: 'Changed contact enrichment settings',
      meta: { from: before, to: after },
    });
    return NextResponse.json(await snapshot());
  } catch (error) {
    console.error('[admin/enrichment] PUT error', error);
    return NextResponse.json({ error: 'Failed to update enrichment settings' }, { status: 500 });
  }
}

/**
 * POST { action, cursor? }
 *   rebuild_graph     — one time-boxed slice of the identity-graph rebuild (repeat with cursor until done)
 *   verify_emails     — one time-boxed slice of email verification (repeat with cursor until done)
 *   infer_patterns    — guess clinician emails from practice-domain patterns (hidden until mailbox-verified)
 *   sync_suppressions — write global do-not-email entries and hard bounces onto the lead facts
 *   audit_sample      — up to 50 random member-visible emails/phones nobody has audited yet
 *   audit_mark        — { entityId, field, value, verdict: right|wrong, note? } → precision stats
 *   run_topup         — run the nightly lead top-up now (small batch, same monthly cap)
 */
export async function POST(req: NextRequest) {
  let action = '';
  try {
    const gate = await requireAdmin();
    if (gate.error) return gate.error;
    const actor = { id: gate.admin.id, email: gate.admin.email, name: gate.admin.name };
    const body = await req.json().catch(() => ({}));
    action = typeof body?.action === 'string' ? body.action : '';
    const cursor = typeof body?.cursor === 'string' && body.cursor ? body.cursor : null;

    if (action === 'rebuild_graph') {
      const result = await rebuildGraph({ cursor, maxMs: 45_000 });
      if (!cursor || result.done) {
        await logAdminAction(actor, {
          action: 'enrichment.rebuild_graph', targetType: 'config', targetId: 'identity_graph',
          summary: result.done ? 'Finished rebuilding the lead identity graph' : 'Started rebuilding the lead identity graph',
          meta: { stats: result.stats, shared: result.shared },
        });
      }
      return NextResponse.json({ result, graph: result.done ? await graphStats() : null });
    }

    if (action === 'verify_emails') {
      const result = await verifyFacts({ cursor, maxMs: 40_000 });
      if (!cursor || result.done) {
        await logAdminAction(actor, {
          action: 'enrichment.verify_emails', targetType: 'config', targetId: 'email_verification',
          summary: result.done ? 'Finished checking lead emails' : 'Started checking lead emails',
          meta: { ...result },
        });
      }
      return NextResponse.json({ result, verification: result.done ? await verificationStats() : null });
    }

    if (action === 'infer_patterns') {
      const result = await inferPatterns();
      await logAdminAction(actor, {
        action: 'enrichment.infer_patterns', targetType: 'config', targetId: 'email_verification',
        summary: `Guessed ${result.inferred} clinician emails from ${result.patterns} practice email patterns`,
        meta: { ...result },
      });
      return NextResponse.json({ result, verification: await verificationStats() });
    }

    if (action === 'sync_suppressions') {
      const result = await syncSuppressionsToFacts();
      await logAdminAction(actor, {
        action: 'enrichment.sync_suppressions', targetType: 'config', targetId: 'email_verification',
        summary: `Applied the do-not-email list and bounces to ${result.updated} lead emails`,
        meta: { ...result },
      });
      return NextResponse.json({ result, verification: await verificationStats() });
    }

    if (action === 'audit_sample') {
      return NextResponse.json({ items: await auditSample() });
    }

    if (action === 'audit_mark') {
      const str = (v: unknown) => (typeof v === 'string' ? v : '');
      const verdict = str(body?.verdict);
      if (!str(body?.entityId) || !str(body?.field) || !str(body?.value) || (verdict !== 'right' && verdict !== 'wrong')) {
        return NextResponse.json({ error: 'entityId, field, value and verdict (right or wrong) are required' }, { status: 400 });
      }
      const audit = await markAudit({ entityId: str(body.entityId), field: str(body.field), value: str(body.value), verdict, adminId: gate.admin.id, note: str(body?.note) });
      return NextResponse.json({ audit });
    }

    if (action === 'run_topup') {
      const report = await runLeadTopup({ limit: ADMIN_TOPUP_LIMIT, trigger: 'admin' });
      await logAdminAction(actor, {
        action: 'enrichment.run_topup', targetType: 'config', targetId: 'lead_topup',
        summary: `Ran the lead top-up: ${report.enriched} providers enriched, ${report.serperSearches} web searches`,
        meta: { ...report },
      });
      return NextResponse.json({ report, lastRun: await getTopupLastRun() });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('[admin/enrichment] POST error', action, error);
    return NextResponse.json({ error: action === 'rebuild_graph' ? 'Failed to rebuild the identity graph' : 'That enrichment action failed. Please try again.' }, { status: 500 });
  }
}
