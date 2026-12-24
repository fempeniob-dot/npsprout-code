export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { pushConfigured, sendPushToPractice } from '@/lib/messaging/alerts';

/**
 * IN-07 push devices for the signed-in practice.
 *  GET    → { configured, publicKey, devices }
 *  POST   { subscription }  register this browser (upsert on endpoint)
 *  DELETE { endpoint }      forget this browser
 *  PATCH  { test: true }    send a test alert to every registered device
 */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const devices = await prisma.msgPushSubscription.findMany({ where: { userId }, select: { endpoint: true, userAgent: true, createdAt: true, lastSentAt: true }, orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ configured: pushConfigured(), publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null, devices });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };
  const sub = body.subscription;
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return NextResponse.json({ error: 'Missing subscription.' }, { status: 400 });
  const userAgent = (req.headers.get('user-agent') || '').slice(0, 200);
  await prisma.msgPushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    update: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent },
    create: { userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!body.endpoint) return NextResponse.json({ error: 'Missing endpoint.' }, { status: 400 });
  await prisma.msgPushSubscription.deleteMany({ where: { userId, endpoint: body.endpoint } });
  return NextResponse.json({ ok: true });
}

export async function PATCH() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const r = await sendPushToPractice(userId, { kind: 'test', tag: 'np-test', title: 'NP Sprout alerts are on', body: 'You will hear about handoffs and crisis messages here.', url: '/inbox?tab=messages' });
  return NextResponse.json(r);
}
