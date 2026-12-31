export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { appendExecutionEvent } from '@/lib/ai-team/execution-ledger';
import { executionRefs } from '@/lib/ai-team/execution-context';
import { deliverToContact, identityFor, isEmailSandbox, loadSender, publicBaseUrl, remainingFor, UNCLEAR_SEND } from '@/lib/outreach/send';
import { FIXABLE, startFollowups, type StartProgress } from '@/lib/outreach/followups';
import { SKIP_LABELS, isValidEmail, normalizeEmail } from '@/lib/outreach/rules';
import { getNpMessage } from '@/lib/np-inbox/mailbox';
import { sendNpReply } from '@/lib/np-inbox/reply';
import { enqueueEnrichment, processQueue } from '@/lib/enrichment/queue';
import { getEnrichmentSettings } from '@/lib/enrichment/config';
import { parseSteps, validateSteps } from '@/lib/outreach/sequences';
import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { redact } from '@/lib/browser-vision/policy';
import { publicChange, storedChanges, type DirectChange } from '@/lib/ai-team/direct-changes';

const CONTACT_SELECT = {
  id: true, name: true, email: true, practiceName: true, practiceType: true, specialty: true,
  city: true, zipCode: true, stage: true, isSample: true, phone: true, website: true, address: true, state: true,
} as const;

/** What the first press on a set of follow-ups led to. Saved with the message, so a second press gets the same answer. */
type FollowupResult = { ok: boolean; code?: string; summary: string } & StartProgress;
const WAIT_MS = 500, WAIT_TURNS = 20;

const refuse = (status: number, code: string, error: string, more: object = {}) => NextResponse.json({ code, error, ...more }, { status });

/** 409 stale or busy, 429 limits, 404 missing, 422 everything the member or partner has to change first. */
function followupStatus(code: string | undefined): number {
  if (!code) return 200;
  if (['send_uncertain', 'review_changed', 'email_changed', 'already_running', 'stopped'].includes(code)) return 409;
  if (['plan_limit', 'daily_cap', 'monthly_cap'].includes(code)) return 429;
  return code === 'no_contact' ? 404 : 422;
}
const followupAnswer = (status: string, result: FollowupResult, runId?: string) =>
  NextResponse.json({ ...result, status, ...(result.ok ? {} : { error: result.summary }), ...(runId ? { runId } : {}) }, { status: result.ok ? 200 : followupStatus(result.code ?? 'failed') });

/**
 * A press on follow-ups that were already pressed: a double click, a second tab or a retry after a lost answer.
 * It waits for the first press to finish and returns that result. Nothing is started or sent here.
 */
async function firstResult(userId: string, messageId: string): Promise<NextResponse> {
  let runId: string | undefined;
  for (let turn = 0; turn <= WAIT_TURNS; turn++) {
    const row = await prisma.copilotMessage.findFirst({ where: { id: messageId, conversation: { userId } }, select: { meta: true } });
    const pending = (row?.meta as Record<string, any> | null)?.pendingAction;
    if (!pending) return refuse(404, 'not_found', 'These emails were not found.');
    if (pending.result) return followupAnswer(pending.status, pending.result, pending.runId);
    if (pending.status === 'pending') return refuse(409, 'review_changed', 'These emails just changed. Read and approve them again.', { status: 'pending' });
    if (pending.status !== 'executing') return refuse(409, 'already_handled', 'These emails can no longer be approved.', { status: pending.status, ...(pending.runId ? { runId: pending.runId } : {}) });
    runId = pending.runId;
    if (turn < WAIT_TURNS) await new Promise((done) => setTimeout(done, WAIT_MS));
  }
  return refuse(409, 'busy', 'The first email is still being sent. Check again in a moment.', { status: 'executing', ...(runId ? { runId } : {}) });
}

/** Only the member, signed in on this site, may decide about follow-ups. A browser always names the page a POST comes from. */
function notTheMember(req: NextRequest, session: unknown): boolean {
  const user = (session as { user?: { impersonation?: unknown; previewActor?: unknown } } | null)?.user;
  if (user?.impersonation || user?.previewActor || freeUserPreviewActive(session) || req.headers.get('authorization')) return true;
  const site = req.headers.get('sec-fetch-site'), origin = req.headers.get('origin');
  if (site && site !== 'same-origin') return true;
  if (!origin) return false;
  const own = req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host;
  try { return new URL(origin).host !== own; } catch { return true; }
}

/**
 * POST /api/ai-team/actions/confirm
 * Atomic single-use confirmation endpoint for consequential AI-agent actions:
 *   - np_send_outreach  (real deliverToContact: suppression + daily cap + sandbox + tracking)
 *   - np_start_followups (several emails to one person: sends the first, plans the rest; REOPEN shows them again after "Not now")
 *   - np_reply_inbox    (real sendNpReply + marks npRepliedAt)
 *   - np_publish_website (publishes the explicitly approved visual-builder revision)
 *   - np_change_website  (a draft change asked for right after reading words someone else wrote)
 *   - np_update_practice_info (a new booking link or website address)
 *
 * Uses compare-and-set updateMany (`meta.pendingAction.status === 'pending' -> 'executing'`)
 * so double-clicks can never double-send emails.
 * For follow-ups a second APPROVE returns the first result, and the message is tied to its one run before anything is sent.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return refuse(401, 'signed_out', 'Unauthorized');

  const body = (await req.json().catch(() => ({}))) as { messageId?: string; decision?: 'APPROVE' | 'CANCEL' | 'REOPEN' };
  const messageId = typeof body.messageId === 'string' ? body.messageId : '';
  const decision = body.decision;
  if (!messageId || (decision !== 'APPROVE' && decision !== 'CANCEL' && decision !== 'REOPEN')) {
    return refuse(400, 'bad_request', 'messageId and decision (APPROVE|CANCEL|REOPEN) required.');
  }

  const msg = await prisma.copilotMessage.findFirst({
    where: { id: messageId, conversation: { userId } },
    include: { conversation: { select: { id: true, agentId: true } } },
  });
  if (!msg) return refuse(404, 'not_found', 'Action not found.');

  const meta = (msg.meta as Record<string, any> | null) || {};
  const pending = meta.pendingAction as Record<string, any> | undefined;
  if (!pending || !pending.tool) {
    return refuse(400, 'bad_request', 'No pending action on this message.');
  }
  const followups = pending.tool === 'np_start_followups';
  if (followups && notTheMember(req, session)) return refuse(403, 'member_only', 'Only the member can do this.');
  if (decision === 'REOPEN') {
    // "Not now" keeps the emails, so the member can come back to them. Nothing is sent by this.
    if (!followups || pending.status !== 'cancelled') return refuse(409, 'already_handled', 'These can no longer be opened.', { status: pending.status });
    const back = await prisma.copilotMessage.updateMany({ where: { id: msg.id, meta: { equals: meta } }, data: { meta: { ...meta, pendingAction: { ...pending, status: 'pending' } } } });
    return back.count ? NextResponse.json({ ok: true, status: 'pending', summary: '' }) : refuse(409, 'busy', 'Something changed at the same moment. Try again.');
  }
  if (pending.status !== 'pending') {
    if (followups && decision === 'APPROVE') return firstResult(userId, msg.id);
    return refuse(409, 'already_handled', `Action already ${String(pending.status)}.`, { status: pending.status });
  }

  // Atomic claim so double-clicks cannot execute twice.
  const claimMeta = { ...meta, pendingAction: { ...pending, status: decision === 'CANCEL' ? 'cancelled' : 'executing' } };
  const claim = await prisma.$transaction(async tx => {
    const result = await tx.copilotMessage.updateMany({
      where: { id: msg.id, meta: { equals: meta } }, data: { meta: claimMeta },
    });
    if (result.count) await appendExecutionEvent({
      userId, conversationId: msg.conversation.id, agentId: msg.conversation.agentId,
      ...executionRefs(meta), messageId: msg.id, eventKey: `confirmation:${msg.id}:${pending.id || ''}:${decision}`,
      actor: 'user', tool: 'action_confirmation', outcome: decision === 'CANCEL' ? 'cancelled' : 'approved',
      summary: decision === 'CANCEL' ? 'You cancelled the proposed action' : 'You approved the proposed action',
      params: { actionId: pending.id, actionTool: String(pending.tool) },
    }, tx);
    return result;
  });
  if (!claim.count) {
    if (followups && decision === 'APPROVE') return firstResult(userId, msg.id);
    return refuse(409, 'busy', 'Action is already being processed.');
  }

  if (decision === 'CANCEL') {
    return NextResponse.json({ ok: true, status: 'cancelled', summary: followups ? 'Nothing was sent. The emails are kept.' : 'Thrown away. Nothing was sent or changed.' });
  }

  let ok = false, waits = false, code: string | undefined, runId: string | undefined;
  let summary = '', result: FollowupResult | undefined;
  const payload = (pending.payload || {}) as Record<string, any>;
  const changes: DirectChange[] = [];

  try {
    if (pending.tool === 'np_send_outreach') {
      const sender = await loadSender({ id: userId });
      if (!sender) throw new Error('Sender account not available.');
      let contact = await prisma.referralContact.findFirst({ where: { id: String(payload.contactId || ''), userId }, select: CONTACT_SELECT });
      if (!contact) throw new Error('Referral contact not found.');
      const typed = typeof payload.recipientEmail === 'string' ? payload.recipientEmail.trim() : '';
      if (typed && isValidEmail(typed) && (!contact.email || normalizeEmail(contact.email) !== normalizeEmail(typed))) {
        contact = await prisma.referralContact.update({ where: { id: contact.id }, data: { email: normalizeEmail(typed) }, select: CONTACT_SELECT });
      }
      const baseUrl = publicBaseUrl(req);
      const identity = identityFor(sender, baseUrl);
      const sandbox = await isEmailSandbox();
      const outcome = await deliverToContact({
        user: sender,
        identity,
        contact,
        subject: String(payload.subject || `Referral partnership — ${identity.practiceName || identity.senderName}`),
        body: String(payload.message || ''),
        requestedFormat: null,
        requestedLayout: null,
        baseUrl,
        sandbox,
        requestId: String(pending.id || msg.id),
        remaining: await remainingFor(sender),
      });
      if (outcome.kind === 'sent') {
        ok = true;
        summary = sandbox
          ? `Sent (sandbox mode) to ${outcome.sandboxTarget || contact.email}.`
          : `Outreach email sent to ${contact.name} (${contact.email}).`;
      } else if (outcome.kind === 'skipped') {
        summary = `Skipped: ${SKIP_LABELS[outcome.reason]}${outcome.detail ? ` ${outcome.detail}` : ''}`;
      } else if (outcome.kind === 'uncertain') {
        code = 'send_uncertain';
        summary = outcome.error;
      } else {
        summary = `Failed to send: ${outcome.error || 'mail provider error'}`;
      }
    } else if (pending.tool === 'np_start_followups') {
      const { ownAuthor } = await import('@/lib/ai-team/website-actions');
      await ownAuthor(userId);
      const started = await startFollowups({
        userId, plan: payload.plan, baseUrl: publicBaseUrl(req),
        approval: {
          messageId: msg.id,
          // Works only while the message is exactly as it was claimed above, so one approval has one run.
          link: async (tx, id) => (await tx.copilotMessage.updateMany({ where: { id: msg.id, meta: { equals: claimMeta } }, data: { meta: { ...claimMeta, pendingAction: { ...claimMeta.pendingAction, runId: id } } } })).count === 1,
        },
      });
      ok = started.ok; runId = started.runId;
      summary = started.ok ? started.summary : started.error;
      if (!started.ok) {
        code = started.code;
        // The member can fix these alone and approve the same emails afterwards. With a run, the approval is used.
        waits = !runId && FIXABLE.includes(started.code);
      }
      result = { ok, ...(code ? { code } : {}), summary, ...(started.nextSendAt ? { nextSendAt: started.nextSendAt } : {}), ...(started.counts ? { counts: started.counts } : {}) };
    } else if (pending.tool === 'np_reply_inbox') {
      const targetMsg = await getNpMessage(userId, String(payload.messageId || ''));
      if (!targetMsg?.fromEmail) throw new Error('Original inbox message not found.');
      const res = await sendNpReply({
        userId,
        to: targetMsg.fromEmail,
        subject: String(payload.subject || `Re: ${targetMsg.subject}`),
        body: String(payload.body || ''),
        req,
        quoted: { from: targetMsg.fromName || targetMsg.fromEmail, subject: targetMsg.subject, text: targetMsg.body },
      });
      if (res.ok) {
        await prisma.mailgunInboundMessage.update({ where: { id: targetMsg.id }, data: { npRepliedAt: new Date(), npReadAt: new Date() } }).catch(() => {});
        ok = true;
        summary = `Reply sent to ${targetMsg.fromEmail}.`;
      } else {
        if (res.error === UNCLEAR_SEND) code = 'send_uncertain';
        summary = code ? UNCLEAR_SEND : `Reply failed: ${res.error || 'unknown error'}`;
      }
    } else if (pending.tool === 'np_publish_website') {
      if (payload.editor !== 'visual' || typeof payload.websiteId !== 'string' || !Number.isInteger(payload.revision)) {
        throw new Error('This approval predates visual-builder publishing. Request a new approval for the current visual draft.');
      }
      const { authorizeBuilder } = await import('@/lib/visual-builder/server');
      const { publishDraft } = await import('@/lib/ai-team/website-actions');
      const { user } = await authorizeBuilder(req, payload.websiteId);
      const change = await publishDraft(userId, user, payload.revision, String(pending.id || msg.id));
      changes.push(change);
      ok = true;
      summary = `${change.title}. Anyone can see it now.`;
    } else if (pending.tool === 'np_change_website') {
      const { carryOut, ownAuthor, planWebsiteChange } = await import('@/lib/ai-team/website-actions');
      const author = await ownAuthor(userId);
      const change = await carryOut(await planWebsiteChange(userId, payload, {}, String(payload.websiteId || '')), author);
      changes.push(change);
      ok = true;
      summary = `${change.title}. It's in your draft, and visitors see it after you put it live.`;
    } else if (pending.tool === 'np_update_practice_info') {
      const { ownAuthor } = await import('@/lib/ai-team/website-actions');
      const { changePractice } = await import('@/lib/ai-team/record-actions');
      await ownAuthor(userId);
      const change = await changePractice(userId, payload.patch || {});
      changes.push(change);
      ok = true;
      summary = `${change.title}.`;
    } else if (pending.tool === 'np_enrich_referrals') {
      const settings = await getEnrichmentSettings();
      if (!settings.enabled) throw new Error('Contact enrichment is currently disabled.');
      const ids = Array.isArray(payload.contactIds)
        ? payload.contactIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
        : [];
      const owned = await prisma.referralContact.findMany({
        where: { id: { in: ids }, userId, isSample: false },
        select: { id: true },
      });
      if (!owned.length) throw new Error('No eligible contacts found.');
      const { queued, alreadyQueued } = await enqueueEnrichment(userId, owned.map((c) => c.id), 'bulk');
      await processQueue({ userId, limit: 3, budgetMs: 45_000, concurrency: 2 });
      ok = true;
      summary = `Enrichment started: ${queued} queued (${alreadyQueued} already queued). First batch processed.`;
    } else if (pending.tool === 'np_create_followup_sequence') {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, plan: true } });
      if (!user) throw new Error('User not found.');
      const limits = getPlanLimits(user.plan);
      const ownCount = await prisma.outreachSequence.count({ where: { userId, isActive: true } });
      if (!isUnlimited(limits.customSequences) && ownCount >= limits.customSequences) {
        throw new Error(`Plan limit reached (${limits.customSequences} custom sequences).`);
      }
      const name = String(payload.name || '').trim().slice(0, 80);
      const steps = parseSteps(payload.steps);
      const errors = validateSteps(steps, user.plan);
      if (!name || errors.length) throw new Error(errors.join(' ') || 'Invalid sequence payload.');
      const created = await prisma.outreachSequence.create({
        data: {
          userId,
          name,
          description: typeof payload.description === 'string' && payload.description ? payload.description.slice(0, 300) : null,
          steps: steps as unknown as object[],
          isSystem: false,
          isDefault: false,
          isActive: true,
        },
        select: { id: true, name: true },
      });
      ok = true;
      summary = `Created follow-up sequence "${created.name}" with ${steps.length} step(s).`;
    } else {
      summary = `Unsupported action tool: ${String(pending.tool)}`;
    }
  } catch (e) {
    summary = e instanceof Error ? e.message : 'Action execution failed.';
    if (followups) {
      // startFollowups answers for everything after the run exists, so nothing was started. The error can hold addresses.
      console.error('[confirm] follow-ups not started', e instanceof Error ? e.name : 'error');
      code = 'failed'; summary = 'The follow-ups could not be started. Nothing was sent.';
      result = { ok: false, code, summary };
    }
  }

  const finalStatus = ok ? 'executed' : waits ? 'pending' : 'failed';
  const saving = prisma.$transaction(async tx => {
    await tx.copilotMessage.update({
      where: { id: msg.id },
      data: { meta: { ...meta, pendingAction: { ...pending, status: finalStatus, summary: waits ? pending.summary : redact(summary).slice(0, 400), ...(runId ? { runId } : {}), ...(result && !waits ? { result } : {}) }, ...(changes.length ? { changes: [...storedChanges(meta), ...changes], hasChanges: true } : {}) } as any },
    });
    await appendExecutionEvent({
      userId, conversationId: msg.conversation.id, agentId: msg.conversation.agentId,
      ...executionRefs(meta), messageId: msg.id, eventKey: `action-result:${msg.id}:${pending.id || ''}${waits ? `:${Date.now()}` : ''}`,
      tool: String(pending.tool), params: { actionId: pending.id },
      outcome: ok ? 'ok' : 'failed', summary: redact(summary),
    }, tx);
  });

  // Emails may be out by now: a follow-up result that could not be saved is still told to the member.
  await (result ? saving.catch((e) => console.error('[confirm] result not saved', e instanceof Error ? e.name : 'error')) : saving);
  if (result) return followupAnswer(finalStatus, result, runId);

  return NextResponse.json({ ok, status: finalStatus, summary, ...(code ? { code } : {}), ...(runId ? { runId } : {}), ...(changes.length ? { changes: changes.map(publicChange) } : {}) }, { status: ok ? 200 : code === 'send_uncertain' ? 409 : 422 });
}
