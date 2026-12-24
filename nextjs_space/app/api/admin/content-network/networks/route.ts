import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { CHANNELS } from '@/lib/content-network/channels';

export const dynamic = 'force-dynamic';

// GET /api/admin/content-network/networks?archived=1 -> list networks (with light meta)
export async function GET(req: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;

  const archived = new URL(req.url).searchParams.get('archived') === '1';
  const networks = await prisma.cnNetwork.findMany({
    where: { archived },
    orderBy: { updatedAt: 'desc' },
    include: {
      destinations: { select: { enabled: true } },
      campaigns: {
        orderBy: { updatedAt: 'desc' },
        take: 1,
        select: { name: true, status: true, scheduledFor: true, updatedAt: true },
      },
    },
  });

  const rows = networks.map((n) => ({
    id: n.id,
    name: n.name,
    enabledCount: n.destinations.filter((d) => d.enabled).length,
    latestCampaign: n.campaigns[0]?.name || null,
    nextPublication: null, // No dispatcher: a saved planning date is not a scheduled delivery.
    planningDate: n.campaigns[0]?.scheduledFor || null,
    updatedAt: n.updatedAt,
  }));
  return NextResponse.json({ networks: rows });
}

// POST { name } -> create a network and seed all channel destinations
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;

  const body = await req.json().catch(() => ({}));
  const name = String(body?.name || '').trim().slice(0, 120);
  if (!name) return NextResponse.json({ error: 'A name is required.' }, { status: 400 });

  const network = await prisma.cnNetwork.create({
    data: {
      name,
      createdBy: gate.admin.id,
      destinations: { create: CHANNELS.map((c) => ({ channel: c.key, enabled: false, connected: false })) },
    },
    select: { id: true, name: true },
  });
  return NextResponse.json({ network }, { status: 201 });
}
