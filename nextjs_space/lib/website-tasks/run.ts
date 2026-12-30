import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { getBucketConfig } from '@/lib/aws-config';
import { prisma } from '@/lib/db';
import { deleteFile, putObject, readObject } from '@/lib/s3';
import { findCircled, markCircled, type CircledMark } from '@/lib/visual-builder/circled';
import { stable } from '@/lib/visual-builder/comparison';
import { WebsiteEditError } from '@/lib/visual-builder/edit';
import type { Focus } from '@/lib/visual-builder/focus';
import { validateDocument } from '@/lib/visual-builder/render';
import type { Author } from '@/lib/visual-builder/revisions';
import type { WebsiteDocument } from '@/lib/visual-builder/types';
import { publicChange, storedChanges, type DirectChange } from '@/lib/ai-team/direct-changes';
import type { JobState } from '@/lib/ai-team/jobs';
import { addWebsiteJob, changeJob, markMessage } from '@/lib/ai-team/job-store';
import { carryOut, planDraft, planWebsiteChange } from '@/lib/ai-team/website-actions';
import { DESCRIPTION_MAX, type DescribeAnswer, type JobTask, type PhotoRequest, type TaskAnswer, type TaskPlace, type VersionAnswer } from '@/lib/website-workspace/contract';
import { cleanPicture, describePhoto, ideaRequest, PictureError, readIdea, type Idea } from './picture';
import { describeIn, putPhoto, refOfPlace } from './place';
import { canHaveVersions, makeVersions, partName, readVersions, type StoredVersions } from './versions';

/**
 * Photos, example pictures and other versions as work Webster does in the background, like any request: it goes on
 * when the page is closed, and a stopped or failed one leaves the draft as it was.
 */
export const TASK_STEPS = { photo: 'Adding your photo', example: 'Looking at your example', versions: 'Making 2 other versions' } satisfies Record<JobTask, string>;
const WORDS = {
  asked: {
    photo: (part: string) => `Put my photo here: ${part}.`,
    example: (part: string) => (part ? `Use my picture as an example for this part: ${part}.` : 'Use my picture as an example for the whole website.'),
    versions: (part: string) => `Show me 2 other versions of this part: ${part}.`,
  },
  added: (part: string) => `I added your photo to your draft: ${part}. Check it, then put it live when you are ready.`,
  whatIsIt: 'I could not tell what the photo shows. Please write one sentence about it, for people who cannot see it.',
  photoFailed: 'Your photo was not added. Your draft has not changed.',
  exampleFailed: 'I could not use that picture as an example. Your draft has not changed. Try another picture.',
  versionsMade: (part: string) => `Here are 2 other versions of this part: ${part}. Choose one, or keep what you have.`,
  versionsFailed: 'The other versions were not made. Your draft has not changed.',
  stopped: { photo: 'You stopped it. Your photo was not added.', example: 'You stopped it. Your draft has not changed.', versions: 'You stopped it. Your draft has not changed.' } satisfies Record<JobTask, string>,
  gone: 'That part of your website changed. Choose the place again.',
  noSite: 'There is no draft in the website builder yet.',
  noText: 'There is no text in this part that I can word differently. Choose another part.',
  notUploaded: 'The photo could not be saved. Your website has not changed. Try again.',
  changedSince: 'Your website changed after these versions were made. Ask for new ones.',
};

type Site = { websiteId: string; draft: WebsiteDocument; revision: number };
async function siteOf(userId: string, websiteId: string): Promise<Site | null> {
  const site = await prisma.visualWebsite.findFirst({ where: { id: websiteId, userId }, select: { draft: true, revision: true } });
  return site && { websiteId, draft: validateDocument(site.draft), revision: site.revision };
}

/** What the job needs to do its work later. `mark` finds a circled part again after another change. */
type Work = { websiteId: string; at: TaskPlace; mark?: CircledMark; part: string; assetId?: string; fileId?: string };
const readWork = (meta: Record<string, unknown>) => meta.work as Work;
const taskOf = (meta: unknown): JobTask | null => { const task = (meta as { task?: unknown } | null)?.task; return task === 'photo' || task === 'example' || task === 'versions' ? task : null; };
function whereNow(site: Site, work: Work): string | null {
  if ('ref' in work.at) return site.revision === work.at.revision ? work.at.ref : work.mark ? findCircled(site.draft, work.at.ref, work.mark) : null;
  return refOfPlace(site.draft, work.at)?.ref ?? null;
}
/** The place as it is on the website now, or null when it is not what the member saw. */
function placeFor(site: Site, at: TaskPlace): Pick<Work, 'at' | 'mark' | 'part'> | null {
  if ('whole' in at) return { at, part: '' };
  if ('ref' in at && at.revision !== site.revision) return null;
  const place = refOfPlace(site.draft, at);
  if (!place) return null;
  return 'ref' in at ? { at, part: partName(site.draft, at.ref) || place.label, mark: markCircled(site.draft, at.ref) || undefined } : { at, part: place.label };
}

async function begin(userId: string, task: JobTask, work: Work): Promise<TaskAnswer> {
  const words = WORDS.asked[task](work.part);
  await prisma.$transaction(tx => addWebsiteJob(tx, userId, words, { task, work }, work.part || undefined), { maxWait: 10_000, timeout: 10_000 });
  // It is on record now. If starting fails here, the next look at the jobs starts it.
  try { await (await import('@/lib/ai-team/engine')).resumeJobs(userId); } catch (e) { console.error('[website-tasks]', e instanceof Error ? e.message : e); }
  return { ok: true };
}
const refuse = (code: 'type' | 'big' | 'changed' | 'failed', error: string): TaskAnswer => ({ ok: false, code, error });

const EXAMPLE = 'website-example', HOUR = 3_600_000;
async function dropExample(userId: string, id: string) {
  const file = await prisma.agentChatFile.findFirst({ where: { id, userId, source: EXAMPLE } });
  if (!file) return;
  await deleteFile(file.cloud_storage_path);
  await prisma.agentChatFile.deleteMany({ where: { id: file.id, userId, source: EXAMPLE } });
}
/** Only a photo of a request that was stopped or cancelled. It was never on the website. */
async function dropPhoto(userId: string, websiteId: string, id: string) {
  const asset = await prisma.visualBuilderAsset.findFirst({ where: { id, userId, websiteId } });
  if (!asset || (await prisma.visualWebsiteRevision.findFirst({ where: { websiteId, assetIds: { has: id } }, select: { id: true } }))) return;
  const site = await prisma.visualWebsite.findFirst({ where: { id: websiteId, userId }, select: { draft: true, published: true } });
  if (JSON.stringify([site?.draft, site?.published]).includes(id)) return;
  await prisma.visualBuilderAsset.deleteMany({ where: { id, userId, websiteId } });
  await deleteFile(asset.cloud_storage_path);
}
/** A request taken back before it started, or stopped: its picture goes too. */
export async function dropPicture(userId: string, meta: unknown): Promise<void> {
  if (!taskOf(meta)) return;
  const work = readWork(meta as Record<string, unknown>);
  try {
    if (work.fileId) await dropExample(userId, work.fileId);
    if (work.assetId) await dropPhoto(userId, work.websiteId, work.assetId);
  } catch (e) { console.error('[website-tasks] picture not deleted:', e instanceof Error ? e.message : e); }
}

/** Checks and saves the picture, and puts the work in line. */
export async function beginPhoto(userId: string, request: PhotoRequest, bytes: Buffer): Promise<TaskAnswer> {
  const site = await siteOf(userId, request.websiteId);
  if (!site) return refuse('failed', WORDS.noSite);
  const place = 'whole' in request.at && request.use === 'website' ? null : placeFor(site, request.at);
  if (!place) return refuse('changed', WORDS.gone);
  let picture: Awaited<ReturnType<typeof cleanPicture>>;
  try { picture = await cleanPicture(bytes); } catch (e) { if (e instanceof PictureError) return refuse(e.code, e.message); throw e; }
  const id = randomUUID(), example = request.use === 'example', name = `${example ? 'example' : 'photo'}.${picture.ending}`;
  const path = `${getBucketConfig().folderPrefix}uploads/${example ? 'website-examples' : 'visual-builder'}/${userId}/${id}-${name}`;
  let saved = false;
  try {
    await putObject(picture.bytes, path, picture.contentType); saved = true;
    // Not `complete`: an example is in no list of files and no address opens it.
    if (example) await prisma.agentChatFile.create({ data: { id, userId, name, size: picture.bytes.length, contentType: picture.contentType, cloud_storage_path: path, isPublic: false, complete: false, source: EXAMPLE } });
    else await prisma.visualBuilderAsset.create({ data: { id, websiteId: site.websiteId, userId, name, contentType: picture.contentType, cloud_storage_path: path, isPublic: false, complete: true } });
  } catch (e) {
    console.error('[website-tasks] not saved:', e instanceof Error ? e.message : e);
    if (saved) await deleteFile(path).catch(() => {});
    return refuse('failed', WORDS.notUploaded);
  }
  if (example) {
    // An example that a server left behind when it went away in the middle of its work.
    const left = await prisma.agentChatFile.findMany({ where: { userId, source: EXAMPLE, createdAt: { lt: new Date(Date.now() - HOUR) } }, select: { id: true }, take: 20 });
    for (const file of left) await dropExample(userId, file.id).catch(() => {});
  }
  const work: Work = { websiteId: site.websiteId, ...place, ...(example ? { fileId: id } : { assetId: id }) };
  try { return await begin(userId, example ? 'example' : 'photo', work); }
  catch (e) { await dropPicture(userId, { task: example ? 'example' : 'photo', work }); throw e; }
}

export async function beginVersions(userId: string, request: { websiteId: string; ref: string; revision: number }): Promise<TaskAnswer> {
  const site = await siteOf(userId, request.websiteId), place = site && placeFor(site, { ref: request.ref, revision: request.revision });
  if (!site) return refuse('failed', WORDS.noSite);
  if (!place) return refuse('changed', WORDS.gone);
  if (!canHaveVersions(site.draft, request.ref)) return refuse('failed', WORDS.noText);
  return begin(userId, 'versions', { websiteId: site.websiteId, ...place });
}

export type TaskContext = { userId: string; messageId: string; meta: Record<string, unknown>; stopped: () => Promise<boolean>; onStep: (label: string) => void; onChange: (change: DirectChange) => Promise<void> };
export type TaskDone = { state: JobState; text: string; change?: DirectChange; versions?: StoredVersions };
/** An example becomes a normal request to Webster, built only from the colors and the layout. */
export type TaskAsk = { ask: string; focus?: Focus };
type Doing = { read: typeof readObject; describe: typeof describePhoto; idea: typeof readIdea; versions: typeof makeVersions };
const REAL: Doing = { read: readObject, describe: describePhoto, idea: readIdea, versions: makeVersions };

const LOOK_MS = 1500, STOPPED = Symbol('stopped');
/** Stop works while the model is still thinking, without waiting for it. */
async function orStopped<T>(work: Promise<T>, stopped: () => Promise<boolean>): Promise<T | typeof STOPPED> {
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = new Promise<typeof STOPPED>(done => { timer = setInterval(() => void stopped().then(yes => { if (yes) done(STOPPED); }, () => {}), LOOK_MS); });
  try { const result = await Promise.race([work, stop]); return result !== STOPPED && (await stopped()) ? STOPPED : result; } finally { clearInterval(timer); }
}

export async function workTask(ctx: TaskContext, use: Doing = REAL): Promise<TaskDone | TaskAsk> {
  const task = taskOf(ctx.meta)!, work = readWork(ctx.meta), { userId } = ctx;
  const over = async (): Promise<TaskDone> => { await dropPicture(userId, ctx.meta); return { state: 'stopped', text: WORDS.stopped[task] }; };
  ctx.onStep(TASK_STEPS[task]);
  if (await ctx.stopped()) return over();

  if (task === 'photo') {
    const asset = await prisma.visualBuilderAsset.findFirst({ where: { id: work.assetId, websiteId: work.websiteId, userId, complete: true } });
    const author: Author | null = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true } });
    if (!asset || !author) return { state: 'failed', text: WORDS.photoFailed };
    const description = await orStopped(use.read(asset.cloud_storage_path).then(bytes => use.describe(bytes)), ctx.stopped);
    if (description === STOPPED) return over();
    const src = `/api/visual-media/${asset.id}`;
    for (let tries = 0; ; tries += 1) {
      try {
        const plan = await planDraft(userId, work.websiteId, `Added your photo: ${work.part}`, (draft, revision) => {
          const ref = whereNow({ websiteId: work.websiteId, draft, revision }, work);
          if (!ref) throw new WebsiteEditError(WORDS.gone);
          return putPhoto(draft, ref, src, description);
        });
        const change: DirectChange = { ...(await carryOut(plan, author)), photo: { description } };
        change.undo = { ...change.undo, photo: src };
        await ctx.onChange(change);
        return { state: 'done', text: description ? WORDS.added(work.part) : `${WORDS.added(work.part)} ${WORDS.whatIsIt}`, change };
      } catch (e) {
        const site = await siteOf(userId, work.websiteId);
        // The answer to a save can get lost after it was made. Then nobody may say that nothing changed.
        if (site && JSON.stringify(site.draft).includes(asset.id)) throw e;
        if (tries || !(e instanceof WebsiteEditError) || e.message === WORDS.gone) {
          console.error('[website-tasks] photo:', e instanceof Error ? e.message : e);
          return { state: 'failed', text: e instanceof WebsiteEditError && e.message === WORDS.gone ? `${WORDS.photoFailed} ${WORDS.gone}` : WORDS.photoFailed };
        }
      }
    }
  }

  if (task === 'example') {
    let idea = (ctx.meta.idea as Idea | undefined) || null;
    if (!idea) {
      const file = await prisma.agentChatFile.findFirst({ where: { id: work.fileId, userId, source: EXAMPLE } });
      const read = file ? await orStopped(use.read(file.cloud_storage_path).then(bytes => use.idea(bytes)).catch(() => null), ctx.stopped) : null;
      // Its colors and layout are all that is needed from here on, so the picture itself goes now.
      await dropPicture(userId, ctx.meta);
      if (read === STOPPED) return { state: 'stopped', text: WORDS.stopped.example };
      if (!read) return { state: 'done', text: WORDS.exampleFailed };
      idea = read; await markMessage(ctx.messageId, { idea });
    }
    if ('whole' in work.at) return { ask: ideaRequest(idea, '') };
    const site = await siteOf(userId, work.websiteId), ref = site && whereNow(site, work);
    if (!site || !ref) return { state: 'done', text: `${WORDS.gone} Your draft has not changed.` };
    return { ask: ideaRequest(idea, work.part), focus: { websiteId: work.websiteId, ref, revision: site.revision, more: false } };
  }

  const site = await siteOf(userId, work.websiteId), ref = site && whereNow(site, work);
  if (!site || !ref) return { state: 'failed', text: `${WORDS.versionsFailed} ${WORDS.gone}` };
  const options = await orStopped(use.versions(site.draft, ref), ctx.stopped);
  if (options === STOPPED) return over();
  if (!options) return { state: 'failed', text: WORDS.versionsFailed };
  return { state: 'done', text: WORDS.versionsMade(work.part), versions: { websiteId: site.websiteId, revision: site.revision, ref, part: work.part, options } };
}

type Meta = Record<string, unknown>;
const ownReply = (userId: string, id: string) => prisma.copilotMessage.findFirst({ where: { id, role: 'assistant', conversation: { userId } }, select: { id: true, meta: true, conversationId: true } });
/** Changes what is saved on a reply. The row is locked, so nothing written at the same moment gets lost. */
async function changeReply(id: string, change: (meta: Meta) => Meta) {
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "CopilotMessage" WHERE id = ${id} FOR UPDATE`;
    const meta = ((await tx.copilotMessage.findUnique({ where: { id }, select: { meta: true } }))?.meta as Meta | null) || {};
    await tx.copilotMessage.update({ where: { id }, data: { meta: JSON.parse(JSON.stringify(change(meta))) as Prisma.InputJsonValue } });
  }, { maxWait: 10_000, timeout: 10_000 });
}
/** The member chose, so the request is dealt with. */
async function closeVersions(conversationId: string, replyId: string) {
  const asked = await prisma.copilotMessage.findFirst({ where: { conversationId, role: 'user', meta: { path: ['job', 'replyId'], equals: replyId } }, select: { id: true } });
  if (asked) await changeJob(asked.id, job => ({ ...job, seen: true }));
}
/** True while the member can still choose. Until then the request stays on the screen. */
export async function openVersions(userId: string, replyId: string | undefined): Promise<boolean> {
  const stored = replyId ? readVersions((await ownReply(userId, replyId))?.meta) : null;
  return !!stored && (await prisma.visualWebsite.count({ where: { id: stored.websiteId, userId, revision: stored.revision } })) > 0;
}
export async function keepMine(userId: string, messageId: string): Promise<VersionAnswer> {
  const reply = await ownReply(userId, messageId);
  if (!reply) return { ok: false, code: 'failed', error: 'These versions were not found.' };
  await changeReply(reply.id, ({ versions: _gone, ...meta }) => meta);
  await closeVersions(reply.conversationId, reply.id);
  return { ok: true };
}
export async function useVersion(userId: string, author: Author, messageId: string, versionId: string): Promise<VersionAnswer> {
  const reply = await ownReply(userId, messageId), stored = readVersions(reply?.meta), option = stored?.options.find(item => item.id === versionId);
  const changed: VersionAnswer = { ok: false, code: 'changed', error: WORDS.changedSince };
  if (!reply || !stored || !option) {
    // A second press on the version that was just used.
    const used = storedChanges(reply?.meta).find(change => change.undo?.version === versionId);
    return used ? { ok: true, change: publicChange(used) } : changed;
  }
  const current = async () => (await siteOf(userId, stored.websiteId))?.revision === stored.revision;
  if (!(await current())) return changed;
  let change: DirectChange;
  try {
    change = await carryOut(await planWebsiteChange(userId, { revision: stored.revision, changes: option.changes, summary: `Used another version of this part: ${stored.part}` }, {}, stored.websiteId), author);
  } catch (e) { if (e instanceof WebsiteEditError && !(await current())) return changed; throw e; }
  change.undo = { ...change.undo, version: versionId };
  await changeReply(reply.id, ({ versions: _gone, ...meta }) => ({ ...meta, changes: [...storedChanges(meta), change], hasChanges: true }));
  await closeVersions(reply.conversationId, reply.id);
  return { ok: true, change: publicChange(change) };
}

/** "Change description": the member's own words for the photo Webster just added. */
export async function describeAgain(userId: string, author: Author, input: { messageId: string; changeId: string; description: string }): Promise<DescribeAnswer> {
  const description = input.description.replace(/\s+/g, ' ').trim();
  if (!description || description.length > DESCRIPTION_MAX) return { ok: false, error: `Write one sentence of ${DESCRIPTION_MAX} characters or less.` };
  const reply = await ownReply(userId, input.messageId), change = storedChanges(reply?.meta).find(item => item.id === input.changeId);
  const undo = change?.undo as { websiteId?: string; photo?: string; draft?: { before: string; after: string } } | undefined;
  if (!reply || !change || change.status !== 'done' || !undo?.photo || !undo.websiteId || !undo.draft) return { ok: false, error: 'This photo is not in your draft any more.' };
  const { photo, websiteId } = undo;
  if (change.photo?.description === description) return { ok: true, description };
  // Straight after adding the photo, Undo takes the photo out together with its new description.
  const after = await prisma.visualWebsiteRevision.findFirst({ where: { id: undo.draft.after, websiteId }, select: { document: true } });
  let alone = false;
  const plan = await planDraft(userId, websiteId, 'Changed the description of your photo', draft => {
    alone = !!after && stable(validateDocument(after.document)) === stable(draft);
    const next = describeIn(draft, photo, description);
    if (!next) throw new WebsiteEditError('This photo is not in your draft any more.');
    return next;
  });
  const saved = await carryOut(plan, author), now = (saved.undo as { draft: { after: string } }).draft.after;
  await changeReply(reply.id, meta => ({ ...meta, changes: storedChanges(meta).map(item => (item.id === change.id ? { ...item, photo: { description }, ...(alone ? { undo: { ...item.undo, draft: { ...undo.draft, after: now } } } : {}) } : item)) }));
  return { ok: true, description };
}
