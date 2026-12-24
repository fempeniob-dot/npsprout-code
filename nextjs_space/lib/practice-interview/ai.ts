// AI helpers for the Practice Interview Agent.
//
//  - extractAnswers(): turns one typed message into registry-constrained
//    proposals. The NP confirms each one; nothing is saved here.
//  - generateDrafts(): three editable bio/tagline drafts built ONLY from
//    confirmed facts. A deterministic lint rejects drafts that introduce
//    prices, numbers or credentials that are not in the facts.
//
// Sensitive values (NPI, license number, street, suite, ZIP, fees) never
// reach a prompt. The LLM call is injectable so QA can run without a model.

import { createHash } from 'crypto';
import { z } from 'zod';
import { clampText, generateStructured } from '@/lib/ai/structured';
import type { PracticeAssetsView } from '@/lib/practice-profile/service';
import { answerToBody, fieldHasValue, fieldSummary, fieldValue } from './engine';
import { EXTRACTABLE_KEYS, INTERVIEW_FIELDS, interviewField, optionValues, type InterviewField } from './field-registry';

export type LlmCall = <S extends z.ZodTypeAny>(schema: S, system: string, user: string, options?: { temperature?: number; maxTokens?: number; label?: string }) => Promise<{ data: z.infer<S>; model?: string }>;

const defaultLlm: LlmCall = async (schema, system, user, options) => {
  const result = await generateStructured(schema, system, user, { ...options, retries: 1 });
  return { data: result.data, model: result.model };
};

// ---------------------------------------------------------------------------
// Facts (what Generate-with-AI is allowed to know)
// ---------------------------------------------------------------------------

export type GenerationFacts = Record<string, string | string[] | boolean | number>;

const FACT_KEYS: Array<keyof PracticeAssetsView> = [
  'practiceName', 'specialties', 'practiceType', 'credentials', 'licensedStates', 'yearsExperience', 'education',
  'certifications', 'city', 'state', 'deliveryModes', 'ageGroups', 'populations', 'languages', 'acceptingNewPatients', 'tagline', 'bio',
];

/** Confirmed, non-sensitive facts only. Unknowns are omitted, never guessed. */
export function generationFacts(view: PracticeAssetsView, target: 'bio' | 'tagline'): GenerationFacts {
  const facts: GenerationFacts = {};
  for (const key of FACT_KEYS) {
    if (key === target) continue; // never feed the field we are drafting back in
    const value = (view as Record<string, unknown>)[key];
    if (value == null || value === '') continue;
    if (Array.isArray(value)) { if (value.length) facts[key] = value.map(String); continue; }
    if (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') facts[key] = value;
  }
  // practiceType defaults to 'solo' in the view; only treat it as a fact when the member actually saved one.
  if (!view.hasPracticeProfile) delete facts.practiceType;
  return facts;
}

export function factsHash(facts: GenerationFacts): string {
  return createHash('sha256').update(JSON.stringify(facts)).digest('hex').slice(0, 32);
}

// ---------------------------------------------------------------------------
// Draft lint — nothing the facts do not contain
// ---------------------------------------------------------------------------

const CREDENTIAL_TOKEN = /\b(?:PMHNP(?:-BC)?|FNP(?:-C|-BC)?|AGNP|AGPCNP|AGACNP|ACNP|PNP|WHNP|NNP|CNM|CRNA|DNP|PhD|MSN|BSN|APRN|RN|MD|DO|PA(?:-C)?|LCSW|PsyD)\b/g;
const FORBIDDEN_CLAIMS = /\b(HIPAA|board[- ]certified in|guarantee|cure|#1|best in)\b/i;

export function lintDraft(content: string, facts: GenerationFacts): { ok: true } | { ok: false; reason: string } {
  const text = content.trim();
  if (!text) return { ok: false, reason: 'empty' };
  const factsText = JSON.stringify(facts).toLowerCase();
  if (/[$€£]|\bUSD\b|\bper (?:session|visit|hour)\b/i.test(text)) return { ok: false, reason: 'price' };
  for (const digits of text.match(/\d+/g) ?? []) {
    if (!factsText.includes(digits)) return { ok: false, reason: `number ${digits}` };
  }
  for (const token of text.match(CREDENTIAL_TOKEN) ?? []) {
    if (!factsText.includes(token.toLowerCase())) return { ok: false, reason: `credential ${token}` };
  }
  if (FORBIDDEN_CLAIMS.test(text)) return { ok: false, reason: 'claim' };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Generate with AI (bio / tagline)
// ---------------------------------------------------------------------------

export const DRAFT_STYLES = [
  { style: 'warm', label: 'Warm & personal' },
  { style: 'clinical', label: 'Clear & clinical' },
  { style: 'concise', label: 'Short & direct' },
] as const;

export type DraftStyle = (typeof DRAFT_STYLES)[number]['style'];

const draftsSchema = z.object({
  drafts: z.array(z.object({
    style: z.enum(['warm', 'clinical', 'concise']),
    content: z.string().min(1),
  })).min(1).max(3),
});

export interface GeneratedDraft { style: DraftStyle; label: string; content: string }

export async function generateDrafts(
  target: 'bio' | 'tagline',
  facts: GenerationFacts,
  llm: LlmCall = defaultLlm,
): Promise<{ drafts: GeneratedDraft[]; rejected: number; model?: string }> {
  const field = interviewField(target)!;
  const limit = target === 'bio' ? 'three to five sentences (max 110 words)' : 'one line of at most 10 words';
  const system = [
    'You write website copy for a United States nurse practitioner practice.',
    'Use ONLY the facts provided. Never add credentials, numbers, years, prices, fees, insurance plans, services, awards, addresses or claims that are not in the facts.',
    'If a detail is unknown, leave it out — do not guess and do not write placeholders.',
    'Plain, friendly, first person plural or third person is fine. No HIPAA or medical-outcome claims. No emojis, no hashtags.',
    `Write exactly three ${field.label.toLowerCase()} drafts, each ${limit}, one per style: warm (personal, reassuring), clinical (clear, professional), concise (short, direct).`,
  ].join('\n');
  const user = `Confirmed facts (JSON):\n${JSON.stringify(facts, null, 2)}`;
  const { data, model } = await llm(draftsSchema, system, user, { temperature: 0.4, maxTokens: 900, label: `practice_${target}_drafts` });
  const max = field.maxLength ?? 2000;
  const drafts: GeneratedDraft[] = [];
  let rejected = 0;
  for (const { style, label } of DRAFT_STYLES) {
    const candidate = data.drafts.find(d => d.style === style);
    if (!candidate) continue;
    const content = clampText(candidate.content.replace(/\s+/g, ' ').trim(), max);
    const lint = lintDraft(content, facts);
    if (!lint.ok) { rejected += 1; continue; }
    drafts.push({ style, label, content });
  }
  return { drafts, rejected, model };
}

// ---------------------------------------------------------------------------
// Free-text extraction (proposals only)
// ---------------------------------------------------------------------------

export interface ExtractProposal { key: string; label: string; value: unknown; summary: string }

const extractSchema = z.object({
  proposals: z.array(z.object({
    key: z.string(),
    value: z.union([z.string(), z.array(z.string()), z.boolean(), z.number()]),
  })).max(12),
  note: z.string().optional(),
});

function describeField(f: InterviewField): string {
  const opts = optionValues(f);
  const shape = f.type === 'chips' || f.type === 'tags' || f.type === 'states' ? 'string[]' : f.type === 'yesno' ? 'boolean' : f.type === 'number' ? 'number' : 'string';
  const optText = opts.length ? ` options: ${opts.join(' | ')}${f.allowOther ? ' | (custom allowed)' : ''}` : f.type === 'states' ? ' two-letter US state codes' : '';
  return `- ${f.key} (${shape}): ${f.label}.${optText}`;
}

/**
 * Propose answers found in one typed message. Only registry keys that are
 * extractable (never NPI/license numbers, payers, consent, address, hours).
 * Fields that already have a saved value are left alone unless they are the
 * question currently being asked.
 */
export async function extractAnswers(
  text: string,
  currentKey: string | null,
  view: PracticeAssetsView,
  llm: LlmCall = defaultLlm,
): Promise<{ proposals: ExtractProposal[]; note?: string }> {
  const message = clampText(text.replace(/\s+/g, ' ').trim(), 800);
  if (!message) return { proposals: [] };
  const candidates = INTERVIEW_FIELDS.filter(f => EXTRACTABLE_KEYS.includes(f.key) && (f.key === currentKey || !fieldHasValue(f, fieldValue(f, view))));
  if (!candidates.length) return { proposals: [], note: 'Everything you mentioned is already saved. Use the choices above to change an answer.' };
  const system = [
    'You read one message from a nurse practitioner and pick out answers to a practice-profile questionnaire.',
    'Return proposals ONLY for the fields listed below, only when the message clearly states the answer. Never guess, never fill unknowns, never infer insurance plans, NPI or license numbers, addresses or office hours.',
    'Map wording to the listed options when the meaning matches (e.g. "online visits" -> Telehealth). Keep custom values short.',
    `Fields:\n${candidates.map(describeField).join('\n')}`,
    currentKey ? `The current question is "${currentKey}"; prefer answering it when the message fits.` : '',
    'If nothing applies, return an empty proposals list and a short friendly note.',
  ].filter(Boolean).join('\n');
  const { data } = await llm(extractSchema, system, `Message:\n"""${message}"""`, { temperature: 0.1, maxTokens: 700, label: 'practice_extract' });
  const proposals: ExtractProposal[] = [];
  const seen = new Set<string>();
  for (const p of data.proposals) {
    const field = candidates.find(f => f.key === p.key);
    if (!field || seen.has(field.key)) continue;
    const mapped = answerToBody(field.key, p.value);
    if (!mapped.ok) continue;
    const value = normalizeForUi(field, mapped.body);
    const summary = fieldSummary(field, value);
    if (!summary) continue;
    seen.add(field.key);
    proposals.push({ key: field.key, label: field.label, value, summary });
  }
  return { proposals, note: proposals.length ? data.note : (data.note || undefined) };
}

/** Turn a save body back into the raw shape the question input expects. */
function normalizeForUi(field: InterviewField, body: Record<string, unknown>): unknown {
  switch (field.type) {
    case 'states': return body.licensedStates;
    case 'yesno': return body.acceptingNewPatients;
    case 'phone': return body.phone;
    default: return body[field.key];
  }
}
