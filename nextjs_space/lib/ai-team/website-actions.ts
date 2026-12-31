import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { BuilderError } from '@/lib/visual-builder/server';
import { checkedDocument, ensureHistory, lockWebsite, mutateWebsite, type Author } from '@/lib/visual-builder/revisions';
import { renderDocument } from '@/lib/visual-builder/render';
import { stable } from '@/lib/visual-builder/comparison';
import type { WebsiteDocument } from '@/lib/visual-builder/types';
import { applyChanges, revert, WebsiteChangesSchema, WebsiteCheckError, WebsiteEditError, type EditContext, type EditResult, type WebsiteChange } from '@/lib/visual-builder/edit';
import { changeName, draftChanges, type DraftChange } from '@/lib/visual-builder/draft-changes';
import { checkFocus } from '@/lib/visual-builder/focus';
import { wentLive } from '@/lib/website-workspace/live';
import { readFacts } from '@/lib/website-start/facts';
import { appendExecutionEvent } from './execution-ledger';
import { BriefChangeSchema, fillBriefs, type AskedChange, type WriteRecord } from './page-writer';
import { getAiAgent } from './agents';
import { BUILDER } from './builder-words';
import { OUTSIDE_REASON, type DirectChange, type DirectContext } from './direct-changes';

/**
 * Webster's own hands. A change asked for in the chat is made in the saved draft, read back and reported
 * with an Undo. It never reaches visitors from here: `publishDraft` is the only way out, and it runs only
 * after the member has seen the list of changes and said yes.
 */
type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type Pair = { before: string; after: string };
type WebsiteUndo = { websiteId: string; draft: Pair };
type Plan = { websiteId: string; slug: string; revision: number; before: string; changes: WebsiteChange[]; title: string; reasons: string[]; result: EditResult; nextDraft: WebsiteDocument; parts: DraftChange[]; writeRecord?: WriteRecord };

/** Only the signed-in owner changes a practice, never someone looking at a preview of an account. */
export async function ownAuthor(userId: string): Promise<Author> {
  const session = await auth();
  if (session?.user?.id !== userId) throw new WebsiteEditError('Sign in to your own account to make changes.');
  if (freeUserPreviewActive(session)) throw new WebsiteEditError("Changes can't be made while previewing an account.");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true } });
  if (!user) throw new WebsiteEditError('Sign in to your own account to make changes.');
  return user;
}

async function editContext(websiteId: string, userId: string): Promise<EditContext> {
  const [assets, reviews, facts] = await Promise.all([
    prisma.visualBuilderAsset.findMany({ where: { websiteId, userId, complete: true }, select: { id: true }, take: 1000 }),
    prisma.practiceReview.findMany({ where: { userId }, select: { text: true }, orderBy: { publishedAt: 'desc' }, take: 300 }),
    readFacts(userId).catch(() => null),
  ]);
  return {
    media: new Set(assets.map(asset => `/api/visual-media/${asset.id}`)),
    reviews: reviews.flatMap(review => (review.text ? [review.text] : [])),
    ...(facts?.booking ? { bookingLink: facts.booking } : {}),
    ...(facts?.phone ? { phone: facts.phone } : {}),
    ...(facts?.email ? { email: facts.email } : {}),
  };
}

/** Every changed page has to build before anything is saved. */
function checkBuilds(document: WebsiteDocument, pages: string[], slug: string) {
  for (const page of document.project.pages) {
    if (page.visible !== false && !page.frames[0].component.components?.length) throw new WebsiteCheckError(`That would leave the ${page.name} page empty.`);
    if (pages.includes(page.id)) renderDocument(document, page.id, slug);
  }
}

/** Works out exactly what would happen, without saving anything. */
export async function planWebsiteChange(userId: string, input: { revision?: unknown; changes?: unknown; summary?: unknown }, ctx: DirectContext = {}, expectedWebsite?: string): Promise<Plan> {
  const rawList = Array.isArray(input.changes) ? input.changes : null;
  if (!rawList || !rawList.length || rawList.length > 40) throw new WebsiteEditError('Give between 1 and 40 changes.');
  const hasBrief = rawList.some(item => item && typeof item === 'object' && 'brief' in item);
  const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true, slug: true } });
  if (!website || (expectedWebsite && expectedWebsite !== website.id)) throw new WebsiteEditError('There is no website on this account yet.');
  const site = await prisma.visualWebsite.findFirst({ where: { id: website.id, userId } });
  if (!site) throw new WebsiteEditError("Your website was made in an older editor, so it cannot be edited yet. Open My website to move it first. Nothing on it has changed.");
  if (Number(input.revision) !== site.revision) throw new WebsiteEditError('The website changed since you read it. Call np_get_website again and use its new revision and refs.');

  const draft = checkedDocument(site.draft), context = await editContext(website.id, userId);
  let changes: WebsiteChange[];
  let writeNotes: string[] = [];
  let writeRecord: WriteRecord | undefined;

  if (hasBrief) {
    const briefs: AskedChange[] = [];
    const direct: WebsiteChange[] = [];
    for (const item of rawList) {
      if (item && typeof item === 'object' && 'brief' in item) {
        const b = BriefChangeSchema.safeParse(item);
        if (!b.success) throw new WebsiteEditError(`Those changes aren't in the right shape: ${b.error.issues.slice(0, 4).map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
        briefs.push(b.data);
      } else {
        const d = WebsiteChangesSchema.safeParse([item]);
        if (!d.success) throw new WebsiteEditError(`Those changes aren't in the right shape: ${d.error.issues.slice(0, 4).map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
        direct.push(...d.data);
      }
    }
    const facts = await readFacts(userId);
    if (!facts) throw new WebsiteEditError('Read your Practice Information first before writing new pages.');
    const written = await fillBriefs(briefs, { facts, now: draft, websiteId: website.id, stopped: ctx.stopped, onStep: ctx.onStep });
    if (written.stopped) throw new WebsiteEditError('Stopped before anything was saved.');
    writeNotes = written.notes;
    writeRecord = written.record;
    if (!written.changes.length && !direct.length) throw new WebsiteEditError(written.notes[0] || 'Could not write those pages just now. Nothing was changed.');
    changes = [...written.changes, ...direct];
  } else {
    const parsed = WebsiteChangesSchema.safeParse(rawList);
    if (!parsed.success) throw new WebsiteEditError(`Those changes aren't in the right shape: ${parsed.error.issues.slice(0, 4).map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`);
    changes = parsed.data;
  }

  if (ctx.focus) checkFocus(ctx.focus, website.id, site.revision, changes);

  const result = applyChanges(draft, changes, context);
  result.notes = [...new Set([...writeNotes, ...result.notes])].slice(0, 30);
  const nextDraft = checkedDocument(result.document);
  checkBuilds(nextDraft, result.pages, website.slug);
  const title = (typeof input.summary === 'string' && input.summary.trim() ? input.summary.trim() : result.lines[0]).slice(0, 160);
  return { websiteId: website.id, slug: website.slug, revision: site.revision, before: stable(draft), changes, title, reasons: ctx.outsideText ? [OUTSIDE_REASON] : [], result, nextDraft, parts: draftChanges(draft, nextDraft), ...(writeRecord ? { writeRecord } : {}) };
}

/** The same for a change that a button of the builder makes: `change` works on the newest draft. */
export async function planDraft(userId: string, websiteId: string, title: string, change: (draft: WebsiteDocument, revision: number) => EditResult): Promise<Plan> {
  const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true, slug: true } });
  const site = website?.id === websiteId ? await prisma.visualWebsite.findFirst({ where: { id: websiteId, userId } }) : null;
  if (!website || !site) throw new WebsiteEditError('There is no website on this account yet.');
  const draft = checkedDocument(site.draft), result = change(draft, site.revision), nextDraft = checkedDocument(result.document);
  checkBuilds(nextDraft, result.pages, website.slug);
  return { websiteId, slug: website.slug, revision: site.revision, before: stable(draft), changes: [], title: title.slice(0, 160), reasons: [], result, nextDraft, parts: draftChanges(draft, nextDraft) };
}

const keep = (tx: Tx, id: string, author: Author, revision: number, name: string) =>
  mutateWebsite(tx, id, author, { action: 'snapshot', name, notes: 'Kept so this change can be undone from the chat.', revision, dedupe: true }) as Promise<{ versionId?: string }>;

/** Saves the plan to the draft in one step: either all of it happens or none of it. The live website is never touched. */
export async function carryOut(plan: Plan, author: Author): Promise<DirectChange> {
  const { websiteId: id } = plan;
  const undo = await prisma.$transaction(async tx => {
    const site = await ensureHistory(tx, await lockWebsite(tx, id, author.id), author);
    if (site.revision !== plan.revision || stable(checkedDocument(site.draft)) !== plan.before) throw new WebsiteEditError('The website changed while I was working. Read it again and retry once.');
    const before = await keep(tx, id, author, site.revision, `Before: ${plan.title}`);
    const { revision } = await mutateWebsite(tx, id, author, { action: 'save', document: plan.nextDraft, revision: site.revision }) as { revision: number };
    const after = await keep(tx, id, author, revision, plan.title);
    return { websiteId: id, draft: { before: before.versionId!, after: after.versionId! } } satisfies WebsiteUndo;
  }, { maxWait: 5000, timeout: 20_000 });
  await confirmDraft(id, author.id, plan.nextDraft);
  if (plan.writeRecord) {
    void appendExecutionEvent({
      userId: author.id,
      agentId: getAiAgent('webster').copilotAgentId,
      tool: 'page_writer',
      outcome: 'ok',
      summary: plan.title,
      params: { writeRecord: plan.writeRecord },
    }).catch(() => {});
  }
  return { id: crypto.randomUUID(), kind: 'website', title: plan.title, lines: plan.result.lines, parts: plan.parts, status: 'done', live: false, href: BUILDER_PATH, at: Date.now(), undo };
}
export const BUILDER_PATH = '/my-website';

/**
 * Puts the saved draft live. Only ever called with the member's yes to the list for this exact revision:
 * if the draft moved on since, nothing is published. Going back is done with Earlier versions.
 */
export async function publishDraft(userId: string, author: Author, revision: number, requestId?: string): Promise<DirectChange> {
  const website = await prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true, slug: true } });
  if (!website) throw new WebsiteEditError('There is no website on this account yet.');
  const { id } = website;
  const done = await prisma.$transaction(async tx => {
    const site = await ensureHistory(tx, await lockWebsite(tx, id, author.id), author);
    const draft = checkedDocument(site.draft), live = site.publishedRevision && site.published ? checkedDocument(site.published) : null;
    if (live && stable(live) === stable(draft)) throw new WebsiteEditError('Everything saved is already live, so there was nothing to publish.');
    checkBuilds(draft, draft.project.pages.map(page => page.id), website.slug);
    await mutateWebsite(tx, id, author, { action: 'publish', confirm: true, revision, requestId });
    return { draft, first: !live, lines: live ? draftChanges(live, draft).map(changeName) : draft.project.pages.filter(page => page.visible !== false).map(page => page.name) };
  }, { maxWait: 5000, timeout: 20_000 });
  const saved = await confirmDraft(id, author.id, done.draft);
  if (!saved.publishedRevision || stable(checkedDocument(saved.published)) !== stable(done.draft)) throw new WebsiteEditError("I couldn't confirm the change is live. Check the website before trying again.");
  await wentLive(userId, website.slug);
  return { id: crypto.randomUUID(), kind: 'website', title: done.first ? 'Put your website live' : 'Put your saved website changes live', lines: done.lines, status: 'done', live: true, href: BUILDER_PATH, viewHref: `/practice/${website.slug}`, at: Date.now() };
}

/** Nothing is called done until the saved draft has been read back and matches. */
async function confirmDraft(id: string, userId: string, draft: WebsiteDocument) {
  const saved = await prisma.visualWebsite.findFirst({ where: { id, userId } });
  if (!saved || stable(checkedDocument(saved.draft)) !== stable(draft)) throw new WebsiteEditError("I couldn't confirm the change was saved. Check the website before trying again.");
  return saved;
}

/** Takes one change out of the draft, or puts it back, and leaves everything done since as it is. */
export async function turnWebsiteChange(change: DirectChange, author: Author, direction: 'UNDO' | 'REDO'): Promise<void> {
  const undo = change.undo as WebsiteUndo | undefined;
  if (!undo?.websiteId || !undo.draft) throw new WebsiteEditError(`This change can't be undone from here. Open ${BUILDER.versions}.`);
  const id = undo.websiteId;
  const next = await prisma.$transaction(async tx => {
    const site = await ensureHistory(tx, await lockWebsite(tx, id, author.id), author);
    const version = async (versionId: string) => {
      const found = await tx.visualWebsiteRevision.findFirst({ where: { id: versionId, websiteId: id }, select: { document: true } });
      if (!found) throw new WebsiteEditError(`The saved version this needs was deleted, so it can't be undone from here. Open ${BUILDER.versions}.`);
      return checkedDocument(found.document);
    };
    const [before, after] = [await version(undo.draft.before), await version(undo.draft.after)];
    const turned = direction === 'UNDO' ? revert(checkedDocument(site.draft), after, before) : revert(checkedDocument(site.draft), before, after);
    if (!turned) throw new WebsiteEditError(BUILDER.undoRefused);
    const document = checkedDocument(turned);
    await mutateWebsite(tx, id, author, { action: 'save', document, revision: site.revision });
    return document;
  }, { maxWait: 5000, timeout: 20_000 });
  await confirmDraft(id, author.id, next);
}

export const plainError = (e: unknown) => (e instanceof WebsiteEditError || e instanceof BuilderError ? e.message : null);
