import { prisma } from '@/lib/db';
import { ACTIVATION_EVENTS, ACTIVATION_EVENT_TYPE } from '@/lib/analytics/events';
import { ensureHistory, lockWebsite, mutateWebsite, type Author } from '@/lib/visual-builder/revisions';
import type { ActionAnswer } from './contract';

/**
 * Records, once, that this member's website went live. Call it after the website was read back as live, and
 * outside a transaction. It never throws: the website is live whether or not this is written down.
 */
export async function wentLive(userId: string, slug: string): Promise<void> {
  try {
    const event = { userId, eventType: ACTIVATION_EVENT_TYPE, eventName: ACTIVATION_EVENTS.WEBSITE_PUBLISHED };
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      await tx.userMilestone.upsert({ where: { userId_milestone: { userId, milestone: ACTIVATION_EVENTS.WEBSITE_PUBLISHED } }, update: {}, create: { userId, milestone: ACTIVATION_EVENTS.WEBSITE_PUBLISHED } });
      if (!(await tx.userEvent.findFirst({ where: event, select: { id: true } }))) await tx.userEvent.create({ data: { ...event, metadata: JSON.stringify({ slug, via: 'workspace' }), page: 'server' } });
    });
  } catch (e) { console.error('[website-workspace] milestone', e instanceof Error ? e.message : e); }
}

/** Visitors can no longer open the website. Doing it again changes nothing. */
export async function takeOffline(websiteId: string, author: Author): Promise<ActionAnswer> {
  const site = await prisma.visualWebsite.findFirst({ where: { id: websiteId, userId: author.id }, select: { published: true, publishedAt: true, publishedRevision: true } });
  const current = site && (await prisma.websiteSettings.findFirst({ where: { id: websiteId, userId: author.id }, select: { published: true } }));
  if (!site || !current) return { ok: false, code: 'invalid', error: 'This website is not live, so there is nothing to take offline.' };
  if (site.publishedAt || site.publishedRevision || current.published) {
    await prisma.$transaction(async tx => {
      // Lock VisualWebsite first, matching revisions.ts and move.ts.
      const locked = await lockWebsite(tx, websiteId, author.id);
      if (locked.published || locked.publishedAt || locked.publishedRevision) {
        // Whatever the newest draft is: going offline does not depend on which draft the member has seen.
        const { revision } = await ensureHistory(tx, locked, author);
        await mutateWebsite(tx, websiteId, author, { action: 'unpublish', confirm: true, revision });
        return;
      }
      // A moved copy that was never put live: take the older website offline without touching the copy, slug or older content.
      await tx.$queryRaw`SELECT id FROM "WebsiteSettings" WHERE id = ${websiteId} AND "userId" = ${author.id} FOR UPDATE`;
      const row = await tx.websiteSettings.findFirst({ where: { id: websiteId, userId: author.id }, select: { published: true } });
      if (row?.published) await tx.websiteSettings.update({ where: { id: websiteId }, data: { published: false } });
    }, { maxWait: 5000, timeout: 15_000 });
  }
  const [now, settings] = [
    await prisma.visualWebsite.findFirst({ where: { id: websiteId, userId: author.id }, select: { publishedAt: true, publishedRevision: true } }),
    await prisma.websiteSettings.findFirst({ where: { id: websiteId, userId: author.id }, select: { published: true } }),
  ];
  if (!now || now.publishedAt || now.publishedRevision || !settings || settings.published) return { ok: false, code: 'failed', error: "I couldn't confirm that your website is offline. Open it to check, then try again." };
  return { ok: true };
}
