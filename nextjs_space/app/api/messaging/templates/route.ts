export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import type { WhatsAppTemplatesResponse } from '@/lib/messaging/channel-contracts';
import { connectedAccount, needsConnectingAgain, tokenEnded } from '@/lib/messaging/channels';
import { getInboxFlags } from '@/lib/messaging/flags';
import { listTemplates } from '@/lib/messaging/whatsapp-templates';

const HEADERS = { 'Cache-Control': 'private, no-store' };
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status, headers: HEADERS });

// GET /api/messaging/templates: the approved WhatsApp templates of the signed-in practice. Asked when the member opens the template screen.
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return refuse('Unauthorized', 401);
  if (freeUserPreviewActive(session)) return refuse('Templates cannot be shown in preview mode.', 403);
  if (!getInboxFlags().whatsapp) return refuse('WhatsApp is not available yet.', 403);
  try {
    const rows = await prisma.brandVoiceChannel.findMany({ where: { userId, kind: 'whatsapp' }, select: { id: true, userId: true, kind: true, status: true, externalId: true, tokenSealed: true, meta: true } });
    const account = connectedAccount(rows, 'whatsapp');
    if (!account) return refuse('Connect WhatsApp first.', 409);
    if (account.status !== 'active' || tokenEnded(account.meta)) return refuse(needsConnectingAgain('whatsapp'), 409);
    const r = await listTemplates(account);
    if (!r.ok) return r.why === 'auth' ? refuse(needsConnectingAgain('whatsapp'), 409) : refuse('WhatsApp did not answer. Try again.', 502);
    const answer: WhatsAppTemplatesResponse = { templates: r.templates, ...(r.stale ? { stale: true } : {}) };
    return NextResponse.json(answer, { headers: HEADERS });
  } catch (e) {
    console.error('[messaging] templates not listed', e instanceof Error ? e.name : 'error');
    return refuse('Your templates could not be loaded. Try again.', 500);
  }
}
