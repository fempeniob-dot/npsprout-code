export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { checkWebsiteLink } from '@/lib/website-link-check';

// My Website banner: is the Brand Kit "Website (optional)" link a verified live site,
// and has the member published their NP Sprout website yet?
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { practiceProfile: { select: { website: true } }, websiteSettings: { select: { published: true, slug: true } } },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const internalPublished = !!user.websiteSettings?.published;
    const check = user.practiceProfile?.website ? await checkWebsiteLink(user.practiceProfile.website) : null;
    return NextResponse.json({
      website: check?.verified ? { url: check.url, host: check.host } : null,
      internalPublished,
      slug: user.websiteSettings?.slug ?? null,
    });
  } catch (error) {
    console.error('Website link check error:', error);
    return NextResponse.json({ error: 'Failed to check website link' }, { status: 500 });
  }
}
