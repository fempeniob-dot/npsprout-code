export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';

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
  const { user, response } = await requireSender();
  if (!user) return response;
  const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });
  const body = await req.json().catch(() => null);
  const action: unknown = body?.action;
  const mine = { id, userId: user.id };
  const run = await prisma.followUpSequenceRun.findFirst({ where: mine });
  if (!run) return refuse(404, 'Sequence run not found.');
  if (!isRunAction(action)) return refuse(400, 'Unknown action.');
  const { from, tooLate } = RULES[action];
  if (!from.includes(run.status)) return refuse(400, tooLate);

  const now = new Date();
  // Resume sends the pending step at the next opportunity rather than back-dating it.
  const resumeAt = run.nextSendAt && run.nextSendAt > now ? run.nextSendAt : now;
  const change = {
    pause: { status: 'paused', pausedAt: now, pausedReason: 'member' },
    resume: { status: 'active', pausedAt: null, pausedReason: null, nextSendAt: resumeAt },
    stop: { status: 'stopped', stoppedReason: 'member', nextSendAt: null },
  }[action];
  // A reply, the hourly job or another tab can be faster. Resume also needs the date and the pause reason it was decided on.
  const changed = await prisma.followUpSequenceRun.updateMany({
    where: { ...mine, status: { in: from }, ...(action === 'resume' ? { nextSendAt: run.nextSendAt, pausedReason: run.pausedReason } : {}) },
    data: change,
  });
  if (!changed.count) {
    const still = await prisma.followUpSequenceRun.findFirst({ where: mine, select: { id: true } });
    return still ? refuse(409, 'This sequence just changed, so please try again.') : refuse(404, 'Sequence run not found.');
  }

  // The sequence has changed by now. A failure below is logged and must not tell the member that it did not work.
  // Only the code: the full error can repeat names and email addresses.
  const logged = (part: string) => (e: unknown) => {
    const { code, name } = (e ?? {}) as { code?: unknown; name?: unknown };
    console.error('Follow-up sequence saved, but one part was not:', { part, runId: id, error: code ?? name });
    return null;
  };
  const saved = await prisma.followUpSequenceRun.findFirst({ where: mine }).catch(logged('reading it back'));
  if (action !== 'pause') {
    await prisma.referralContact.updateMany({
      where: { id: run.contactId, userId: user.id },
      data: action === 'resume' ? { nextFollowUpAt: resumeAt } : { enrolledSequenceId: null, nextFollowUpAt: null },
    }).catch(logged('contact'));
  }
  const activity = {
    pause: { type: 'sequence_paused', description: `"${run.sequenceName}" paused` },
    resume: { type: 'sequence_resumed', description: `"${run.sequenceName}" resumed` },
    stop: { type: 'sequence_stopped', description: `"${run.sequenceName}" stopped by you`, metadata: { reason: 'member' } },
  }[action];
  await prisma.contactActivity.create({ data: { contactId: run.contactId, ...activity } }).catch(logged('history'));

  return NextResponse.json({ run: saved ?? { ...run, ...change } });
}
