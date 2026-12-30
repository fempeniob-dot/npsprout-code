/**
 * GET|POST /api/jobs/outreach-sequence-run
 * Sends what is due: (a) scheduled single emails, (b) the next step of active
 * follow-up sequences. Applies the same eligibility, daily-cap, format and
 * compliance rules as the composer via deliverToContact.
 *
 * Auth: x-jobs-secret (lib/jobs/auth). `?dryRun=1` reports what would happen.
 * Whether the production scheduler calls this cannot be confirmed from the code.
 *
 * The list of due work is read once, so a member can press Stop, Pause or Cancel while it is being
 * worked through. deliverToContact checks again right before each send, and no write here may turn a
 * stopped or paused sequence back on.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { deliverToContact, identityFor, isSequenceSandbox, loadSender, publicBaseUrl, remainingFor, stopActiveRuns, type ContactRow, type SenderUser } from '@/lib/outreach/send';
import { parseSteps, type SequenceStep } from '@/lib/outreach/sequences';
import { nextSendWindow, normalizeEmail, timeZoneForZip, SKIP_LABELS } from '@/lib/outreach/rules';
import { approvedOf, followupTestMode, nextFollowupAt } from '@/lib/outreach/followups';
import { resolveMergeFields, buildMergeContext } from '@/lib/outreach/render';
import { autoAssignOpenRequests } from '@/lib/listings/auto-assign';

const CONTACT_SELECT = { id: true, name: true, email: true, practiceName: true, practiceType: true, specialty: true, city: true, zipCode: true, stage: true, isSample: true, repliedAt: true, phone: true, website: true, address: true, state: true } as const;
const LIVE_STAGES = ['to_contact', 'contacted'];

const LIVE = ['active', 'paused'];

type Report = { kind: string; id: string; contactId: string; result: string; detail?: string };

async function run(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dryRun') === '1';
  const limit = Math.min(Number(url.searchParams.get('limit') || 100), 300);
  const now = new Date();
  const baseUrl = publicBaseUrl(req);
  // Separate feature with its own logic: this scheduled job uses its own sandbox
  // gate and is NOT controlled by the interactive Mailgun outreach switch.
  const sandbox = await isSequenceSandbox();
  const report: Report[] = [];
  const senders = new Map<string, { user: SenderUser; remaining: number }>();

  async function sender(userId: string) {
    let s = senders.get(userId);
    if (!s) {
      const user = await loadSender({ id: userId });
      if (!user) return null;
      s = { user, remaining: await remainingFor(user) };
      senders.set(userId, s);
    }
    return s;
  }

  // ---- (a) Scheduled single emails --------------------------------------------
  const due = await prisma.outreachEmail.findMany({
    where: { status: 'scheduled', scheduledFor: { lte: now } },
    orderBy: { scheduledFor: 'asc' },
    take: limit,
  });
  for (const row of due) {
    if (!row.contactId) {
      if (!dryRun) await prisma.outreachEmail.update({ where: { id: row.id }, data: { status: 'skipped', skipReason: 'missing_email' } });
      report.push({ kind: 'scheduled', id: row.id, contactId: '', result: 'skipped', detail: 'contact removed' });
      continue;
    }
    const s = await sender(row.userId);
    const contact = await prisma.referralContact.findUnique({ where: { id: row.contactId }, select: CONTACT_SELECT });
    if (!s || !contact) {
      if (!dryRun) await prisma.outreachEmail.update({ where: { id: row.id }, data: { status: 'skipped', skipReason: 'missing_email' } });
      report.push({ kind: 'scheduled', id: row.id, contactId: row.contactId, result: 'skipped', detail: 'sender or contact missing' });
      continue;
    }
    if (dryRun) { report.push({ kind: 'scheduled', id: row.id, contactId: contact.id, result: 'would_send' }); continue; }
    const outcome = await deliverToContact({
      user: s.user, identity: identityFor(s.user, baseUrl), contact, subject: row.subject, body: row.bodyText,
      requestedFormat: row.requestedFormat, requestedLayout: row.layout, baseUrl, sandbox, requestId: row.requestId, remaining: s.remaining, reuseEmailId: row.id,
    });
    if (outcome.kind === 'sent') { s.remaining--; report.push({ kind: 'scheduled', id: row.id, contactId: contact.id, result: outcome.status }); }
    else if (outcome.kind === 'skipped') {
      if (outcome.reason === 'daily_cap') {
        const next = nextSendWindow(new Date(now.getTime() + 86_400_000), timeZoneForZip(contact.zipCode), s.user.outreachPreference?.sendWindowStart ?? 8, s.user.outreachPreference?.sendWindowEnd ?? 17);
        await prisma.outreachEmail.updateMany({ where: { id: row.id, status: 'scheduled' }, data: { scheduledFor: next } });
        report.push({ kind: 'scheduled', id: row.id, contactId: contact.id, result: 'deferred', detail: next.toISOString() });
      } else if (outcome.reason === 'stopped') {
        report.push({ kind: 'scheduled', id: row.id, contactId: contact.id, result: 'not_sent', detail: SKIP_LABELS.stopped });
      } else {
        await prisma.outreachEmail.updateMany({ where: { id: row.id, status: 'scheduled' }, data: { status: 'skipped', skipReason: outcome.reason } });
        report.push({ kind: 'scheduled', id: row.id, contactId: contact.id, result: 'skipped', detail: outcome.detail || SKIP_LABELS[outcome.reason] });
      }
    } else report.push({ kind: 'scheduled', id: row.id, contactId: contact.id, result: 'failed', detail: outcome.error });
  }

  // ---- (b) Sequence steps ------------------------------------------------------
  const runs = await prisma.followUpSequenceRun.findMany({
    where: { status: 'active', nextSendAt: { lte: now } },
    orderBy: { nextSendAt: 'asc' },
    take: limit,
  });
  const seqCache = new Map<string, SequenceStep[]>();
  for (const r of runs) {
    const contact = await prisma.referralContact.findUnique({ where: { id: r.contactId }, select: CONTACT_SELECT });
    if (!contact) {
      if (!dryRun) await prisma.followUpSequenceRun.update({ where: { id: r.id }, data: { status: 'stopped', stoppedReason: 'contact_removed', nextSendAt: null } });
      report.push({ kind: 'sequence', id: r.id, contactId: r.contactId, result: 'stopped', detail: 'contact removed' });
      continue;
    }
    // Emails the member approved for this one contact: the saved text is sent, not the current sequence.
    const approved = approvedOf(r.stepHistory);
    // Auto-stop (§7.4): reply recorded or the contact moved past the outreach stages. For approved emails only what
    // happened after the approval counts, because the member may write to someone who replied long ago.
    const replied = approved ? Boolean(contact.repliedAt && contact.repliedAt >= r.createdAt) : Boolean(contact.repliedAt);
    if (replied || (!LIVE_STAGES.includes(contact.stage) && contact.stage !== approved?.stage)) {
      const reason = replied ? 'replied' : 'stage_moved';
      if (!dryRun) await stopActiveRuns(contact.id, reason);
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'stopped', detail: reason });
      continue;
    }
    let steps = approved?.steps ?? seqCache.get(r.sequenceId);
    if (!steps) {
      const seq = await prisma.outreachSequence.findUnique({ where: { id: r.sequenceId } });
      steps = seq ? parseSteps(seq.steps).filter((st) => st.enabled) : [];
      seqCache.set(r.sequenceId, steps);
    }
    const step = steps[r.currentStep];
    if (!step) {
      if (!dryRun) await prisma.followUpSequenceRun.updateMany({ where: { id: r.id, status: 'active' }, data: { status: 'completed', completedAt: now, nextSendAt: null } });
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'completed' });
      continue;
    }
    const s = await sender(r.userId);
    if (!s) {
      if (!dryRun) await prisma.followUpSequenceRun.update({ where: { id: r.id }, data: { status: 'stopped', stoppedReason: 'sender_missing', nextSendAt: null } });
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'stopped', detail: 'sender missing' });
      continue;
    }
    const pref = s.user.outreachPreference;
    const tz = timeZoneForZip(contact.zipCode);
    const history = Array.isArray(r.stepHistory) ? (r.stepHistory as Array<Record<string, unknown>>) : [];
    const composer = history[0] && typeof history[0].composerSubject === 'string' ? history[0] : null;
    const nextStep = steps[r.currentStep + 1];
    const nextAt = nextStep && approved ? nextFollowupAt({ startedAt: r.createdAt, lastAt: now, last: step, next: nextStep, zip: contact.zipCode, hours: pref }) : nextStep ? nextSendWindow(new Date(r.createdAt.getTime() + nextStep.dayOffset * 86_400_000), tz, pref?.sendWindowStart ?? 8, pref?.sendWindowEnd ?? 17) : null;
    const advance = async (extra: Record<string, unknown>) => {
      const progress = {
        currentStep: r.currentStep + 1,
        stepHistory: [...history, { stepIndex: r.currentStep, at: now.toISOString(), ...extra }] as unknown as object[],
        ...(extra.emailId ? { lastSentAt: now, lastEmailId: String(extra.emailId) } : {}),
      };
      const nextSendAt = nextStep ? (nextAt && nextAt > now ? nextAt : nextSendWindow(now, tz, pref?.sendWindowStart ?? 8, pref?.sendWindowEnd ?? 17)) : null;
      const moved = await prisma.followUpSequenceRun.updateMany({
        where: { id: r.id, status: 'active' },
        data: { ...progress, nextSendAt, status: nextStep ? 'active' : 'completed', completedAt: nextStep ? null : now },
      });
      if (!moved.count) {
        // Stopped or paused while this step was going out: record the step, and leave the member's choice alone.
        const paused = await prisma.followUpSequenceRun.updateMany({ where: { id: r.id, status: 'paused' }, data: { ...progress, nextSendAt } });
        if (!paused.count) {
          await prisma.followUpSequenceRun.updateMany({ where: { id: r.id, status: { notIn: LIVE } }, data: progress });
          return;
        }
      }
      await prisma.referralContact.update({ where: { id: contact.id }, data: { currentStepIndex: r.currentStep + 1, nextFollowUpAt: nextStep ? nextAt : null, ...(nextStep ? {} : { enrolledSequenceId: null }) } }).catch(() => undefined);
    };

    if (!dryRun) {
      const latest = await prisma.followUpSequenceRun.findUnique({ where: { id: r.id }, select: { status: true, currentStep: true } });
      if (latest?.status !== 'active' || latest.currentStep !== r.currentStep) {
        report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'not_sent', detail: latest?.status === 'active' ? 'already handled by another run of this job' : `sequence is ${latest?.status || 'gone'}` });
        continue;
      }
    }

    if (step.channel === 'handwritten') {
      // Never auto-mails a card: leaves a task for the member instead.
      if (!dryRun) {
        await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'sequence_handwritten_due', description: `Handwritten follow-up due: ${step.name}`, metadata: { runId: r.id, stepIndex: r.currentStep } } });
        await advance({ channel: 'handwritten', result: 'task_created' });
      }
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'handwritten_task' });
      continue;
    }

    const subject = r.currentStep === 0 && composer ? String(composer.composerSubject) : step.subject;
    const body = r.currentStep === 0 && composer ? String(composer.composerBody) : step.body;
    const requestedFormat = step.format ?? (composer && typeof composer.format === 'string' ? composer.format : null);
    const requestedLayout = composer && typeof composer.layout === 'string' ? composer.layout : null;

    if (dryRun) {
      const ctx = buildMergeContext(contact, identityFor(s.user, baseUrl));
      const { unresolved } = resolveMergeFields(`${subject}\n${body}`, ctx);
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: unresolved.length ? 'would_skip_merge_fields' : 'would_send', detail: `step ${r.currentStep + 1}/${steps.length}` });
      continue;
    }
    const pauseRun = async (reason: string, why: string) => {
      const paused = await prisma.followUpSequenceRun.updateMany({ where: { id: r.id, status: 'active' }, data: { status: 'paused', pausedAt: now, pausedReason: reason } });
      if (paused.count) await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'sequence_paused', description: `"${r.sequenceName}" paused. ${why}`, metadata: { reason, runId: r.id } } });
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'paused', detail: why });
    };
    if (approved && (!contact.email || normalizeEmail(contact.email) !== approved.email)) {
      await pauseRun('email_changed', 'The email address changed after you approved these emails.');
      continue;
    }
    const contactRow: ContactRow = contact;
    const test = sandbox || (approved ? await followupTestMode(approved) : false);
    const outcome = await deliverToContact({
      user: s.user, identity: identityFor(s.user, baseUrl), contact: contactRow, subject, body, requestedFormat, requestedLayout, baseUrl, sandbox: test, requireAppReply: Boolean(approved),
      requestId: `seq:${r.id}:${r.currentStep}`, sequenceRunId: r.id, stepIndex: r.currentStep, remaining: s.remaining, overrideRecent: true,
    });
    if (outcome.kind === 'sent') {
      s.remaining--;
      await advance({ channel: 'email', emailId: outcome.emailId, format: outcome.format, status: outcome.status, ...(test ? { test: true } : {}) });
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: outcome.status, detail: `step ${r.currentStep + 1}/${steps.length}` });
    } else if (outcome.kind === 'skipped' && outcome.reason === 'daily_cap') {
      const retry = nextSendWindow(new Date(now.getTime() + 86_400_000), tz, pref?.sendWindowStart ?? 8, pref?.sendWindowEnd ?? 17);
      await prisma.followUpSequenceRun.updateMany({ where: { id: r.id, status: { in: LIVE } }, data: { nextSendAt: retry } });
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'deferred', detail: retry.toISOString() });
    } else if (outcome.kind === 'skipped' && outcome.reason === 'duplicate') {
      await advance({ channel: 'email', result: 'duplicate', emailId: outcome.emailId });
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'already_sent' });
    } else if (outcome.kind === 'skipped' && outcome.reason === 'stopped') {
      // Nothing was sent and the run already holds what the member chose, so there is nothing to write.
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'not_sent', detail: SKIP_LABELS.stopped });
    } else if (outcome.kind === 'skipped' && (outcome.reason === 'no_address' || outcome.reason === 'no_reply_address')) {
      // The member can fix this, so pause instead of ending the sequence. Resume sends the pending step.
      await pauseRun(outcome.reason, SKIP_LABELS[outcome.reason]);
    } else if (outcome.kind === 'skipped') {
      await prisma.followUpSequenceRun.updateMany({ where: { id: r.id, status: { in: LIVE } }, data: { status: 'stopped', stoppedReason: outcome.reason, nextSendAt: null, stepHistory: [...history, { stepIndex: r.currentStep, at: now.toISOString(), result: 'skipped', reason: outcome.reason }] as unknown as object[] } });
      await prisma.referralContact.update({ where: { id: contact.id }, data: { enrolledSequenceId: null, nextFollowUpAt: null } }).catch(() => undefined);
      await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'sequence_stopped', description: `Follow-up sequence stopped (${SKIP_LABELS[outcome.reason]})`, metadata: { reason: outcome.reason, runId: r.id } } });
      report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'stopped', detail: outcome.detail || SKIP_LABELS[outcome.reason] });
    } else {
      // Transient failure: retry in an hour, up to three times via stepHistory count.
      const failures = history.filter((h) => h.result === 'failed' && h.stepIndex === r.currentStep).length;
      if (failures >= 2) {
        await prisma.followUpSequenceRun.updateMany({ where: { id: r.id, status: { in: LIVE } }, data: { status: 'stopped', stoppedReason: 'send_failed', nextSendAt: null } });
        report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'stopped', detail: outcome.error });
      } else {
        await prisma.followUpSequenceRun.updateMany({ where: { id: r.id, status: { in: LIVE } }, data: { nextSendAt: new Date(now.getTime() + 3_600_000), stepHistory: [...history, { stepIndex: r.currentStep, at: now.toISOString(), result: 'failed', error: outcome.error }] as unknown as object[] } });
        report.push({ kind: 'sequence', id: r.id, contactId: contact.id, result: 'retry_later', detail: outcome.error });
      }
    }
  }

  // Piggyback: this job runs hourly, so directory-listing requests nobody picked up still get delegated to a
  // rep after the grace window even when no admin or rep has the app open (same rules as the in-app sweep).
  let autoAssigned = 0;
  if (!dryRun) {
    try { autoAssigned = await autoAssignOpenRequests(); } catch (e) { console.error('[jobs/outreach-sequence-run] auto-assign failed', e); }
  }

  const summary = report.reduce<Record<string, number>>((acc, r) => { acc[r.result] = (acc[r.result] ?? 0) + 1; return acc; }, {});
  return NextResponse.json({ ok: true, dryRun, sandbox, dueScheduled: due.length, dueRuns: runs.length, autoAssigned, summary, report });
}

export async function GET(req: Request) { return run(req); }
export async function POST(req: Request) { return run(req); }
