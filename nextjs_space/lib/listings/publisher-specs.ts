/**
 * Publisher specs — what each directory's form actually accepts, and how the
 * copy should read there. The generic copy pack (copy-pack.ts) is the fallback;
 * this module produces a *validated, per-directory* version of the same keys so
 * registry field maps (`pack.<key>`) keep working unchanged.
 *
 * Generation goes through lib/ai/structured.ts (JSON-schema response format +
 * zod validation + model repair + deterministic clamp), so every text field is
 * guaranteed to be within the publisher's character limit when it reaches the
 * drawer or the member task screen.
 */
import { z } from 'zod';
import { generateStructured, clampText } from '@/lib/ai/structured';
import type { CopyPack, MasterProfile } from './copy-pack';

export type Voice = 'first' | 'third';

export interface SpecField {
  /** Same key space as CopyPack so registry `pack.<key>` sources resolve. */
  key: keyof CopyPack;
  label: string;
  kind: 'text' | 'tags';
  /** Character limit for text; item count for tags. */
  limit: number;
  /** Soft floor so the model doesn't return a one-liner for a long field. */
  min?: number;
  guidance: string;
}

export interface PublisherSpec {
  slug: string;
  voice: Voice;
  /** House rules the publisher enforces (or that get listings rejected). */
  rules: string[];
  /** URLs / emails are stripped from every text field when true. */
  noUrls: boolean;
  /** Phone numbers are stripped from every text field when true. */
  noPhone: boolean;
  fields: SpecField[];
}

const FIRST_PERSON = 'Write in the first person ("I"), warm and plain, the way the provider would introduce themselves to a nervous new patient.';
const THIRD_PERSON = 'Write in the third person, using the provider\'s name and "they", in the neutral, factual register of a medical directory.';

const SPECIALTY_TAGS: SpecField = { key: 'specialtyTags', label: 'Specialties & issues', kind: 'tags', limit: 12, min: 6, guidance: 'Short patient-facing issue names a directory filter would list, most relevant first.' };
const CONDITION_TAGS: SpecField = { key: 'conditionTags', label: 'Conditions treated', kind: 'tags', limit: 12, min: 6, guidance: 'Clinical-but-plain condition names patients search for.' };

export const PUBLISHER_SPECS: Record<string, PublisherSpec> = {
  psychologytoday: {
    slug: 'psychologytoday', voice: 'first', noUrls: true, noPhone: true,
    rules: ['Three short sections that read as one continuous introduction.', 'Address the reader directly; open with what they may be feeling, not with credentials.', 'No links, phone numbers, prices, or promotional language.'],
    fields: [
      { key: 'tagline', label: 'Headline / tagline', kind: 'text', limit: 60, min: 25, guidance: 'A single calm line about who is helped and how.' },
      { key: 'whatIHelp640', label: 'What can I help with?', kind: 'text', limit: 640, min: 380, guidance: 'Speak to the patient\'s experience first, then name the concerns treated and how care is delivered.' },
      { key: 'approach360', label: "What's my approach?", kind: 'text', limit: 360, min: 200, guidance: 'How sessions feel, how decisions about medication are made together, what a first visit is like.' },
      { key: 'aboutMe360', label: 'About me', kind: 'text', limit: 360, min: 200, guidance: 'Background, credential in plain words, why this work matters to them.' },
      SPECIALTY_TAGS,
    ],
  },
  healthgrades: {
    slug: 'healthgrades', voice: 'third', noUrls: true, noPhone: true,
    rules: ['Factual medical-directory tone; no superlatives.', 'Name the credential correctly as a psychiatric nurse practitioner, never a physician.'],
    fields: [
      { key: 'about500', label: 'About', kind: 'text', limit: 500, min: 300, guidance: 'One paragraph: who they treat, what they treat, how (telehealth and states when applicable).' },
      CONDITION_TAGS,
    ],
  },
  webmd: {
    slug: 'webmd', voice: 'third', noUrls: true, noPhone: true,
    rules: ['Encyclopaedic, neutral tone; no marketing adjectives.'],
    fields: [
      { key: 'about500', label: 'Biography', kind: 'text', limit: 500, min: 300, guidance: 'Training, focus areas, care model, populations served.' },
      CONDITION_TAGS,
    ],
  },
  google: {
    slug: 'google', voice: 'third', noUrls: true, noPhone: true,
    rules: ['Business Profile descriptions may not contain URLs, phone numbers, prices, or promotional offers.', 'Describe the practice as a business, not the person\'s biography.', 'Lead with the services and the area served.'],
    fields: [
      { key: 'description750', label: 'Business description', kind: 'text', limit: 750, min: 450, guidance: 'What the practice offers, who it serves, how appointments work, where (city and states). Practice name in the first sentence.' },
      { key: 'serviceList', label: 'Services', kind: 'tags', limit: 8, min: 4, guidance: 'Service names as a patient would search them, e.g. medication management, ADHD evaluation.' },
    ],
  },
  apple: {
    slug: 'apple', voice: 'third', noUrls: true, noPhone: true,
    rules: ['Plain business description; no links or contact details in the text.'],
    fields: [{ key: 'description750', label: 'Description', kind: 'text', limit: 500, min: 300, guidance: 'Practice, services, area served, how to book (without a URL).' }],
  },
  bing: {
    slug: 'bing', voice: 'third', noUrls: true, noPhone: true,
    rules: ['Plain business description; no links in the text.'],
    fields: [{ key: 'description750', label: 'Description', kind: 'text', limit: 750, min: 450, guidance: 'Practice, services, area served, telehealth availability.' }],
  },
  facebook: {
    slug: 'facebook', voice: 'first', noUrls: true, noPhone: false,
    rules: ['Friendly and approachable, still professional; no emojis.'],
    fields: [
      { key: 'short150', label: 'Short description', kind: 'text', limit: 255, min: 120, guidance: 'One or two sentences: who is helped and how to reach out.' },
      { key: 'description750', label: 'About', kind: 'text', limit: 750, min: 400, guidance: 'A fuller introduction to the practice and the provider.' },
    ],
  },
  therapyden: {
    slug: 'therapyden', voice: 'first', noUrls: true, noPhone: true,
    rules: ['Inclusive, affirming language; concrete about who is welcome.'],
    fields: [
      { key: 'tagline', label: 'Tagline', kind: 'text', limit: 80, min: 30, guidance: 'A human line about the kind of care offered.' },
      { key: 'about500', label: 'About', kind: 'text', limit: 500, min: 300, guidance: 'Who is welcome, what care looks like, telehealth and states.' },
      SPECIALTY_TAGS,
    ],
  },
  mhmatch: {
    slug: 'mhmatch', voice: 'first', noUrls: true, noPhone: true,
    rules: ['Practical and clear; patients here are comparing several providers quickly.'],
    fields: [{ key: 'about500', label: 'About', kind: 'text', limit: 500, min: 300, guidance: 'Focus areas, how care is delivered, what a first appointment covers.' }, SPECIALTY_TAGS],
  },
  therapistcom: {
    slug: 'therapistcom', voice: 'first', noUrls: true, noPhone: true,
    rules: ['Warm and direct; no jargon.'],
    fields: [
      { key: 'tagline', label: 'Headline', kind: 'text', limit: 80, min: 30, guidance: 'One line about who is helped.' },
      { key: 'about500', label: 'About', kind: 'text', limit: 500, min: 300, guidance: 'Approach, focus areas, availability.' },
      SPECIALTY_TAGS,
    ],
  },
  zocdoc: {
    slug: 'zocdoc', voice: 'third', noUrls: true, noPhone: true,
    rules: ['Professional statement in the third person; factual; no links.'],
    fields: [{ key: 'about500', label: 'Professional statement', kind: 'text', limit: 500, min: 300, guidance: 'Training, focus, care model, populations.' }, CONDITION_TAGS],
  },
  goodtherapy: {
    slug: 'goodtherapy', voice: 'first', noUrls: true, noPhone: true,
    rules: ['Reflective and client-centred; avoid diagnostic labels as identity.'],
    fields: [{ key: 'about500', label: 'About', kind: 'text', limit: 500, min: 300, guidance: 'How the provider works with people, what they can expect.' }, SPECIALTY_TAGS],
  },
};

export function getSpec(slug: string): PublisherSpec | undefined {
  return PUBLISHER_SPECS[slug];
}

export type PublisherCopyFields = Partial<Record<keyof CopyPack, string | string[]>>;

export interface PublisherCopyRecord {
  fields: PublisherCopyFields;
  generatedAt: string;
  profileHash: string;
  model: string;
  retries: number;
  coerced: boolean;
  /** Fields that had to be stripped/clamped after validation (for QA visibility). */
  postFixes: string[];
}

export type PublisherCopyMap = Record<string, PublisherCopyRecord>;

// ---------------------------------------------------------------------------
// Schema + prompt
// ---------------------------------------------------------------------------

function schemaFor(spec: PublisherSpec) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of spec.fields) {
    if (f.kind === 'text') shape[f.key] = z.string().min(f.min ?? 1).max(f.limit).describe(`${f.label}. ${f.guidance}`);
    else shape[f.key] = z.array(z.string().min(2).max(40)).min(f.min ?? 3).max(f.limit).describe(`${f.label}. ${f.guidance}`);
  }
  return z.object(shape);
}

function profileBlock(mp: MasterProfile, narrative?: string | null): string {
  const lines = [
    `Provider: ${mp.displayName}`,
    `Credential: ${mp.credential}`,
    `Practice: ${mp.practiceName || 'TBD'}`,
    `City: ${mp.city || 'TBD'}`,
    `States served: ${mp.states.join(', ') || 'TBD'}`,
    `Telehealth: ${mp.telehealth ? 'yes' : 'no'}`,
    `Focus areas: ${mp.specialties.join(', ') || 'TBD'}`,
    `Insurance: ${mp.insurancePanels.length ? mp.insurancePanels.join(', ') : 'none listed — do not mention insurance'}`,
    `Payment: ${mp.feeModels.join(', ') || 'TBD'}`,
    `Existing tagline: ${mp.tagline || 'none'}`,
    `Bio (source of truth for voice and facts):\n${mp.bio || 'none — write from the facts above'}`,
  ];
  if (narrative) lines.push(`Master narrative (the sentence the provider's website hangs on — keep the same voice and promise):\n${narrative}`);
  return lines.join('\n');
}

export function buildPublisherPrompt(spec: PublisherSpec, mp: MasterProfile, narrative?: string | null): { system: string; user: string } {
  const system = [
    'You write directory-profile copy for psychiatric mental health nurse practitioners (PMHNPs) in private practice.',
    spec.voice === 'first' ? FIRST_PERSON : THIRD_PERSON,
    'Never invent credentials, insurance, services, years of experience, or numbers of any kind. If a fact is missing, leave it out rather than guessing.',
    'Never imply the provider is a physician; use "nurse practitioner" or "PMHNP". Use "Dr." only when the credential contains DNP or PhD.',
    'Mention telehealth and the states served when telehealth is yes.',
    'No emojis, no exclamation marks, no guarantees of outcomes, no hype words (best, leading, premier).',
    spec.noUrls ? 'Do not include any URL, website, or email address in any field.' : '',
    spec.noPhone ? 'Do not include any phone number in any field.' : '',
    'Every text field must stay within its maximum length in the schema (count characters). Fill most of the room; do not stop after one sentence.',
    `House rules for this directory:\n- ${spec.rules.join('\n- ')}`,
  ].filter(Boolean).join('\n');
  const user = `${profileBlock(mp, narrative)}\n\nFIELDS\n${spec.fields.map((f) => `- ${f.key} (${f.label}): ${f.guidance}`).join('\n')}`;
  return { system, user };
}

// ---------------------------------------------------------------------------
// Post-validation hygiene (belt and braces after the schema has passed)
// ---------------------------------------------------------------------------

const URL_RE = /(?:https?:\/\/|www\.)[^\s)]+|\b[a-z0-9.-]+\.(?:com|org|net|health|care|co|us|io)\b(?:\/[^\s)]*)?/gi;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE_RE = /(?:\+?1[\s.-]?)?\(?\b[2-9]\d{2}\)?[\s.-]?[2-9]\d{2}[\s.-]?\d{4}\b/g;

function tidy(s: string): string {
  return s.replace(/\s+([.,;:])/g, '$1').replace(/\(\s*\)/g, '').replace(/ {2,}/g, ' ').replace(/\s+\n/g, '\n').trim();
}

export function applyHouseRules(spec: PublisherSpec, data: Record<string, unknown>): { fields: PublisherCopyFields; postFixes: string[] } {
  const out: PublisherCopyFields = {};
  const postFixes: string[] = [];
  for (const f of spec.fields) {
    const v = data[f.key];
    if (f.kind === 'tags') {
      const items = Array.isArray(v) ? Array.from(new Set(v.map((x) => String(x).trim()).filter(Boolean))) : [];
      out[f.key] = items.slice(0, f.limit);
      continue;
    }
    let t = typeof v === 'string' ? v : '';
    const before = t;
    if (spec.noUrls) t = t.replace(EMAIL_RE, '').replace(URL_RE, '');
    if (spec.noPhone) t = t.replace(PHONE_RE, '');
    t = tidy(t);
    if (t !== before.trim()) postFixes.push(`${f.key}: removed contact details`);
    if (t.length > f.limit) { t = clampText(t, f.limit); postFixes.push(`${f.key}: clamped to ${f.limit}`); }
    out[f.key] = t;
  }
  return { fields: out, postFixes };
}

/** Validate a stored/generated record against the spec (used by the QA gate and the drawer counters). */
export function validatePublisherCopy(spec: PublisherSpec, fields: PublisherCopyFields): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  for (const f of spec.fields) {
    const v = fields[f.key];
    if (f.kind === 'tags') {
      const n = Array.isArray(v) ? v.length : 0;
      if (n < (f.min ?? 1)) issues.push(`${f.key}: only ${n} items`);
      if (n > f.limit) issues.push(`${f.key}: ${n} items exceeds ${f.limit}`);
      continue;
    }
    const t = typeof v === 'string' ? v : '';
    if (!t) { issues.push(`${f.key}: empty`); continue; }
    if (t.length > f.limit) issues.push(`${f.key}: ${t.length} chars exceeds ${f.limit}`);
    if (f.min && t.length < Math.floor(f.min * 0.6)) issues.push(`${f.key}: ${t.length} chars is too short`);
    if (spec.noUrls && (URL_RE.test(t) || EMAIL_RE.test(t))) issues.push(`${f.key}: contains a URL or email`);
    URL_RE.lastIndex = 0; EMAIL_RE.lastIndex = 0;
    if (spec.noPhone && PHONE_RE.test(t)) issues.push(`${f.key}: contains a phone number`);
    PHONE_RE.lastIndex = 0;
    if (/[\u{1F300}-\u{1FAFF}]/u.test(t)) issues.push(`${f.key}: contains an emoji`);
    if (/\bDr\.\s/.test(t) && !/DNP|PhD/i.test(t)) issues.push(`${f.key}: uses "Dr." without DNP/PhD`);
    if (/\b(physician|psychiatrist)\b/i.test(t) && !/nurse practitioner|PMHNP/i.test(t)) issues.push(`${f.key}: may imply physician`);
  }
  return { ok: issues.length === 0, issues };
}

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

export interface GenerateOptions { narrative?: string | null; model?: string; profileHash: string }

export async function generatePublisherCopy(mp: MasterProfile, slug: string, opts: GenerateOptions): Promise<PublisherCopyRecord> {
  const spec = getSpec(slug);
  if (!spec) throw new Error(`No publisher spec for ${slug}`);
  const schema = schemaFor(spec);
  const { system, user } = buildPublisherPrompt(spec, mp, opts.narrative);
  const result = await generateStructured(schema, system, user, { label: `listing-${slug}`, temperature: 0.4, maxTokens: 2000, model: opts.model });
  const { fields, postFixes } = applyHouseRules(spec, result.data as Record<string, unknown>);
  return {
    fields, postFixes, generatedAt: new Date().toISOString(), profileHash: opts.profileHash,
    model: result.model, retries: result.retries, coerced: !!result.coerced,
  };
}

/** Merge per-publisher copy over the generic pack so registry `pack.*` sources resolve to the tailored text. */
export function mergePack(pack: CopyPack | null, record?: PublisherCopyRecord | null): CopyPack | null {
  if (!record) return pack;
  return { ...(pack || ({} as CopyPack)), ...(record.fields as Partial<CopyPack>) } as CopyPack;
}
