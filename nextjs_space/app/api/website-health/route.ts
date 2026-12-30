export const dynamic = 'force-dynamic';
export const maxDuration = 120;

import { after, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { beginHealth, finishHealth, HEALTH_OFF, healthSnapshot, healthView } from '@/lib/website-workspace/health';
import { freeUserPreviewActive } from '@/lib/preview-actor';

async function load() {
  const session = await auth();
  if (!session?.user?.email) return null;
  return prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      practiceProfile: { select: { googlePlaceId: true } },
      websiteSettings: { select: { id: true, slug: true, published: true, healthCheck: true } },
    },
  });
}
/** `snapshot` is for the older builder, `health` for the website settings. */
const both = (value: unknown) => ({ health: healthView(value), snapshot: healthSnapshot(value) });

export async function GET() {
  const session = await auth();
  if (freeUserPreviewActive(session)) return NextResponse.json({ ...both(null), published: false });
  const user = await load();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ ...both(user.websiteSettings?.healthCheck), published: !!user.websiteSettings?.published });
}

/** Starts a check and answers at once (one at a time, and once per 10 minutes per site). It goes on when the page is closed. */
export async function POST() {
  try {
    if (freeUserPreviewActive(await auth())) return NextResponse.json({ error: HEALTH_OFF }, { status: 400 });
    const user = await load();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const begun = user.websiteSettings ? await beginHealth(user.websiteSettings.id, user.practiceProfile?.googlePlaceId ?? null) : { off: true as const };
    if ('off' in begun) return NextResponse.json({ error: HEALTH_OFF }, { status: 400 });
    const { job } = begun;
    if (job) after(() => finishHealth(job));
    return NextResponse.json({ ...both(begun.value), ...(job ? {} : { cached: true }) });
  } catch (error) {
    console.error('[website-health]', error);
    return NextResponse.json({ error: 'The check did not start. Try again.' }, { status: 500 });
  }
}
