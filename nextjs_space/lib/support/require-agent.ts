import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { TEAM_ROLE, teamName } from '@/lib/listings/auto-assign';

export type SupportAgentMe = { id: string; name: string; email: string; isAdmin: boolean };

/** Admin, or a fulfillment rep with the per-rep `supportAgent` switch on. Re-checked against the database on every call. */
export async function requireSupportAgent(): Promise<{ me: SupportAgentMe; response?: undefined } | { me?: undefined; response: NextResponse }> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { response: NextResponse.json({ error: 'Please sign in again' }, { status: 401 }) };
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, firstName: true, lastName: true, email: true, role: true, supportAgent: true },
  });
  if (!user) return { response: NextResponse.json({ error: 'Please sign in again' }, { status: 401 }) };
  const isAdmin = user.role === 'admin';
  if (!isAdmin && !(user.role === TEAM_ROLE && user.supportAgent)) {
    return { response: NextResponse.json({ error: 'Support chat is not switched on for your account', forbidden: true }, { status: 403 }) };
  }
  return { me: { id: user.id, name: teamName(user), email: user.email, isAdmin } };
}

/** Everyone who should see the support queue: admins + reps with the switch on. */
export async function listSupportAgents() {
  const rows = await prisma.user.findMany({
    where: { OR: [{ role: 'admin' }, { role: TEAM_ROLE, supportAgent: true }] },
    select: { id: true, name: true, firstName: true, lastName: true, email: true, role: true, supportPresence: { select: { lastSeenAt: true } } },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((u) => ({ id: u.id, name: teamName(u), email: u.email, isAdmin: u.role === 'admin', lastSeenAt: u.supportPresence?.lastSeenAt ?? null }));
}
