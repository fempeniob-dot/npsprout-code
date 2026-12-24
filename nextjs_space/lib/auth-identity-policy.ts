import { prisma } from '@/lib/db';
import { consumeOAuthLinkGrant } from '@/lib/email-auth';

/** Provider subjects identify accounts; unverified email claims never merge member data. */
export async function checkOAuthIdentity(
  user: { email?: string | null },
  account: { type: string; provider: string; providerAccountId: string } | null,
  profile?: { email?: string | null; email_verified?: unknown },
  emailProof?: { grant?: string; browser?: string },
): Promise<boolean | string> {
  if (!account || account.type !== 'oauth') return true;
  const email = user.email?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '/auth/error?error=EmailRequired';
  if (['google', 'apple'].includes(account.provider) && profile?.email_verified !== true && profile?.email_verified !== 'true') return false;
  const linked = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider: account.provider, providerAccountId: account.providerAccountId } },
    select: { user: { select: { id: true, email: true, role: true } } },
  });
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (linked?.user.role === 'fulfillment_disabled' || existing?.role === 'fulfillment_disabled') return false;
  if (linked && existing && linked.user.id !== existing.id) return '/auth/error?error=OAuthAccountNotLinked';
  // Verify the mailbox on first Microsoft use, including new accounts, to prevent pre-account takeover.
  // Returning users are identified by their already-linked provider subject.
  if (account.provider === 'microsoft-entra-id' && !linked) {
    const proven = await consumeOAuthLinkGrant(emailProof?.grant, emailProof?.browser, email);
    if (!proven) return '/auth/email?method=code&connect=microsoft';
  }
  return true;
}
