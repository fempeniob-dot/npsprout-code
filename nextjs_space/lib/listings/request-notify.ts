import { prisma } from '@/lib/db';
import { notifyAdminsNewListingRequest } from '@/lib/listings/notify';

/** Repeat on/off toggles email the Listings Ops team at most once per listing per window. */
export const REQUEST_NOTIFY_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Email Listings Ops about a new request unless this listing was already notified within the cooldown.
 * The cooldown stamp is claimed atomically (one conditional update), so two toggles arriving at the same
 * moment cannot both send. The request, status and history are recorded by the caller either way.
 */
export async function notifyListingRequestOnce(input: {
  userId: string;
  platform: string;
  publisherName: string;
  now?: Date;
}): Promise<{ claimed: boolean; sent: number }> {
  const now = input.now ?? new Date();
  const claim = await prisma.listingStatus.updateMany({
    where: {
      userId: input.userId,
      platform: input.platform,
      OR: [{ requestNotifiedAt: null }, { requestNotifiedAt: { lt: new Date(now.getTime() - REQUEST_NOTIFY_COOLDOWN_MS) } }],
    },
    data: { requestNotifiedAt: now },
  });
  if (claim.count !== 1) return { claimed: false, sent: 0 };
  const res = await notifyAdminsNewListingRequest({ userId: input.userId, publisherName: input.publisherName, publisherSlug: input.platform });
  return { claimed: true, sent: res.sent };
}
