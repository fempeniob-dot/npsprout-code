import type { Prisma } from '@prisma/client';
import type { PracticeFacts } from '@/lib/visual-builder/checkup';
import type { RequiredPart } from './contract';

/** The normal client or an open transaction. There is one database connection, so a step inside a transaction must use its own. */
export type Db = Prisma.TransactionClient;

/** The same facts Webster's check-up uses (np_check_website), so the screen, the server and Webster agree on what is missing. */
export async function practiceFacts(db: Db, userId: string): Promise<PracticeFacts> {
  const practice = await db.practiceProfile.findUnique({ where: { userId }, select: { credentials: true, phone: true, contactEmail: true, bookingLink: true } });
  const user = await db.user.findUnique({ where: { id: userId }, select: { name: true, lastName: true } });
  return { ...practice, ownerName: user?.lastName || user?.name };
}

export const PART_NAMES: Record<RequiredPart, string> = { name: 'name and credentials', headline: 'headline', about: 'about text', services: 'services', contact: 'phone number or email' };
