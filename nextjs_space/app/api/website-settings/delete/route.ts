export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';
import { asJson, blankWebsiteReset, snapshotSettings } from '@/lib/website-archive';

// Deletes (resets) the signed-in user's current website after they type DELETE
// to confirm. The whole site — draft, published copy and service pages — is
// snapshotted into ArchivedWebsite first so an admin can restore it later.
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    if (body?.confirm !== 'DELETE') return NextResponse.json({ error: 'Type DELETE to confirm removing your website.' }, { status: 400 });

    const existing = await prisma.websiteSettings.findUnique({ where: { userId: user.id }, include: { servicePages: { orderBy: { sortOrder: 'asc' } } } });
    if (!existing) return NextResponse.json({ error: 'There is no website to delete yet.' }, { status: 409 });

    const { servicePages, ...settingsRow } = existing as any;
    const profile = await prisma.practiceProfile.findUnique({ where: { userId: user.id }, select: { practiceName: true } });
    const label = profile?.practiceName || existing.heroTitle || `${[user.firstName, user.lastName].filter(Boolean).join(' ') || user.email}'s website`;

    await prisma.$transaction(async tx => {
      await tx.archivedWebsite.create({
        data: {
          userId: user.id,
          label,
          slug: existing.slug,
          wasPublished: existing.published,
          siteVersion: existing.siteVersion,
          settings: asJson(snapshotSettings(settingsRow)),
          servicePages: servicePages?.length ? asJson(servicePages.map((p: any) => ({ title: p.title, slug: p.slug, heroHeadline: p.heroHeadline, content: p.content, seoTitle: p.seoTitle, seoDescription: p.seoDescription, sortOrder: p.sortOrder, published: p.published }))) : Prisma.JsonNull,
        },
      });
      await tx.servicePage.deleteMany({ where: { websiteSettingsId: existing.id } });
      await tx.websiteSettings.update({ where: { id: existing.id }, data: blankWebsiteReset() });
    });

    return NextResponse.json({ ok: true, archivedLabel: label });
  } catch (error) {
    console.error('Delete website error:', error);
    return NextResponse.json({ error: 'Could not delete the website. Please try again.' }, { status: 500 });
  }
}
