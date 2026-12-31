export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { isChannelEnabled } from '@/lib/messaging/flags';
import { PRETEND_CODES, PRETEND_NUMBER_CODES, SIGN_IN_COOKIE, SIGN_IN_PATH, checkState, kindOfCookie } from '@/lib/messaging/meta-connect';
import { pretendMetaEnabled } from '@/lib/messaging/providers/simulated-meta';

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
};
const LABELS: Record<(typeof PRETEND_CODES | typeof PRETEND_NUMBER_CODES)[number], string> = {
  approve: 'Allow',
  leave_out: 'Leave out a permission',
  no_account: 'Share no account',
  several: 'Share several accounts',
  ended: 'Allow, but the permission ends right away',
  number_not_ready: 'Allow, but the number is not ready',
  number_has_pin: 'Allow, but the number has a PIN',
};
const page = (body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Test sign-in</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:26rem;margin:3rem auto;padding:0 1rem;color:#222;background:#fff}a{display:block;padding:.75rem 1rem;margin:.5rem 0;border:1px solid #666;border-radius:.5rem;color:#222}</style></head><body><main><h1>Test sign-in</h1>${body}</main></body></html>`,
    { status, headers: HEADERS },
  );

/** Stands in for Meta's sign-in in pretend mode only, for the member who started it. Every choice goes back through the real callback. */
export async function GET(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  const cookie = req.cookies.get(SIGN_IN_COOKIE)?.value;
  if (!pretendMetaEnabled() || !isChannelEnabled(kindOfCookie(cookie) ?? 'facebook') || !userId || freeUserPreviewActive(session)) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  const state = new URL(req.url).searchParams.get('state');
  const kind = checkState(state, cookie, userId);
  if (!kind) return page('<p>This test sign-in is too old or was not started here. Go back to your inbox and start again.</p><a href="/inbox">Back to the inbox</a>', 400);
  const link = (query: Record<string, string>, label: string) => `<a href="${SIGN_IN_PATH}/callback?${new URLSearchParams({ ...query, state: state! }).toString().replace(/&/g, '&amp;')}">${label}</a>`;
  return page(
    `<p>This page is only for testing ${{ facebook: 'Messenger', instagram: 'Instagram', whatsapp: 'WhatsApp' }[kind]}. No real account is used. Choose what happens next.</p>${[...PRETEND_CODES, ...(kind === 'whatsapp' ? PRETEND_NUMBER_CODES : [])].map((code) => link({ code }, LABELS[code])).join('')}${link({ error: 'access_denied', error_reason: 'user_denied' }, 'Cancel')}`,
  );
}
