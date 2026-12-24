export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { SWITCH_TTL_MS, TEAM_RETURN_COOKIE, makeSwitchToken, readSwitchToken, returnCookieOptions } from '@/lib/team-switch';

/** An admin who used "Sign in as rep" goes back to their own account. Only works in the browser that switched. */
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const ret = readSwitchToken(req.cookies.get(TEAM_RETURN_COOKIE)?.value, 'return');
    if (!ret || ret.rep !== session.user.id) {
      return NextResponse.json({ error: 'This browser did not switch from an admin account. Sign out and sign in as the admin.' }, { status: 403 });
    }
    const res = NextResponse.json({ ok: true, switchToken: makeSwitchToken({ k: 'back', sub: ret.adm, adm: ret.adm, rep: ret.rep }, SWITCH_TTL_MS) });
    res.cookies.set(TEAM_RETURN_COOKIE, '', returnCookieOptions(0));
    return res;
  } catch (e: any) {
    console.error('[fulfillment switch-back]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}
