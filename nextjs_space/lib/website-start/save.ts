import { prisma } from '@/lib/db';
import { mutateWebsite, type Author } from '@/lib/visual-builder/revisions';
import type { WebsiteDocument } from '@/lib/visual-builder/types';
import { freeAddress } from '@/lib/website-workspace/address';
import type { StartInfo } from '@/lib/website-workspace/contract';
import { isOlder } from '@/lib/website-workspace/older';
import { enoughToStart, readFacts, type StartFacts } from './facts';
import { rankLooks } from './looks';
import { questionsFor } from './questions';

/** What the start screen shows before anything is chosen. Reads only. */
export async function startOffer(userId: string): Promise<Pick<StartInfo, 'enough' | 'looks' | 'fits' | 'questions'>> {
  const facts = await readFacts(userId);
  const enough = !!facts && enoughToStart(facts);
  return facts ? { enough, ...rankLooks(facts), questions: enough ? questionsFor(facts) : [] } : { enough, looks: [], fits: false, questions: [] };
}

const SITE = { id: true, published: true, publishedAt: true, publishedContent: true, publishedSiteDocument: true, siteDocument: true, builderHtml: true, heroTitle: true, aboutContent: true, servicesContent: true } as const;

/** True when there is a draft in this builder or a website from an older one. */
export async function hasWebsite(userId: string): Promise<boolean> {
  const site = await prisma.websiteSettings.findUnique({ where: { userId }, select: SITE });
  return (!!site && isOlder(site)) || (await prisma.visualWebsite.count({ where: { userId } })) > 0;
}

export class WebsiteExistsError extends Error {}
/** Saves the draft in one step, or nothing at all. It never replaces a website that is there already. */
export async function saveFirstDraft(author: Author, document: WebsiteDocument, facts: StartFacts): Promise<string> {
  const userId = author.id;
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`website-first-draft:${userId}`}))`;
    let site = await tx.websiteSettings.findUnique({ where: { userId }, select: SITE });
    if ((site && isOlder(site)) || (await tx.visualWebsite.count({ where: { userId } })) > 0) throw new WebsiteExistsError();
    if (!site) {
      const base = (facts.practice || facts.owner || 'practice').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'practice';
      site = await tx.websiteSettings.create({ data: { userId, slug: await freeAddress(tx, userId, `${base}-${userId.slice(-6)}`), contactEmail: facts.email || null, contactPhone: facts.phone || null, bookingUrl: facts.booking || null }, select: SITE });
    }
    await mutateWebsite(tx, site.id, author, { action: 'save', document, revision: 0 });
    // Saving keeps one protected version of it. It gets the name the member knows it by.
    await tx.visualWebsiteRevision.updateMany({ where: { websiteId: site.id }, data: { name: 'First draft' } });
    await tx.userMilestone.upsert({ where: { userId_milestone: { userId, milestone: 'website_generated' } }, create: { userId, milestone: 'website_generated' }, update: {} });
    return site.id;
  }, { maxWait: 5000, timeout: 20_000 });
}
