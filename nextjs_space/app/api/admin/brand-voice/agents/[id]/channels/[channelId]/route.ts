import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { sealSecret } from '@/lib/listings/vault';
import { bad, cleanOrigins, serializeChannel, updateChannelSchema } from '@/lib/brand-voice/admin';
import { connectChannel } from '@/lib/brand-voice/meta';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string; channelId: string }> };

async function load(id: string, channelId: string) {
  const channel = await prisma.brandVoiceChannel.findUnique({ where: { id: channelId } });
  return channel && channel.agentId === id ? channel : null;
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id, channelId } = await params;
  const channel = await load(id, channelId);
  if (!channel) return bad('Channel not found', 404);
  const parsed = updateChannelSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || 'Invalid input');
  const input = parsed.data;
  const data: Record<string, unknown> = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.status !== undefined) data.status = input.status;
  if (channel.kind === 'website' && input.allowedOrigins !== undefined) data.allowedOrigins = cleanOrigins(input.allowedOrigins);
  if (channel.kind !== 'website' && input.humanAgentTag !== undefined) data.humanAgentTag = input.humanAgentTag;
  if (input.token && channel.kind !== 'website') {
    // A new token is checked against Meta (and re-subscribed) before it replaces the stored one.
    const kind = channel.kind as 'facebook' | 'instagram';
    const connected = await connectChannel({ kind, authMode: channel.authMode, externalId: kind === 'instagram' ? channel.externalId : null, token: input.token });
    if (!connected.ok) return bad(connected.error, 422);
    if (kind === 'facebook' && channel.externalId && connected.id !== channel.externalId) {
      return bad('That token belongs to a different Facebook Page. Add it as a new channel instead.', 422);
    }
    Object.assign(data, { tokenSealed: sealSecret(input.token), status: input.status ?? 'active', lastError: null });
  }
  const updated = await prisma.brandVoiceChannel.update({ where: { id: channel.id }, data });
  return NextResponse.json({ channel: serializeChannel(updated) });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id, channelId } = await params;
  const channel = await load(id, channelId);
  if (!channel) return bad('Channel not found', 404);
  // Conversations and messages on this channel are removed with it (cascade); the activity log is kept.
  await prisma.brandVoiceChannel.delete({ where: { id: channel.id } });
  return NextResponse.json({ ok: true });
}
