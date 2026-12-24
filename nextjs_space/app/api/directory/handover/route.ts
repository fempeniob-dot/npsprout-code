export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { consumeHandoverToken, lookupHandoverToken } from '@/lib/listings/handover';

// Member-facing credential retrieval for an account NP Sprout handed over.
// GET  ?token=...  -> validate the link WITHOUT consuming it (page first render).
// POST { token }   -> consume once: reveal the login + password, then the link dies.
// Both require the signed-in member to own the token.

export async function GET(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const token = String(req.nextUrl.searchParams.get('token') || '');
  if (!token) return NextResponse.json({ error: 'Missing link' }, { status: 400 });
  const look = await lookupHandoverToken(token);
  if (!look.ok) return NextResponse.json({ ok: false, reason: look.reason }, { status: look.reason === 'not_found' ? 404 : 410 });
  if (look.token.userId !== userId) return NextResponse.json({ ok: false, reason: 'wrong_user' }, { status: 403 });
  return NextResponse.json({ ok: true, platformName: look.platformName });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const token = String(body?.token || '');
  if (!token) return NextResponse.json({ error: 'Missing link' }, { status: 400 });
  const result = await consumeHandoverToken(token, userId);
  if (!result.ok) {
    const status = result.reason === 'not_found' ? 404 : result.reason === 'wrong_user' ? 403 : 410;
    return NextResponse.json({ ok: false, reason: result.reason }, { status });
  }
  return NextResponse.json({
    ok: true,
    platformName: result.platformName,
    email: result.email,
    password: result.password,
    passwordUnreadable: result.passwordUnreadable,
  });
}
