import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { z } from 'zod';
import { loadFacts, studioFailure } from '@/lib/content-studio/server';
import { generatePosts, PLATFORM_SPECS } from '@/lib/content-studio/generation';
import { withGenerationBudget } from '@/lib/content-studio/generation-guard';
export const dynamic = 'force-dynamic';

const POST_CATEGORIES = [
  { value: 'educational', label: 'Educational Tip', description: 'Share expertise about a mental health topic' },
  { value: 'myth_busting', label: 'Myth Busting', description: 'Debunk a common misconception' },
  { value: 'behind_the_scenes', label: 'Behind the Scenes', description: 'Humanize your practice' },
  { value: 'seasonal', label: 'Seasonal/Awareness', description: 'Tie into a mental health awareness month or season' },
  { value: 'patient_journey', label: 'Patient Journey', description: 'General visit expectations, never patient stories' },
  { value: 'community', label: 'Community Connection', description: 'Engage your local community' },
  { value: 'professional_growth', label: 'Professional Growth', description: 'Share your journey as a provider' },
];
const brief = z.object({ platform: z.enum(['linkedin', 'facebook', 'instagram', 'x']), category: z.string().max(80).optional(), topic: z.string().max(1000).optional(), count: z.number().int().min(1).max(5).default(3) }).strict();
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    if (!user) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    const input = brief.parse(await req.json());
    const facts = await loadFacts(user.id);
    const posts = await withGenerationBudget(user.id, 'social', input, () => generatePosts({ ...input, topic: input.topic || 'General educational mental health content', facts }, req.signal));
    await prisma.userMilestone.upsert({ where: { userId_milestone: { userId: user.id, milestone: 'first_social_post_generated' } }, update: {}, create: { userId: user.id, milestone: 'first_social_post_generated', metadata: { label: 'Generated first social content' } } });
    return NextResponse.json({ success: true, posts: posts.map(({ engine, ...post }) => ({ ...post, review: engine ? { status: engine.status, score: engine.score, blocking: engine.blocking, reason: engine.reason } : undefined })), platform: input.platform, category: input.category });
  } catch (error) { return studioFailure(error); }
}
export async function GET() {
  return NextResponse.json({ platforms: Object.entries(PLATFORM_SPECS).filter(([key]) => key !== 'gbp').map(([key, spec]) => ({ value: key, label: key.charAt(0).toUpperCase() + key.slice(1), maxChars: spec.maxChars, hashtags: spec.hashtags })), categories: POST_CATEGORIES });
}
