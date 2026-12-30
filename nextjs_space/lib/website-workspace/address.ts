import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import type { Db } from './facts';

/**
 * The web address of a practice website, `/practice/{address}`. An address one member had is never given to
 * another one: a patient with an old card would land on someone else's website. There is no table for old
 * addresses, so they are in one row. Every change locks that row first, so two members cannot get the same one.
 */
const KEY = 'website_old_addresses';
type Old = Record<string, string>;

/** Small letters, numbers and dashes, 3 to 60, not starting or ending with a dash. Null for anything else. */
export function cleanAddress(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 200) return null;
  const address = value.trim().toLowerCase();
  return address.length >= 3 && address.length <= 60 && /^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(address) ? address : null;
}

async function lockOld(tx: Db): Promise<Old> {
  await tx.adminConfig.createMany({ data: [{ key: KEY, category: 'website', label: 'Old website addresses. Never given to another member.', value: { addresses: {} } }], skipDuplicates: true });
  await tx.$queryRaw`SELECT id FROM "AdminConfig" WHERE key = ${KEY} FOR UPDATE`;
  const value = (await tx.adminConfig.findUnique({ where: { key: KEY }, select: { value: true } }))?.value as { addresses?: Old } | undefined;
  return { ...value?.addresses };
}
async function isTaken(tx: Db, old: Old, userId: string, address: string): Promise<boolean> {
  if (Object.entries(old).some(([was, owner]) => was === address && owner !== userId)) return true;
  const slug = { equals: address, mode: 'insensitive' as const }, userIdNot = { not: userId };
  return !!(await tx.websiteSettings.findFirst({ where: { slug, userId: userIdNot }, select: { id: true } })) || !!(await tx.archivedWebsite.findFirst({ where: { slug, userId: userIdNot }, select: { id: true } }));
}

/** For a website that gets its first address: the wanted one, or the same with a number when it is taken. Call it inside the transaction that makes the website. */
export async function freeAddress(tx: Db, userId: string, wanted: string): Promise<string> {
  const old = await lockOld(tx);
  for (let n = 1; n < 50; n += 1) { const address = n === 1 ? wanted : `${wanted}-${n}`; if (!(await isTaken(tx, old, userId, address))) return address; }
  throw new Error('No free website address was found.');
}

/** Changes the address at once and keeps the old one for this member. */
export async function changeAddress(websiteId: string, userId: string, address: string): Promise<'ok' | 'taken' | 'failed'> {
  try {
    const free = await prisma.$transaction(async tx => {
      const old = await lockOld(tx);
      await tx.$queryRaw`SELECT id FROM "WebsiteSettings" WHERE id = ${websiteId} AND "userId" = ${userId} FOR UPDATE`;
      const site = await tx.websiteSettings.findFirst({ where: { id: websiteId, userId }, select: { slug: true } });
      if (!site) throw new Error('No website');
      if (site.slug === address) return true;
      if (await isTaken(tx, old, userId, address)) return false;
      await tx.websiteSettings.update({ where: { id: websiteId }, data: { slug: address } });
      await tx.adminConfig.update({ where: { key: KEY }, data: { value: { addresses: { ...old, [site.slug.toLowerCase()]: userId } } as Prisma.InputJsonValue } });
      return true;
    }, { maxWait: 5000, timeout: 15_000 });
    if (!free) return 'taken';
  } catch (e) {
    if ((e as { code?: string })?.code === 'P2002') return 'taken';
    throw e;
  }
  return (await prisma.websiteSettings.findUnique({ where: { id: websiteId }, select: { slug: true } }))?.slug === address ? 'ok' : 'failed';
}
