export const dynamic = 'force-dynamic';
export const maxDuration = 120;
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { prisma } from '@/lib/db';
import { SearchInput, STATES, normalizeRegistryRecord, normalizeMapCandidate, salesSignals, emailEvidence, isUsableEmail } from '@/lib/lead-generation/core';
import { searchRegistry } from '@/lib/lead-generation/registry';
import { workerConfigured, workerRequest, WorkerJob, LeadGenerationError } from '@/lib/lead-generation/worker';
import { saveRegistryLeads, savePtLeads, maskSuppressed, suppressedEmails } from '@/lib/lead-generation/store';
import { apifyConfigured, PtScrapeInput, PT_ACTOR_ID, startPtActor, getPtRun, getPtDatasetItems, mapPtRunStatus, normalizePtRecord } from '@/lib/lead-generation/apify';
import { emailHash } from '@/lib/outreach/rules';
import { serverCapabilities, findMapsCandidates, scanWebsiteOnServer, checkEmailDomainOnServer, mergeWebsiteEmails } from '@/lib/lead-generation/server';
import { endatoConfigured, endatoEnrich, ENDATO_COST_PER_ATTEMPT_USD, ENDATO_NO_MATCH_RETRY_DAYS } from '@/lib/lead-generation/endato';
import { getEnrichmentSettings } from '@/lib/enrichment/config';
import { reserveSpend, releaseSpend } from '@/lib/enrichment/spend';

const Id = z.string().min(1).max(100);
const Command = z.discriminatedUnion('action', [
  z.object({ action: z.literal('search'), filters: SearchInput }),
  z.object({ action: z.literal('health') }),
  z.object({ action: z.literal('maps'), id: Id, allowExistingMapsUsage: z.boolean().default(false) }),
  z.object({ action: z.literal('website'), id: Id, website: z.string().url().max(2000), confirmed: z.literal(true) }),
  z.object({ action: z.literal('bulk') }),
  z.object({ action: z.literal('apify-pt'), filters: PtScrapeInput, confirmCost: z.literal(true) }),
  z.object({ action: z.literal('sync'), id: Id }),
  z.object({ action: z.literal('apply-match'), runId: Id, candidateIndex: z.number().int().min(0).max(199), confirmed: z.literal(true) }),
  z.object({ action: z.literal('verify'), id: Id, email: z.string().email().max(254) }),
  z.object({ action: z.literal('update'), id: Id, status: z.enum(['new', 'qualified', 'contacted', 'do_not_contact']), notes: z.string().max(4000) }),
  // One button: website scan (if a confirmed website exists) + domain checks + Endato append (NPI-1, when configured and capped).
  z.object({ action: z.literal('enrich'), id: Id, website: z.string().url().max(2000).optional(), confirmed: z.boolean().default(false) }),
]);
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

export async function GET(req: NextRequest) {
  const gate = await requireAdmin(); if (gate.response) return gate.response;
  try {
    const p = req.nextUrl.searchParams;
    const state = p.get('state') ?? '';
    const status = p.get('status') ?? '';
    const page = Math.max(1, Math.min(10000, Number(p.get('page')) || 1));
    const where: Prisma.LeadGenProspectWhereInput = {};
    if (STATES.includes(state)) where.state = state;
    if (['new', 'qualified', 'contacted', 'do_not_contact'].includes(status)) where.status = status;
    if (p.get('opportunities') === '1') where.opportunityScore = { gt: 0 };
    const [rows, runs] = await Promise.all([
      prisma.leadGenProspect.findMany({ where, orderBy: [{ opportunityScore: 'desc' }, { id: 'asc' }], skip: (page - 1) * 50, take: 51 }),
      prisma.leadGenRun.findMany({ orderBy: { createdAt: 'desc' }, take: 12 }),
    ]);
    return NextResponse.json({ prospects: await maskSuppressed(rows.slice(0, 50)), hasMore: rows.length > 50, page, runs,
      capabilities: serverCapabilities(), workerConfigured: workerConfigured(), apifyConfigured: apifyConfigured(), endatoConfigured: endatoConfigured(), workerStatus: workerConfigured() ? 'not_checked' : 'not_connected' });
  } catch (e) { console.error('[lead-generation] list failed', e); return NextResponse.json({ error: 'Unable to load lead generation.' }, { status: 500 }); }
}

export async function POST(req: NextRequest) {
  const gate = await requireAdmin(); if (gate.response) return gate.response;
  let runId: string | undefined;
  try {
    const raw = await req.text();
    if (raw.length > 20000) return NextResponse.json({ error: 'Request too large.' }, { status: 413 });
    const parsed = Command.safeParse(JSON.parse(raw));
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request.' }, { status: 400 });
    const c = parsed.data;
    if (c.action === 'health') return NextResponse.json({ capabilities: serverCapabilities(), message: 'Processing runs on the app server. Maps lookups use search credits first (Google Places as fallback); credentials shown as available are configured, not connectivity-tested. Domain checks are not mailbox verification.' });
    if (['search', 'maps', 'bulk', 'apify-pt', 'verify', 'website'].includes(c.action)) {
      const recent = await prisma.leadGenRun.findFirst({ where: { requestedBy: gate.admin.id, createdAt: { gt: new Date(Date.now() - 3000) } }, select: { id: true } });
      if (recent) throw new LeadGenerationError('Please wait a few seconds before starting another operation.', 429);
    }
    if (c.action === 'search') {
      const run = await prisma.leadGenRun.create({ data: { kind: 'registry', source: c.filters.source, status: 'running', requestedBy: gate.admin.id, request: json(c.filters) } }); runId = run.id;
      const result = await searchRegistry(c.filters);
      const saved = await saveRegistryLeads(result.leads, c.filters.source);
      await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: 'completed', processed: saved, result: json({ ...result, leads: undefined, saved }) } });
      await logAdminAction(gate.admin, { action: 'leadgen.search', targetType: 'leadgen', targetId: run.id, summary: `Searched ${c.filters.state}; saved/refreshed ${saved} PMHNP records.` });
      return NextResponse.json({ ...result, leads: undefined, saved });
    }
    if (c.action === 'maps') {
      if (!c.allowExistingMapsUsage) throw new LeadGenerationError('Confirm the Maps lookup first; it uses search credits (or Google Places usage when that is the fallback).', 400);
      if (!serverCapabilities().maps) throw new LeadGenerationError('No Maps lookup is configured. Use the confirmed-website option instead.', 503);
      const prospect = await prisma.leadGenProspect.findUnique({ where: { id: c.id } });
      if (!prospect) throw new LeadGenerationError('Prospect not found.', 404);
      if (prospect.status === 'do_not_contact') throw new LeadGenerationError('This prospect is marked do not contact.', 409);
      const subject = { name: prospect.name, npi: prospect.npi, address: prospect.address, city: prospect.city, state: prospect.state, phone: prospect.phone };
      const run = await prisma.leadGenRun.create({ data: { kind: 'maps', source: serverCapabilities().mapsProvider === 'serper' ? 'serper-places-same-server' : 'google-places-same-server', status: 'running', requestedBy: gate.admin.id, prospectId: prospect.id, request: { subject } } }); runId = run.id;
      const { candidates, provider } = await findMapsCandidates(`${prospect.name} psychiatric nurse practitioner ${prospect.address} ${prospect.city} ${prospect.state}`);
      await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: 'completed', source: `${provider}-places-same-server`, processed: candidates.length, result: json({ candidates, matched: false, provider }) } });
      return NextResponse.json({ runId: run.id, message: `${candidates.length} Maps candidates found${provider === 'serper' ? ' via search credits' : ' via Google Places'}. Review the identity before attaching details.` });
    }
    if (c.action === 'website') {
      const prospect = await prisma.leadGenProspect.findUnique({ where: { id: c.id } });
      if (!prospect) throw new LeadGenerationError('Prospect not found.', 404);
      if (prospect.status === 'do_not_contact') throw new LeadGenerationError('This prospect is marked do not contact.', 409);
      if (prospect.website && new URL(prospect.website).hostname.replace(/^www\./, '') !== new URL(c.website).hostname.replace(/^www\./, '')) throw new LeadGenerationError('This prospect already has a different website. Review its identity before replacing confirmed evidence.', 409);
      const run = await prisma.leadGenRun.create({ data: { kind: 'website', source: 'website-same-server', status: 'running', requestedBy: gate.admin.id, prospectId: c.id, request: { website: c.website, confirmed: true } } }); runId = run.id;
      const scan = await scanWebsiteOnServer(c.website);
      const latest = await prisma.leadGenProspect.findUniqueOrThrow({ where: { id: c.id } });
      if (latest.status === 'do_not_contact') throw new LeadGenerationError('This prospect is now marked do not contact. No extracted emails were attached.', 409);
      const emails = mergeWebsiteEmails(emailEvidence(latest.emails), scan.emails);
      const enriched = typeof latest.enrichment === 'object' && latest.enrichment && !Array.isArray(latest.enrichment) ? latest.enrichment : {};
      const signals = salesSignals({ ...latest, website: c.website });
      await prisma.$transaction([
        prisma.leadGenProspect.update({ where: { id: c.id }, data: { website: c.website, emails: json(emails), signals: signals.signals, opportunityScore: signals.score, enrichment: json({ ...enriched, websiteScan: { website: c.website, confirmedBy: gate.admin.id, checkedAt: new Date().toISOString(), pagesRead: scan.pagesRead, warning: scan.warning } }) } }),
        prisma.leadGenRun.update({ where: { id: run.id }, data: { status: scan.warning ? 'partial' : 'completed', processed: scan.emails.length, result: json({ pagesRead: scan.pagesRead, warning: scan.warning }) } }),
      ]);
      await logAdminAction(gate.admin, { action: 'leadgen.website', targetType: 'leadgen', targetId: c.id, summary: 'Confirmed practice website and extracted source-backed public emails on the app server.' });
      return NextResponse.json({ message: `${scan.emails.length} public email(s) found on ${scan.pagesRead} page(s). Mailbox deliverability remains unverified.${scan.warning ? ` ${scan.warning}` : ''}` });
    }
    if (c.action === 'bulk') {
      if (!workerConfigured()) throw new LeadGenerationError('Repository workers are not connected. No job has been started.', 503);
      const input = { kind: 'bulk' };
      const run = await prisma.leadGenRun.create({ data: { kind: 'bulk', source: 'nikothomas/nppes', requestedBy: gate.admin.id, request: input } }); runId = run.id;
      // Persist the idempotency key before contacting the worker. A timed-out
      // submission can still be reconciled instead of spawning a duplicate job.
      await prisma.leadGenRun.update({ where: { id: run.id }, data: { workerJobId: run.id } });
      const job = WorkerJob.parse(await workerRequest('/v1/jobs', { ...input, requestId: run.id }));
      if (job.id !== run.id) throw new LeadGenerationError('Worker returned an unexpected job identity.');
      await prisma.leadGenRun.update({ where: { id: run.id }, data: { workerJobId: job.id, status: job.status } });
      return NextResponse.json({ runId: run.id, message: 'Job submitted. Refresh it from Recent jobs to retrieve results.' });
    }
    if (c.action === 'apify-pt') {
      if (!apifyConfigured()) throw new LeadGenerationError('Apify is not connected. Add APIFY_API_TOKEN to enable Psychology Today lead scraping.', 503);
      const run = await prisma.leadGenRun.create({ data: { kind: 'apify-pt', source: PT_ACTOR_ID, status: 'running', requestedBy: gate.admin.id, request: json(c.filters) } }); runId = run.id;
      const started = await startPtActor(c.filters);
      await prisma.leadGenRun.update({ where: { id: run.id }, data: { workerJobId: started.runId, status: 'running', result: json({ datasetId: started.datasetId, offset: 0 }) } });
      await logAdminAction(gate.admin, { action: 'leadgen.apify-pt', targetType: 'leadgen', targetId: run.id, summary: `Started Psychology Today scrape (${c.filters.category}, ${c.filters.states.join('/')}, up to ${c.filters.maxItems}).` });
      return NextResponse.json({ runId: run.id, message: 'Psychology Today scrape started on Apify. Open Recent jobs and check it to import results when the run finishes.' });
    }
    if (c.action === 'sync') {
      const run = await prisma.leadGenRun.findUnique({ where: { id: c.id } });
      if (!run?.workerJobId) throw new LeadGenerationError('Worker job not found.', 404);
      if (run.status === 'completed') return NextResponse.json({ message: 'Results already saved.' });
      if (run.kind === 'apify-pt') {
        const result = run.result as any;
        const datasetId: string | undefined = result?.datasetId;
        if (!datasetId) throw new LeadGenerationError('This run has no Apify dataset reference.', 409);
        const offset = Number.isSafeInteger(result?.offset) ? result.offset : 0;
        const runState = await getPtRun(run.workerJobId);
        const mapped = mapPtRunStatus(runState.status);
        if (mapped === 'failed') {
          await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: 'failed', error: `Apify run ${runState.status}. No results were imported.` } });
          return NextResponse.json({ message: `Apify run ${runState.status}. Nothing imported.` });
        }
        if (mapped !== 'completed') { await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: 'running', error: null } }); return NextResponse.json({ message: `Apify run is ${runState.status.toLowerCase()}. Check again shortly.` }); }
        const category = (run.request as any)?.category ?? 'psychiatrists';
        const page = await getPtDatasetItems(datasetId, offset, 200);
        const leads = page.map((r: unknown) => normalizePtRecord(r, category)).filter(Boolean) as NonNullable<ReturnType<typeof normalizePtRecord>>[];
        const saved = await savePtLeads(leads, PT_ACTOR_ID);
        const nextOffset = offset + page.length; const hasMore = page.length === 200;
        await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: hasMore ? 'importing' : 'completed', error: null, processed: run.processed + saved, result: json({ datasetId, offset: nextOffset, skipped: (result?.skipped ?? 0) + (page.length - saved) }) } });
        return NextResponse.json({ message: `Imported ${saved} Psychology Today lead(s)${hasMore ? '; more pages remain. Continue importing.' : '; import finished.'}`, hasMore });
      }
      if (run.status === 'completed') return NextResponse.json({ message: 'Results already saved.' });
      const result = run.result as any;
      const cursor = Number.isSafeInteger(result?.cursor) ? result.cursor : 0;
      const data = await workerRequest(`/v1/jobs/${encodeURIComponent(run.workerJobId)}?cursor=${cursor}`);
      const job = WorkerJob.parse(data);
      if (job.id !== run.workerJobId) throw new LeadGenerationError('Worker job identity mismatch.');
      if (job.status === 'failed' || job.status === 'interrupted') {
        await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: 'failed', error: 'Worker reported failure or interruption. Inspect the worker before starting a new job.' } });
        return NextResponse.json({ message: 'Job failed. No successful completion was recorded.' });
      }
      if (job.status !== 'completed') { await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: job.status, error: null } }); return NextResponse.json({ message: `Job is ${job.status}.` }); }
      if (!Array.isArray(data.results) || data.results.length > 200) throw new LeadGenerationError('Invalid worker result page.');
      if (run.kind === 'bulk') {
        if (!Number.isInteger(data.nextCursor) || data.nextCursor !== cursor + data.results.length || typeof data.hasMore !== 'boolean') throw new LeadGenerationError('Invalid bulk cursor.');
        const leads = data.results.map((r: unknown) => normalizeRegistryRecord(r)).filter(Boolean);
        const saved = await saveRegistryLeads(leads, 'nikothomas/nppes');
        await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: data.hasMore ? 'importing' : 'completed', error: null, processed: run.processed + saved, result: json({ cursor: data.nextCursor, snapshot: data.snapshot, skipped: (result?.skipped ?? 0) + data.results.length - saved }) } });
        return NextResponse.json({ message: `Imported ${saved} valid records${data.hasMore ? '; more pages remain. Continue importing.' : '; snapshot import finished.'}`, hasMore: data.hasMore });
      }
      const candidates = data.results.map(normalizeMapCandidate).filter(Boolean);
      await prisma.leadGenRun.update({ where: { id: run.id }, data: { status: 'completed', error: null, processed: candidates.length, result: json({ candidates, matched: false }) } });
      return NextResponse.json({ message: `${candidates.length} Maps candidates found. Review the identity before attaching details.` });
    }
    if (c.action === 'apply-match') {
      const run = await prisma.leadGenRun.findUnique({ where: { id: c.runId } });
      const candidate = (run?.result as any)?.candidates?.[c.candidateIndex];
      if (run?.kind !== 'maps' || run.status !== 'completed' || !run.prospectId || !candidate) throw new LeadGenerationError('Candidate not found.', 404);
      if ((run.result as any).matched) throw new LeadGenerationError('A candidate has already been attached from this job.', 409);
      const prospect = await prisma.leadGenProspect.findUnique({ where: { id: run.prospectId } });
      if (!prospect) throw new LeadGenerationError('Prospect not found.', 404);
      if (prospect.status === 'do_not_contact') throw new LeadGenerationError('This prospect is marked do not contact.', 409);
      if (prospect.website && candidate.website && new URL(prospect.website).hostname.replace(/^www\./, '') !== new URL(candidate.website).hostname.replace(/^www\./, '')) throw new LeadGenerationError('This Maps candidate conflicts with the already confirmed website. No existing evidence was replaced.', 409);
      const website = candidate.website || prospect.website;
      const now = new Date(); const signals = salesSignals({ ...candidate, website, mapsCheckedAt: now });
      const previousEnrichment = typeof prospect.enrichment === 'object' && prospect.enrichment && !Array.isArray(prospect.enrichment) ? prospect.enrichment : {};
      const existing = emailEvidence(prospect.emails);
      const emails = mergeWebsiteEmails(existing, candidate.website ? candidate.emails.map((email: string) => ({ email, sourceUrl: candidate.website, status: 'unchecked', checkedAt: null, reason: null })) : []);
      await prisma.$transaction([
        prisma.leadGenProspect.update({ where: { id: prospect.id }, data: { website, mapsUrl: candidate.url, placeId: candidate.placeId, mapsName: candidate.name, mapsCheckedAt: now, rating: candidate.rating, reviewCount: candidate.reviewCount, emails: json(emails), signals: signals.signals, opportunityScore: signals.score,
          enrichment: json({ ...previousEnrichment, source: run.source, candidate, confirmedBy: gate.admin.id, confirmedAt: now.toISOString() }) } }),
        prisma.leadGenRun.update({ where: { id: run.id }, data: { result: json({ ...(run.result as any), matched: true }) } }),
      ]);
      await logAdminAction(gate.admin, { action: 'leadgen.match', targetType: 'leadgen', targetId: prospect.id, summary: 'Confirmed Maps identity and attached source-backed enrichment.' });
      return NextResponse.json({ message: 'Confirmed details saved. Open Review to extract public emails from the confirmed website.' });
    }
    if (c.action === 'verify') {
      const prospect = await prisma.leadGenProspect.findUnique({ where: { id: c.id } });
      if (!prospect) throw new LeadGenerationError('Prospect not found.', 404);
      const emails = emailEvidence(prospect.emails); const target = emails.find(e => e.email === c.email);
      if (!target) throw new LeadGenerationError('Only an email found on this prospect’s confirmed website can be checked.', 400);
      if (prospect.status === 'do_not_contact' || (await suppressedEmails([c.email])).has(emailHash(c.email))) throw new LeadGenerationError('This address is suppressed. It will not be checked or included in verified-email exports.', 409);
      const run = await prisma.leadGenRun.create({ data: { kind: 'verify', source: 'dns-same-server', requestedBy: gate.admin.id, prospectId: c.id, request: { email: c.email }, status: 'running' } }); runId = run.id;
      const verdict = await checkEmailDomainOnServer(c.email);
      const latest = await prisma.leadGenProspect.findUniqueOrThrow({ where: { id: c.id } });
      const updated = emailEvidence(latest.emails).map(e => e.email === c.email ? { ...e, ...verdict, checkedAt: new Date().toISOString() } : e);
      await prisma.$transaction([
        prisma.leadGenProspect.update({ where: { id: c.id }, data: { emails: json(updated) } }),
        prisma.leadGenRun.update({ where: { id: run.id }, data: { status: 'completed', processed: 1, result: json(verdict) } }),
      ]);
      return NextResponse.json({ message: `Email domain check: ${verdict.status}. ${verdict.reason}` });
    }
    if (c.action === 'enrich') {
      const prospect = await prisma.leadGenProspect.findUnique({ where: { id: c.id } });
      if (!prospect) throw new LeadGenerationError('Prospect not found.', 404);
      if (prospect.status === 'do_not_contact') throw new LeadGenerationError('This prospect is marked do not contact.', 409);
      const host = (u: string) => new URL(u).hostname.replace(/^www\./, '');
      let website = prospect.website;
      if (c.website && c.confirmed) {
        if (website && host(website) !== host(c.website)) throw new LeadGenerationError('This prospect already has a different website. Review its identity before replacing confirmed evidence.', 409);
        website = c.website;
      }
      const run = await prisma.leadGenRun.create({ data: { kind: 'enrich', source: 'enrich-same-server', status: 'running', requestedBy: gate.admin.id, prospectId: c.id, request: { website: website ?? null } } }); runId = run.id;
      const parts: string[] = [];

      // 1. Website: read it and merge public emails (same evidence rules as the website action).
      let emails = emailEvidence(prospect.emails);
      let websiteScan: Record<string, unknown> | undefined;
      if (website) {
        const scan = await scanWebsiteOnServer(website);
        emails = mergeWebsiteEmails(emails, scan.emails);
        websiteScan = { website, confirmedBy: gate.admin.id, checkedAt: new Date().toISOString(), pagesRead: scan.pagesRead, warning: scan.warning };
        parts.push(`${scan.emails.length} public email(s) on ${scan.pagesRead} page(s)`);
      } else parts.push('No confirmed website');

      // 2. Domain check every unchecked, non-suppressed email (DNS only, free).
      const suppressed = await suppressedEmails(emails.map(e => e.email));
      let checked = 0;
      for (const e of emails) {
        if (e.status !== 'unchecked' || suppressed.has(emailHash(e.email))) continue;
        const verdict = await checkEmailDomainOnServer(e.email);
        Object.assign(e, verdict, { checkedAt: new Date().toISOString() }); checked++;
      }
      if (checked) parts.push(`${checked} domain(s) checked`);

      // 3. Endato append — fallback only: individuals with no usable public email. Metered, never written to the shared pool.
      const settings = await getEnrichmentSettings();
      const enriched = typeof prospect.enrichment === 'object' && prospect.enrichment && !Array.isArray(prospect.enrichment) ? (prospect.enrichment as Record<string, unknown>) : {};
      let appendStatus = prospect.appendStatus; let appendAt = prospect.appendAt; let endato: Record<string, unknown> | undefined;
      const recentNoMatch = prospect.appendStatus === 'no_match' && prospect.appendAt && Date.now() - prospect.appendAt.getTime() < ENDATO_NO_MATCH_RETRY_DAYS * 86_400_000;
      const usableEmail = emails.some(e => !suppressed.has(emailHash(e.email)) && isUsableEmail(e));
      if (prospect.entityType !== 'NPI-1') parts.push('Endato skipped (organization)');
      else if (prospect.appendStatus !== 'matched' && usableEmail) parts.push('Endato not needed (usable email found)');
      else if (!endatoConfigured()) parts.push('Endato not connected');
      else if (prospect.appendStatus === 'matched') parts.push('Endato already matched');
      else if (recentNoMatch) parts.push('Endato: no match recently, not re-charged');
      else {
        const reserved = await reserveSpend('endato', ENDATO_COST_PER_ATTEMPT_USD, settings.endatoCapUsd, settings.warnAtPct);
        if (!reserved.ok) parts.push('Endato monthly cap reached');
        else {
          const r = await endatoEnrich({ name: prospect.name, city: prospect.city, state: prospect.state });
          if (r.status === 'error' && r.retryable) await releaseSpend('endato', ENDATO_COST_PER_ATTEMPT_USD);
          appendAt = new Date(); appendStatus = r.status;
          endato = { status: r.status, checkedAt: appendAt.toISOString(), ...(r.status === 'matched' ? r.match : {}), ...(r.status === 'error' || r.status === 'skipped' ? { reason: r.reason } : {}) };
          if (r.status === 'matched') {
            if (r.match.email && (await suppressedEmails([r.match.email])).has(emailHash(r.match.email))) { endato.email = null; endato.emailSuppressed = true; }
            parts.push(`Endato matched (${[endato.mobile && 'mobile', endato.email && 'email', endato.address && 'address'].filter(Boolean).join(', ') || 'identity only'})`);
          } else parts.push(r.status === 'no_match' ? 'Endato: no match' : `Endato ${r.status}: ${r.reason}`);
        }
      }

      const latest = await prisma.leadGenProspect.findUniqueOrThrow({ where: { id: c.id }, select: { status: true } });
      if (latest.status === 'do_not_contact') throw new LeadGenerationError('This prospect is now marked do not contact. Nothing was attached.', 409);
      const signals = salesSignals({ ...prospect, website });
      await prisma.$transaction([
        prisma.leadGenProspect.update({ where: { id: c.id }, data: { website, emails: json(emails), signals: signals.signals, opportunityScore: signals.score, appendStatus, appendAt,
          enrichment: json({ ...enriched, ...(websiteScan ? { websiteScan } : {}), ...(endato ? { endato } : {}) }) } }),
        prisma.leadGenRun.update({ where: { id: run.id }, data: { status: 'completed', processed: 1, result: json({ summary: parts }) } }),
      ]);
      await logAdminAction(gate.admin, { action: 'leadgen.enrich', targetType: 'leadgen', targetId: c.id, summary: parts.join(' · ') });
      return NextResponse.json({ message: parts.join(' · ') + '.' });
    }
    if (c.action === 'update') {
      await prisma.leadGenProspect.update({ where: { id: c.id }, data: { status: c.status, notes: c.notes } });
      await logAdminAction(gate.admin, { action: 'leadgen.update', targetType: 'leadgen', targetId: c.id, summary: `Prospect status set to ${c.status}.` });
      return NextResponse.json({ message: 'Prospect updated.' });
    }
    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (e) {
    console.error('[lead-generation] operation failed', e instanceof Error ? e.message : 'unknown');
    const message = e instanceof LeadGenerationError ? e.message : e instanceof SyntaxError || e instanceof z.ZodError ? 'Invalid request or worker response.' : 'The operation could not be completed. Check Recent jobs before retrying.';
    if (runId) {
      try {
        const existing = await prisma.leadGenRun.findUnique({ where: { id: runId }, select: { workerJobId: true } });
        await prisma.leadGenRun.update({ where: { id: runId }, data: { status: existing?.workerJobId ? 'needs_check' : 'failed', error: message } });
      } catch (error) { console.error('[lead-generation] could not record failed job', error); }
    }
    return NextResponse.json({ error: message }, { status: e instanceof LeadGenerationError ? e.status : e instanceof SyntaxError ? 400 : 500 });
  }
}
