export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { appendExecutionEvent } from '@/lib/ai-team/execution-ledger';
import { executionRefs } from '@/lib/ai-team/execution-context';
import { deliverToContact, identityFor, isEmailSandbox, loadSender, publicBaseUrl, remainingFor } from '@/lib/outreach/send';
import { SKIP_LABELS, isValidEmail, normalizeEmail } from '@/lib/outreach/rules';
import { getNpMessage } from '@/lib/np-inbox/mailbox';
import { sendNpReply } from '@/lib/np-inbox/reply';
import { enqueueEnrichment, processQueue } from '@/lib/enrichment/queue';
import { getEnrichmentSettings } from '@/lib/enrichment/config';
import { parseSteps, validateSteps } from '@/lib/outreach/sequences';
import { getPlanLimits, isUnlimited } from '@/lib/plan-limits';
import { redact } from '@/lib/browser-vision/policy';

const CONTACT_SELECT = {
  id: true, name: true, email: true, practiceName: true, practiceType: true, specialty: true,
  city: true, zipCode: true, stage: true, isSample: true, phone: true, website: true, address: true, state: true,
} as const;

/**
 * POST /api/ai-team/actions/confirm
 * Atomic single-use confirmation endpoint for consequential AI-agent actions:
 *   - np_send_outreach  (real deliverToContact: suppression + daily cap + sandbox + tracking)
 *   - np_reply_inbox    (real sendNpReply + marks npRepliedAt)
 *   - np_publish_website (publishes the explicitly approved visual-builder revision)
 *
 * Uses compare-and-set updateMany (`meta.pendingAction.status === 'pending' -> 'executing'`)
 * so double-clicks can never double-send emails.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { messageId?: string; decision?: 'APPROVE' | 'CANCEL' };
  const messageId = typeof body.messageId === 'string' ? body.messageId : '';
  const decision = body.decision;
  if (!messageId || (decision !== 'APPROVE' && decision !== 'CANCEL')) {
    return NextResponse.json({ error: 'messageId and decision (APPROVE|CANCEL) required.' }, { status: 400 });
  }

  const msg = await prisma.copilotMessage.findFirst({
    where: { id: messageId, conversation: { userId } },
    include: { conversation: { select: { id: true, agentId: true } } },
  });
  if (!msg) return NextResponse.json({ error: 'Action not found.' }, { status: 404 });

  const meta = (msg.meta as Record<string, any> | null) || {};
  const pending = meta.pendingAction as Record<string, any> | undefined;
  if (!pending || !pending.tool) {
    return NextResponse.json({ error: 'No pending action on this message.' }, { status: 400 });
  }
  if (pending.status !== 'pending') {
    return NextResponse.json({ error: `Action already ${String(pending.status)}.`, status: pending.status }, { status: 409 });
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
    return NextResponse.json({ error: 'Action is already being processed.' }, { status: 409 });
  }

  if (decision === 'CANCEL') {
    return NextResponse.json({ ok: true, status: 'cancelled', summary: 'Cancelled — nothing was sent or changed.' });
  }

  let ok = false;
  let summary = '';
  const payload = (pending.payload || {}) as Record<string, any>;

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
      } else {
        summary = `Failed to send: ${outcome.error || 'mail provider error'}`;
      }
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
        summary = `Reply failed: ${res.error || 'unknown error'}`;
      }
    } else if (pending.tool === 'np_publish_website') {
      if (payload.editor !== 'visual' || typeof payload.websiteId !== 'string' || !Number.isInteger(payload.revision)) {
        throw new Error('This approval predates visual-builder publishing. Request a new approval for the current visual draft.');
      }
      const { authorizeBuilder } = await import('@/lib/visual-builder/server');
      const { runMutation } = await import('@/lib/visual-builder/revisions');
      const { user, website } = await authorizeBuilder(req, payload.websiteId);
      await runMutation(website.id, user, { action: 'publish', confirm: true, revision: payload.revision, requestId: String(pending.id || msg.id) });
      ok = true;
      summary = `Visual website revision ${payload.revision} published at /practice/${website.slug}.`;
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
  }

  const finalStatus = ok ? 'executed' : 'failed';
  await prisma.$transaction(async tx => {
    await tx.copilotMessage.update({
      where: { id: msg.id },
      data: { meta: { ...meta, pendingAction: { ...pending, status: finalStatus, summary: redact(summary).slice(0, 400) } } },
    });
    await appendExecutionEvent({
      userId, conversationId: msg.conversation.id, agentId: msg.conversation.agentId,
      ...executionRefs(meta), messageId: msg.id, eventKey: `action-result:${msg.id}:${pending.id || ''}`,
      tool: String(pending.tool), params: { actionId: pending.id },
      outcome: ok ? 'ok' : 'failed', summary: redact(summary),
    }, tx);
  });

  return NextResponse.json({ ok, status: finalStatus, summary }, { status: ok ? 200 : 422 });
}
