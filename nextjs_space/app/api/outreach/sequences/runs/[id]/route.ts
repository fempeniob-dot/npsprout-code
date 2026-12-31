export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { fail, logFailure, requireOwnSession, respond, resumeRefusal } from '@/lib/outreach/followup-review';

type RunAction = 'pause' | 'resume' | 'stop';
const isRunAction = (v: unknown): v is RunAction => v === 'pause' || v === 'resume' || v === 'stop';
/** The only statuses each action may start from, and what the member reads otherwise. */
const RULES: Record<RunAction, { from: string[]; tooLate: string }> = {
  pause: { from: ['active'], tooLate: 'Only active sequences can be paused.' },
  resume: { from: ['paused'], tooLate: 'Only paused sequences can be resumed.' },
  stop: { from: ['active', 'paused'], tooLate: 'This sequence has already finished.' },
};

/** PATCH /api/outreach/sequences/runs/[id] { action: 'pause' | 'resume' | 'stop' } */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return respond('changing a sequence', 'The sequence could not be changed, so please try again.', () => change(req, id));
}

async function change(req: NextRequest, id: string): Promise<Response> {
  const userId = await requireOwnSession(req);
  const body = await req.json().catch(() => null);
  const action: unknown = body?.action;
  const mine = { id, userId };
  const run = await prisma.followUpSequenceRun.findFirst({ where: mine });
  if (!run) return fail(404, 'not_found', 'Sequence run not found.');
  if (!isRunAction(action)) return fail(400, 'bad_input', 'Unknown action.');
  const { from, tooLate } = RULES[action];
  if (!from.includes(run.status)) return fail(409, 'not_allowed', tooLate);
  // Held: the approval is missing, the address changed, or the last send is not settled. Only Stop is left.
  const held = action === 'resume' ? await resumeRefusal(run) : null;
  if (held) return held;

  const now = new Date();
  // Resume sends the pending step at the next opportunity rather than back-dating it.
  const resumeAt = run.nextSendAt && run.nextSendAt > now ? run.nextSendAt : now;
  const update = {
    pause: { status: 'paused', pausedAt: now, pausedReason: 'member' },
    resume: { status: 'active', pausedAt: null, pausedReason: null, nextSendAt: resumeAt },
    stop: { status: 'stopped', stoppedReason: 'member', nextSendAt: null },
  }[action];
  // A reply, the hourly job or another tab can be faster. Resume also needs the date and the pause reason it was decided on.
  const changed = await prisma.followUpSequenceRun.updateMany({
    where: { ...mine, status: { in: from }, ...(action === 'resume' ? { nextSendAt: run.nextSendAt, pausedReason: run.pausedReason } : {}) },
    data: update,
  });
  if (!changed.count) {
    const still = await prisma.followUpSequenceRun.findFirst({ where: mine, select: { id: true } });
    return still ? fail(409, 'changed', 'This sequence just changed, so please try again.') : fail(404, 'not_found', 'Sequence run not found.');
  }

  // The sequence has changed by now. A failure below is logged and must not tell the member that it did not work.
  // Only the code: the full error can repeat names and email addresses.
  const logged = (part: string) => (e: unknown) => { logFailure(part, e, { runId: id }); return null; };
  const saved = await prisma.followUpSequenceRun.findFirst({ where: mine }).catch(logged('reading it back'));
  if (action !== 'pause') {
    await prisma.referralContact.updateMany({
      where: { id: run.contactId, userId },
      data: action === 'resume' ? { nextFollowUpAt: resumeAt } : { enrolledSequenceId: null, nextFollowUpAt: null },
    }).catch(logged('contact'));
  }
  const activity = {
    pause: { type: 'sequence_paused', description: `"${run.sequenceName}" paused` },
    resume: { type: 'sequence_resumed', description: `"${run.sequenceName}" resumed` },
    stop: { type: 'sequence_stopped', description: `"${run.sequenceName}" stopped by you`, metadata: { reason: 'member' } },
  }[action];
  await prisma.contactActivity.create({ data: { contactId: run.contactId, ...activity } }).catch(logged('history'));

  return NextResponse.json({ run: saved ?? { ...run, ...update } });
}
