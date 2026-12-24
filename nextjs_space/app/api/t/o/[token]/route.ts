export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { OPEN_IGNORE_WINDOW_MS } from '@/lib/outreach/rules';

// 1x1 transparent GIF
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

function gif() {
  return new NextResponse(GIF, { status: 200, headers: { 'Content-Type': 'image/gif', 'Cache-Control': 'no-store, no-cache, must-revalidate, private', Pragma: 'no-cache', 'Content-Length': String(GIF.length) } });
}

/**
 * Open pixel: /api/t/o/<trackingToken>.gif
 * Opens are DIRECTIONAL (Apple Mail Privacy / Gmail proxies prefetch). We
 * ignore hits within seconds of the send and never move a stage on an open.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token: raw } = await params;
  const token = (raw || '').replace(/\.gif$/i, '');
  if (!token || token.length > 64) return gif();
  try {
    const email = await prisma.outreachEmail.findUnique({ where: { trackingToken: token }, select: { id: true, contactId: true, sentAt: true, openedAt: true, isTest: true, status: true } });
    if (!email || email.isTest || !email.sentAt) return gif();
    const now = new Date();
    if (now.getTime() - email.sentAt.getTime() < OPEN_IGNORE_WINDOW_MS) return gif();
    const first = !email.openedAt;
    await prisma.outreachEmail.update({
      where: { id: email.id },
      data: {
        openedAt: email.openedAt ?? now,
        lastOpenedAt: now,
        openCount: { increment: 1 },
        ...(first && (email.status === 'sent' || email.status === 'delivered') ? { status: 'opened' } : {}),
      },
    });
    if (first && email.contactId) {
      await prisma.contactActivity.create({ data: { contactId: email.contactId, type: 'email_opened', description: 'Email opened (directional — mail apps may prefetch)', metadata: { emailId: email.id } } });
    }
  } catch (e) {
    console.error('open pixel failed', e);
  }
  return gif();
}
