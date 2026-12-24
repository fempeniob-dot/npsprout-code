export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { contentSnapshot } from '@/lib/website-experience';
import { freeUserPreviewActive } from '@/lib/preview-actor';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (freeUserPreviewActive(session)) return NextResponse.json({ versions: [] });
  try {
    const versions = await prisma.websiteVersion.findMany({ where: { websiteSettings: { userId: session.user.id } }, orderBy: { createdAt: 'desc' }, take: 100 });
    return NextResponse.json({ versions });
  } catch (error) { console.error('Website versions:', error); return NextResponse.json({ error: 'Could not load saved versions.' }, { status: 500 }); }
}
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
    if (!name) return NextResponse.json({ error: 'Give this version a short name.' }, { status: 400 });
    const site = await prisma.websiteSettings.findUnique({ where: { userId: session.user.id } });
    if (!site) return NextResponse.json({ error: 'Save your first draft before saving a version.' }, { status: 409 });
    if (body.expectedUpdatedAt !== site.updatedAt.toISOString()) return NextResponse.json({ error: 'The draft changed. Save it again before creating a version.' }, { status: 409 });
    const version = await prisma.websiteVersion.create({ data: { websiteSettingsId: site.id, name, content: contentSnapshot(site) } });
    return NextResponse.json({ version });
  } catch (error) { console.error('Save website version:', error); return NextResponse.json({ error: 'Could not save this version. Your draft is unchanged.' }, { status: 500 }); }
}
