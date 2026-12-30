import { NextRequest, NextResponse, after } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { generateSchema, StudioError } from '@/lib/content-studio/contracts';
import { applyCommand, createDraft, hash, loadFacts, payload, presented, requireStudio, setEngineReport, studioFailure } from '@/lib/content-studio/server';
import { engineInputFor, generateWithEngine, isPtBlog } from '@/lib/content-studio/generation';
import { continueReview, newReport } from '@/lib/content-engine/pipeline';
import type { EngineReport } from '@/lib/content-engine/types';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const PT_BLOG_LEASE_MS = 240000; // brief + writer for a 700-1,100 word blog; social drafts keep the 90s lease
const reviewSchema = z.object({ action: z.literal('review'), id: z.string().max(100), expectedVersion: z.number().int().positive() }).strict();

// Finishes (or re-runs) the Blog Best review for one saved draft and attaches the
// result. Version-guarded in setEngineReport: a draft edited meanwhile keeps its text.
async function finishReview(userId: string, id: string, expectedVersion: number, input: Parameters<typeof engineInputFor>[0], text: string, report: EngineReport) {
  const engineInput = engineInputFor(input);
  const result = await continueReview(engineInput, text, report);
  try {
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      await setEngineReport(tx, userId, id, expectedVersion, result.report, result.text);
    });
  } catch (error) { console.error('[content-studio] engine report could not be saved', error instanceof Error ? error.message : error); }
  return result;
}

export async function POST(req: NextRequest) {
  let jobId: string | undefined;
  let owner: string | undefined;
  try {
    const userId = await requireStudio(); owner = userId;
    const body = await req.json();
    if (body.action === 'cancel') {
      const cancellation = z.object({ action: z.literal('cancel'), requestId: z.string().uuid() }).strict().parse(body);
      const changed = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        return tx.studioGeneration.updateMany({ where: { userId, requestId: cancellation.requestId, state: 'running' }, data: { state: 'cancelled' } });
      });
      return NextResponse.json({ state: changed.count ? 'cancelled' : 'already_finished' });
    }
    if (body.action === 'review') {
      const cmd = reviewSchema.parse(body);
      if (process.env.CONTENT_STUDIO_GENERATION_ENABLED === 'false') throw new StudioError(503, 'AI drafting is paused. Existing drafts remain readable and editable.');
      if (!process.env.ABACUSAI_API_KEY) throw new StudioError(503, 'AI review is not configured.');
      const row = await prisma.studioDraft.findFirst({ where: { id: cmd.id, userId, archived: false } });
      if (!row) throw new StudioError(404, 'Draft not found.');
      if (row.version !== cmd.expectedVersion) throw new StudioError(409, 'The draft changed. Reload it first.');
      const item = payload(row);
      if (item.engine?.status === 'reviewing' && item.engine.startedAt && Date.now() - new Date(item.engine.startedAt).getTime() < 300000) throw new StudioError(409, 'A review is already running for this draft.');
      const facts = await loadFacts(userId);
      const prefs = await prisma.studioPreferences.findUnique({ where: { userId } });
      const ptBlog = item.channel === 'psychology_today' && item.engine?.mode === 'pt_blog';
      const input = { platform: item.channel, count: 1, topic: item.engine?.topic || item.title, facts, tone: prefs?.tone, audience: prefs?.audience, avoidWords: prefs?.avoidWords, variant: ptBlog ? 'blog' as const : undefined };
      const prior = item.engine;
      const report: EngineReport = { ...newReport(ptBlog ? 'pt_blog' : 'short_form', ptBlog ? 'full' : 'light'), topic: input.topic, brief: prior?.brief, meta: prior?.meta, postingNotes: prior?.postingNotes, note: prior?.brief ? undefined : 'Re-run without a research brief; no new statistics or citations allowed.' };
      const result = await finishReview(userId, cmd.id, cmd.expectedVersion, input, item.body, report);
      const fresh = await prisma.studioDraft.findFirst({ where: { id: cmd.id, userId } });
      return NextResponse.json({ item: fresh ? presented(fresh, facts) : null, engine: { status: result.report.status, score: result.report.score, blocking: result.report.blocking } });
    }
    if (process.env.CONTENT_STUDIO_GENERATION_ENABLED === 'false') throw new StudioError(503, 'AI drafting is paused. Existing drafts remain readable and editable.');
    const input = generateSchema.parse(body);
    const ptBlog = isPtBlog({ platform: input.channel, variant: input.variant });
    const leaseMs = ptBlog ? PT_BLOG_LEASE_MS : 90000;
    const inputHash = hash(input);
    const claimed = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const existing = await tx.studioGeneration.findUnique({ where: { userId_requestId: { userId, requestId: input.requestId } } });
      if (existing) {
        if (existing.inputHash !== inputHash) throw new StudioError(409, 'That request ID belongs to a different brief. Start a new request.');
        return { existing };
      }
      const prefs = await tx.studioPreferences.upsert({ where: { userId }, create: { userId }, update: {} });
      if (prefs.generationUntil && prefs.generationUntil > new Date()) throw new StudioError(409, 'A generation is already running. Wait for it to finish.');
      const recentCount = await tx.studioGeneration.count({ where: { userId, createdAt: { gte: new Date(Date.now() - 3600000) } } });
      if (recentCount >= 10) throw new StudioError(429, 'Generation limit reached. Try again in an hour; manual editing remains available.');
      const waiting = await tx.studioDraft.count({ where: { userId, status: 'needs_review', archived: false } });
      if (!input.rewriteId && waiting + input.count > 10) throw new StudioError(409, 'This batch would exceed 10 waiting drafts. Review or archive some first.');
      const original = input.rewriteId ? await tx.studioDraft.findFirst({ where: { id: input.rewriteId, userId, archived: false } }) : null;
      if (input.rewriteId && (!original || original.version !== input.expectedVersion || !['needs_review', 'ready_to_post'].includes(original.status))) throw new StudioError(409, 'The original draft changed or is read-only. Reload it first.');
      await tx.studioPreferences.update({ where: { userId }, data: { generationUntil: new Date(Date.now() + leaseMs) } });
      const job = await tx.studioGeneration.create({ data: { userId, requestId: input.requestId, inputHash } });
      return { job, prefs, original };
    });
    if ('existing' in claimed && claimed.existing) {
      const job = claimed.existing;
      if (job.state === 'running' && Date.now() - job.createdAt.getTime() > leaseMs) throw new StudioError(409, 'The previous request was interrupted. It will not run again under this ID. Reload drafts, then start a new request if needed.');
      return NextResponse.json({ state: job.state, draftIds: job.draftIds, error: ['failed','cancelled'].includes(job.state) ? 'That request failed or was cancelled. No drafts were saved. Start a new request to try again.' : undefined }, { status: job.state === 'running' ? 202 : ['failed','cancelled'].includes(job.state) ? 409 : 200 });
    }
    if (!claimed.job) throw new StudioError(409, 'Unable to claim generation.');
    jobId = claimed.job.id;
    const facts = await loadFacts(userId);
    const prefs = claimed.prefs;
    const original = claimed.original?.payload as unknown as { body: string } | undefined;
    const genInput = { platform: input.channel, count: input.count, topic: input.topic, facts, tone: prefs?.tone, audience: prefs?.audience, avoidWords: prefs?.avoidWords, original: original?.body, variant: input.variant };
    // PT blogs: save the first scrubbed draft now (status 'reviewing') and finish the reviewer/repair loop after the response.
    const { posts, reports } = await generateWithEngine(genInput, req.signal, { stage: ptBlog ? 'draft' : 'full' });
    if (req.signal.aborted) throw new StudioError(408, 'Generation cancelled. No drafts saved.');
    const pending: { id: string; version: number; text: string; report: EngineReport }[] = [];
    const draftIds = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (process.env.CONTENT_STUDIO_GENERATION_ENABLED === 'false') throw new StudioError(503, 'AI drafting was paused before results were saved.');
      const job = await tx.studioGeneration.findUnique({ where: { id: jobId } });
      if (job?.state !== 'running') throw new StudioError(409, 'Generation was cancelled. No drafts saved.');
      await tx.$queryRaw`SELECT id FROM "PracticeProfile" WHERE "userId" = ${userId} FOR SHARE`;
      const currentFacts = await loadFacts(userId, tx);
      if (hash(currentFacts) !== hash(facts)) throw new StudioError(409, 'Practice information changed during generation. No drafts saved; review your facts and try again.');
      const count = await tx.studioDraft.count({ where: { userId, status: 'needs_review', archived: false } });
      if (!input.rewriteId && count + posts.length > 10) throw new StudioError(409, 'The review queue filled during generation. No drafts saved.');
      const ids: string[] = [];
      if (input.rewriteId) {
        const result = await applyCommand(tx, userId, { action: 'edit', id: input.rewriteId, expectedVersion: input.expectedVersion!, body: posts[0].text });
        ids.push(result.item.id);
        const row = await tx.studioDraft.findFirst({ where: { id: result.item.id, userId } });
        if (row) await setEngineReport(tx, userId, row.id, row.version, reports[0]);
        if (reports[0].status === 'reviewing') pending.push({ id: result.item.id, version: row ? row.version + 1 : result.item.version + 1, text: posts[0].text, report: reports[0] });
      } else {
        for (let i = 0; i < posts.length; i++) {
          const post = posts[i];
          const created = await createDraft(tx, userId, { title: post.hook, body: post.text, channel: input.channel, engine: reports[i] }, facts);
          ids.push(created.id);
          if (reports[i].status === 'reviewing') pending.push({ id: created.id, version: 1, text: post.text, report: reports[i] });
        }
      }
      await tx.studioGeneration.update({ where: { id: jobId }, data: { state: 'completed', draftIds: ids } });
      await tx.studioPreferences.update({ where: { userId }, data: { generationUntil: null } });
      return ids;
    });
    if (pending.length) {
      const owner = userId;
      after(async () => {
        for (const p of pending) await finishReview(owner, p.id, p.version, { ...genInput, count: 1 }, p.text, p.report);
      });
    }
    return NextResponse.json({ state: 'completed', draftIds, engine: reports.map(r => ({ status: r.status, score: r.score, blocking: r.blocking })) });
  } catch (error) {
    if (jobId && owner) {
      try {
        await prisma.$transaction([
          prisma.studioGeneration.updateMany({ where: { id: jobId, state: 'running' }, data: { state: 'failed', errorCode: error instanceof StudioError ? String(error.status) : 'generation_error' } }),
          prisma.studioPreferences.update({ where: { userId: owner }, data: { generationUntil: null } }),
        ]);
      } catch { console.error('[content-studio] generation cleanup failed'); }
    }
    return studioFailure(error);
  }
}
