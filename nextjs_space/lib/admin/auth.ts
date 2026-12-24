import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';

export type AdminUser = { id: string; email: string; name: string | null };

/**
 * Resolve the signed-in admin for an Admin Hub API route.
 * Returns `{ admin }` on success or `{ response }` (401/403) to return directly.
 */
export async function requireAdmin(): Promise<{ admin: AdminUser; response?: undefined } | { admin?: undefined; response: NextResponse }> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, email: true, name: true, role: true } });
  if (!user || user.role !== 'admin' || !isInternalEmail(user.email)) return { response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  return { admin: { id: user.id, email: user.email, name: user.name } };
}
