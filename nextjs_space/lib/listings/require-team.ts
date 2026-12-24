import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { TEAM_ROLE, TEAM_ROLE_DISABLED, teamName } from '@/lib/listings/auto-assign';
import { isInternalEmail } from '@/lib/internal-access';

export type TeamMe = { id: string; name: string; email: string; isAdmin: boolean };

/** Fulfillment-team (rep) or admin session, re-checked against the database on every call. */
export async function requireTeam(): Promise<{ me: TeamMe; response?: undefined } | { me?: undefined; response: NextResponse }> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { response: NextResponse.json({ error: 'Please sign in again' }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, name: true, firstName: true, lastName: true, email: true, role: true } });
  if (!user) return { response: NextResponse.json({ error: 'Please sign in again' }, { status: 401 }) };
  if (user.role === TEAM_ROLE_DISABLED) return { response: NextResponse.json({ error: 'Your team access has been switched off. Please contact your admin.', disabled: true }, { status: 403 }) };
  // Admin powers need the role AND the internal allowlist (same rule as the fulfillment layout and Admin Hub).
  const isAdmin = user.role === 'admin' && isInternalEmail(user.email);
  if (user.role !== TEAM_ROLE && !isAdmin) return { response: NextResponse.json({ error: 'This page is for the fulfillment team' }, { status: 403 }) };
  return { me: { id: user.id, name: teamName(user), email: user.email, isAdmin } };
}
