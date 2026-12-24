export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  try {
    const { directory, profileUrl, status, content, specialties } = (await request.json()) ?? {};
    const listing = await prisma.siteBotListing.update({
      where: { id },
      data: {
        ...(directory !== undefined && { directory }),
        ...(profileUrl !== undefined && { profileUrl: profileUrl || null }),
        ...(status !== undefined && { status }),
        ...(content !== undefined && { content }),
        ...(specialties !== undefined && { specialties }),
      },
      include: { client: true },
    });
    return NextResponse.json(listing);
  } catch {
    return NextResponse.json({ error: 'Failed to update listing' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  try {
    await prisma.siteBotListing.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete listing' }, { status: 500 });
  }
}
