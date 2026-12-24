export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireSender } from '@/lib/outreach/session';

/** PATCH /api/outreach/sequences/runs/[id] { action: 'pause' | 'resume' | 'stop' } */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, response } = await requireSender();
  if (!user) return response;
  const b = await req.json().catch(() => ({}));
  const action = String(b.action || '');
  const run = await prisma.followUpSequenceRun.findFirst({ where: { id, userId: user.id } });
  if (!run) return NextResponse.json({ error: 'Sequence run not found.' }, { status: 404 });

  if (action === 'pause') {
    if (run.status !== 'active') return NextResponse.json({ error: 'Only active sequences can be paused.' }, { status: 400 });
    const updated = await prisma.followUpSequenceRun.update({ where: { id }, data: { status: 'paused', pausedAt: new Date(), pausedReason: 'member' } });
    await prisma.contactActivity.create({ data: { contactId: run.contactId, type: 'sequence_paused', description: `"${run.sequenceName}" paused` } });
    return NextResponse.json({ run: updated });
  }
  if (action === 'resume') {
    if (run.status !== 'paused') return NextResponse.json({ error: 'Only paused sequences can be resumed.' }, { status: 400 });
    // Resume sends the pending step at the next opportunity rather than back-dating it.
    const nextSendAt = run.nextSendAt && run.nextSendAt.getTime() > Date.now() ? run.nextSendAt : new Date();
    const updated = await prisma.followUpSequenceRun.update({ where: { id }, data: { status: 'active', pausedAt: null, pausedReason: null, nextSendAt } });
    await prisma.referralContact.update({ where: { id: run.contactId }, data: { nextFollowUpAt: nextSendAt } }).catch(() => undefined);
    await prisma.contactActivity.create({ data: { contactId: run.contactId, type: 'sequence_resumed', description: `"${run.sequenceName}" resumed` } });
    return NextResponse.json({ run: updated });
  }
  if (action === 'stop') {
    if (!['active', 'paused'].includes(run.status)) return NextResponse.json({ error: 'This sequence has already finished.' }, { status: 400 });
    const updated = await prisma.followUpSequenceRun.update({ where: { id }, data: { status: 'stopped', stoppedReason: 'member', nextSendAt: null } });
    await prisma.referralContact.update({ where: { id: run.contactId }, data: { enrolledSequenceId: null, nextFollowUpAt: null } }).catch(() => undefined);
    await prisma.contactActivity.create({ data: { contactId: run.contactId, type: 'sequence_stopped', description: `"${run.sequenceName}" stopped by you`, metadata: { reason: 'member' } } });
    return NextResponse.json({ run: updated });
  }
  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
