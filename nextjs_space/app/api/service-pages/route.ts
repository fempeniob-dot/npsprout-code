export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';
import { freeUserPreviewActive } from '@/lib/preview-actor';

async function getUserWebsiteSettings(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return null;
  const settings = await prisma.websiteSettings.findUnique({ where: { userId: user.id } });
  return settings;
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (freeUserPreviewActive(session)) return NextResponse.json([]);
    const settings = await getUserWebsiteSettings(session.user.email);
    if (!settings) return NextResponse.json([]);

    const pages = await prisma.servicePage.findMany({
      where: { websiteSettingsId: settings.id },
      orderBy: { sortOrder: 'asc' },
    });
    return NextResponse.json(pages);
  } catch (error) {
    console.error('Get service pages error:', error);
    return NextResponse.json({ error: 'Failed to load' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!websitePlanAllows((session.user as any)?.plan, 'service-pages')) {
      return NextResponse.json(upgradeRequired('service-pages'), { status: 403 });
    }
    const settings = await getUserWebsiteSettings(session.user.email);
    if (!settings) return NextResponse.json({ error: 'Create website settings first' }, { status: 400 });

    const body = await request.json();
    const slug = (body.title || 'service').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    // Get max sortOrder
    const maxOrder = await prisma.servicePage.aggregate({
      where: { websiteSettingsId: settings.id },
      _max: { sortOrder: true },
    });

    const page = await prisma.servicePage.create({
      data: {
        websiteSettingsId: settings.id,
        title: body.title || 'Untitled Service',
        slug,
        heroHeadline: body.heroHeadline || null,
        content: body.content || null,
        seoTitle: body.seoTitle || null,
        seoDescription: body.seoDescription || null,
        sortOrder: (maxOrder._max.sortOrder ?? -1) + 1,
        published: body.published ?? true,
      },
    });
    return NextResponse.json(page);
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return NextResponse.json({ error: 'A service page with that slug already exists' }, { status: 409 });
    }
    console.error('Create service page error:', error);
    return NextResponse.json({ error: 'Failed to create' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const settings = await getUserWebsiteSettings(session.user.email);
    if (!settings) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await request.json();
    if (!body.id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    const page = await prisma.servicePage.update({
      where: { id: body.id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.slug !== undefined && { slug: body.slug }),
        ...(body.heroHeadline !== undefined && { heroHeadline: body.heroHeadline }),
        ...(body.content !== undefined && { content: body.content }),
        ...(body.seoTitle !== undefined && { seoTitle: body.seoTitle }),
        ...(body.seoDescription !== undefined && { seoDescription: body.seoDescription }),
        ...(body.sortOrder !== undefined && { sortOrder: body.sortOrder }),
        ...(body.published !== undefined && { published: body.published }),
      },
    });
    return NextResponse.json(page);
  } catch (error) {
    console.error('Update service page error:', error);
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

    await prisma.servicePage.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete service page error:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
