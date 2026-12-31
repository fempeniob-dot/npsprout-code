import { syncWebsiteChatLiveStatus } from '@/lib/messaging/channels';
import { checkWebsite } from '@/lib/visual-builder/checkup';
import { renderDocument } from '@/lib/visual-builder/render';
import { BuilderError } from '@/lib/visual-builder/server';
import type { WebsiteDocument } from '@/lib/visual-builder/types';
import type { RequiredPart } from './contract';
import { PART_NAMES, practiceFacts, type Db } from './facts';

/** What going live and going offline change besides the website itself. All of it runs inside the caller's transaction. */
type Site = { id: string; userId: string; published: unknown };

/** The reason kept with the first version of a moved copy. Only the server writes a reason, and a rename does not change it. */
export const MOVED = 'Moved from your older website';
export const isMovedCopy = async (db: Db, websiteId: string) => !!(await db.visualWebsiteRevision.findFirst({ where: { websiteId, reason: MOVED }, select: { id: true } }));

export class MissingParts extends BuilderError {
  constructor(public missing: RequiredPart[]) { super(`Add this before you put your website live: ${missing.map(part => PART_NAMES[part]).join(', ')}.`, 422); }
}
/** Which of the five parts hold back the first time. Never for a moved copy, and never after the first time. */
export async function missingParts(db: Db, site: Site, draft: WebsiteDocument): Promise<RequiredPart[]> {
  if (site.published || (await isMovedCopy(db, site.id))) return [];
  return checkWebsite(draft, await practiceFacts(db, site.userId)).missing;
}

/** The photos a visitor gets with this website. A hidden page, a hidden part or a saved section does not count. */
export function visitorPhotos(document: WebsiteDocument): Set<string> {
  const found = new Set<string>();
  for (const page of document.project.pages) if (page.visible !== false) for (const match of renderDocument(document, page.id, 'photos').matchAll(/\/api\/visual-media\/([a-zA-Z0-9_-]+)/g)) found.add(match[1]);
  return found;
}
/** Exactly the photos of this live version are public. Only photos that belong to this website and its owner are ever changed. */
async function setPublicPhotos(tx: Db, site: Site, live: WebsiteDocument | null) {
  const wanted = live ? visitorPhotos(live) : new Set<string>(), own = { websiteId: site.id, userId: site.userId };
  const photos = await tx.visualBuilderAsset.findMany({ where: own, select: { id: true, isPublic: true } });
  for (const isPublic of [true, false]) {
    const ids = photos.filter(photo => photo.isPublic !== isPublic && wanted.has(photo.id) === isPublic).map(photo => photo.id);
    if (ids.length) await tx.visualBuilderAsset.updateMany({ where: { ...own, id: { in: ids } }, data: { isPublic } });
  }
}

const hasChat = (document: unknown) => (document as { websiteChat?: unknown } | null)?.websiteChat === true;

/** Home, setup and Directory Listings look at the settings row. */
export async function markLive(tx: Db, site: Site, live: WebsiteDocument, at: Date) {
  const website = await tx.websiteSettings.update({ where: { id: site.id }, data: { published: true, publishedAt: at } });
  await setPublicPhotos(tx, site, live);
  // Only for a website that has the chat now or had it in the version before.
  if (hasChat(live) || hasChat(site.published)) await syncWebsiteChatLiveStatus(tx, site.userId, { liveEnabled: hasChat(live), websiteSettings: website });
}
/** A draft that was never live has nothing to take offline. The older website may still be live beside it. */
export async function markOffline(tx: Db, site: Site) {
  if (!site.published) return;
  const website = await tx.websiteSettings.update({ where: { id: site.id }, data: { published: false } });
  await setPublicPhotos(tx, site, null);
  if (hasChat(site.published)) await syncWebsiteChatLiveStatus(tx, site.userId, { liveEnabled: false, websiteSettings: website });
}
