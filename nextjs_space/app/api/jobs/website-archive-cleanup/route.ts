export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized } from '@/lib/jobs/auth';
import { noteCleanupRun } from '@/lib/website-workspace/start-new';
import { deleteCopy, photosToRemove, removePhotos } from '@/lib/website-archive';

/** The screen tells members that a safety copy is kept for 90 days. */
const KEEP_DAYS = 90;
const COPIES_PER_RUN = 25;

/**
 * GET /api/jobs/website-archive-cleanup: run daily (also safe hourly, and twice at once).
 * Deletes safety copies of deleted websites older than 90 days, and the photos that nothing else uses.
 * `?dryRun=1` counts and changes nothing.
 */
export async function GET(req: Request) {
  if (!isJobAuthorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const dryRun = new URL(req.url).searchParams.get('dryRun') === '1';

  const where = { archivedAt: { lt: new Date(Date.now() - KEEP_DAYS * 86_400_000) } };
  const expired = await prisma.archivedWebsite.count({ where });
  const copies = (await prisma.archivedWebsite.findMany({ where, orderBy: { archivedAt: 'asc' }, select: { id: true }, take: COPIES_PER_RUN })).map(copy => copy.id);
  if (dryRun) return NextResponse.json({ ok: true, dryRun, expired, wouldDelete: copies.length, photosWouldGo: await photosToRemove(copies) });

  let deleted = 0, failed = 0;
  for (const id of copies) {
    // One copy that cannot be deleted stays as it is and does not hold up the others.
    try { if (await deleteCopy(id)) deleted += 1; } catch (e) { failed += 1; console.error('[website-archive-cleanup]', id, e instanceof Error ? e.message : e); }
  }
  const photos = await removePhotos();
  const ok = !failed && !photos.failed;
  // A successful batch may leave work behind. removePhotos also has its own batch limit.
  if (ok && deleted === expired && deleted === copies.length
    && !(await prisma.archivedWebsite.findFirst({ where, select: { id: true } }))
    && !(await prisma.visualBuilderAsset.findFirst({ where: { websiteId: { startsWith: 'removing:' } }, select: { id: true } }))) {
    await noteCleanupRun();
  }
  return NextResponse.json({ ok, dryRun, expired, deleted, failed, photosRemoved: photos.removed, photosFailed: photos.failed });
}
