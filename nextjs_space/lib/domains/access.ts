import 'server-only';

import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { domainPracticeAllowed, domainSalesEnabled } from './config';

export type DomainStartSite = {
  sharedUrl: string | null;
  published: boolean;
  hasLegacyDomain: boolean;
};

export type DomainAccess =
  | { state: 'disabled' | 'anonymous' | 'restricted'; site?: never }
  | { state: 'allowed'; site: DomainStartSite };

/** Read-only, owner-scoped entry gate. No caller-supplied practice identifier. */
export async function getDomainAccess(): Promise<DomainAccess> {
  if (!domainSalesEnabled()) return { state: 'disabled' };
  const session = await auth();
  if (!session?.user?.id) return { state: 'anonymous' };
  // Account-preview actors must never expose the real account's domain controls.
  if (session.user.previewActor || !domainPracticeAllowed(session.user.id)) {
    return { state: 'restricted' };
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      role: true,
      websiteSettings: { select: { slug: true, published: true, customDomain: true } },
    },
  });
  if (!user || !['user', 'admin'].includes(user.role)) return { state: 'restricted' };
  const site = user.websiteSettings;
  return {
    state: 'allowed',
    site: {
      // Use the persisted slug, never a draft input or an invented address.
      sharedUrl: site?.slug ? `https://npsprout.com/practice/${encodeURIComponent(site.slug)}` : null,
      published: Boolean(site?.published),
      hasLegacyDomain: Boolean(site?.customDomain),
    },
  };
}
