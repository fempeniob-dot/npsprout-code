import { prisma } from '@/lib/db';

/**
 * Perpetual new-user test accounts.
 *
 * Every sign-in of a listed email wipes that account back to the exact state a
 * brand-new direct signup has: no practice info, no website, no interview
 * answers, no activity — only the login itself (email, password hash, linked
 * OAuth accounts) survives. The account id is kept so nothing else breaks.
 *
 * Configure with PERPETUAL_NEW_USER_EMAILS (comma separated). Admin accounts
 * are never reset, whatever the list says.
 */
const DEFAULT_EMAILS = ['<REDACTED_CREDENTIAL>'];

export function perpetualNewUserEmails(): string[] {
  const raw = process.env.PERPETUAL_NEW_USER_EMAILS;
  const list = raw === undefined ? DEFAULT_EMAILS : raw.split(',');
  return list.map(e => e.trim().toLowerCase()).filter(Boolean);
}

export function isPerpetualNewUser(email?: string | null): boolean {
  if (!email) return false;
  return perpetualNewUserEmails().includes(email.trim().toLowerCase());
}

export type FreshUserFields = { role: string; plan: string; onboardingStage: string; signupSource: string };

/**
 * Resets one account to zero state. Returns the fresh user fields, or null when
 * the account is not eligible (unknown, admin, or not on the list).
 */
export async function resetPerpetualNewUser(userId: string): Promise<FreshUserFields | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { accounts: true },
  });
  if (!user || !isPerpetualNewUser(user.email) || user.role === 'admin') return null;

  const fresh = { role: 'user', plan: 'free', onboardingStage: 'completed', signupSource: 'direct' };

  await prisma.$transaction(async tx => {
    // Cascade delete removes every member record (practice info, website,
    // interview state, drafts, logs, progress, ...).
    await tx.user.delete({ where: { id: user.id } });
    await tx.user.create({
      data: {
        id: user.id,
        email: user.email,
        password: user.password,
        name: user.name,
        firstName: user.firstName,
        lastName: user.lastName,
        emailVerified: user.emailVerified,
        image: user.image,
        ...fresh,
        userType: 'solo',
        referralCode: user.referralCode,
        createdAt: new Date(),
      },
    });
    // Keep OAuth links so a Google sign-in still maps to this account.
    for (const a of user.accounts) {
      const { id: _id, userId: _u, ...rest } = a;
      await tx.account.create({ data: { ...rest, userId: user.id } });
    }
  });

  return fresh;
}
