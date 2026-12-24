export const dynamic = 'force-dynamic';
export const maxDuration = 120;

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { appUrl } from '@/lib/jobs/auth';
import { runPageSpeed, fetchGoogleReviews, type HealthSnapshot } from '@/lib/website/health';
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

export async function GET() {
  const session = await auth();
  if (freeUserPreviewActive(session)) return NextResponse.json({ snapshot: null, published: false });
  const user = await load();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ snapshot: (user.websiteSettings?.healthCheck as HealthSnapshot | null) ?? null, published: !!user.websiteSettings?.published });
}

/** Runs a fresh check (limited to once per 10 minutes per site). */
export async function POST() {
  try {
    const user = await load();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const site = user.websiteSettings;
    if (!site?.published) return NextResponse.json({ error: 'Publish your website first.' }, { status: 400 });
    const prev = site.healthCheck as HealthSnapshot | null;
    if (prev?.checkedAt && Date.now() - new Date(prev.checkedAt).getTime() < 10 * 60_000) {
      return NextResponse.json({ snapshot: prev, cached: true });
    }
    const url = `${appUrl()}/practice/${site.slug}`;
    const [pagespeed, reviews] = await Promise.all([runPageSpeed(url), fetchGoogleReviews(user.practiceProfile?.googlePlaceId)]);
    const snapshot: HealthSnapshot = { checkedAt: new Date().toISOString(), url, pagespeed, reviews };
    await prisma.websiteSettings.update({ where: { id: site.id }, data: { healthCheck: snapshot as object } });
    return NextResponse.json({ snapshot });
  } catch (error) {
    console.error('[website-health]', error);
    return NextResponse.json({ error: 'Health check failed' }, { status: 500 });
  }
}
