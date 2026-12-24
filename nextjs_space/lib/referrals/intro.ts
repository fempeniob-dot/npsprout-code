import { z } from 'zod';
import { randomBytes } from 'crypto';
import { generateStructured } from '@/lib/ai/structured';
import { PARTNER_TAXONOMIES } from '@/lib/referrals/discover';

/**
 * Referral pillar §4.3 — one grounded, short introduction (the ONLY outreach type).
 * Same text is reused for the emailed intro and the handwritten card.
 *
 * Rules enforced here (not in the prompt — the model copies numbers):
 *   - body 90–140 words
 *   - subject ≤ 60 chars
 *   - no fabricated rapport, no clinical advice, no partner-specific claims we don't have
 */

export const IntroSchema = z.object({
  subject: z.string().min(8),
  body: z.string().min(40),
  signoff: z.string().min(2),
});
export type IntroDraft = z.infer<typeof IntroSchema>;

export interface IntroFacts {
  senderName: string;
  credentials: string;
  practiceName: string;
  city: string;
  state: string;
  specialties: string[];
  insurances: string[];
  /** One-sentence narrative from the premium website (§2), if any. */
  narrative: string | null;
  bookingLink: string;
  phone: string;
  /** Tracked intro link (/r/<token>). */
  introUrl: string;
  telehealth?: boolean;
}

export interface PartnerFacts {
  name: string;
  practiceName?: string | null;
  specialty?: string | null;
  partnerType?: string | null;
  city?: string | null;
}

export const INTRO_WORD_MIN = 90;
export const INTRO_WORD_MAX = 140;
export const INTRO_SUBJECT_MAX = 60;

/** Phrases that fake prior contact or drift into clinical advice. */
export const BANNED_PHRASES = [
  'as we discussed', 'as discussed', 'our previous', 'our last conversation', 'following up on our',
  'great meeting you', 'nice meeting you', 'thanks for meeting', 'per our conversation',
  'i recommend you prescribe', 'you should prescribe', 'diagnos', 'dosage', 'mg ',
  'guaranteed', 'cure', 'best in the area', '#1', 'number one',
];

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function lintIntro(draft: IntroDraft, facts: IntroFacts): string[] {
  const issues: string[] = [];
  const wc = wordCount(draft.body);
  if (wc < INTRO_WORD_MIN) issues.push(`body too short (${wc} words)`);
  if (wc > INTRO_WORD_MAX) issues.push(`body too long (${wc} words)`);
  if (draft.subject.length > INTRO_SUBJECT_MAX) issues.push(`subject too long (${draft.subject.length} chars)`);
  const lower = `${draft.subject}\n${draft.body}\n${draft.signoff}`.toLowerCase();
  for (const p of BANNED_PHRASES) if (lower.includes(p)) issues.push(`banned phrase: "${p.trim()}"`);
  if (/\{\{|\}\}|\[(name|practice|city|partner)/i.test(lower)) issues.push('unfilled placeholder');
  if (facts.introUrl && !draft.body.includes(facts.introUrl) && !draft.signoff.includes(facts.introUrl)) issues.push('intro link missing');
  // Grounding: the sender's practice name (if any) must be present somewhere.
  if (facts.practiceName && !lower.includes(facts.practiceName.toLowerCase())) issues.push('practice name missing');
  return issues;
}

export function partnerTypeFor(partner: PartnerFacts): string {
  if (partner.partnerType) return partner.partnerType;
  const spec = (partner.specialty || '').toLowerCase();
  const hit = PARTNER_TAXONOMIES.find((t) => spec.includes(t.taxonomy.toLowerCase()) || t.partnerType.toLowerCase() === spec);
  return hit?.partnerType || 'healthcare provider';
}

export function newIntroToken(): string {
  return randomBytes(9).toString('base64url');
}

export function buildIntroPrompt(facts: IntroFacts, partner: PartnerFacts): { system: string; user: string } {
  const system = [
    'You write brief, warm, professional introduction emails from a psychiatric nurse practitioner to a nearby clinician they have never met.',
    'Use ONLY the facts provided. Never invent prior contact, shared patients, mutual acquaintances, statistics, awards or clinical recommendations.',
    'Do not give medical or prescribing advice. Do not describe the recipient\'s practice beyond what is provided.',
    'Tone: collegial, specific, unhurried. Plain language. No marketing superlatives, no exclamation marks.',
    'The body is exactly two full paragraphs. Paragraph one (several sentences): who the sender is, where they practice, what they treat, and how they work with patients (telehealth or in person, insurance or self-pay, typical wait for a first appointment if provided). Paragraph two (several sentences): why a partnership makes sense for THIS type of provider, what the referring clinician can expect back (communication after intake, ongoing coordination), and one concrete, low-effort next step such as a brief call or sharing a referral sheet.',
    'Length matters: the body should read as a complete, substantive introduction rather than a quick note. Err on the side of one more helpful sentence rather than one fewer, while staying under a single screen.',
    'Include the sender\'s intro link verbatim exactly once, near the end of the body, introduced naturally ("more about how I work with referring providers").',
    'Return JSON matching the schema exactly. subject is a short, plain subject line. signoff is the closing line plus the sender name and credentials, on separate lines.',
  ].join('\n');

  const facts_ = [
    `Sender: ${facts.senderName}${facts.credentials ? `, ${facts.credentials}` : ''}`,
    facts.practiceName ? `Practice: ${facts.practiceName}` : '',
    facts.city ? `Location: ${facts.city}${facts.state ? `, ${facts.state}` : ''}` : '',
    facts.specialties.length ? `Focus areas: ${facts.specialties.join(', ')}` : '',
    facts.insurances.length ? `Accepts: ${facts.insurances.join(', ')}` : '',
    facts.telehealth ? 'Offers telehealth.' : '',
    facts.narrative ? `How the sender describes their practice: "${facts.narrative}"` : '',
    `Intro link (must appear verbatim): ${facts.introUrl}`,
    facts.phone ? `Phone: ${facts.phone}` : '',
  ].filter(Boolean).join('\n');

  const partner_ = [
    `Recipient name: ${partner.name}`,
    partner.practiceName ? `Recipient practice: ${partner.practiceName}` : '',
    `Recipient type: ${partnerTypeFor(partner)}${partner.specialty ? ` (${partner.specialty})` : ''}`,
    partner.city ? `Recipient city: ${partner.city}` : '',
  ].filter(Boolean).join('\n');

  const user = `SENDER FACTS\n${facts_}\n\nRECIPIENT FACTS\n${partner_}\n\nWrite the introduction now.`;
  return { system, user };
}

export interface IntroResult {
  draft: IntroDraft;
  issues: string[];
  attempts: number;
  latencyMs: number;
  model: string;
}

/** Generate + lint; one corrective retry when the lint fails. */
export async function generateIntro(facts: IntroFacts, partner: PartnerFacts, options: { model?: string } = {}): Promise<IntroResult> {
  const { system, user } = buildIntroPrompt(facts, partner);
  const started = Date.now();
  let attempts = 0;
  let last: { draft: IntroDraft; issues: string[]; model: string } | null = null;
  let feedback = '';
  while (attempts < 2) {
    attempts += 1;
    const res = await generateStructured(IntroSchema, system, feedback ? `${user}\n\nThe previous attempt had these problems, fix them: ${feedback}` : user, {
      model: options.model,
      temperature: 0.4,
      maxTokens: 900,
      label: 'intro',
    });
    const draft: IntroDraft = {
      subject: res.data.subject.trim().slice(0, INTRO_SUBJECT_MAX),
      body: res.data.body.trim(),
      signoff: res.data.signoff.trim(),
    };
    const issues = lintIntro(draft, facts);
    last = { draft, issues, model: res.model };
    if (issues.length === 0) break;
    feedback = issues.map((i) => i.replace(/\(\d+ words\)/, '').replace(/\(\d+ chars\)/, '')).join('; ') + '. If it was too short, make the body noticeably longer: add a sentence about how the sender works with patients and a sentence about what the referring clinician can expect after a referral. If it was too long, trim to two tight paragraphs.';
  }
  return { draft: last!.draft, issues: last!.issues, attempts, latencyMs: Date.now() - started, model: last!.model };
}

/** Plain-text version used by the email template dialog and the handwritten card. */
export function introToPlainText(draft: IntroDraft): string {
  return `${draft.body}\n\n${draft.signoff}`;
}
