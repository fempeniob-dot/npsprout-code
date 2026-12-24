'use server';

import { cookies } from 'next/headers';
import { auth } from '@/auth';
import { issueMemberLogin, MEMBER_LOGIN_COOKIE, MemberLoginDenied } from '@/lib/member-login';

/** Server actions enforce same-origin requests; credentials signIn handles its own CSRF. */
export async function prepareMemberLogin(memberId?: string) {
  try {
    const session = await auth();
    const ticket = await issueMemberLogin(session, memberId);
    const jar = await cookies();
    jar.set(MEMBER_LOGIN_COOKIE, ticket, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 60,
    });
    return { ticket };
  } catch (error) {
    console.error('[member login] Request rejected');
    return { error: error instanceof MemberLoginDenied ? error.message : 'Could not switch accounts. Please try again.' };
  }
}
