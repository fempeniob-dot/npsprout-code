// Blog Best pipeline: brief -> writer -> scrub -> mechanical checks -> reviewer
// -> repair rounds (max 3). Tiers:
//   full  = research brief + writer + reviewer loop (PT blog, Network longform)
//   light = writer (short_form) + scrub + mechanical + one reviewer call, no repairs beyond one mechanical fix
//   scrub = scrub + mechanical only (profile/bio copy produced elsewhere)
// Studio uses the staged form: runEngine(stage:'draft') saves quickly, then
// continueReview() finishes the loop in the background.
import { z } from 'zod';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import type { SerperOutcome } from '@/lib/enrichment/serper';
import { StudioError } from '@/lib/content-studio/contracts';
import { chatJson } from './llm';
import { hardIssues, mechanicalChecks } from './mechanical';
import { writerSystem, writerUser } from './prompts';
import { buildBrief, emptyBrief } from './research';
import { mechanicalVerdict, reviewDraft } from './reviewer';
import { scrubContent } from './scrub';
import { ENGINE_MODELS, MAX_REPAIR_ROUNDS, type Brief, type EngineMode, type EnginePost, type EngineReport, type EngineTier, type MechanicalIssue, type ScrubStats, type Verdict, type WriterMeta } from './types';

export interface EngineDeps { chat?: typeof chatJson; search?: (q: string) => Promise<SerperOutcome> }

export interface EngineInput {
  mode: EngineMode;
  tier: EngineTier;
  topic: string;
  facts: PracticeFacts;
  count: number;
  preferences?: { tone?: string; audience?: string; avoidWords?: string };
  source?: { title: string; url?: string; text: string; targetWords?: number; channelAngle?: string };
  platform?: { name: string; maxChars: number; hashtags: boolean; tone: string };
  original?: string;
  signal?: AbortSignal;
  deps?: EngineDeps;
}

export interface EngineResult { posts: EnginePost[]; reports: EngineReport[] }

const postSchema = z.object({ text: z.string().trim().min(1).max(16000), category: z.string().max(80).default('education'), hook: z.string().trim().max(180).default(''), bestTime: z.string().max(100).default(''), engagementTip: z.string().max(500).default('') });
const metaSchema = z.object({
  template: z.string().max(40).optional(), title: z.string().max(200).optional(), description: z.string().max(400).optional(), slug: z.string().max(120).optional(),
  tags: z.array(z.string().max(60)).max(12).optional(), hero_alt: z.string().max(400).optional(), word_count: z.coerce.number().optional(),
  citations: z.array(z.string().max(500)).max(20).optional(), placeholders: z.array(z.string().max(300)).max(40).optional(),
  self_score: z.coerce.number().optional(), fallbacks_and_skips: z.array(z.string().max(300)).max(20).optional(),
}).partial();
const writerSchema = z.object({ posts: z.array(postSchema).min(1), meta: metaSchema.optional() });

const zeroScrub = (): ScrubStats => ({ invisibleRemoved: 0, emdashesReplaced: 0, aiPhrasesReplaced: 0 });
const addScrub = (a: ScrubStats, b: ScrubStats): ScrubStats => ({ invisibleRemoved: a.invisibleRemoved + b.invisibleRemoved, emdashesReplaced: a.emdashesReplaced + b.emdashesReplaced, aiPhrasesReplaced: a.aiPhrasesReplaced + b.aiPhrasesReplaced });

export function newReport(mode: EngineMode, tier: EngineTier): EngineReport {
  return { schemaVersion: 1, mode, tier, status: 'reviewing', mechanical: [], scrub: zeroScrub(), rounds: 0, models: {}, startedAt: new Date().toISOString() };
}

function writerTokens(mode: EngineMode, count: number) {
  if (mode === 'pt_blog') return Math.min(16000, 3500 * count + 2000);
  if (mode === 'repurpose') return Math.min(8000, 1800 * count + 1500);
  return 3500;
}

// Domains the clinician legitimately links to (own site/booking) are never flagged as citations.
function ownLinks(facts: PracticeFacts) { return [facts.websiteUrl, facts.bookingUrl].filter(Boolean).join(' '); }

export function mechanicalFor(input: EngineInput, text: string, brief?: Brief): MechanicalIssue[] {
  return mechanicalChecks(text, {
    mode: input.mode, topic: input.topic,
    targetWords: input.source?.targetWords,
    maxChars: input.mode === 'short_form' ? input.platform?.maxChars : undefined,
    evidenceUrls: brief ? brief.evidence.map(e => e.url) : [],
    sourceText: [input.source?.text || '', ownLinks(input.facts)].join('\n'),
  });
}

async function callWriter(input: EngineInput, args: { brief?: Brief; draft?: string; verdict?: Verdict; count: number }) {
  const chat = input.deps?.chat || chatJson;
  const { value, model } = await chat<unknown>({
    model: ENGINE_MODELS.draft(), system: writerSystem({ mode: input.mode, facts: input.facts, preferences: input.preferences, count: args.count, source: input.source, platform: input.platform, original: input.original }),
    user: writerUser({ mode: input.mode, topic: input.topic, facts: input.facts, brief: args.brief, source: input.source, original: input.original, draft: args.draft, verdict: args.verdict }),
    maxTokens: writerTokens(input.mode, args.count), temperature: 0.2, timeoutMs: input.mode === 'short_form' ? 90000 : 150000, signal: input.signal,
  });
  const parsed = writerSchema.safeParse(value);
  if (!parsed.success) throw new StudioError(502, 'The AI output did not match the expected draft format. No drafts were saved.');
  if (parsed.data.posts.length !== args.count) throw new StudioError(502, 'The AI output did not match the requested count. No drafts were saved.');
  return { posts: parsed.data.posts, meta: parsed.data.meta as WriterMeta | undefined, model };
}

function scrubPost(post: EnginePost, report: EngineReport): EnginePost {
  const { text, stats } = scrubContent(post.text);
  report.scrub = addScrub(report.scrub, stats);
  return { ...post, text };
}

function finish(report: EngineReport, verdict: Verdict, mechanical: MechanicalIssue[]): EngineReport {
  const blocking = verdict.blocking || hardIssues(mechanical).length > 0;
  return { ...report, status: blocking ? 'blocked' : 'reviewed', score: verdict.overall_score, rating: verdict.rating, blocking, reason: blocking && hardIssues(mechanical).length && !verdict.blocking ? hardIssues(mechanical)[0].message : verdict.reason, verdict, mechanical, finishedAt: new Date().toISOString() };
}

async function briefFor(input: EngineInput, report: EngineReport): Promise<Brief> {
  if (input.mode === 'repurpose') return emptyBrief('repurpose', 'Repurpose mode: the source article is the only evidence; no web research.');
  if (input.tier !== 'full') return emptyBrief(input.mode, 'No web research for short posts; write with no statistics or citations.');
  try {
    const { brief, model } = await buildBrief({ topic: input.topic, mode: input.mode, signal: input.signal, deps: input.deps });
    if (model) report.models.brief = model;
    return brief;
  } catch (error) {
    if (input.signal?.aborted) throw error;
    report.note = `Research brief failed (${error instanceof Error ? error.message : 'unknown error'}); the draft was written without statistics or citations.`;
    return emptyBrief(input.mode, 'Research brief failed; no statistics or citations allowed.');
  }
}

// Reviewer + repair loop for one draft. Mutates nothing it is given; returns new text and report.
export async function reviewLoop(input: EngineInput, text: string, report: EngineReport): Promise<{ text: string; report: EngineReport }> {
  const brief = report.brief;
  let rounds = report.rounds;
  let meta = report.meta;
  let models = { ...report.models };
  let scrub = report.scrub;
  const repair = async (verdict: Verdict) => {
    const out = await callWriter(input, { brief, draft: text, verdict, count: 1 });
    const scrubbed = scrubContent(out.posts[0].text);
    scrub = addScrub(scrub, scrubbed.stats);
    text = scrubbed.text;
    if (out.meta) meta = out.meta;
    models.draft = out.model;
    rounds++;
  };
  for (;;) {
    const mech = mechanicalFor(input, text, brief);
    if (hardIssues(mech).length) {
      if (rounds < MAX_REPAIR_ROUNDS) { await repair(mechanicalVerdict(mech)); continue; }
      return { text, report: finish({ ...report, rounds, meta, models, scrub }, mechanicalVerdict(mech), mech) };
    }
    const { verdict, model } = await reviewDraft({ mode: input.mode, topic: input.topic, facts: input.facts, brief, sourceText: input.source?.text, draft: text, meta, signal: input.signal, deps: input.deps });
    if (model) models.review = model;
    if (verdict.blocking && verdict.source === 'reviewer' && rounds < MAX_REPAIR_ROUNDS) { await repair(verdict); continue; }
    return { text, report: finish({ ...report, rounds, meta, models, scrub }, verdict, mech) };
  }
}

// Entry point. stage 'draft' (full tier only) stops after the first scrubbed draft
// with status 'reviewing'; call continueReview() per draft afterwards.
export async function runEngine(input: EngineInput, opts: { stage?: 'draft' | 'full' } = {}): Promise<EngineResult> {
  if (!Number.isInteger(input.count) || input.count < 1 || input.count > 5) throw new StudioError(400, 'Choose 1–5 drafts.');
  const base = { ...newReport(input.mode, input.tier), topic: input.topic };
  const brief = await briefFor(input, base);
  base.brief = brief;
  const written = await callWriter(input, { brief, count: input.count });
  base.models.draft = written.model;
  base.meta = written.meta;
  const reports: EngineReport[] = [];
  const posts: EnginePost[] = written.posts.map(p => {
    const report: EngineReport = { ...base, scrub: zeroScrub(), models: { ...base.models } };
    const post = scrubPost(p, report);
    report.mechanical = mechanicalFor(input, post.text, brief);
    reports.push(report);
    return post;
  });

  if (input.tier === 'full') {
    if (opts.stage === 'draft') return { posts, reports };
    const out: EngineResult = { posts: [], reports: [] };
    for (let i = 0; i < posts.length; i++) {
      const r = await reviewLoop(input, posts[i].text, reports[i]);
      out.posts.push({ ...posts[i], text: r.text });
      out.reports.push(r.report);
    }
    return out;
  }

  // Light tier: one mechanical repair round at most, then the shared light review.
  for (let i = 0; i < posts.length; i++) {
    if (!hardIssues(reports[i].mechanical).length) continue;
    const fixed = await callWriter(input, { brief, draft: posts[i].text, verdict: mechanicalVerdict(reports[i].mechanical), count: 1 });
    posts[i] = scrubPost({ ...posts[i], text: fixed.posts[0].text }, reports[i]);
    reports[i].rounds = 1;
    reports[i].mechanical = mechanicalFor(input, posts[i].text, brief);
  }
  return lightReview(input, posts, reports);
}

// Light tier tail: scrub + mechanical checks + ONE reviewer call for the whole
// batch. Also used on posts written by the existing social/profile prompts, so
// their output shape and skeletons stay unchanged.
export async function lightReview(input: EngineInput, rawPosts: EnginePost[], existing?: EngineReport[]): Promise<EngineResult> {
  const brief = existing?.[0]?.brief;
  const posts: EnginePost[] = [];
  const reports: EngineReport[] = [];
  rawPosts.forEach((p, i) => {
    const report = existing?.[i] ? { ...existing[i] } : { ...newReport(input.mode, 'light'), topic: input.topic };
    const post = existing?.[i] ? p : scrubPost(p, report);
    report.mechanical = mechanicalFor(input, post.text, brief);
    posts.push(post); reports.push(report);
  });
  if (process.env.CONTENT_LIGHT_REVIEW === 'false') {
    return { posts, reports: reports.map(r => ({ ...r, status: 'skipped', blocking: hardIssues(r.mechanical).length > 0, reason: hardIssues(r.mechanical)[0]?.message || 'Light review disabled (CONTENT_LIGHT_REVIEW=false); scrub and mechanical checks only.', finishedAt: new Date().toISOString() })) };
  }
  const joined = posts.length === 1 ? posts[0].text : posts.map((p, i) => `--- DRAFT ${i + 1} ---\n${p.text}`).join('\n\n');
  const { verdict, model } = await reviewDraft({ mode: input.mode, topic: input.topic, facts: input.facts, brief, draft: joined, meta: reports[0]?.meta, light: true, signal: input.signal, deps: input.deps });
  return { posts, reports: reports.map(r => finish({ ...r, models: { ...r.models, review: model } }, verdict, r.mechanical)) };
}

// Background continuation for the staged Studio flow.
export async function continueReview(input: EngineInput, draft: string, report: EngineReport): Promise<{ text: string; report: EngineReport }> {
  try {
    return await reviewLoop(input, draft, report);
  } catch (error) {
    return { text: draft, report: { ...report, status: 'failed', blocking: true, reason: 'Editorial review did not finish; re-run the review.', error: error instanceof Error ? error.message : 'unknown error', finishedAt: new Date().toISOString() } };
  }
}

// Scrub tier: no model calls. Used where copy is produced by another generator.
export function scrubOnly(text: string, opts: { topic: string; facts: PracticeFacts; mode?: EngineMode }): { text: string; report: EngineReport } {
  const report = newReport(opts.mode || 'short_form', 'scrub');
  const scrubbed = scrubContent(text);
  report.scrub = scrubbed.stats;
  report.mechanical = mechanicalChecks(scrubbed.text, { mode: opts.mode || 'short_form', topic: opts.topic, sourceText: ownLinks(opts.facts) });
  const hard = hardIssues(report.mechanical);
  return { text: scrubbed.text, report: { ...report, status: 'skipped', blocking: hard.length > 0, reason: hard[0]?.message || 'Scrub and mechanical checks only.', finishedAt: new Date().toISOString() } };
}
