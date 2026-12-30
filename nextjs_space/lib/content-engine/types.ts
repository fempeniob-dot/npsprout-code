// Content engine (Blog Best workflow) shared types. Reports are stored
// additively next to drafts (StudioDraft.payload.engine, CnDraft.complianceFlags.engine)
// and returned in generation responses. No new tables.

export type EngineMode = 'pt_blog' | 'repurpose' | 'short_form';
export type EngineTier = 'full' | 'light' | 'scrub';
export type EngineStatus = 'reviewing' | 'reviewed' | 'blocked' | 'skipped' | 'failed';

export interface BriefEvidence { claim: string; url: string; year?: string; tier: number }
export interface Brief {
  template: string;
  search_intent: string;
  must_cover: string[];
  gaps: string[];
  reader_questions: string[];
  evidence: BriefEvidence[];
  risks: string[];
  rejected_sources: string[];
  fallbacks_and_skips: string[];
  research?: { queries: number; results: number; cached: boolean; skipped?: string };
}

export interface VerdictIssue { severity: 'Critical' | 'High' | 'Medium' | 'Low'; location: string; problem: string; fix: string }
export interface VerdictP0 { code: string; evidence: string; fix: string }
export interface Verdict {
  schema_version: 1;
  overall_score: number;
  rating: string;
  categories: Record<string, number>;
  p0_open: VerdictP0[];
  issues: VerdictIssue[];
  counts: Record<string, number>;
  not_applicable: string[];
  top_3_priorities: string[];
  blocking: boolean;
  reason: string;
  source?: 'reviewer' | 'mechanical' | 'invalid';
}

export interface WriterMeta {
  template?: string; title?: string; description?: string; slug?: string; tags?: string[]; hero_alt?: string;
  word_count?: number; citations?: string[]; placeholders?: string[]; self_score?: number; fallbacks_and_skips?: string[];
}

export interface MechanicalIssue { code: string; message: string; hard: boolean }
export interface ScrubStats { invisibleRemoved: number; emdashesReplaced: number; aiPhrasesReplaced: number }

export interface EngineReport {
  schemaVersion: 1;
  mode: EngineMode;
  tier: EngineTier;
  status: EngineStatus;
  topic?: string;
  score?: number;
  rating?: string;
  blocking?: boolean;
  reason?: string;
  verdict?: Verdict;
  brief?: Brief;
  meta?: WriterMeta;
  mechanical: MechanicalIssue[];
  scrub: ScrubStats;
  rounds: number;
  models: { brief?: string; draft?: string; review?: string };
  startedAt: string;
  finishedAt?: string;
  error?: string;
  note?: string;
  // For the member only: shown beside the draft, never part of the copied text.
  postingNotes?: string[];
}

export interface EnginePost { text: string; category: string; hook: string; bestTime: string; engagementTip: string }

export const ENGINE_MODELS = {
  brief: () => process.env.CONTENT_BRIEF_MODEL || 'gpt-5.4-mini',
  draft: () => process.env.CONTENT_DRAFT_MODEL || 'claude-sonnet-4-6',
  review: () => process.env.CONTENT_REVIEW_MODEL || 'claude-opus-4-6',
  reviewFallback: () => process.env.CONTENT_REVIEW_FALLBACK_MODEL || 'claude-sonnet-4-6',
  lightReview: () => process.env.CONTENT_LIGHT_REVIEW_MODEL || 'claude-sonnet-4-6',
};
export const MAX_REPAIR_ROUNDS = 3;
export const PASS_SCORE = 90;
export const ALLOWED_CITATION_DOMAINS = ['cdc.gov', 'nih.gov', 'nimh.nih.gov', 'pubmed.ncbi.nlm.nih.gov'];
export const WORD_RANGE: Record<'pt_blog', [number, number]> = { pt_blog: [700, 1100] };
