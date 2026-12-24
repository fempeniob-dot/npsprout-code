export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { z } from 'zod';
import { generatePosts } from '@/lib/content-studio/generation';
import { loadFacts, studioFailure } from '@/lib/content-studio/server';
import { withGenerationBudget } from '@/lib/content-studio/generation-guard';
import { canonicalChannel, StudioError } from '@/lib/content-studio/contracts';
const platforms = ['linkedin','facebook','instagram','google_business'] as const;
const brief = z.object({ weekStartDate: z.string().refine(s => Number.isFinite(Date.parse(s))).optional(), platforms: z.array(z.enum(platforms)).min(1).max(4).optional() }).strict();
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) throw new StudioError(401, 'Unauthorized');
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) throw new StudioError(404, 'User not found');
    const input = brief.parse(await req.json());
    const start = new Date(input.weekStartDate || new Date().toISOString());
    const selected = [...new Set(input.platforms || platforms)];
    const end = new Date(start.getTime() + 7 * 86400000);
    const existing = await prisma.contentCalendarItem.count({ where: { userId: user.id, scheduledDate: { gte: start, lt: end } } });
    const count = Math.max(1, Math.min(3, 5 - Math.floor(existing / selected.length)));
    const facts = await loadFacts(user.id);
    const generated = await withGenerationBudget(user.id, 'calendar', input, () => Promise.all(selected.map(async platform => ({ platform, posts: await generatePosts({ platform: canonicalChannel(platform), count, topic: 'Varied general mental health education for the upcoming week. No patient stories.', facts }, req.signal) }))));
    if (req.signal.aborted) throw new StudioError(408, 'Generation stopped. No calendar items saved.');
    const items = await prisma.$transaction(async tx => {
      const created = []; const reviews: { platform: string; status?: string; score?: number; blocking?: boolean }[] = [];
      for (const group of generated) for (let index = 0; index < group.posts.length; index++) {
        const post = group.posts[index];
        reviews.push({ platform: group.platform, status: post.engine?.status, score: post.engine?.score, blocking: post.engine?.blocking });
        created.push(await tx.contentCalendarItem.create({ data: { userId: user.id, platform: group.platform, category: post.category, content: post.text, hashtags: [], scheduledDate: new Date(start.getTime() + index * 2 * 86400000), scheduledTime: '09:00', status: 'draft', aiGenerated: true } }));
      }
      await tx.actionLog.create({ data: { userId: user.id, actionType: 'content_calendar_ai_generate', category: 'content', title: `AI generated ${created.length} draft posts`, points: 25, completed: true, completedAt: new Date() } });
      return { created, reviews };
    });
    return NextResponse.json({ items: items.created, count: items.created.length, reviews: items.reviews });
  } catch(error) { return studioFailure(error); }
}
