export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { connectedAccount, tokenEnded } from '@/lib/messaging/channels';
import { isChannelEnabled } from '@/lib/messaging/flags';
import { isMetaSignInKind, startSignIn } from '@/lib/messaging/meta-connect';
import type { ChannelConnectResponse } from '@/lib/messaging/channel-contracts';

const HEADERS = { 'Cache-Control': 'private, no-store' };
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status, headers: HEADERS });

// POST /api/messaging/channels/connect { kind: 'facebook' | 'instagram' | 'whatsapp' } — where the browser goes to sign in. Anything else in the request is ignored.
export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return refuse('Unauthorized', 401);
  if (freeUserPreviewActive(session)) return refuse('Changes cannot be saved in preview mode.', 403);
  const raw = (await req.json().catch(() => null)) as { kind?: unknown } | null;
  const kind = raw?.kind;
  if (!isMetaSignInKind(kind)) return refuse('Choose Messenger, Instagram or WhatsApp.', 400);
  const app = { facebook: 'Messenger', instagram: 'Instagram', whatsapp: 'WhatsApp' }[kind];
  // WhatsApp has a switch of its own.
  if (!isChannelEnabled(kind)) return refuse(kind === 'whatsapp' ? 'WhatsApp is not available yet.' : 'Messenger and Instagram are not available yet.', 403);

  try {
    const rows = await prisma.brandVoiceChannel.findMany({ where: { userId, kind }, select: { kind: true, status: true, externalId: true, meta: true } });
    const current = connectedAccount(rows, kind);
    if (current?.status === 'active' && !tokenEnded(current.meta)) return refuse(`${app} is already connected.`, 409);
    const started = startSignIn(userId, kind);
    if (!started) return refuse(`${app} is not available yet.`, 403);
    const answer: ChannelConnectResponse = { authorizeUrl: started.authorizeUrl };
    const res = NextResponse.json(answer, { headers: HEADERS });
    res.cookies.set(started.cookie);
    return res;
  } catch (e) {
    console.error('[messaging] connect not started', e instanceof Error ? e.name : 'error');
    return refuse(`${app} could not be connected right now. Try again.`, 500);
  }
}
