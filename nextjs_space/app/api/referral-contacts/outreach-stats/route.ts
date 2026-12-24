export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/**
 * Sent / Delivered / Opened / Replied / Bounced counts for the member's real outreach emails
 * over the last `days` (default 30), optionally limited to one follow-up sequence
 * (`campaign=<sequenceId>`) or to one-off emails (`campaign=one_off`).
 */
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const sp = req.nextUrl.searchParams;
  const days = Math.min(365, Math.max(1, Number(sp.get('days') ?? 30) || 30));
  const campaign = sp.get('campaign') ?? '';
  const since = new Date(Date.now() - days * 86400000);

  const runFilter = campaign && campaign !== 'one_off'
    ? await prisma.followUpSequenceRun.findMany({ where: { userId: user.id, sequenceId: campaign }, select: { id: true } }).then((r) => r.map((x) => x.id))
    : null;

  const rows = await prisma.outreachEmail.findMany({
    where: {
      userId: user.id,
      isTest: false,
      sentAt: { gte: since },
      status: { notIn: ['skipped', 'failed', 'queued'] },
      ...(campaign === 'one_off' ? { sequenceRunId: null } : runFilter ? { sequenceRunId: { in: runFilter } } : {}),
    },
    select: { status: true, sentAt: true, deliveredAt: true, openedAt: true, repliedAt: true, bouncedAt: true, sequenceRunId: true },
  });
  const stats = { sent: 0, delivered: 0, opened: 0, replied: 0, bounced: 0 };
  for (const e of rows) {
    if (!e.sentAt) continue;
    stats.sent += 1;
    const bounced = Boolean(e.bouncedAt) || e.status === 'bounced';
    if (bounced) { stats.bounced += 1; continue; }
    if (e.deliveredAt || e.openedAt || e.repliedAt || ['delivered', 'opened', 'clicked', 'replied'].includes(e.status)) stats.delivered += 1;
    if (e.openedAt || e.repliedAt || ['opened', 'clicked', 'replied'].includes(e.status)) stats.opened += 1;
    if (e.repliedAt || e.status === 'replied') stats.replied += 1;
  }
  const openRate = stats.delivered ? Math.round((stats.opened / stats.delivered) * 100) : null;
  // Attempts that never left (provider error / sending disabled) — shown so a silent zero is explained.
  const failed = await prisma.outreachEmail.count({
    where: {
      userId: user.id,
      isTest: false,
      status: 'failed',
      createdAt: { gte: since },
      ...(campaign === 'one_off' ? { sequenceRunId: null } : runFilter ? { sequenceRunId: { in: runFilter } } : {}),
    },
  });

  // Campaign choices: the sequences this member has actually sent from, plus one-off.
  const runs = await prisma.followUpSequenceRun.findMany({ where: { userId: user.id }, select: { id: true, sequenceId: true }, distinct: ['sequenceId'] });
  const seqIds = [...new Set(runs.map((r) => r.sequenceId))];
  const sequences = seqIds.length ? await prisma.outreachSequence.findMany({ where: { id: { in: seqIds } }, select: { id: true, name: true } }) : [];

  return NextResponse.json({ days, campaign: campaign || 'all', ...stats, failed, openRate, campaigns: sequences });
}
