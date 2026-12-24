import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { CHANNEL_MAP } from '@/lib/content-network/channels';

export const dynamic = 'force-dynamic';

// PUT { channel, enabled } -> toggle a destination (autosave).
// A destination that is not connected cannot be enabled (mirrors the reference rail).
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const channel = String(body?.channel || '');
  const enabled = Boolean(body?.enabled);

  if (!CHANNEL_MAP[channel]) return NextResponse.json({ error: 'Unknown channel.' }, { status: 400 });

  const existing = await prisma.cnDestination.findUnique({ where: { networkId_channel: { networkId: id, channel } } });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Drafts can be prepared for any channel, so we allow enabling even when not connected
  // (posting stays blocked later). This matches the reference: toggle on, draft, but publish is gated.
  const updated = await prisma.cnDestination.update({
    where: { networkId_channel: { networkId: id, channel } },
    data: { enabled },
    select: { channel: true, enabled: true, connected: true },
  });
  await prisma.cnNetwork.update({ where: { id }, data: { updatedAt: new Date() } }).catch(() => {});
  return NextResponse.json({ destination: updated });
}
