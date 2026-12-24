/**
 * SiteBot Knowledge Agent — keeps Ava's knowledge sources in step with the app.
 *
 * What it does on every run:
 *  1. Builds a deterministic "release & feature facts" document straight from the
 *     code (release notes, plan limits, directory channels) — no AI, no invention.
 *  2. Asks the low-cost model (gpt-5.4-mini) for a short member-facing update note
 *     describing what changed since the member knowledge base was written. The
 *     prompt contains only the facts above plus the current KB text; the model is
 *     told to write "[TBD]" instead of guessing.
 *  3. Publishes both documents into Ava's Knowledge Sources (replacing the previous
 *     versions in place) through `upsertTextSource`, logs a SiteBot activity line
 *     and remembers the release version it synced in AdminConfig.
 *
 * It runs from the Knowledge tab (button or auto-refresh when a new release is
 * detected), from the Bot Chat quick action, or hands-off via
 * POST /api/jobs/knowledge-refresh (scheduler).
 */
import { prisma } from '@/lib/db';
import { RELEASE_NOTES, latestRelease } from '@/lib/release-notes';
import { PLAN_LIMITS } from '@/lib/plan-limits';
import { DIRECTORY_CHANNELS, FREE_LISTING_CAP } from '@/lib/listings/directory-channels';
import { upsertTextSource, type KnowledgeSyncResult } from '@/lib/support/knowledge-sync';
import { generateWithLLM } from './skills';
import { logActivity } from './ops';

export const KNOWLEDGE_CONFIG_KEY = 'sitebot_knowledge_agent';

/** Titles of the Ava sources this agent owns or watches. */
export const KNOWLEDGE_TITLES = {
  memberKb: 'NP Sprout member knowledge base (Ava)',
  architectureKb: 'NP Sprout app & architecture knowledge base',
  routes: 'NP Sprout routes appendix',
  releaseFacts: 'NP Sprout release & feature facts (Knowledge Agent)',
  updateNotes: 'NP Sprout what changed — member update notes (Knowledge Agent)',
} as const;

const WATCHED_TITLES = Object.values(KNOWLEDGE_TITLES);
const RELEASES_IN_FACTS = 6;

export type KnowledgeTrigger = 'manual' | 'auto' | 'bot' | 'scheduler';

export interface KnowledgeAgentState {
  lastRunAt: string | null;
  lastVersion: string | null;
  lastStatus: 'ready' | 'partial' | 'failed' | null;
  lastTrigger: KnowledgeTrigger | null;
  lastActor: string | null;
  lastError: string | null;
  lastResults: KnowledgeSyncResult[];
  /** When true the Knowledge tab runs the agent by itself when a new release is detected. */
  autoRefresh: boolean;
  /** Whether the AI update note was produced (false → fallback note was used). */
  lastAiUsed: boolean | null;
}

const DEFAULT_STATE: KnowledgeAgentState = {
  lastRunAt: null,
  lastVersion: null,
  lastStatus: null,
  lastTrigger: null,
  lastActor: null,
  lastError: null,
  lastResults: [],
  autoRefresh: true,
  lastAiUsed: null,
};

export async function getKnowledgeState(): Promise<KnowledgeAgentState> {
  const row = await prisma.adminConfig.findUnique({ where: { key: KNOWLEDGE_CONFIG_KEY } });
  const v = (row?.value ?? {}) as Partial<KnowledgeAgentState>;
  return { ...DEFAULT_STATE, ...v, lastResults: Array.isArray(v.lastResults) ? v.lastResults : [] };
}

async function saveKnowledgeState(patch: Partial<KnowledgeAgentState>) {
  const current = await getKnowledgeState();
  const value = { ...current, ...patch } as unknown as Record<string, unknown>;
  await prisma.adminConfig.upsert({
    where: { key: KNOWLEDGE_CONFIG_KEY },
    update: { value: value as never },
    create: { key: KNOWLEDGE_CONFIG_KEY, value: value as never, category: 'sitebot', label: 'SiteBot Knowledge Agent state' },
  });
}

export async function setKnowledgeAutoRefresh(autoRefresh: boolean) {
  await saveKnowledgeState({ autoRefresh });
}

// ---------------------------------------------------------------------------
// Facts document (deterministic)
// ---------------------------------------------------------------------------

function fmtLimit(n: number): string {
  return n < 0 ? 'unlimited' : String(n);
}

export function buildReleaseFactsDoc(): string {
  const lines: string[] = [];
  const latest = latestRelease();
  lines.push('# NP Sprout release & feature facts');
  lines.push('');
  lines.push('Generated automatically by the SiteBot Knowledge Agent from the app code. Use these facts when a member asks what is new, what a plan includes, or which directories NP Sprout lists them on.');
  lines.push('');
  lines.push(`Current app version: ${latest.version} — ${latest.title}`);
  lines.push('');
  lines.push('## Recent releases (newest first)');
  for (const r of RELEASE_NOTES.slice(0, RELEASES_IN_FACTS)) {
    lines.push('');
    lines.push(`### Version ${r.version}${r.date ? ` (${r.date})` : ''}: ${r.title}`);
    lines.push(r.summary);
    if (r.highlights?.length) {
      lines.push('Highlights:');
      for (const h of r.highlights) lines.push(`- ${h}`);
    }
    for (const c of r.changes ?? []) {
      lines.push(`- [${c.area}] ${c.title}: ${c.what} Why it matters: ${c.why}${c.how ? ` How to use it: ${c.how}` : ''}`);
    }
    if (r.fixes?.length) lines.push(`Fixes: ${r.fixes.join(' ')}`);
    if (r.knownLimits?.length) lines.push(`Known limits: ${r.knownLimits.join(' ')}`);
  }
  lines.push('');
  lines.push('## Plan limits (from the live plan configuration)');
  for (const [plan, l] of Object.entries(PLAN_LIMITS)) {
    lines.push(
      `- ${plan}: contacts ${fmtLimit(l.contacts)}; discovery searches per day ${fmtLimit(l.dailySearches)}; AI intro drafts per month ${fmtLimit(l.introDraftsPerMonth)}; AI photo generations per month ${fmtLimit(l.imageGenerationsPerMonth)}; handwritten cards per quarter ${fmtLimit(l.cardsPerQuarter)}; outreach emails per day ${fmtLimit(l.emailsPerDay)}; branded emails per month ${fmtLimit(l.brandedEmailsPerMonth)}; active sequence enrollments ${fmtLimit(l.activeSequenceEnrollments)}; custom sequences ${fmtLimit(l.customSequences)}; enrichments per day ${fmtLimit(l.enrichmentsPerDay)}.`,
    );
  }
  lines.push('');
  lines.push('## Directory listings');
  lines.push(`Free-plan members can enable up to ${FREE_LISTING_CAP} standard (free) directories; paid plans unlock every directory.`);
  const byTier: Record<string, string[]> = {};
  for (const c of DIRECTORY_CHANNELS) (byTier[c.tier] ??= []).push(`${c.name} (${c.category})`);
  for (const [tier, names] of Object.entries(byTier)) lines.push(`- ${tier}: ${names.join(', ')}`);
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// AI update note (cheap model, facts-only prompt)
// ---------------------------------------------------------------------------

function fallbackUpdateNote(): string {
  const latest = latestRelease();
  const out = [
    `# What changed in NP Sprout — version ${latest.version}`,
    '',
    latest.summary,
    '',
    ...(latest.highlights ?? []).map((h) => `- ${h}`),
    '',
    ...(latest.changes ?? []).map((c) => `- ${c.title}: ${c.what}${c.how ? ` ${c.how}` : ''}`),
  ];
  return out.join('\n');
}

async function buildUpdateNote(memberKbText: string | null): Promise<{ text: string; aiUsed: boolean }> {
  const latest = latestRelease();
  const recent = RELEASE_NOTES.slice(0, 3)
    .map((r) => `Version ${r.version}: ${r.title}\n${r.summary}\n${(r.changes ?? []).map((c) => `- ${c.title}: ${c.what} ${c.how ?? ''}`).join('\n')}`)
    .join('\n\n');
  const kbExcerpt = (memberKbText || '').slice(0, 6000);
  const prompt = [
    'You maintain the help knowledge for Ava, the in-app assistant of NP Sprout (a marketing app for nurse practitioners).',
    'Write a concise member-facing update note (Markdown, 250-500 words) titled "What changed recently in NP Sprout".',
    `The app is now at version ${latest.version}. Cover the recent releases below: what each change is, where the member finds it, and anything in the existing knowledge base excerpt that is now outdated (say what replaced it).`,
    'Rules: use ONLY the facts provided; never invent menu names, prices, limits or dates — write "[TBD]" where a fact is missing. Plain, friendly language for non-technical clinicians. No preamble.',
    '',
    '## Recent releases (facts)',
    recent,
    '',
    '## Existing member knowledge base (excerpt)',
    kbExcerpt || '(not available)',
  ].join('\n');
  try {
    const text = await generateWithLLM(prompt, { maxTokens: 1400 });
    if (text.length > 200) return { text, aiUsed: true };
  } catch (e) {
    console.error('[sitebot] knowledge agent AI step failed:', e instanceof Error ? e.message : e);
  }
  return { text: fallbackUpdateNote(), aiUsed: false };
}

// ---------------------------------------------------------------------------
// Run + status
// ---------------------------------------------------------------------------

export interface KnowledgeRunOutcome {
  ran: boolean;
  skipped?: 'up_to_date';
  version: string;
  status: 'ready' | 'partial' | 'failed';
  aiUsed: boolean;
  results: KnowledgeSyncResult[];
  error: string | null;
}

export async function runKnowledgeAgent(opts: { trigger: KnowledgeTrigger; actorName?: string | null; force?: boolean; uploadedById?: string | null }): Promise<KnowledgeRunOutcome> {
  const latest = latestRelease();
  const state = await getKnowledgeState();
  if (!opts.force && state.lastVersion === latest.version && state.lastStatus === 'ready') {
    return { ran: false, skipped: 'up_to_date', version: latest.version, status: 'ready', aiUsed: state.lastAiUsed ?? false, results: state.lastResults, error: null };
  }

  const memberKb = await prisma.supportSource.findFirst({ where: { title: KNOWLEDGE_TITLES.memberKb, kind: 'text' }, select: { extractedText: true } });
  const results: KnowledgeSyncResult[] = [];
  let error: string | null = null;
  let aiUsed = false;

  const docs: Array<{ title: string; build: () => Promise<string> }> = [
    { title: KNOWLEDGE_TITLES.releaseFacts, build: async () => buildReleaseFactsDoc() },
    {
      title: KNOWLEDGE_TITLES.updateNotes,
      build: async () => {
        const r = await buildUpdateNote(memberKb?.extractedText ?? null);
        aiUsed = r.aiUsed;
        return r.text;
      },
    },
  ];

  for (const d of docs) {
    try {
      const text = await d.build();
      results.push(await upsertTextSource({ title: d.title, text }, opts.uploadedById ?? null));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'failed';
      error = error ? `${error}; ${msg}` : msg;
      results.push({ id: '', title: d.title, action: 'updated', status: 'failed', chunkCount: 0, error: msg });
    }
  }

  const readyCount = results.filter((r) => r.status === 'ready').length;
  const status: KnowledgeRunOutcome['status'] = readyCount === results.length ? 'ready' : readyCount > 0 ? 'partial' : 'failed';

  await saveKnowledgeState({
    lastRunAt: new Date().toISOString(),
    lastVersion: latest.version,
    lastStatus: status,
    lastTrigger: opts.trigger,
    lastActor: opts.actorName ?? null,
    lastError: error,
    lastResults: results,
    lastAiUsed: aiUsed,
  });
  const chunkTotal = results.reduce((n, r) => n + (r.chunkCount || 0), 0);
  await logActivity(
    'knowledge_sync',
    status === 'ready'
      ? `Knowledge Agent synced Ava for v${latest.version} (${results.length} sources, ${chunkTotal} chunks, ${opts.trigger}${aiUsed ? ', AI note' : ', fallback note'})`
      : `Knowledge Agent run for v${latest.version} ${status}: ${error ?? 'see sources'}`,
    opts.actorName ?? 'Knowledge Agent',
  );

  return { ran: true, version: latest.version, status, aiUsed, results, error };
}

export interface KnowledgeStatus {
  latestVersion: string;
  latestTitle: string;
  lastSyncedVersion: string | null;
  needsRefresh: boolean;
  aiConfigured: boolean;
  state: KnowledgeAgentState;
  sources: Array<{ id: string; title: string; status: string; chunkCount: number; updatedAt: string; error: string | null; avaEnabled: boolean; owned: boolean }>;
  history: Array<{ id: string; message: string; actorName: string | null; createdAt: string }>;
}

export async function getKnowledgeStatus(): Promise<KnowledgeStatus> {
  const latest = latestRelease();
  const [state, rows, history] = await Promise.all([
    getKnowledgeState(),
    prisma.supportSource.findMany({
      where: { title: { in: WATCHED_TITLES }, kind: 'text' },
      select: { id: true, title: true, status: true, chunkCount: true, updatedAt: true, error: true, avaEnabled: true },
      orderBy: { title: 'asc' },
    }),
    prisma.siteBotActivity.findMany({ where: { type: 'knowledge_sync' }, orderBy: { createdAt: 'desc' }, take: 10 }),
  ]);
  const ownedTitles = new Set<string>([KNOWLEDGE_TITLES.releaseFacts, KNOWLEDGE_TITLES.updateNotes]);
  return {
    latestVersion: latest.version,
    latestTitle: latest.title,
    lastSyncedVersion: state.lastVersion,
    needsRefresh: state.lastVersion !== latest.version || state.lastStatus !== 'ready',
    aiConfigured: !!process.env.ABACUSAI_API_KEY,
    state,
    sources: rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString(), owned: ownedTitles.has(r.title) })),
    history: history.map((h) => ({ id: h.id, message: h.message, actorName: h.actorName, createdAt: h.createdAt.toISOString() })),
  };
}
