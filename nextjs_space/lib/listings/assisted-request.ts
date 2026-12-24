import { prisma } from '@/lib/db';
import { DIRECTORY_CHANNELS, FREE_LISTING_CAP } from './directory-channels';

export class DirectoryRequestError extends Error {
  constructor(public code: string, message: string, public status: number) { super(message); }
}

/** Preference + one fulfillment row + history commit together. Lock the member to serialize
 * repeated toggles and allowance checks, including different directories in separate tabs. */
export async function setAssistedRequest(input: { userId: string; email: string; channelSlug: string; visible: boolean; isPaid: boolean }) {
  const { userId, email, channelSlug, visible, isPaid } = input;
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const channel = DIRECTORY_CHANNELS.find(c => c.slug === channelSlug)!;
    const pref = await tx.directoryListingPref.findUnique({ where: { userId_channelSlug: { userId, channelSlug } } });
    if (visible) {
      const cfg = await tx.adminConfig.findUnique({ where: { key: 'listings_paused' } });
      if (cfg && Array.isArray(cfg.value) && cfg.value.includes(channelSlug)) throw new DirectoryRequestError('paused', `${channel.name} is temporarily unavailable for new requests.`, 409);
      if (!isPaid && channel.tier === 'free' && !pref?.visible) {
        const count = await tx.directoryListingPref.count({ where: { userId, visible: true, channelSlug: { in: DIRECTORY_CHANNELS.filter(c => c.tier === 'free').map(c => c.slug) } } });
        if (count >= FREE_LISTING_CAP) throw new DirectoryRequestError('cap', `Free plans can manage up to ${FREE_LISTING_CAP} free listings. Upgrade for unlimited.`, 403);
      }
    }
    const where = { userId_platform: { userId, platform: channelSlug } };
    const old = await tx.listingStatus.findUnique({ where });
    const retained = ['live', 'submitted', 'assist_requested', 'assist_in_progress', 'needs_np_action', 'in_progress'];
    const status = visible ? (old && retained.includes(old.status) ? old.status : 'assist_requested') : old && old.status !== 'live' ? 'paused' : old?.status ?? 'not_started';
    const newRequest = visible && (!old || !retained.includes(old.status));
    const now = new Date();
    await tx.directoryListingPref.upsert({ where: { userId_channelSlug: { userId, channelSlug } }, create: { userId, channelSlug, visible }, update: { visible } });
    const row = visible
      ? await tx.listingStatus.upsert({ where, create: { userId, platform: channelSlug, status, lane: 'assisted', assistRequestedAt: now }, update: { status, lane: 'assisted', ...(newRequest ? { assistRequestedAt: now } : {}) } })
      : old && status !== old.status ? await tx.listingStatus.update({ where, data: { status } }) : old;
    if (pref?.visible !== visible || newRequest) {
      await tx.listingEvent.create({ data: { userId, publisher: channelSlug, kind: visible ? 'requested' : 'cancelled', actor: email, actorType: 'np', fromStatus: old?.status ?? null, toStatus: status, note: visible ? 'Assisted listing requested. Staff will review the saved profile and submit manually.' : 'Request paused. This does not remove an existing external listing.' } });
    }
    const freeEnabled = await tx.directoryListingPref.count({ where: { userId, visible: true, channelSlug: { in: DIRECTORY_CHANNELS.filter(c => c.tier === 'free').map(c => c.slug) } } });
    return { row, status, newRequest, freeEnabled, requestedAt: row?.assistRequestedAt ?? null };
  });
}
