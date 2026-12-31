// Helpers for archiving and restoring a user's whole website. Used by the
// member "Delete this website" flow, the admin restore console and the job that
// deletes old copies. A delete never destroys data: everything is copied into
// ArchivedWebsite first, then the live rows are reset to a fresh state.
//
// ArchivedWebsite.settings holds the WebsiteSettings columns, and under the one
// key `visualWebsite` everything that is not a column: the website from the new
// builder, all earlier versions of both builders, and the list of photos.

import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { deleteFile } from '@/lib/s3';
import { freeAddress } from '@/lib/website-workspace/address';
import { isOlder } from '@/lib/website-workspace/older';

type Tx = Prisma.TransactionClient;

// Columns we never copy into / out of a snapshot (identity + timestamps).
const NON_RESTORABLE = new Set(['id', 'userId', 'createdAt', 'updatedAt']);
/** Not a column: see the top of this file. */
const COPY_KEY = 'visualWebsite';

// A fresh, empty website draft — what the row looks like right after a delete.
// With nothing in it that `isOlder` looks at, the start screen opens.
export function blankWebsiteReset(): Record<string, any> {
  return {
    published: false,
    publishedContent: null,
    publishedAt: null,
    publishedSiteDocument: null,
    siteDocument: null,
    siteArchitecture: null,
    siteVersion: 1,
    siteQuality: null,
    enabledSections: [],
    builderHtml: null,
    aiDraftFields: null,
    profileSyncSignature: null,
    heroTitle: null,
    heroSubtitle: null,
    aboutContent: null,
    servicesContent: null,
    servicesList: null,
    whatToExpect: null,
    heroImageUrl: null,
    providerPhotoUrl: null,
    ctaLabel: null,
    processSteps: null,
    faqItems: null,
    testimonials: null,
    sectionVariants: null,
    videoBlocks: null,
    sectionStyles: null,
    imageMeta: null,
    fontPairing: null,
    designStyle: null,
    brandStyle: null,
    seoTitle: null,
    seoDescription: null,
    copySource: null,
    stickyBooking: false,
    bookingType: null,
    bookingEmbedUrl: null,
    bookingUrl: null,
    assistantMemory: null,
    editHistory: null,
    healthCheck: null,
    customDomain: null,
    customDomainStatus: null,
    customDomainRequestedAt: null,
    customDomainToken: null,
    customDomainCheckedAt: null,
    customDomainVerifiedAt: null,
    customDomainCheck: null,
  };
}

// Build the JSON snapshot stored on ArchivedWebsite.settings from a full
// WebsiteSettings row (scalar + JSON columns only; no relations).
export function snapshotSettings(row: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(row)) {
    if (NON_RESTORABLE.has(key)) continue;
    if (value && typeof value === 'object' && !Array.isArray(value) && 'constructor' in value && value.constructor?.name === 'Date') {
      out[key] = (value as Date).toISOString();
      continue;
    }
    out[key] = value;
  }
  return out;
}

// Turn a stored snapshot back into a WebsiteSettings update payload. `slug` is
// kept out so the existing unique slug on the live row is preserved on restore,
// and so is the part of the copy that is not a column.
export function restorePayload(snapshot: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(snapshot || {})) {
    if (NON_RESTORABLE.has(key) || key === 'slug' || key === COPY_KEY) continue;
    out[key] = value === null ? null : value;
  }
  return out;
}

export const asJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

// ─── The whole website ───────────────────────────────────────────────────────────────────────────

type SavedVersion = { id: string; document: string; contentHash: string; assetIds: string[]; revision: number; name: string; notes: string; type: string; reason: string; protected: boolean; authorId: string; authorName: string; requestId: string | null; createdAt: string };
type WebsiteCopy = {
  format: 1;
  /** Every different document once. Versions often hold the same one, and one can be megabytes. */
  documents: Record<string, unknown>;
  /** `draft` and `published` are keys of `documents`. Null: there was no website in the new builder. */
  site: null | { draft: string; revision: number; published: string | null; publishedRevision: number | null; publishedAt: string | null; publishedVersionId: string | null; snapshotMinutes: number; snapshotStructure: boolean; snapshotAI: boolean };
  versions: SavedVersion[];
  /** Versions a member saved by name in the older builder. */
  olderVersions: { id: string; name: string; content: unknown; createdAt: string }[];
  /** The photos of this website, and which of them visitors could open. The files themselves stay where they are. */
  photos: { id: string; isPublic: boolean }[];
};
/** A few at a time: one version can be megabytes. */
const FEW = 25;
const groups = <T>(list: T[]): T[][] => Array.from({ length: Math.ceil(list.length / FEW) }, (_, at) => list.slice(at * FEW, (at + 1) * FEW));

const ADDRESS_LIST_KEY = 'website_old_addresses';
/** Same row lock as lib/website-workspace/address.ts, kept ahead of VisualWebsite and WebsiteSettings to avoid deadlocks. */
async function lockAddressList(tx: Tx): Promise<void> {
  await tx.adminConfig.createMany({ data: [{ key: ADDRESS_LIST_KEY, category: 'website', label: 'Old website addresses. Never given to another member.', value: { addresses: {} } }], skipDuplicates: true });
  await tx.$queryRaw`SELECT id FROM "AdminConfig" WHERE key = ${ADDRESS_LIST_KEY} FOR UPDATE`;
}

class MovedMeanwhile extends Error {}
/**
 * One transaction for one member's website. Global lock order:
 * website-custom-domain -> website-first-draft:${userId} -> AdminConfig (website_old_addresses) -> VisualWebsite -> WebsiteSettings -> ArchivedWebsite.
 * Matches lib/website-start/save.ts, lib/website-workspace/address.ts and lib/visual-builder/revisions.ts.
 */
async function withWebsite<T>(userId: string, work: (tx: Tx) => Promise<T>, options: { first?: (tx: Tx) => Promise<unknown>; lockAddresses?: boolean } = {}): Promise<T> {
  for (let tries = 0; ; tries += 1) {
    try {
      return await prisma.$transaction(async tx => {
        await options.first?.(tx);
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`website-first-draft:${userId}`}))`;
        if (options.lockAddresses) await lockAddressList(tx);
        await tx.$queryRaw`SELECT id FROM "VisualWebsite" WHERE "userId" = ${userId} FOR UPDATE`;
        const before = await tx.visualWebsite.count({ where: { userId } });
        await tx.$queryRaw`SELECT id FROM "WebsiteSettings" WHERE "userId" = ${userId} FOR UPDATE`;
        // A moved copy that was saved between the two locks is not locked yet. Start again.
        if ((await tx.visualWebsite.count({ where: { userId } })) !== before) throw new MovedMeanwhile('The website was moved at the same moment.');
        return work(tx);
      }, { maxWait: 10_000, timeout: 45_000 });
    } catch (e) { if (!(e instanceof MovedMeanwhile) || tries >= 2) throw e; }
  }
}

const filled = (value: unknown) => (typeof value === 'string' ? !!value.trim() : Array.isArray(value) ? value.length > 0 : !!value && (typeof value !== 'object' || Object.keys(value).length > 0));
/** What a member makes in an older builder. An address, a phone number or a color alone is not a website. */
const MADE = ['heroSubtitle', 'servicesList', 'whatToExpect', 'heroImageUrl', 'providerPhotoUrl', 'processSteps', 'faqItems', 'testimonials', 'videoBlocks', 'siteArchitecture', 'seoTitle', 'seoDescription'] as const;

/** The member's website as it is now, or null when there is nothing a member would call a website. */
async function currentWebsite(tx: Tx, userId: string) {
  const row = await tx.websiteSettings.findUnique({ where: { userId } });
  if (!row) return null;
  const servicePages = await tx.servicePage.findMany({ where: { websiteSettingsId: row.id }, orderBy: { sortOrder: 'asc' } });
  const site = await tx.visualWebsite.findFirst({ where: { userId } });
  return site || servicePages.length || isOlder(row) || MADE.some(key => filled(row[key])) ? { row, servicePages, site } : null;
}
type Current = NonNullable<Awaited<ReturnType<typeof currentWebsite>>>;

async function copyOf(tx: Tx, userId: string, { row, site }: Current): Promise<WebsiteCopy> {
  const documents: Record<string, unknown> = {};
  const keep = (document: unknown) => { const key = createHash('sha256').update(JSON.stringify(document)).digest('hex'); documents[key] = document; return key; };
  const versions: SavedVersion[] = [];
  const ids = site ? await tx.visualWebsiteRevision.findMany({ where: { websiteId: site.id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { id: true } }) : [];
  for (const some of groups(ids.map(version => version.id))) {
    for (const version of await tx.visualWebsiteRevision.findMany({ where: { id: { in: some } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] })) {
      const { id, document, contentHash, assetIds, revision, name, notes, type, reason, authorId, authorName, requestId, createdAt } = version;
      versions.push({ id, document: keep(document), contentHash, assetIds, revision, name, notes, type, reason, protected: version.protected, authorId, authorName, requestId, createdAt: createdAt.toISOString() });
    }
  }
  if (versions.length !== ids.length) throw new Error('Not every earlier version could be read.');
  const olderVersions = await tx.websiteVersion.findMany({ where: { websiteSettingsId: row.id }, orderBy: { createdAt: 'asc' } });
  const photos = await tx.visualBuilderAsset.findMany({ where: { websiteId: row.id, userId, complete: true }, select: { id: true, isPublic: true } });
  return {
    format: 1, versions, photos,
    site: site && {
      draft: keep(site.draft), revision: site.revision, published: site.published ? keep(site.published) : null, publishedRevision: site.publishedRevision, publishedAt: site.publishedAt?.toISOString() ?? null, publishedVersionId: site.publishedVersionId,
      snapshotMinutes: site.snapshotMinutes, snapshotStructure: site.snapshotStructure, snapshotAI: site.snapshotAI,
    },
    olderVersions: olderVersions.map(({ id, name, content, createdAt }) => ({ id, name, content, createdAt: createdAt.toISOString() })), documents,
  };
}

/** Copies the website and then empties it, in the caller's transaction. The address, contact details and photos stay. */
async function copyAndEmpty(tx: Tx, userId: string, now: Current, copyId?: string, onCopied?: () => void): Promise<string> {
  const { row, servicePages, site } = now;
  const user = await tx.user.findUnique({ where: { id: userId }, select: { firstName: true, lastName: true, email: true } });
  const practice = await tx.practiceProfile.findUnique({ where: { userId }, select: { practiceName: true } });
  const label = practice?.practiceName || row.heroTitle || `${[user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Member'}'s website`;
  await tx.archivedWebsite.create({
    data: {
      ...(copyId ? { id: copyId } : {}), userId, label, slug: row.slug, archivedAt: new Date(), siteVersion: row.siteVersion,
      // Once a website from the new builder was live, only that one decides whether visitors can open it.
      wasPublished: site?.published || site?.publishedAt ? !!site.publishedAt : row.published,
      settings: asJson({ ...snapshotSettings(row), [COPY_KEY]: await copyOf(tx, userId, now) }),
      ...(servicePages.length ? { servicePages: asJson(servicePages.map(({ title, slug, heroHeadline, content, seoTitle, seoDescription, sortOrder, published }) => ({ title, slug, heroHeadline, content, seoTitle, seoDescription, sortOrder, published }))) } : {}),
    },
  });
  onCopied?.();
  if (site) {
    await tx.visualWebsiteRevision.deleteMany({ where: { websiteId: site.id } });
    await tx.visualWebsite.deleteMany({ where: { id: site.id, userId } });
  }
  await tx.visualBuilderAsset.updateMany({ where: { websiteId: row.id, userId, isPublic: true }, data: { isPublic: false } });
  await tx.servicePage.deleteMany({ where: { websiteSettingsId: row.id } });
  await tx.websiteVersion.deleteMany({ where: { websiteSettingsId: row.id } });
  await tx.websiteSettings.update({ where: { id: row.id }, data: blankWebsiteReset() });
  return label;
}

/** `no_copy` and `failed` are certain: nothing changed. `unknown`: the answer of the database got lost. */
export type DeleteResult = { ok: true; label: string } | { ok: false; code: 'nothing' | 'no_copy' | 'failed' | 'unknown' };
/** A second press, or a retry after a lost answer, gets the answer of the first one. */
const SAME_PRESS_MS = 10 * 60_000;

export async function deleteWebsite(userId: string, copyId: string): Promise<DeleteResult> {
  let copied = false, emptied = false;
  try {
    const label = await withWebsite(userId, async tx => {
      copied = false; emptied = false;
      const now = await currentWebsite(tx, userId);
      if (!now) return null;
      const name = await copyAndEmpty(tx, userId, now, copyId, () => { copied = true; });
      emptied = true;
      return name;
    });
    if (label !== null) return { ok: true, label };
    const last = await prisma.archivedWebsite.findFirst({ where: { userId, restoredAt: null, archivedAt: { gte: new Date(Date.now() - SAME_PRESS_MS) } }, orderBy: { archivedAt: 'desc' }, select: { label: true } });
    return last ? { ok: true, label: last.label } : { ok: false, code: 'nothing' };
  } catch (e) {
    console.error('Delete website error:', e instanceof Error ? e.message : e);
    if (!copied) return { ok: false, code: 'no_copy' };
    if (!emptied) return { ok: false, code: 'failed' };
    // Everything was done and only the last answer is missing. The copy itself says whether it was saved.
    try {
      const saved = await prisma.archivedWebsite.findUnique({ where: { id: copyId }, select: { label: true } });
      return saved ? { ok: true, label: saved.label } : { ok: false, code: 'failed' };
    } catch { return { ok: false, code: 'unknown' }; }
  }
}

function readCopy(settings: unknown): WebsiteCopy | null {
  const copy = (settings as Record<string, unknown> | null)?.[COPY_KEY] as WebsiteCopy | undefined;
  if (!copy) return null; // Made before copies held more than the settings.
  if (copy.format !== 1) throw new Error('This copy has a format this version does not know.');
  return copy;
}

export type RestoreResult = { ok: true; slug: string; addressChanged: boolean; domainLeftOut: boolean } | { ok: false; code: 'gone' | 'website' };
/** Puts everything in the copy back, as it was. A website the member has now is only replaced with `confirm`, and is copied first. */
export async function restoreWebsite(id: string, restoredBy: string, confirm: boolean): Promise<RestoreResult> {
  const owner = await prisma.archivedWebsite.findUnique({ where: { id }, select: { userId: true } });
  if (!owner) return { ok: false, code: 'gone' };
  const { userId } = owner;
  return withWebsite<RestoreResult>(userId, async tx => {
    await tx.$queryRaw`SELECT id FROM "ArchivedWebsite" WHERE id = ${id} FOR UPDATE`;
    const archive = await tx.archivedWebsite.findUnique({ where: { id } });
    if (!archive) return { ok: false, code: 'gone' };
    const now = await currentWebsite(tx, userId);
    if (now && !confirm) return { ok: false, code: 'website' };
    if (now) await copyAndEmpty(tx, userId, now);

    const data = restorePayload((archive.settings || {}) as Record<string, any>), copy = readCopy(archive.settings);
    // The domain was free for others since the delete.
    const domainLeftOut = !!data.customDomain && !!(await tx.websiteSettings.findFirst({ where: { customDomain: data.customDomain, userId: { not: userId } }, select: { id: true } }));
    if (domainLeftOut) for (const key of Object.keys(data)) if (key.startsWith('customDomain')) delete data[key];

    const existing = await tx.websiteSettings.findUnique({ where: { userId }, select: { id: true, slug: true } });
    let websiteId: string, slug: string;
    if (existing) {
      ({ id: websiteId, slug } = existing);
      await tx.websiteSettings.update({ where: { id: websiteId }, data });
    } else {
      // The old address, or the same with a number when another member has it or had it.
      slug = await freeAddress(tx, userId, archive.slug);
      websiteId = (await tx.websiteSettings.create({ data: { userId, slug, ...data }, select: { id: true } })).id;
    }

    const servicePages = Array.isArray(archive.servicePages) ? (archive.servicePages as any[]) : [];
    if (servicePages.length) {
      await tx.servicePage.createMany({
        data: servicePages.map(p => ({
          websiteSettingsId: websiteId,
          title: String(p.title || 'Service'),
          slug: String(p.slug || 'service'),
          heroHeadline: p.heroHeadline ?? null,
          content: p.content ?? null,
          seoTitle: p.seoTitle ?? null,
          seoDescription: p.seoDescription ?? null,
          sortOrder: Number.isFinite(p.sortOrder) ? p.sortOrder : 0,
          published: p.published !== false,
        })),
        skipDuplicates: true,
      });
    }

    if (copy) await putBack(tx, userId, websiteId, copy);
    await tx.archivedWebsite.update({ where: { id }, data: { restoredAt: new Date(), restoredBy } });
    return { ok: true, slug, addressChanged: slug !== archive.slug, domainLeftOut };
  }, { first: tx => tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('website-custom-domain'))`, lockAddresses: true });
}

async function putBack(tx: Tx, userId: string, websiteId: string, { site, versions, olderVersions, photos, documents }: WebsiteCopy) {
  const document = (key: string) => { if (!documents[key]) throw new Error('A document is missing in this copy.'); return documents[key] as Prisma.InputJsonValue; };
  if (site) {
    const { draft, published, publishedAt, ...rest } = site;
    await tx.visualWebsite.create({ data: { ...rest, id: websiteId, userId, draft: document(draft), ...(published ? { published: document(published) } : {}), publishedAt: publishedAt ? new Date(publishedAt) : null } });
    for (const some of groups(versions)) await tx.visualWebsiteRevision.createMany({ data: some.map(version => ({ ...version, websiteId, document: document(version.document), createdAt: new Date(version.createdAt) })) });
  }
  if (olderVersions.length) await tx.websiteVersion.createMany({ data: olderVersions.map(({ id, name, content, createdAt }) => ({ id, websiteSettingsId: websiteId, name, content: content as Prisma.InputJsonValue, createdAt: new Date(createdAt) })), skipDuplicates: true });
  const own = { userId, NOT: { websiteId: { startsWith: REMOVING } } }, open = site?.publishedAt ? photos.filter(photo => photo.isPublic).map(photo => photo.id) : [];
  if (photos.length) await tx.visualBuilderAsset.updateMany({ where: { ...own, id: { in: photos.map(photo => photo.id) } }, data: { websiteId, isPublic: false } });
  if (open.length) await tx.visualBuilderAsset.updateMany({ where: { ...own, id: { in: open } }, data: { isPublic: true } });
}

// ─── Deleting a copy ─────────────────────────────────────────────────────────────────────────────

/** A photo nothing uses any more, whose file still has to be deleted. In place of the website it belonged to. */
const REMOVING = 'removing:';

/** The four ways a photo can be referenced in stored pages: id, literal path, per-segment encoded path, and whole encoded path. */
export const photoNeedles = ({ id, cloud_storage_path: path }: { id: string; cloud_storage_path: string }): string[] => [
  id,
  path,
  path.split('/').map(encodeURIComponent).join('/'),
  encodeURIComponent(path),
];

/** True when any safety copy for this member references the photo in any of the four forms. Loads one archive row at a time. */
export async function isPhotoInArchives(
  db: Pick<Prisma.TransactionClient, 'archivedWebsite'>,
  userId: string,
  photo: { id: string; cloud_storage_path: string },
): Promise<boolean> {
  const words = photoNeedles(photo);
  const copies = await db.archivedWebsite.findMany({ where: { userId }, orderBy: { id: 'asc' }, select: { id: true } });
  for (const { id } of copies) {
    const copy = await db.archivedWebsite.findUnique({ where: { id }, select: { settings: true, servicePages: true } });
    if (!copy) continue;
    const text = JSON.stringify(copy) ?? '';
    if (words.some(word => text.includes(word))) return true;
  }
  return false;
}

/**
 * Which of these photos nothing uses. Looked for in everything this member has, in both formats: the website, its earlier
 * versions, other copies and the practice logo, and in the versions of everybody. It counts as used wherever its id
 * or the address of its file is written; an older page may hold the address. When something cannot be read this throws, and the photo stays.
 */
async function unusedPhotos(tx: Tx, userId: string, ids: string[], exceptCopies: string[]): Promise<string[]> {
  let left = (await tx.visualBuilderAsset.findMany({ where: { id: { in: ids }, userId, NOT: { websiteId: { startsWith: REMOVING } } }, select: { id: true, cloud_storage_path: true } }))
    .map(photo => ({ id: photo.id, words: photoNeedles(photo) }));
  const seen = (value: unknown) => { const text = JSON.stringify(value) ?? ''; left = left.filter(photo => !photo.words.some(word => text.includes(word))); };
  const each = async (list: { id: string }[], load: (id: string) => Promise<unknown>) => { for (const { id } of list) { if (!left.length) return; seen(await load(id)); } };
  if (!left.length) return [];
  const row = await tx.websiteSettings.findUnique({ where: { userId } }), select = { id: true } as const;
  seen([row, await tx.practiceProfile.findUnique({ where: { userId } }), row && (await tx.servicePage.findMany({ where: { websiteSettingsId: row.id } })), row && (await tx.websiteVersion.findMany({ where: { websiteSettingsId: row.id } }))]);
  const site = await tx.visualWebsite.findFirst({ where: { userId }, select: { id: true, draft: true, published: true } });
  seen(site);
  if (site) await each(await tx.visualWebsiteRevision.findMany({ where: { websiteId: site.id }, select }), id => tx.visualWebsiteRevision.findUnique({ where: { id }, select: { document: true, assetIds: true } }));
  await each(await tx.archivedWebsite.findMany({ where: { userId, id: { notIn: exceptCopies } }, select }), id => tx.archivedWebsite.findUnique({ where: { id }, select: { settings: true, servicePages: true } }));
  const unused: string[] = [];
  for (const { id } of left) if (!(await tx.visualWebsiteRevision.findFirst({ where: { assetIds: { has: id } }, select }))) unused.push(id);
  return unused;
}

/** An address stays with its member after the copy that remembered it is gone. The same list as in lib/website-workspace/address.ts. */
async function keepAddress(tx: Tx, userId: string, slug: string) {
  const address = slug.toLowerCase();
  if (!address || (await tx.websiteSettings.findUnique({ where: { userId }, select: { slug: true } }))?.slug.toLowerCase() === address) return;
  await lockAddressList(tx);
  const addresses = ((await tx.adminConfig.findUnique({ where: { key: ADDRESS_LIST_KEY }, select: { value: true } }))?.value as { addresses?: Record<string, string> } | undefined)?.addresses ?? {};
  if (!addresses[address]) await tx.adminConfig.update({ where: { key: ADDRESS_LIST_KEY }, data: { value: { addresses: { ...addresses, [address]: userId } } } });
}

/** Deletes one copy for good, and marks the photos only this copy still used. `removePhotos` then deletes those. False: there is no such copy. */
export async function deleteCopy(id: string): Promise<boolean> {
  const owner = await prisma.archivedWebsite.findUnique({ where: { id }, select: { userId: true } });
  if (!owner) return false;
  const { userId } = owner;
  return withWebsite(userId, async tx => {
    await tx.$queryRaw`SELECT id FROM "ArchivedWebsite" WHERE id = ${id} FOR UPDATE`;
    const archive = await tx.archivedWebsite.findUnique({ where: { id }, select: { slug: true, settings: true } });
    if (!archive) return false;
    const unused = await unusedPhotos(tx, userId, photosIn(archive.settings), [id]);
    await tx.archivedWebsite.deleteMany({ where: { id } });
    if (unused.length) await tx.visualBuilderAsset.updateMany({ where: { id: { in: unused }, userId }, data: { websiteId: `${REMOVING}${userId}`, isPublic: false } });
    await keepAddress(tx, userId, archive.slug);
    return true;
  }, { lockAddresses: true });
}
/** Only photos this copy lists. A copy from before has no list, so its pictures stay. */
const photosIn = (settings: unknown) => (readCopy(settings)?.photos ?? []).map(photo => photo.id);

/** Deletes the marked photos: first the file, then its row, so one that failed is tried again the next time. */
export async function removePhotos(userId?: string): Promise<{ removed: number; failed: number }> {
  const photos = await prisma.visualBuilderAsset.findMany({ where: { websiteId: userId ? `${REMOVING}${userId}` : { startsWith: REMOVING } }, select: { id: true, cloud_storage_path: true }, take: 500 });
  let removed = 0;
  for (const { id, cloud_storage_path } of photos) {
    try { await deleteFile(cloud_storage_path); await prisma.visualBuilderAsset.deleteMany({ where: { id } }); removed += 1; } catch (e) { console.error('[website-archive] photo not deleted:', e instanceof Error ? e.message : e); }
  }
  return { removed, failed: photos.length - removed };
}

/** What `deleteCopy` would do for these copies, one after the other. Reads only. */
export async function photosToRemove(copyIds: string[]): Promise<number> {
  const found = new Set<string>();
  for (const [at, id] of copyIds.entries()) {
    const copy = await prisma.archivedWebsite.findUnique({ where: { id }, select: { userId: true, settings: true } });
    if (copy) for (const photo of await unusedPhotos(prisma, copy.userId, photosIn(copy.settings), copyIds.slice(0, at + 1))) found.add(photo);
  }
  return found.size;
}
