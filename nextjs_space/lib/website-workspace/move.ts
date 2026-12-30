import { load } from 'cheerio';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { stable } from '@/lib/visual-builder/comparison';
import { calendarHost, renderNode, validateDocument } from '@/lib/visual-builder/render';
import { snapshot, type Author } from '@/lib/visual-builder/revisions';
import type { Page, WebsiteDocument } from '@/lib/visual-builder/types';
import { CALENDAR, CALENDAR_ATTRIBUTE, type ActionAnswer, type ActionCode, type MovedCopy } from './contract';
import type { Db } from './facts';
import { isLoom, isOlder, loadOlder, moveOffer, olderContents, type PageContents } from './older';
import { MOVED, isMovedCopy } from './publishing';

type Check = MovedCopy['checks'][number];
/** What to look at in a moved copy, and whether the member closed that list. One small row, because there is no table for it. */
const checksKey = (websiteId: string) => `website_moved:${websiteId}`;

class Refused extends Error { constructor(public code: ActionCode, message: string) { super(message); } }
const SAFE = 'Your older website has not changed.';

/** Only letters and numbers count, so spaces, quotes and capitals never make two equal texts look different. */
const bare = (words: string) => words.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** The same picture with or without the name of our own website in front. */
const spellings = (url: string) => { try { const { pathname, search } = new URL(url, 'https://npsprout.com'); return [url, ...(url.startsWith('/') || /\bnpsprout\.com$/.test(new URL(url).hostname) ? [pathname + search] : [])]; } catch { return [url]; } };

/** Everything the older page shows and the copy does not, in words for the member. */
export function compareCopy(older: PageContents[], copy: WebsiteDocument): Check[] {
  const styles = JSON.stringify([copy.project.styles, copy.sourceDesign?.css]).replace(/\\/g, '');
  return older.flatMap(({ id, name, words, reviews, pictures, videos, calendar }) => {
    const page = copy.project.pages.find(item => item.id === id)!, html = renderNode(page.frames[0].component), $ = load(html), text = bare($.text());
    const links = `${$('[src],[style],[poster]').toArray().map(item => [$(item).attr('src'), $(item).attr('style'), $(item).attr('poster')].join(' ')).join(' ')} ${JSON.stringify(page).replace(/\\/g, '')} ${styles}`;
    const shown = (url: string) => spellings(url).some(item => links.includes(item)), lost = (list: string[]) => list.some(item => !!bare(item) && !text.includes(bare(item)));
    const said = [
      ...videos.filter(url => !shown(url)).map(url => (isLoom(url) ? 'the Loom video was not copied.' : 'a video was not copied.')),
      ...(lost(reviews) ? ['Patient reviews are not copied.'] : []),
      ...(lost(words) ? ['some text was not copied.'] : []),
      ...(pictures.some(url => !shown(url)) ? ['a picture was not copied.'] : []),
      ...(calendar && !$(`iframe[${CALENDAR_ATTRIBUTE}="${CALENDAR}"][src]`).toArray().some(frame => calendarHost($(frame).attr('src')) === calendarHost(calendar)) ? ['the booking calendar was not copied.'] : []),
    ];
    return said.map(line => ({ page: name, text: line }));
  });
}

const filled = (page: Page | undefined) => { const inside = page?.frames[0]?.component.components; return !!page && page.visible !== false && !!inside?.length; };

/**
 * Saves the copy as the first draft, with a protected first version. The copy comes from the member's browser,
 * so it goes through the same cleaning as every draft and has to hold every page of the offer.
 */
export async function moveWebsite(websiteId: string, author: Author, input: { stamp: string; document: unknown }): Promise<ActionAnswer> {
  let copy: WebsiteDocument;
  const incomplete = { ok: false, code: 'invalid', error: `The copy was not complete, so nothing was saved. ${SAFE}` } as const;
  try { copy = validateDocument(input.document); } catch { return incomplete; }
  try {
    await prisma.$transaction(async tx => {
      // The new row comes first: of two requests at the same moment, the second one waits here and then finds it.
      const { count } = await tx.visualWebsite.createMany({ data: [{ id: websiteId, userId: author.id, draft: copy as unknown as Prisma.InputJsonValue, revision: 1 }], skipDuplicates: true });
      if (!count) throw new Refused('exists', 'You already have a draft in this builder, so nothing was copied.');
      await tx.$queryRaw`SELECT id FROM "WebsiteSettings" WHERE id = ${websiteId} AND "userId" = ${author.id} FOR UPDATE`;
      const row = await loadOlder(tx, author.id);
      if (!row || row.id !== websiteId || !isOlder(row)) throw new Refused('invalid', 'There is no older website to move.');
      const offer = moveOffer(row);
      if (!offer.can) throw new Refused('failed', `Our team has to look at this website first, so nothing was copied. ${SAFE}`);
      if (offer.stamp !== input.stamp) throw new Refused('changed', 'Your older website changed in the meantime, so nothing was copied. Try again.');
      const ready = offer.pages.every(page => { const found = copy.project.pages.find(item => item.id === page.id); return filled(found) && found!.slug === page.slug; });
      if (!ready || copy.homePage !== offer.pages[0].id) throw new Refused('invalid', incomplete.error);
      const site = (await tx.visualWebsite.findFirst({ where: { id: websiteId, userId: author.id } }))!;
      await snapshot(tx, site, author, copy, { type: 'automatic', reason: MOVED, name: MOVED, protected: true });
      const value = { checks: compareCopy(olderContents(row), copy), closed: false };
      await tx.adminConfig.upsert({ where: { key: checksKey(websiteId) }, create: { key: checksKey(websiteId), category: 'website', value }, update: { value } });
    }, { maxWait: 5000, timeout: 20_000 });
  } catch (e) {
    if (e instanceof Refused) return { ok: false, code: e.code, error: e.message };
    throw e;
  }
  const saved = await prisma.visualWebsite.findFirst({ where: { id: websiteId, userId: author.id }, select: { draft: true } });
  if (!saved || stable(validateDocument(saved.draft)) !== stable(copy)) return { ok: false, code: 'failed', error: `I couldn't confirm that the copy was saved. ${SAFE}` };
  return { ok: true };
}

/** The list for a moved copy that was never live, or null for any other website. */
export async function movedCopy(db: Db, websiteId: string): Promise<Pick<MovedCopy, 'checks' | 'closed'> | null> {
  if (!(await isMovedCopy(db, websiteId))) return null;
  const value = (await db.adminConfig.findUnique({ where: { key: checksKey(websiteId) }, select: { value: true } }))?.value as { checks?: Check[]; closed?: boolean } | undefined;
  return { checks: Array.isArray(value?.checks) ? value!.checks : [], closed: value?.closed === true };
}

/** "Leave it like this". */
export async function closeChecks(websiteId: string): Promise<ActionAnswer> {
  const now = await movedCopy(prisma, websiteId);
  if (!now) return { ok: false, code: 'invalid', error: 'There is no list to close.' };
  if (!now.closed) { const value = { ...now, closed: true }; await prisma.adminConfig.upsert({ where: { key: checksKey(websiteId) }, create: { key: checksKey(websiteId), category: 'website', value }, update: { value } }); }
  return (await movedCopy(prisma, websiteId))?.closed ? { ok: true } : { ok: false, code: 'failed', error: "I couldn't close the list. Try again." };
}
