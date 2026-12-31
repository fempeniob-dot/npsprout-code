import { createHash } from 'crypto';
import { prisma } from '@/lib/db';
import { startInfo } from '@/lib/ai-team/website-start';
import { appUrl } from '@/lib/jobs/auth';
import { draftChanges } from '@/lib/visual-builder/draft-changes';
import { outline, reasonsToPublish } from '@/lib/visual-builder/edit';
import { partsOf, withRefs } from '@/lib/visual-builder/parts';
import { renderDocument, validateDocument } from '@/lib/visual-builder/render';
import { checkWebsite } from '@/lib/visual-builder/checkup';
import { placesOf } from '@/lib/website-tasks/place';
import type { NoSite, OlderSite, ReadySite } from './contract';
import { practiceFacts } from './facts';
import { movedCopy } from './move';
import { mayStartNew } from './start-new';
import { isOlder, loadOlder, moveOffer, olderContents } from './older';

/** What the website screens show. Reads only. Outside a transaction, so every read may use the normal client. */
export type SiteAnswer = ReadySite | OlderSite | NoSite | { unchanged: true } | { busy: true };

const noSite = async (userId: string): Promise<NoSite> => ({ state: 'none', start: await startInfo(userId) });

export async function readSite(userId: string, pageId: string | null, since: string | null): Promise<SiteAnswer> {
  const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true, slug: true, published: true } });
  if (!website) return noSite(userId);
  const where = { id: website.id, userId };
  const now = await prisma.visualWebsite.findFirst({ where, select: { revision: true, publishedRevision: true, publishedVersionId: true } });
  if (!now) {
    const row = await loadOlder(prisma, userId);
    if (!row || !isOlder(row)) return noSite(userId);
    const site: OlderSite = { state: 'older', websiteId: row.id, live: row.published, publicPath: `/practice/${row.slug}`, move: moveOffer(row) };
    if (await mayStartNew()) site.startNew = { reviews: olderContents(row).some(page => page.reviews.length > 0) };
    return site;
  }
  const facts = await practiceFacts(prisma, userId), copy = await movedCopy(prisma, website.id);
  // The rest of the answer also depends on the address, the practice details and the list of a moved copy.
  const beside = createHash('sha256').update(JSON.stringify([website.slug, website.published, facts, copy?.closed ?? null])).digest('hex').slice(0, 12);
  const stamp = `${now.revision}:${now.publishedRevision ?? 0}:${now.publishedVersionId ?? ''}:${beside}`;
  if (since && since === `${stamp}:${pageId}`) return { unchanged: true };
  const saved = await prisma.visualWebsite.findFirst({ where, select: { draft: true, revision: true, published: true, publishedRevision: true } });
  if (!saved || saved.revision !== now.revision || saved.publishedRevision !== now.publishedRevision) return { busy: true };
  const draft = validateDocument(saved.draft), live = saved.published && saved.publishedRevision ? validateDocument(saved.published) : null, first = !saved.published;
  const page = draft.project.pages.find(item => item.id === pageId) || draft.project.pages.find(item => item.id === draft.homePage)!;
  const base = appUrl(), publicPath = `/practice/${website.slug}`;
  return {
    state: 'ready', websiteId: website.id, revision: saved.revision, stamp, live: !!live, first, publicPath, address: { shown: base.replace(/^https?:\/\//, '') + publicPath, link: base + publicPath }, places: placesOf(draft),
    pageId: page.id, pages: draft.project.pages.map(({ id, name, slug }) => ({ id, name, slug })), parts: partsOf(page),
    html: renderDocument(withRefs(draft, page.id), page.id, website.slug, true),
    changes: live ? draftChanges(live, draft) : [], look: live ? reasonsToPublish(live, draft) : [], unfinished: outline(draft).unfinished?.length || 0,
    missing: first && !copy ? checkWebsite(draft, facts).missing : [],
    ...(first && copy ? { moved: { olderLive: website.published, ...copy } } : {}),
  };
}
