export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';
import {
  deliverToContact,
  identityFor,
  isEmailSandbox,
  publicBaseUrl,
  remainingFor,
  sendTestToMe,
  decideFormat,
  newTrackingToken,
  type ContactRow,
} from '@/lib/outreach/send';
import { renderOutreachEmail, lintEmail } from '@/lib/outreach/render';
import { SKIP_LABELS, timeZoneForZip, nextSendWindow, SUBJECT_MAX, BODY_MAX_CHARS, type SkipReason } from '@/lib/outreach/rules';
import { getPlanLimits } from '@/lib/plan-limits';
import { listSequencesFor, parseSteps } from '@/lib/outreach/sequences';
import { gapProblem } from '@/lib/inbox-draft';

const CONTACT_SELECT = { id: true, name: true, email: true, practiceName: true, practiceType: true, specialty: true, city: true, zipCode: true, stage: true, isSample: true, phone: true, website: true, address: true, state: true } as const;

/**
 * POST /api/outreach/emails/send
 * {
 *   contactIds: string[], subject, body, format?, layout?,
 *   mode?: 'now' | 'schedule' | 'sequence' | 'test',
 *   scheduleFor?: ISO, respectWindow?: boolean, sequenceId?: string,
 *   requestId?: string, overrideRecent?: boolean
 * }
 * → { sent[], skipped[], failed[], scheduled[], enrolled[], sandbox, remaining, downgraded }
 * Every outcome is explicit; nothing is silently upgraded or dropped.
 */
export async function POST(req: NextRequest) {
  const { user, response } = await requireSender();
  if (!user) return response;
  const b = await req.json().catch(() => ({}));

  const subject = typeof b.subject === 'string' ? b.subject.trim() : '';
  const body = typeof b.body === 'string' ? b.body.trim() : '';
  const mode: string = typeof b.mode === 'string' ? b.mode : 'now';
  if (mode === 'sequence') {
    return NextResponse.json(
      { code: 'review_required', error: 'Starting a sequence from here is temporarily turned off until each email can be reviewed first.' },
      { status: 410 },
    );
  }
  const contactIds: string[] = Array.isArray(b.contactIds) ? b.contactIds.filter((x: unknown) => typeof x === 'string').slice(0, 100) : [];
  const requestId = typeof b.requestId === 'string' ? b.requestId.slice(0, 80) : null;
  let overrideRecent = Boolean(b.overrideRecent);

  // Inbox reply: answer a stored doctor reply. Goes to the address they wrote from; the "recently emailed"
  // rule does not apply (they just wrote to us). Opt-outs stay blocked by the suppression check.
  const inReplyToReplyId = typeof b.inReplyToReplyId === 'string' ? b.inReplyToReplyId : null;
  const answering = inReplyToReplyId
    ? await prisma.outreachReply.findFirst({ where: { id: inReplyToReplyId, userId: user.id }, select: { id: true, contactId: true, fromEmail: true } })
    : null;
  if (inReplyToReplyId && !answering) return NextResponse.json({ error: 'That reply is no longer in your Inbox.' }, { status: 404 });
  if (answering) {
    if (!answering.contactId) return NextResponse.json({ error: 'Link this message to a contact before replying.' }, { status: 400 });
    if (mode !== 'now' && mode !== 'test') return NextResponse.json({ error: 'Replies are sent right away.' }, { status: 400 });
    overrideRecent = true;
  }

  if (!subject || !body) return NextResponse.json({ error: 'Subject and message are required.' }, { status: 400 });
  const gap = gapProblem(`${subject}\n${body}`);
  if (gap) return NextResponse.json({ error: gap }, { status: 422 });
  if (subject.length > SUBJECT_MAX || body.length > BODY_MAX_CHARS) return NextResponse.json({ error: 'Subject or message is too long.' }, { status: 400 });

  const baseUrl = publicBaseUrl(req);
  const identity = identityFor(user, baseUrl);

  // ---- Test send: to me only -------------------------------------------
  if (mode === 'test') {
    const contact = contactIds[0] ? await prisma.referralContact.findFirst({ where: { id: contactIds[0], userId: user.id }, select: CONTACT_SELECT }) : null;
    const r = await sendTestToMe({ user, identity, contact, subject, body, requestedFormat: b.format, requestedLayout: b.layout, baseUrl });
    if (!r.ok) return NextResponse.json({ error: r.error || 'Test send failed.' }, { status: 502 });
    return NextResponse.json({ ok: true, to: user.email, format: r.decision.format, downgraded: r.decision.downgraded, reason: r.decision.reason ?? null });
  }

  if (!contactIds.length) return NextResponse.json({ error: 'Choose at least one recipient.' }, { status: 400 });

  const contacts = await prisma.referralContact.findMany({ where: { id: { in: contactIds }, userId: user.id }, select: CONTACT_SELECT });
  const byId = new Map(contacts.map((c) => [c.id, c]));
  const ordered: ContactRow[] = contactIds.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => Boolean(c));

  // Compliance is checked once on the template (merge fields checked per contact later).
  const templateLint = lintEmail({ subject, body, postalAddress: identity.postalAddress });
  if (templateLint.errors.length) return NextResponse.json({ error: templateLint.errors.join(' '), lint: templateLint }, { status: 422 });

  const sandbox = await isEmailSandbox();
  const decision = decideFormat(user, b.format, b.layout);
  let remaining = await remainingFor(user);

  const sent: Array<{ contactId: string; emailId: string; status: string; sandboxTarget?: string }> = [];
  const skipped: Array<{ contactId: string; reason: SkipReason; label: string; detail?: string }> = [];
  const failed: Array<{ contactId: string; error: string }> = [];
  const scheduled: Array<{ contactId: string; emailId: string; scheduledFor: string }> = [];
  const enrolled: Array<{ contactId: string; runId: string; nextSendAt: string | null }> = [];

  // ---- Enroll in a sequence ---------------------------------------------
  if (mode === 'sequence') {
    const sequences = await listSequencesFor(user.id);
    const seq = sequences.find((s) => s.id === b.sequenceId) ?? sequences[0];
    const steps = parseSteps(seq.steps).filter((s) => s.enabled);
    if (!steps.length) return NextResponse.json({ error: 'That sequence has no enabled steps.' }, { status: 400 });
    const limits = getPlanLimits(user.plan);
    const activeRuns = await prisma.followUpSequenceRun.count({ where: { userId: user.id, status: 'active' } });
    let slots = limits.activeSequenceEnrollments === -1 ? Number.MAX_SAFE_INTEGER : Math.max(0, limits.activeSequenceEnrollments - activeRuns);
    const now = new Date();
    for (const c of ordered) {
      if (slots <= 0) { skipped.push({ contactId: c.id, reason: 'daily_cap', label: `Active-sequence limit for your plan reached (${limits.activeSequenceEnrollments}).` }); continue; }
      const already = await prisma.followUpSequenceRun.findFirst({ where: { contactId: c.id, status: { in: ['active', 'paused'] } }, select: { id: true } });
      if (already) { skipped.push({ contactId: c.id, reason: 'duplicate', label: 'Already enrolled in a sequence.' }); continue; }
      // Step 0 is the introduction — uses the composer's subject/body for this send, later steps use the sequence copy.
      const first = steps[0];
      const firstAt = first.dayOffset === 0 ? now : nextSendWindow(new Date(now.getTime() + first.dayOffset * 86_400_000), timeZoneForZip(c.zipCode), user.outreachPreference?.sendWindowStart ?? 8, user.outreachPreference?.sendWindowEnd ?? 17);
      const run = await prisma.followUpSequenceRun.create({
        data: {
          userId: user.id,
          contactId: c.id,
          sequenceId: seq.id,
          sequenceName: seq.name,
          currentStep: 0,
          totalSteps: steps.length,
          status: 'active',
          nextSendAt: firstAt,
          stepHistory: [{ composerSubject: subject, composerBody: body, format: decision.requested, layout: decision.layout }],
        },
      });
      slots--;
      await prisma.referralContact.update({ where: { id: c.id }, data: { enrolledSequenceId: seq.id, currentStepIndex: 0, nextFollowUpAt: firstAt } });
      await prisma.contactActivity.create({ data: { contactId: c.id, type: 'sequence_enrolled', description: `Enrolled in “${seq.name}” (${steps.length} steps)`, metadata: { runId: run.id, sequenceId: seq.id } } });

      if (first.dayOffset === 0) {
        const outcome = await deliverToContact({ user, identity, contact: c, subject, body, requestedFormat: b.format, requestedLayout: b.layout, baseUrl, sandbox, requestId, sequenceRunId: run.id, stepIndex: 0, overrideRecent, remaining });
        if (outcome.kind === 'sent') {
          remaining--;
          sent.push({ contactId: c.id, emailId: outcome.emailId, status: outcome.status, sandboxTarget: outcome.sandboxTarget });
          const second = steps[1];
          const nextAt = second ? nextSendWindow(new Date(now.getTime() + second.dayOffset * 86_400_000), timeZoneForZip(c.zipCode), user.outreachPreference?.sendWindowStart ?? 8, user.outreachPreference?.sendWindowEnd ?? 17) : null;
          const progress = { currentStep: 1, lastSentAt: new Date(), lastEmailId: outcome.emailId };
          // The member can press Stop or Pause in another tab while the first email goes out. Their choice stays.
          const moved = await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: 'active' }, data: { ...progress, nextSendAt: nextAt, status: second ? 'active' : 'completed', completedAt: second ? null : new Date() } });
          const paused = moved.count ? { count: 0 } : await prisma.followUpSequenceRun.updateMany({ where: { id: run.id, status: 'paused' }, data: { ...progress, nextSendAt: nextAt } });
          if (moved.count || paused.count) {
            await prisma.referralContact.update({ where: { id: c.id }, data: { currentStepIndex: 1, nextFollowUpAt: nextAt } });
            enrolled.push({ contactId: c.id, runId: run.id, nextSendAt: nextAt?.toISOString() ?? null });
          } else await prisma.followUpSequenceRun.updateMany({ where: { id: run.id }, data: progress });
        } else if (outcome.kind === 'skipped' && outcome.reason === 'daily_cap') {
          // Keep the run; the runner sends step 0 tomorrow.
          const tomorrow = nextSendWindow(new Date(now.getTime() + 86_400_000), timeZoneForZip(c.zipCode));
          await prisma.followUpSequenceRun.update({ where: { id: run.id }, data: { nextSendAt: tomorrow } });
          skipped.push({ contactId: c.id, reason: 'daily_cap', label: 'Daily limit reached — the introduction will go out tomorrow morning.' });
          enrolled.push({ contactId: c.id, runId: run.id, nextSendAt: tomorrow.toISOString() });
        } else if (outcome.kind === 'skipped' && outcome.reason === 'stopped') {
          // Stopped or paused before the first email left. The run already says so; do not overwrite it.
          skipped.push({ contactId: c.id, reason: 'stopped', label: SKIP_LABELS.stopped });
        } else if (outcome.kind === 'skipped') {
          await prisma.followUpSequenceRun.update({ where: { id: run.id }, data: { status: 'stopped', stoppedReason: outcome.reason, nextSendAt: null } });
          await prisma.referralContact.update({ where: { id: c.id }, data: { enrolledSequenceId: null, nextFollowUpAt: null } });
          skipped.push({ contactId: c.id, reason: outcome.reason, label: SKIP_LABELS[outcome.reason], detail: outcome.detail });
        } else {
          failed.push({ contactId: c.id, error: outcome.error });
          enrolled.push({ contactId: c.id, runId: run.id, nextSendAt: firstAt.toISOString() });
        }
      } else {
        enrolled.push({ contactId: c.id, runId: run.id, nextSendAt: firstAt.toISOString() });
      }
    }
    return NextResponse.json({ sent, skipped, failed, scheduled, enrolled, sandbox, remaining, downgraded: decision.downgraded, downgradeReason: decision.reason ?? null, sequence: { id: seq.id, name: seq.name, steps: steps.length } });
  }

  // ---- Schedule for later -------------------------------------------------
  if (mode === 'schedule') {
    const when = b.scheduleFor ? new Date(b.scheduleFor) : null;
    if (!when || Number.isNaN(when.getTime()) || when.getTime() < Date.now() - 60_000) return NextResponse.json({ error: 'Pick a future date and time.' }, { status: 400 });
    if (when.getTime() > Date.now() + 60 * 86_400_000) return NextResponse.json({ error: 'Schedule within the next sixty days.' }, { status: 400 });
    for (const c of ordered) {
      const at = b.respectWindow === false ? when : nextSendWindow(when, timeZoneForZip(c.zipCode), user.outreachPreference?.sendWindowStart ?? 8, user.outreachPreference?.sendWindowEnd ?? 17);
      // Merge-field check now so the member learns about gaps before the send time.
      const r = renderOutreachEmail({ identity, contact: c, subject, body, format: decision.format, layout: decision.layout, baseUrl, includeTracking: false });
      if (r.unresolved.length) { skipped.push({ contactId: c.id, reason: 'merge_fields', label: SKIP_LABELS.merge_fields, detail: r.unresolved.join(', ') }); continue; }
      if (!c.email) { skipped.push({ contactId: c.id, reason: 'missing_email', label: SKIP_LABELS.missing_email }); continue; }
      const row = await prisma.outreachEmail.create({
        data: {
          userId: user.id,
          contactId: c.id,
          format: decision.format,
          layout: decision.format === 'branded' ? decision.layout : null,
          requestedFormat: decision.requested,
          downgradeReason: decision.downgraded ? decision.reason : null,
          subject, // raw template; rendered at send time by the runner
          bodyText: body,
          recipientEmail: c.email.toLowerCase(),
          status: 'scheduled',
          scheduledFor: at,
          trackingToken: newTrackingToken(),
          requestId,
        },
      });
      scheduled.push({ contactId: c.id, emailId: row.id, scheduledFor: at.toISOString() });
    }
    return NextResponse.json({ sent, skipped, failed, scheduled, enrolled, sandbox, remaining, downgraded: decision.downgraded, downgradeReason: decision.reason ?? null });
  }

  // ---- Send now -------------------------------------------------------------
  const targets = answering ? ordered.filter((c) => c.id === answering.contactId).map((c) => ({ ...c, email: answering.fromEmail || c.email })) : ordered;
  if (answering && !targets.length) return NextResponse.json({ error: 'That reply belongs to a different contact.' }, { status: 400 });
  for (const c of targets) {
    const outcome = await deliverToContact({ user, identity, contact: c, subject, body, requestedFormat: b.format, requestedLayout: b.layout, baseUrl, sandbox, requestId, overrideRecent, remaining, inReplyToReplyId: answering?.id ?? null });
    if (outcome.kind === 'sent') {
      remaining--;
      sent.push({ contactId: c.id, emailId: outcome.emailId, status: outcome.status, sandboxTarget: outcome.sandboxTarget });
      if (answering) await prisma.outreachReply.update({ where: { id: answering.id }, data: { repliedBackAt: new Date(), readAt: new Date() } });
    }
    else if (outcome.kind === 'skipped') skipped.push({ contactId: c.id, reason: outcome.reason, label: SKIP_LABELS[outcome.reason], detail: outcome.detail });
    else failed.push({ contactId: c.id, error: outcome.error });
  }
  return NextResponse.json({ sent, skipped, failed, scheduled, enrolled, sandbox, remaining, downgraded: decision.downgraded, downgradeReason: decision.reason ?? null });
}
