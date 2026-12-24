/**
 * Voice memory for the website assistant.
 *
 * A small, safe profile the assistant uses so every edit sounds like the SAME
 * practitioner over time: their tone, words to avoid/prefer, and a handful of
 * approved/rejected before→after examples it learns from Keep/Discard.
 *
 * Stored in WebsiteSettings.assistantMemory (additive Json). It NEVER stores
 * testimonials, contact details, or any locked fact text — only wording style.
 */
import { SLOP_PHRASES } from '@/lib/site/lint';

export type VoiceExample = { field: string; before?: string; after: string };

export type VoiceProfile = {
  tone: string;
  readingLevel: string;
  avoidWords: string[];
  preferWords: string[];
  audience: string;
  approvedExamples: VoiceExample[];
  rejectedExamples: VoiceExample[];
  updatedAt: string;
};

const CAP_WORDS = 20;
const CAP_EXAMPLES = 6;
const MAX_LEN = 400;

/** Fields whose text must never be remembered as a style example. */
const LOCKED_EXAMPLE_FIELDS = new Set([
  'testimonials', 'contactEmail', 'contactPhone', 'credentials', 'insurance',
]);

const str = (v: unknown, n = 60) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const clean = (v: unknown, n = MAX_LEN) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

function words(v: unknown): string[] {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\n]/) : [];
  const out: string[] = [];
  for (const w of arr) {
    const s = str(w, 40).toLowerCase();
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= CAP_WORDS) break;
  }
  return out;
}

function examples(v: unknown): VoiceExample[] {
  if (!Array.isArray(v)) return [];
  const out: VoiceExample[] = [];
  for (const e of v) {
    if (!e || typeof e !== 'object') continue;
    const field = str((e as any).field, 40);
    const after = clean((e as any).after);
    if (!field || !after || LOCKED_EXAMPLE_FIELDS.has(field)) continue;
    const ex: VoiceExample = { field, after };
    const before = clean((e as any).before);
    if (before) ex.before = before;
    out.push(ex);
    if (out.length >= CAP_EXAMPLES) break;
  }
  return out;
}

export const EMPTY_VOICE: VoiceProfile = {
  tone: '', readingLevel: '', avoidWords: [], preferWords: [], audience: '',
  approvedExamples: [], rejectedExamples: [], updatedAt: '',
};

/** Coerce whatever is stored into a safe, capped VoiceProfile. */
export function parseVoiceProfile(raw: unknown): VoiceProfile {
  const o = raw && typeof raw === 'object' ? (raw as any) : {};
  return {
    tone: str(o.tone, 40),
    readingLevel: str(o.readingLevel, 40),
    avoidWords: words(o.avoidWords),
    preferWords: words(o.preferWords),
    audience: str(o.audience, 120),
    approvedExamples: examples(o.approvedExamples),
    rejectedExamples: examples(o.rejectedExamples),
    updatedAt: str(o.updatedAt, 40),
  };
}

/** First-use seed from the practice tone + specialties. */
export function seedVoiceProfile(opts: { tone?: string | null; specialties?: string[] | null }): VoiceProfile {
  const p = { ...EMPTY_VOICE };
  p.tone = str(opts.tone, 40) || 'warm, clear, and professional';
  const specs = (opts.specialties || []).filter(Boolean).map((s) => str(s, 40));
  p.audience = specs.length ? `adults seeking help with ${specs.slice(0, 4).join(', ')}` : 'adults seeking mental health care';
  p.readingLevel = 'grade 7–8 plain language';
  return p;
}

/** Is this profile effectively empty (never configured)? */
export function isVoiceEmpty(p: VoiceProfile): boolean {
  return !p.tone && !p.avoidWords.length && !p.preferWords.length && !p.approvedExamples.length && !p.audience;
}

/** Merge a partial update from the voice editor, keeping caps. */
export function mergeVoiceProfile(cur: VoiceProfile, patch: Partial<VoiceProfile>): VoiceProfile {
  const next: VoiceProfile = { ...cur };
  if (patch.tone !== undefined) next.tone = str(patch.tone, 40);
  if (patch.readingLevel !== undefined) next.readingLevel = str(patch.readingLevel, 40);
  if (patch.audience !== undefined) next.audience = str(patch.audience, 120);
  if (patch.avoidWords !== undefined) next.avoidWords = words(patch.avoidWords);
  if (patch.preferWords !== undefined) next.preferWords = words(patch.preferWords);
  if (patch.approvedExamples !== undefined) next.approvedExamples = examples(patch.approvedExamples);
  if (patch.rejectedExamples !== undefined) next.rejectedExamples = examples(patch.rejectedExamples);
  next.updatedAt = new Date().toISOString();
  return next;
}

/** Learning loop: record a kept edit as an approved example (FIFO cap). */
export function recordApproved(cur: VoiceProfile, ex: VoiceExample): VoiceProfile {
  const field = str(ex.field, 40);
  const after = clean(ex.after);
  if (!field || !after || LOCKED_EXAMPLE_FIELDS.has(field)) return cur;
  const entry: VoiceExample = { field, after };
  const before = clean(ex.before);
  if (before) entry.before = before;
  const list = [...cur.approvedExamples.filter((e) => !(e.field === field && e.after === after)), entry].slice(-CAP_EXAMPLES);
  return { ...cur, approvedExamples: list, updatedAt: new Date().toISOString() };
}

/** Learning loop: record a discarded edit as a rejected example (FIFO cap). */
export function recordRejected(cur: VoiceProfile, ex: VoiceExample): VoiceProfile {
  const field = str(ex.field, 40);
  const after = clean(ex.after);
  if (!field || !after || LOCKED_EXAMPLE_FIELDS.has(field)) return cur;
  const list = [...cur.rejectedExamples.filter((e) => !(e.field === field && e.after === after)), { field, after }].slice(-CAP_EXAMPLES);
  return { ...cur, rejectedExamples: list, updatedAt: new Date().toISOString() };
}

/** Add an explicit "never say X" rule to avoidWords. */
export function addAvoidWord(cur: VoiceProfile, word: string): VoiceProfile {
  const w = str(word, 40).toLowerCase();
  if (!w || cur.avoidWords.includes(w)) return cur;
  return { ...cur, avoidWords: [...cur.avoidWords, w].slice(-CAP_WORDS), updatedAt: new Date().toISOString() };
}

/**
 * Build the VOICE block injected into the planner and copy prompts.
 * Returns '' when there is nothing useful to say.
 */
export function buildVoiceBlock(p: VoiceProfile): string {
  if (isVoiceEmpty(p)) return '';
  const lines: string[] = [];
  if (p.tone) lines.push(`Tone: ${p.tone}.`);
  if (p.readingLevel) lines.push(`Reading level: ${p.readingLevel}.`);
  if (p.audience) lines.push(`Audience: ${p.audience}.`);
  const avoid = Array.from(new Set([...p.avoidWords]));
  if (avoid.length) lines.push(`Never use these words: ${avoid.join(', ')}.`);
  if (p.preferWords.length) lines.push(`Prefer these words where natural: ${p.preferWords.join(', ')}.`);
  if (p.approvedExamples.length) {
    lines.push('Examples the practitioner approved (match this style):');
    for (const e of p.approvedExamples.slice(-3)) {
      lines.push(e.before ? `  • ${e.field}: “${e.before}” → “${e.after}”` : `  • ${e.field}: “${e.after}”`);
    }
  }
  if (p.rejectedExamples.length) {
    lines.push('Phrasings the practitioner rejected (do NOT reproduce):');
    for (const e of p.rejectedExamples.slice(-3)) lines.push(`  • ${e.field}: “${e.after}”`);
  }
  return lines.join('\n');
}

/** The slop phrases shared with the linter, for the prompt. */
export function slopList(): string {
  return SLOP_PHRASES.join(', ');
}
