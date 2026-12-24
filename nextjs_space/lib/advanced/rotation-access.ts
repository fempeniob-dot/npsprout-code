import { prisma } from '@/lib/db';

/**
 * Smart Rotation is a real Pro feature. This is the single server-side entitlement
 * check used by every /api/smart-rotation route so a non-Pro account can never reach
 * the engine, candidates or AI even by calling the API directly.
 *
 * Pro members pass. Admins always pass (for support/testing). Everyone else is blocked.
 * Pass the signed-in session user (needs either `id` or `email`).
 */
export async function rotationEntitled(
  user: { id?: string | null; email?: string | null } | undefined | null,
): Promise<boolean> {
  if (!user) return false;
  const row = user.id
    ? await prisma.user.findUnique({ where: { id: user.id }, select: { plan: true, role: true } })
    : user.email
      ? await prisma.user.findUnique({ where: { email: user.email }, select: { plan: true, role: true } })
      : null;
  return !!row && (row.role === 'admin' || row.plan === 'pro');
}
