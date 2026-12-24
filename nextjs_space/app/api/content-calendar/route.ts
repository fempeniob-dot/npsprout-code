export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { studioFailure } from '@/lib/content-studio/server';
import { StudioError } from '@/lib/content-studio/contracts';
const fields = { platform: z.enum(['linkedin','facebook','instagram','google_business','x']), content: z.string().trim().min(1).max(20000), category: z.string().max(100).nullable().optional(), scheduledDate: z.string().refine(s => Number.isFinite(Date.parse(s)), 'Invalid date'), scheduledTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(), hashtags: z.array(z.string().max(100)).max(30).optional(), status: z.enum(['draft','scheduled','posted']).optional() };
async function owner() {
  const session = await auth();
  if (!session?.user?.email) throw new StudioError(401, 'Unauthorized');
  const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
  if (!user) throw new StudioError(404, 'User not found');
  return user.id;
}
export async function GET(req: NextRequest) {
  try {
    const userId = await owner();
    const start = req.nextUrl.searchParams.get('start'); const end = req.nextUrl.searchParams.get('end');
    if ((start && !Number.isFinite(Date.parse(start))) || (end && !Number.isFinite(Date.parse(end))) || (start && end && Date.parse(start) > Date.parse(end))) throw new StudioError(400, 'Invalid date range');
    const items = await prisma.contentCalendarItem.findMany({ where: { userId, ...(start || end ? { scheduledDate: { ...(start ? { gte: new Date(start) } : {}), ...(end ? { lte: new Date(end) } : {}) } } : {}) }, orderBy: { scheduledDate: 'asc' } });
    return NextResponse.json({ items });
  } catch(error) { return studioFailure(error); }
}
export async function POST(req: NextRequest) {
  try {
    const userId = await owner();
    const input = z.object(fields).strict().parse(await req.json());
    const item = await prisma.$transaction(async tx => {
      const row = await tx.contentCalendarItem.create({ data: { userId, platform: input.platform, content: input.content, category: input.category || null, scheduledDate: new Date(input.scheduledDate), scheduledTime: input.scheduledTime || '09:00', hashtags: input.hashtags || [], status: 'draft' } });
      await tx.actionLog.create({ data: { userId, actionType: 'content_calendar_add', category: 'content', title: `Planned ${input.platform} post`, points: 10, completed: true, completedAt: new Date() } });
      return row;
    });
    return NextResponse.json({ item });
  } catch(error) { return studioFailure(error); }
}
export async function PUT(req: NextRequest) {
  try {
    const userId = await owner();
    // Legacy calendar statuses remain user annotations, never Studio approvals or provider receipts.
    const { id, scheduledDate, ...updates } = z.object(fields).partial().extend({ id: z.string().min(1).max(100) }).strict().parse(await req.json());
    const changed = await prisma.contentCalendarItem.updateMany({ where: { id, userId }, data: { ...updates, ...(scheduledDate ? { scheduledDate: new Date(scheduledDate) } : {}) } });
    if (!changed.count) throw new StudioError(404, 'Calendar item not found');
    return NextResponse.json({ success: true });
  } catch(error) { return studioFailure(error); }
}
export async function DELETE(req: NextRequest) {
  try {
    const userId = await owner();
    const { id } = z.object({ id: z.string().min(1).max(100) }).strict().parse(await req.json());
    const changed = await prisma.contentCalendarItem.deleteMany({ where: { id, userId } });
    if (!changed.count) throw new StudioError(404, 'Calendar item not found');
    return NextResponse.json({ success: true });
  } catch(error) { return studioFailure(error); }
}
