/**
 * Shared helpers for the enrichment API routes: session user, the per-contact
 * enrichment view (found details + latest run), and accept/reject of a found
 * detail. Accepting writes the value to the contact; nothing else does except
 * the pipeline's high-confidence email auto-fill.
 */
import { getServerSession } from 'next-auth';
import { Prisma } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isSuppressed } from '@/lib/outreach/send';
import { recordReviewFeedback } from '@/lib/coref/feedback';
import { EMAIL_TYPE_LABEL, type EmailType } from './email-classify';
import type { FieldName } from './pipeline';
import { compareEnrichmentFields } from './sort';

export async function getSessionUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  return prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true, plan: true, role: true, email: true, name: true } });
}

export const FIELD_LABEL: Record<FieldName, string> = { email: 'email', phone: 'phone', website: 'website', address: 'address', npi: 'NPI number' };

export async function getEnrichmentView(contactId: string) {
  const [fields, latestRun] = await Promise.all([
    prisma.contactEnrichmentField.findMany({
      where: { contactId },
      select: { id: true, field: true, value: true, source: true, sourceUrl: true, confidence: true, emailType: true, status: true, mxValid: true, evidence: true, updatedAt: true },
      take: 60,
    }),
    prisma.enrichmentRun.findFirst({
      where: { contactId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, trigger: true, status: true, stage: true, searches: true, pagesFetched: true, error: true, result: true, createdAt: true, startedAt: true, finishedAt: true, nextAttemptAt: true },
    }),
  ]);
  fields.sort(compareEnrichmentFields);
  // Grade + "Who works here" come from the last finished run, even when a later run was skipped or is queued.
  const lastDone = !latestRun || latestRun.status === 'done'
    ? latestRun
    : await prisma.enrichmentRun.findFirst({ where: { contactId, status: 'done' }, orderBy: { createdAt: 'desc' }, select: { result: true } });
  return {
    fields: fields.map((f) => ({ ...f, emailTypeLabel: f.emailType ? EMAIL_TYPE_LABEL[f.emailType as EmailType] ?? null : null })),
    latestRun,
    lastResult: lastDone?.result ?? null,
  };
}

/** "123 Main St, Springfield, IL 62701" → parts. Anything unparseable stays in street. */
export function splitAddressLine(line: string): { street: string; city: string | null; state: string | null; zip: string | null } {
  const parts = line.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) {
    const m = parts[parts.length - 1].match(/^([A-Za-z]{2})\s*(\d{5})?(?:-\d{4})?$/);
    if (m) return { street: parts.slice(0, -2).join(', '), city: parts[parts.length - 2], state: m[1].toUpperCase(), zip: m[2] ?? null };
  }
  return { street: line.trim(), city: null, state: null, zip: null };
}

export type ReviewOutcome =
  | { ok: true; status: 'applied' | 'rejected'; contact: Record<string, unknown> | null }
  | { ok: false; code: number; error: string };

/** Member verdict → shared lead facts (plan §6.3). Never throws. */
function shareVerdict(userId: string, contactId: string, row: { field: string; value: string }, decision: 'accept' | 'reject') {
  const a = row.field === 'address' ? splitAddressLine(row.value) : null;
  return recordReviewFeedback({ userId, contactId, field: row.field, value: row.value, decision, ...(a ? { address: { street: a.street, zip: a.zip } } : {}) });
}

export async function reviewEnrichmentField(userId: string, contactId: string, fieldId: string, action: 'accept' | 'reject'): Promise<ReviewOutcome> {
  const row = await prisma.contactEnrichmentField.findFirst({ where: { id: fieldId, contactId, userId } });
  if (!row) return { ok: false, code: 404, error: 'That detail was not found.' };
  // Record the member's decision in the evidence so the admin acceptance rate can tell it apart from auto-fills.
  const baseEvidence = row.evidence && typeof row.evidence === 'object' && !Array.isArray(row.evidence) ? (row.evidence as Record<string, unknown>) : {};
  const reviewedEvidence = { ...baseEvidence, review: { by: 'user', decision: action, at: new Date().toISOString() } };

  if (action === 'reject') {
    await prisma.contactEnrichmentField.update({ where: { id: row.id }, data: { status: 'rejected', evidence: reviewedEvidence } });
    await shareVerdict(userId, contactId, row, 'reject');
    return { ok: true, status: 'rejected', contact: null };
  }

  const field = row.field as FieldName;
  let data: Record<string, unknown>;
  if (field === 'email') {
    const email = row.value.trim().toLowerCase();
    if (await isSuppressed(userId, email)) return { ok: false, code: 409, error: 'This address asked not to be emailed (it is on your unsubscribe list), so it was not added.' };
    data = { email };
  } else if (field === 'phone') data = { phone: row.value };
  else if (field === 'website') data = { website: row.value };
  else if (field === 'npi') data = { npi: row.value };
  else if (field === 'address') {
    const a = splitAddressLine(row.value);
    data = { address: a.street, ...(a.city ? { city: a.city } : {}), ...(a.state ? { state: a.state } : {}), ...(a.zip ? { zipCode: a.zip } : {}), addressStatus: null, addressVerifiedAt: null };
  } else return { ok: false, code: 400, error: 'This detail cannot be added.' };

  const contact = await prisma.referralContact.update({
    where: { id: contactId },
    data,
    select: { id: true, email: true, phone: true, website: true, npi: true, address: true, city: true, state: true, zipCode: true },
  });
  // Only one value per field is "in use"; an earlier accepted value goes back to review.
  await prisma.contactEnrichmentField.updateMany({ where: { contactId, field, status: 'applied', id: { not: row.id } }, data: { status: 'review' } });
  await prisma.contactEnrichmentField.update({ where: { id: row.id }, data: { status: 'applied', evidence: reviewedEvidence } });
  const typeLabel = field === 'email' && row.emailType ? ` (${EMAIL_TYPE_LABEL[row.emailType as EmailType] ?? row.emailType})` : '';
  await prisma.contactActivity.create({
    data: { contactId, type: 'enrichment', description: `Added ${FIELD_LABEL[field]} ${row.value}${typeLabel} from the contact details search.`, metadata: { fieldId: row.id, field, source: row.source, confidence: row.confidence } },
  });
  await shareVerdict(userId, contactId, row, 'accept');
  return { ok: true, status: 'applied', contact };
}

type QueueRow = { queued: number; waiting: number; running: number; done_24h: number; failed_24h: number };

/** Queue counts for one member (or everyone when userId is omitted). One query, so it uses a single pooled connection. */
export async function getQueueCounts(userId?: string) {
  const now = new Date();
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const scope = userId ? Prisma.sql`AND "userId" = ${userId}` : Prisma.empty;
  const rows = await prisma.$queryRaw<QueueRow[]>`
    SELECT
      COUNT(*) FILTER (WHERE status = 'queued' AND ("nextAttemptAt" IS NULL OR "nextAttemptAt" <= ${now}))::int AS queued,
      COUNT(*) FILTER (WHERE status = 'queued' AND "nextAttemptAt" > ${now})::int AS waiting,
      COUNT(*) FILTER (WHERE status = 'running')::int AS running,
      COUNT(*) FILTER (WHERE status = 'done' AND "finishedAt" >= ${since})::int AS done_24h,
      COUNT(*) FILTER (WHERE status = 'failed' AND "finishedAt" >= ${since})::int AS failed_24h
    FROM "EnrichmentRun"
    WHERE (status IN ('queued', 'running') OR "finishedAt" >= ${since}) ${scope}`;
  const r = rows[0];
  return { queued: r?.queued ?? 0, waitingForTomorrow: r?.waiting ?? 0, running: r?.running ?? 0, doneLast24h: r?.done_24h ?? 0, failedLast24h: r?.failed_24h ?? 0 };
}

type RunStats = { runs_done: number; runs_partial: number; runs_failed: number; runs_skipped: number; contacts_checked: number; contacts_with_website: number; emails_auto_filled: number; searches: number; cost_usd: number };
type FieldStats = { emails_found: number; contacts_with_email: number; personal_emails: number; accepted: number; rejected: number; waiting_review: number };

/** Results since a date: runs, websites/emails found, auto-fills and the members' acceptance rate. */
export async function getEnrichmentResults(since: Date) {
  const [runs, fields] = await Promise.all([
    prisma.$queryRaw<RunStats[]>`
      SELECT
        COUNT(*) FILTER (WHERE status = 'done')::int AS runs_done,
        COUNT(*) FILTER (WHERE status = 'done' AND stage = 'partial')::int AS runs_partial,
        COUNT(*) FILTER (WHERE status = 'failed')::int AS runs_failed,
        COUNT(*) FILTER (WHERE status = 'skipped')::int AS runs_skipped,
        COUNT(DISTINCT "contactId") FILTER (WHERE status = 'done')::int AS contacts_checked,
        COUNT(DISTINCT "contactId") FILTER (WHERE status = 'done' AND jsonb_typeof(result->'website') = 'object')::int AS contacts_with_website,
        COUNT(*) FILTER (WHERE status = 'done' AND jsonb_typeof(result->'appliedEmail') = 'object')::int AS emails_auto_filled,
        COALESCE(SUM(searches), 0)::int AS searches,
        COALESCE(SUM("costUsd"), 0)::float AS cost_usd
      FROM "EnrichmentRun" WHERE "finishedAt" >= ${since}`,
    prisma.$queryRaw<FieldStats[]>`
      SELECT
        COUNT(*) FILTER (WHERE field = 'email')::int AS emails_found,
        COUNT(DISTINCT "contactId") FILTER (WHERE field = 'email')::int AS contacts_with_email,
        COUNT(*) FILTER (WHERE field = 'email' AND "emailType" = 'personal')::int AS personal_emails,
        COUNT(*) FILTER (WHERE evidence->'review'->>'decision' = 'accept')::int AS accepted,
        COUNT(*) FILTER (WHERE evidence->'review'->>'decision' = 'reject')::int AS rejected,
        COUNT(*) FILTER (WHERE status = 'review')::int AS waiting_review
      FROM "ContactEnrichmentField" WHERE "createdAt" >= ${since}`,
  ]);
  const r = runs[0];
  const f = fields[0];
  const decided = (f?.accepted ?? 0) + (f?.rejected ?? 0);
  return {
    runsDone: r?.runs_done ?? 0,
    runsPartial: r?.runs_partial ?? 0,
    runsFailed: r?.runs_failed ?? 0,
    runsSkipped: r?.runs_skipped ?? 0,
    contactsChecked: r?.contacts_checked ?? 0,
    contactsWithWebsite: r?.contacts_with_website ?? 0,
    emailsFound: f?.emails_found ?? 0,
    contactsWithEmailFound: f?.contacts_with_email ?? 0,
    personalEmailsFound: f?.personal_emails ?? 0,
    emailsAutoFilled: r?.emails_auto_filled ?? 0,
    suggestionsAccepted: f?.accepted ?? 0,
    suggestionsRejected: f?.rejected ?? 0,
    waitingForReview: f?.waiting_review ?? 0,
    acceptanceRatePct: decided ? Math.round(((f?.accepted ?? 0) / decided) * 1000) / 10 : null,
    searches: r?.searches ?? 0,
    costUsd: Math.round((r?.cost_usd ?? 0) * 10000) / 10000,
  };
}
