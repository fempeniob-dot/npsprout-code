import { randomUUID } from 'node:crypto';
import { prisma } from '@/lib/db';
import { hash, type Db } from './server';
import { StudioError } from './contracts';

// The existing Studio route uses these same tables/lease and hourly counter.
// No configuration or record is changed until an actual generation is requested.
export async function reserveGeneration(db: Db, userId: string, scope: string, input: unknown, requestId: string = randomUUID()) {
  if (process.env.CONTENT_STUDIO_GENERATION_ENABLED === 'false') throw new StudioError(503, 'AI content drafting is paused. Manual work remains available.');
  await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  const inputHash = hash({ scope, input });
  const existing = await db.studioGeneration.findUnique({ where: { userId_requestId: { userId, requestId } } });
  if (existing) {
    if (existing.inputHash !== inputHash) throw new StudioError(409, 'This request belongs to different inputs. Start a new request.');
    throw new StudioError(409, 'This generation request was already received. Reload saved drafts before starting another request.');
  }
  const prefs = await db.studioPreferences.findUnique({ where: { userId } });
  if (prefs?.generationUntil && prefs.generationUntil > new Date()) throw new StudioError(409, 'Content generation is already running. Wait before retrying.');
  const recent = await db.studioGeneration.count({ where: { userId, createdAt: { gte: new Date(Date.now() - 3600000) } } });
  if (recent >= 10) throw new StudioError(429, 'The shared content generation limit has been reached. Try again in an hour.');
  await db.studioPreferences.upsert({ where: { userId }, create: { userId, generationUntil: new Date(Date.now() + 300000) }, update: { generationUntil: new Date(Date.now() + 300000) } });
  return db.studioGeneration.create({ data: { userId, requestId, inputHash } });
}
export async function withGenerationBudget<T>(userId: string, scope: string, input: unknown, task: () => Promise<T>, requestId?: string): Promise<T> {
  const job = await prisma.$transaction(db => reserveGeneration(db, userId, scope, input, requestId));
  let state = 'failed';
  try { const result = await task(); state = 'completed'; return result; }
  finally {
    await prisma.$transaction(async db => {
      await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      await db.studioGeneration.update({ where: { id: job.id }, data: { state } });
      // Do not release a newer lease after this job's maximum runtime elapsed.
      const newer = await db.studioGeneration.count({ where: { userId, state: 'running', createdAt: { gt: job.createdAt } } });
      if (!newer) await db.studioPreferences.update({ where: { userId }, data: { generationUntil: null } });
    });
  }
}
