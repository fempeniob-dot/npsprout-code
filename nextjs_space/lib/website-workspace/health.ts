import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { appUrl } from '@/lib/jobs/auth';
import { fetchGoogleReviews, runPageSpeed, type HealthSnapshot } from '@/lib/website/health';
import type { HealthView } from './contract';
import type { Db } from './facts';

/**
 * Google's test of the live website. It takes up to a minute and a half, so it goes on after the answer.
 * The last good result stays where it always was; `startedAt` and `failedAt` stand beside it.
 */
type Stored = Partial<HealthSnapshot> & { startedAt?: string; failedAt?: string };
const PATIENCE = 3 * 60_000, AGAIN_AFTER = 10 * 60_000;
export const HEALTH_OFF = 'The check works on a live website. Put your website live first, then come back.';

const stored = (value: unknown): Stored => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Stored) : {});
const since = (at: string | undefined, now: number) => (at ? now - new Date(at).getTime() : Infinity);

export function healthView(value: unknown, now = Date.now()): HealthView {
  const { startedAt, failedAt, checkedAt, pagespeed } = stored(value), running = since(startedAt, now) < PATIENCE;
  const { performance, seo, accessibility, bestPractices } = pagespeed?.ok ? pagespeed : ({} as Partial<HealthSnapshot['pagespeed']>);
  const scores = [performance, seo, accessibility, bestPractices].every(score => typeof score === 'number') ? { speed: performance!, search: seo!, accessibility: accessibility!, technical: bestPractices! } : null;
  return { running, failed: !running && !!(startedAt || failedAt || (checkedAt && !scores)), checkedAt: scores ? checkedAt ?? null : null, scores };
}
/** What the older builder shows. */
export const healthSnapshot = (value: unknown): HealthSnapshot | null => { const { startedAt: _started, failedAt: _failed, ...snapshot } = stored(value); return snapshot.pagespeed && snapshot.checkedAt ? (snapshot as HealthSnapshot) : null; };

/** Visitors can open it now, in this builder or an older one. A copy that was never live leaves the older website as it is. */
export async function isLive(db: Db, websiteId: string): Promise<boolean> {
  const visual = await db.visualWebsite.findUnique({ where: { id: websiteId }, select: { publishedAt: true, published: true } });
  if (visual?.published || visual?.publishedAt) return !!visual.publishedAt;
  return !!(await db.websiteSettings.findUnique({ where: { id: websiteId }, select: { published: true } }))?.published;
}

export type HealthJob = { websiteId: string; startedAt: string; url: string; placeId: string | null };
/** Writes down that a check began. Null job: one is running already, or the last one is only minutes old. */
export async function beginHealth(websiteId: string, placeId: string | null): Promise<{ off: true } | { value: unknown; job: HealthJob | null }> {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "WebsiteSettings" WHERE id = ${websiteId} FOR UPDATE`;
    const site = await tx.websiteSettings.findUnique({ where: { id: websiteId }, select: { slug: true, healthCheck: true } });
    if (!site || !(await isLive(tx, websiteId))) return { off: true as const };
    const now = Date.now(), before = stored(site.healthCheck), view = healthView(before, now);
    if (view.running || (!view.failed && since(before.checkedAt, now) < AGAIN_AFTER)) return { value: before, job: null };
    const startedAt = new Date(now).toISOString(), { failedAt: _failed, ...kept } = before, value = { ...kept, startedAt };
    await tx.websiteSettings.update({ where: { id: websiteId }, data: { healthCheck: value as unknown as Prisma.InputJsonValue } });
    return { value, job: { websiteId, startedAt, url: `${appUrl()}/practice/${site.slug}`, placeId } };
  }, { maxWait: 5000, timeout: 15_000 });
}
/** Does the check, outside any transaction, and saves it only if it is still the newest one. A failure keeps the older scores. */
export async function finishHealth({ websiteId, startedAt, url, placeId }: HealthJob): Promise<void> {
  try {
    const result = await Promise.all([runPageSpeed(url), fetchGoogleReviews(placeId)]).catch(e => { console.error('[website-health]', e instanceof Error ? e.message : e); return null; });
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "WebsiteSettings" WHERE id = ${websiteId} FOR UPDATE`;
      const { startedAt: current, failedAt: _failed, ...kept } = stored((await tx.websiteSettings.findUnique({ where: { id: websiteId }, select: { healthCheck: true } }))?.healthCheck);
      if (current !== startedAt) return;
      const at = new Date().toISOString(), fresh = result && { checkedAt: at, url, pagespeed: result[0], reviews: result[1] };
      const value = fresh && healthView(fresh).scores ? fresh : { ...kept, failedAt: at };
      await tx.websiteSettings.update({ where: { id: websiteId }, data: { healthCheck: value as unknown as Prisma.InputJsonValue } });
    }, { maxWait: 5000, timeout: 15_000 });
  } catch (e) { console.error('[website-health]', e instanceof Error ? e.message : e); }
}
