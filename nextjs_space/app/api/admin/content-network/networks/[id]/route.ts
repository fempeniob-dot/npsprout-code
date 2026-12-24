import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { CHANNELS, CHANNEL_MAP } from '@/lib/content-network/channels';
import { presentCampaign } from '@/lib/content-network/server';

export const dynamic = 'force-dynamic';

// GET -> full network detail: destinations (ordered) + campaigns + drafts
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;

  const network = await prisma.cnNetwork.findUnique({
    where: { id },
    include: {
      destinations: true,
      campaigns: { orderBy: { updatedAt: 'desc' }, include: { drafts: true } },
    },
  });
  if (!network) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Order destinations by the canonical channel order and attach labels/status copy.
  const order: string[] = CHANNELS.map((c) => c.key);
  const destinations = network.destinations
    .slice()
    .sort((a, b) => order.indexOf(a.channel) - order.indexOf(b.channel))
    .map((d) => ({
      channel: d.channel,
      label: CHANNEL_MAP[d.channel]?.label || d.channel,
      status: CHANNEL_MAP[d.channel]?.status || '',
      canPublish: CHANNEL_MAP[d.channel]?.canPublish || false,
      enabled: d.enabled,
      connected: false, // No provider/account verification exists yet; retain stored flag unchanged.
    }));

  return NextResponse.json({
    network: { id: network.id, name: network.name, archived: network.archived },
    destinations,
    campaigns: await Promise.all(network.campaigns.map(c => presentCampaign(c, network.createdBy))),
    dispatchEnabled: false,
  });
}

// PATCH { name? , archived? } -> rename / archive / unarchive
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  const data: { name?: string; archived?: boolean } = {};
  if (typeof body?.name === 'string' && body.name.trim()) data.name = body.name.trim().slice(0, 120);
  if (typeof body?.archived === 'boolean') data.archived = body.archived;
  if (!Object.keys(data).length) return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });

  const network = await prisma.cnNetwork.update({ where: { id }, data, select: { id: true, name: true, archived: true } });
  return NextResponse.json({ network });
}
