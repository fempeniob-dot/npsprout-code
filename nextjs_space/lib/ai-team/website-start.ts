import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { applyChanges } from '@/lib/visual-builder/edit';
import { checkWebsite } from '@/lib/visual-builder/checkup';
import type { WebsiteDocument } from '@/lib/visual-builder/types';
import type { Author } from '@/lib/visual-builder/revisions';
import { renderDocument } from '@/lib/visual-builder/render';
import { aiGaveNoAnswer } from '@/lib/copilot/completion-response';
import { enoughToStart, readFacts, type StartFacts } from '@/lib/website-start/facts';
import { LOOKS, rankLooks } from '@/lib/website-start/looks';
import { BUTTON_QUESTION, SERVICES_QUESTION, VOICE_QUESTION } from '@/lib/website-start/questions';
import { buildDraft } from '@/lib/website-start/pages';
import { hasWebsite, saveFirstDraft, startOffer, WebsiteExistsError } from '@/lib/website-start/save';
import { writeWords } from '@/lib/website-start/words';
import type { ActionAnswer, StartChoice, StartInfo, StartStep } from '@/lib/website-workspace/contract';
import { getAiAgent } from './agents';
import type { DirectChange, DirectContext } from './direct-changes';
import { appendExecutionEvent } from './execution-ledger';
import { BUILDER_PATH } from './website-actions';
import { cancelled, readJob, stateNow, type Job } from './jobs';
import { addWebsiteJob, changeJob, markMessage } from './job-store';
import { writeSite, type WriteRecord } from './page-writer';

/**
 * The first draft as work Webster does in the background: it goes on when the page is closed, it can be
 * stopped, and a stopped or failed one leaves nothing behind except the look and the answers.
 * What goes into the draft is decided in `lib/website-start/`.
 */
export type StartProgress = Pick<StartInfo, 'kept' | 'making' | 'ended'>;

/** What the job writes down as it goes, and the step it stands for on the screen. */
const LABELS: Record<StartStep, string> = { reading: 'Reading your Practice Information', writing: 'Writing your pages', checking: 'Checking the pages' };
const REQUEST = 'Make my first draft.';
const WORDS = {
  made: 'I made your first draft from your Practice Information. I did not guess what was missing.',
  stopped: 'You stopped the draft. No draft was saved.',
  failed: 'Your draft was not made. Something went wrong, and no draft was saved.',
  exists: 'You already have a website, so I did not make a new draft.',
};

const text = (max: number) => z.string().trim().max(max);
const Choice = z.object({
  look: z.string().refine(id => LOOKS.includes(id)), goal: text(500).optional(),
  answers: z.array(z.object({ id: text(40), option: text(40).optional(), text: text(300).optional() })).max(3),
});
const readChoice = (value: unknown): StartChoice | null => { const read = Choice.safeParse(value); return read.success ? read.data : null; };

type Tx = Prisma.TransactionClient;
const AGENT = getAiAgent('webster').copilotAgentId;
/** The newest request for a first draft. Older ones have been replaced by it. */
async function newest(userId: string, db: Tx | typeof prisma = prisma): Promise<{ id: string; at: number; job: Job; choice: StartChoice | null } | null> {
  const row = await db.copilotMessage.findFirst({ where: { role: 'user', conversation: { userId, agentId: AGENT }, meta: { path: ['start', 'look'], string_contains: '' } }, orderBy: { createdAt: 'desc' }, select: { id: true, meta: true, createdAt: true } });
  const job = readJob(row?.meta);
  return row && job ? { id: row.id, at: row.createdAt.getTime(), job, choice: readChoice((row.meta as { start?: unknown }).start) } : null;
}
const going = (job: Job) => ['waiting', 'running'].includes(stateNow(job, Date.now()));

export async function startProgress(userId: string): Promise<StartProgress> {
  const last = await newest(userId);
  if (!last) return {};
  const kept = last.choice ? { kept: last.choice } : {}, state = stateNow(last.job, Date.now());
  if (state === 'waiting' || state === 'running') {
    const label = last.job.steps.at(-1) || '';
    const step: StartStep = /^Writing /i.test(label) || /^Updating design/i.test(label)
      ? 'writing'
      : /^Planning /i.test(label)
        ? 'reading'
        : (Object.keys(LABELS) as StartStep[]).find(key => LABELS[key] === label) || 'reading';
    return { ...kept, making: { step } };
  }
  return state === 'done' ? {} : { ...kept, ended: state === 'stopped' || state === 'cancelled' ? 'stopped' : 'failed' };
}
/** Everything the start screen needs, for GET /api/website-workspace. */
export const startInfo = async (userId: string): Promise<StartInfo> => { const [offer, progress] = await Promise.all([startOffer(userId), startProgress(userId)]); return { ...offer, ...progress }; };

const refuse = (code: 'invalid' | 'practice' | 'exists' | 'failed', error: string): ActionAnswer => ({ ok: false, code, error });

/** Puts the request on record and starts it. Pressing twice, or on two devices, starts one draft. */
export async function beginStart(userId: string, _author: Author, raw: unknown): Promise<ActionAnswer> {
  const choice = readChoice(raw);
  if (!choice) return refuse('invalid', 'Pick a look first.');
  if (await hasWebsite(userId)) return refuse('exists', 'You already have a website.');
  const facts = await readFacts(userId);
  if (!facts || !enoughToStart(facts)) return refuse('practice', 'Webster needs at least your name and services to make your first draft.');
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`website-start:${userId}`}))`;
    const last = await newest(userId, tx);
    if (last && going(last.job)) return;
    await addWebsiteJob(tx, userId, REQUEST, { start: choice });
  }, { maxWait: 10_000, timeout: 10_000 });
  // It is on record now. If starting fails here, the next look at the jobs starts it.
  try { await (await import('./engine')).resumeJobs(userId); } catch (e) { console.error('[website-start]', e instanceof Error ? e.message : e); }
  return { ok: true };
}

/** The draft stops before it is saved. One that was saved a moment earlier stays, and the screen then shows it. */
export async function stopStart(userId: string): Promise<ActionAnswer> {
  const last = await newest(userId);
  if (!last || !going(last.job)) return { ok: true };
  if (!(await changeJob(last.id, cancelled))) await markMessage(last.id, { stopRequested: true });
  return { ok: true };
}

/** `change` is there only when this work really saved the draft. It makes the card with "Open my website". */
export type Made = { state: 'done' | 'stopped' | 'failed'; text: string; change?: DirectChange; record?: WriteRecord; notes?: string[] };
const madeChange = (draft: WebsiteDocument, extraLines: string[] = []): DirectChange => ({ id: crypto.randomUUID(), kind: 'website', title: 'Made the first draft of your website', lines: [`Pages: ${draft.project.pages.filter(page => page.visible !== false).map(page => page.name).join(', ')}`, ...extraLines.slice(0, 6)], status: 'done', live: false, href: BUILDER_PATH, at: Date.now() });
type Doing = {
  facts: typeof readFacts;
  words: typeof writeWords;
  author: (userId: string) => Promise<Author | null>;
  save: typeof saveFirstDraft;
  exists: typeof hasWebsite;
  busy: (userId: string) => Promise<boolean>;
  writeSite?: typeof writeSite;
  logRecord?: (userId: string, record: WriteRecord) => Promise<unknown>;
};
const REAL: Doing = {
  facts: readFacts,
  words: writeWords,
  author: id => prisma.user.findUnique({ where: { id }, select: { id: true, name: true } }),
  save: saveFirstDraft,
  exists: hasWebsite,
  busy: async id => { const last = await newest(id); return !!last && going(last.job); },
  writeSite,
  logRecord: (userId, record) => appendExecutionEvent({ userId, agentId: AGENT, tool: 'write_site', outcome: 'ok', summary: `Wrote ${record.parts.length} pages (${record.calls} AI calls)`, params: { writeRecord: record } }),
};
const LOOK_MS = 1500;

/** Every page has to open the way visitors would get it, with nothing wrong except what is honestly marked as missing. */
function check(document: ReturnType<typeof buildDraft>, facts: StartFacts) {
  for (const page of document.project.pages) renderDocument(document, page.id, 'first-draft');
  const report = checkWebsite(document, { ownerName: facts.owner, credentials: facts.credentials, phone: facts.phone, contactEmail: facts.email, bookingLink: facts.booking });
  const wrong = report.fixBeforeLive.filter(item => /Sample text|goes nowhere|does not exist|cannot open|promises a medical/.test(item.what));
  if (wrong.length) console.error('[website-start] check:', wrong.map(item => item.what.replace(/:? ".*$/, '')).join('; '));
  return !wrong.length;
}

/** Does the work of one start. It never throws, and it saves only at the very end, in one step. */
export async function makeStart(userId: string, start: unknown, stopped: () => Promise<boolean>, onStep: (label: string) => void, use: Doing = REAL): Promise<Made> {
  const over: Made = { state: 'stopped', text: WORDS.stopped };
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    const choice = readChoice(start);
    onStep(LABELS.reading);
    const [facts, author] = await Promise.all([use.facts(userId), use.author(userId)]);
    if (!choice || !facts || !author || !enoughToStart(facts)) return { state: 'failed', text: WORDS.failed };
    if (await stopped()) return over;
    const stop = new Promise<null>(done => { timer = setInterval(() => void stopped().then(yes => { if (yes) done(null); }, () => {}), LOOK_MS); });
    let draft: WebsiteDocument;
    let record: WriteRecord | undefined;
    let notes: string[] = [];
    if (use.writeSite) {
      const wishes = [choice.goal, ...choice.answers.map(a => a.text || a.option || '')].filter(Boolean).join(' ');
      const written = await Promise.race([use.writeSite({ facts, wishes, now: null, stopped, onStep }), stop]);
      if (!written || written.stopped) return over;
      record = written.record;
      notes = written.notes;
      const base = buildDraft(facts, choice);
      let built = base;
      if (written.changes.length) {
        try {
          const addedSlugs = new Set(written.changes.flatMap(c => (c.op === 'add_page' ? [c.slug] : [])));
          const spareNames = new Set(record.spare.map(s => s.toLowerCase()));
          const startPages = base.project.pages.filter(p => p.id === base.homePage || (spareNames.has(p.name.toLowerCase()) && !addedSlugs.has(p.slug)));
          const startBase = { ...base, project: { ...base.project, pages: startPages } };
          built = applyChanges(startBase, written.changes, {
            bookingLink: facts.booking || undefined,
            phone: facts.phone || undefined,
            email: facts.email || undefined,
          }).document;
        } catch (e) {
          console.error('[website-start] free draft fallback:', e instanceof Error ? e.message : e);
          notes = [...notes, 'Some custom pages could not be applied, so the ready-made draft was used.'];
          record.spare = [...new Set([...record.spare, ...base.project.pages.map(p => p.name)])];
          built = base;
        }
      }
      onStep(LABELS.checking);
      draft = built;
      if (!check(draft, facts)) {
        draft = base;
        notes = [...notes, 'The generated pages did not pass the safety check, so the ready-made draft was used.'];
        record.spare = [...new Set([...record.spare, ...base.project.pages.map(p => p.name)])];
        if (!check(draft, facts)) return { state: 'failed', text: WORDS.failed };
      }
    } else {
      onStep(LABELS.writing);
      // Stop works while the words are being written, without waiting for them.
      const words = await Promise.race([use.words(facts, choice), stop]);
      if (!words) return over;
      const own = buildDraft(facts, choice, words);
      onStep(LABELS.checking);
      draft = own;
      if (!check(own, facts)) { draft = buildDraft(facts, choice); if (!check(draft, facts)) return { state: 'failed', text: WORDS.failed }; }
    }
    if (await stopped()) return over;
    await use.save(author, draft, facts);
    if (record && use.logRecord) void use.logRecord(userId, record).catch(() => {});
    const spareNote = record?.spare.length ? ` Ready-made pages were used for: ${[...new Set(record.spare)].join(', ')}.` : '';
    return { state: 'done', text: `${WORDS.made}${spareNote}`, change: madeChange(draft, notes.filter(n => /ready-made|left out|unfinished/i.test(n))), ...(record ? { record } : {}), ...(notes.length ? { notes } : {}) };
  } catch (e) {
    if (e instanceof WebsiteExistsError) return { state: 'done', text: WORDS.exists };
    console.error('[website-start]', e instanceof Error ? e.message : e);
    // The answer to a save can get lost after it was made. The website itself says which it was.
    return (await use.exists(userId).catch(() => false))
      ? { state: 'done', text: WORDS.made }
      : { state: 'failed', text: aiGaveNoAnswer(e) ? 'The AI is not answering right now, so no draft was saved.' : WORDS.failed };
  } finally { clearInterval(timer); }
}

/** What is still open after a first draft, the most important first. */
export type AfterDraft = { questions: string[]; canWait: string[] };
const MOST_QUESTIONS = 3;
/** How Webster asks for it: one short question in a reply, and never a list of questions. */
export function afterDraft({ questions: [first, ...later], canWait }: AfterDraft): string {
  if (!first) return 'Nothing is missing. Ask nothing.';
  return [
    `End your reply with only this question: ${first} Say it as one short, friendly question to the member, and say they can skip it. Use "say".`,
    ...(later.length ? [`Do not mention these yet. Ask them one at a time in your next replies, after the member answers or skips, and leave out what is already answered: ${later.join(' | ')}`] : []),
    ...(canWait.length ? [`Name these in one short line that starts with "Can wait:", a few words each, and never as questions: ${canWait.join(' | ')}`] : []),
  ].join('\n');
}

/**
 * The same first draft, asked for in the chat. It uses the same facts, checks and save as the start screen,
 * so it can say nothing the Practice Information does not, and it never replaces a website.
 */
export async function createFromChat(userId: string, raw: Record<string, unknown>, ctx: DirectContext = {}, use: Doing = REAL): Promise<{ text: string; change?: DirectChange } & AfterDraft> {
  const no = (text: string) => ({ text, questions: [], canWait: [] });
  if (await use.exists(userId)) return no('The member already has a website, so no new one was made. Read it with np_get_website and change that one.');
  if (await use.busy(userId)) return no('A first draft is already being made from the start screen. Tell the member to wait for that one.');
  const facts = await use.facts(userId);
  if (!facts || !enoughToStart(facts)) return no(`The Practice Information needs ${[!facts?.owner && "the member's name", !facts?.services.length && 'at least one service'].filter(Boolean).join(' and ')} first. Ask for exactly that.`);
  const said = (key: string, max: number) => (typeof raw[key] === 'string' ? (raw[key] as string).trim().slice(0, max) : '');
  const answers = [[VOICE_QUESTION, said('voice', 300)], [BUTTON_QUESTION, said('button', 300)], [SERVICES_QUESTION, said('services', 300)]].flatMap(([id, words]) => (words ? [{ id, text: words }] : []));
  const look = said('look', 40), choice: StartChoice = { look: LOOKS.includes(look) ? look : rankLooks(facts).looks[0], answers, ...(said('goal', 500) ? { goal: said('goal', 500) } : {}) };
  let draft: WebsiteDocument | undefined;
  const save: Doing['save'] = async (author, document, about) => { const id = await use.save(author, document, about); draft = document; return id; };
  const made = await makeStart(userId, choice, ctx.stopped ?? (async () => false), label => ctx.onStep?.(label), { ...use, save });
  if (made.state !== 'done' || !draft) return no(made.text);
  const report = checkWebsite(draft, { ownerName: facts.owner, credentials: facts.credentials, phone: facts.phone, contactEmail: facts.email, bookingLink: facts.booking });
  // What stops the website from going live comes first.
  const open = [...new Set([...report.fixBeforeLive.map(item => item.what), ...report.askMember])];
  return {
    text: made.text, questions: open.slice(0, MOST_QUESTIONS), canWait: open.slice(MOST_QUESTIONS, 12),
    ...(made.change ? { change: made.change } : {}),
  };
}
