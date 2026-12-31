export const dynamic = 'force-dynamic';
export const maxDuration = 120;

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { isChannelEnabled } from '@/lib/messaging/flags';
import { SIGN_IN_COOKIE, checkState, finishSignIn, kindOfCookie, signInCookie, useStateOnce } from '@/lib/messaging/meta-connect';
import type { ChannelConnectResult, MetaSignInKind } from '@/lib/messaging/channel-contracts';

/**
 * Back to the inbox with only the kind and the result. This request carries Meta's code, so nothing about it is kept or passed on.
 * The address is a path on this same site, never one from the request.
 */
function back(kind: MetaSignInKind, result: ChannelConnectResult) {
  const res = new NextResponse(null, {
    status: 303,
    headers: { Location: `/inbox?connect=${kind}&result=${result}`, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  });
  res.cookies.set(signInCookie(''));
  return res;
}

// GET /api/messaging/channels/oauth/meta/callback?code&state — Meta (or the "Test sign-in" page) sends the member here.
export async function GET(req: NextRequest) {
  const query = new URL(req.url).searchParams;
  const state = query.get('state');
  const cookie = req.cookies.get(SIGN_IN_COOKIE)?.value;
  let kind: MetaSignInKind = kindOfCookie(cookie) ?? 'facebook';
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return back(kind, 'expired');
    if (freeUserPreviewActive(session) || !isChannelEnabled(kind)) return back(kind, 'failed');
    const started = checkState(state, cookie, userId);
    if (!started || !(await useStateOnce(state!))) return back(kind, 'expired');
    kind = started;
    if (query.get('error')) return back(kind, query.get('error') === 'access_denied' ? 'cancelled' : 'failed');
    const code = query.get('code');
    return back(kind, code ? await finishSignIn(userId, kind, code) : 'failed');
  } catch (e) {
    console.error('[messaging] sign-in not finished', e instanceof Error ? e.name : 'error');
    return back(kind, 'failed');
  }
}
