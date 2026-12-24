import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin/auth';
import { sealSecret } from '@/lib/listings/vault';
import { bad, cleanOrigins, createChannelSchema, newWidgetKey, serializeChannel } from '@/lib/brand-voice/admin';
import { connectChannel } from '@/lib/brand-voice/meta';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const agent = await prisma.brandVoiceAgent.findUnique({ where: { id }, select: { id: true } });
  if (!agent) return bad('Agent not found', 404);
  const parsed = createChannelSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return bad(parsed.error.issues[0]?.message || 'Invalid input');
  const input = parsed.data;

  if (input.kind === 'website') {
    const channel = await prisma.brandVoiceChannel.create({
      data: { agentId: id, kind: 'website', name: input.name, widgetKey: newWidgetKey(), allowedOrigins: cleanOrigins(input.allowedOrigins), status: 'active' },
    });
    return NextResponse.json({ channel: serializeChannel(channel) }, { status: 201 });
  }

  const authMode = input.kind === 'instagram' ? input.authMode : 'page';
  if (input.kind === 'instagram' && authMode === 'page' && !input.externalId) {
    return bad('Enter the Instagram account id (Instagram via Facebook Login uses the linked Page token).');
  }
  const requestedId = input.kind === 'instagram' ? input.externalId ?? null : null;
  const connected = await connectChannel({ kind: input.kind, authMode, externalId: requestedId, token: input.token });
  if (!connected.ok) return bad(connected.error, 422);
  const externalId = input.kind === 'facebook' ? connected.id : requestedId || connected.id;
  try {
    const channel = await prisma.brandVoiceChannel.create({
      data: {
        agentId: id, kind: input.kind, name: input.name || connected.name, externalId, authMode,
        tokenSealed: sealSecret(input.token), humanAgentTag: input.humanAgentTag, status: 'active',
      },
    });
    return NextResponse.json({ channel: serializeChannel(channel), account: connected.name }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return bad('That account is already connected to an agent.', 409);
    }
    throw error;
  }
}
