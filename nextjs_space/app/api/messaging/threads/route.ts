export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { listThreads, listStaff, listSavedReplies, practiceFacts, type ThreadFilter } from '@/lib/messaging/conversations';
import { prisma } from '@/lib/db';
import { twilioConfigured } from '@/lib/messaging/twilio';
import { pretendTextsEnabled } from '@/lib/messaging/providers/simulated';

// GET /api/messaging/threads?filter=all|handed_off|ai|unassigned|missed_call|closed&q=
export async function GET(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const filter = (sp.get('filter') || 'all') as ThreadFilter;
  const q = (sp.get('q') || '').slice(0, 100);
  const [list, staff, savedReplies, practice, saved, me] = await Promise.all([
    listThreads(userId, { filter, q }),
    listStaff(userId),
    listSavedReplies(userId),
    practiceFacts(userId),
    prisma.msgPhoneNumber.findUnique({ where: { userId }, select: { number: true, provider: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
  ]);
  // A pretend number counts only in pretend mode, and a real one only outside it.
  const number = saved && (saved.provider === 'simulated') === pretendTextsEnabled() ? saved.number : null;
  return NextResponse.json({
    ...list,
    staff,
    savedReplies,
    practice,
    number,
    connected: !!number && twilioConfigured(),
    canSimulate: me?.role === 'admin',
  });
}
