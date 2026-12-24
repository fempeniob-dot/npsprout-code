import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

// POST { name } -> create a campaign under a network
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const name = String(body?.name || '').trim().slice(0, 140) || 'Untitled campaign';

  const network = await prisma.cnNetwork.findUnique({ where: { id }, select: { id: true } });
  if (!network) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const campaign = await prisma.cnCampaign.create({
    data: { networkId: id, name },
    include: { drafts: true },
  });
  return NextResponse.json({ campaign }, { status: 201 });
}
