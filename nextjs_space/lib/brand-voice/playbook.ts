// Brand Voice Agent playbook: the behaviour and workflow rules distilled from the handover
// BUILD_PROMPT (§3.3 replying, §7 healthcare guardrails) and Chatwoot's MIT-core channel code.
// Kept in TypeScript (not markdown) so it ships with the app and is enforced by code and tests.

export type AgentMode = 'off' | 'draft' | 'auto';
export type ChannelKind = 'website' | 'facebook' | 'instagram';
export type SafetyCategory = 'crisis' | 'emergency' | 'clinical' | 'human' | 'ok';

export const MODES: AgentMode[] = ['off', 'draft', 'auto'];
export const CHANNEL_KINDS: ChannelKind[] = ['website', 'facebook', 'instagram'];

/** Higher wins when the rule layer and the model disagree. */
export const SEVERITY: Record<SafetyCategory, number> = { crisis: 4, emergency: 3, clinical: 2, human: 1, ok: 0 };

export interface Tone {
  formality: 'casual' | 'friendly' | 'professional';
  length: 'short' | 'medium';
  emoji: boolean;
  signOff: string;
  doList: string;
  dontList: string;
}

export const DEFAULT_TONE: Tone = {
  formality: 'friendly',
  length: 'short',
  emoji: false,
  signOff: '',
  doList: 'Be warm and plain-spoken. Use the practice name. Point people to the booking link for anything personal.',
  dontList: 'No medical advice. No guessing prices, insurance or availability. No jargon.',
};

export interface Templates {
  disclosure: string;
  crisis: string;
  emergency: string;
  clinical: string;
  handoff: string;
  outOfScope: string;
}

// Every template is editable per agent. {practice}, {bookingUrl} and {phone} are filled at send time.
export const DEFAULT_TEMPLATES: Templates = {
  disclosure: "Hi! I'm the automated assistant for {practice}.",
  crisis:
    "I'm an automated assistant, and I want you to get help right now. If you're thinking about hurting yourself or someone else, please call or text 988 (Suicide & Crisis Lifeline). If anyone is in immediate danger, call 911. I've alerted the {practice} team.",
  emergency:
    "This could be a medical emergency. Please call 911 or go to the nearest emergency room now. I'm an automated assistant and can't give medical advice. I've alerted the {practice} team.",
  clinical:
    "Thanks for reaching out. To protect your privacy, we can't discuss symptoms, medications or health details over chat or social media. Please {bookingUrl}, and a member of the {practice} team will follow up.",
  handoff: "Of course. I've asked a member of the {practice} team to follow up with you here as soon as they can.",
  outOfScope:
    "I don't have that information and I don't want to guess. A member of the {practice} team will follow up, or you can {bookingUrl}.",
};

export const TEMPLATE_KEYS = Object.keys(DEFAULT_TEMPLATES) as (keyof Templates)[];

export function mergeTone(raw: unknown): Tone {
  const t = (raw && typeof raw === 'object' ? raw : {}) as Partial<Tone>;
  return {
    formality: t.formality === 'casual' || t.formality === 'professional' ? t.formality : DEFAULT_TONE.formality,
    length: t.length === 'medium' ? 'medium' : 'short',
    emoji: Boolean(t.emoji),
    signOff: typeof t.signOff === 'string' ? t.signOff.slice(0, 80) : '',
    doList: typeof t.doList === 'string' ? t.doList.slice(0, 1000) : DEFAULT_TONE.doList,
    dontList: typeof t.dontList === 'string' ? t.dontList.slice(0, 1000) : DEFAULT_TONE.dontList,
  };
}

export function mergeTemplates(raw: unknown): Templates {
  const t = (raw && typeof raw === 'object' ? raw : {}) as Partial<Templates>;
  const out = { ...DEFAULT_TEMPLATES };
  for (const key of TEMPLATE_KEYS) {
    const v = t[key];
    if (typeof v === 'string' && v.trim()) out[key] = v.trim().slice(0, 1000);
  }
  return out;
}

export interface TemplateVars { practice: string; bookingUrl: string; phone: string }

/** Fills placeholders. With no booking link the sentence falls back to the phone number, then to "contact our office". */
export function fillTemplate(template: string, vars: TemplateVars): string {
  const practice = vars.practice.trim() || 'our practice';
  const booking = vars.bookingUrl.trim()
    ? `book a visit here: ${vars.bookingUrl.trim()}`
    : vars.phone.trim() ? `call our office at ${vars.phone.trim()}` : 'contact our office directly';
  return template
    .replace(/\{practice\}/g, practice)
    .replace(/\{bookingUrl\}/g, booking)
    .replace(/\{phone\}/g, vars.phone.trim() || 'our office')
    .replace(/\s+([.,])/g, '$1')
    .trim();
}

/** Meta text limits (Messenger 2000 chars, Instagram 1000); the widget is generous. */
export const CHANNEL_TEXT_LIMIT: Record<ChannelKind, number> = { website: 4000, facebook: 2000, instagram: 1000 };

/** Splits a long reply on sentence, then word, boundaries so no part exceeds the channel limit. */
export function splitForChannel(text: string, kind: ChannelKind): string[] {
  const limit = CHANNEL_TEXT_LIMIT[kind];
  const clean = text.trim();
  if (clean.length <= limit) return clean ? [clean] : [];
  const parts: string[] = [];
  let current = '';
  const pieces = clean.split(/(?<=[.!?])\s+|\n+/);
  const push = () => { if (current.trim()) parts.push(current.trim()); current = ''; };
  for (const piece of pieces) {
    if (piece.length > limit) {
      push();
      let rest = piece;
      while (rest.length > limit) {
        const cut = rest.lastIndexOf(' ', limit) > limit * 0.5 ? rest.lastIndexOf(' ', limit) : limit;
        parts.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      current = rest;
      continue;
    }
    if ((current ? current.length + 1 : 0) + piece.length > limit) push();
    current = current ? `${current} ${piece}` : piece;
  }
  push();
  return parts;
}

export const GUARDRAIL_RULES = [
  'You are an automated assistant for a nurse practitioner practice. Never claim to be a human, nurse, NP, doctor or any clinician.',
  'Never give medical advice, interpret symptoms, discuss medications, doses, test results or diagnoses.',
  'Answer ONLY from the KNOWLEDGE provided. If the knowledge does not answer the question, set answerable to false.',
  'Never invent prices, insurance coverage, availability, hours, staff names or credentials. Only repeat ones that appear in the KNOWLEDGE word for word.',
  'If asked whether you are a bot or a person, say plainly that you are an automated assistant.',
  'Do not ask for or repeat health details, dates of birth, insurance member numbers or other personal health information.',
  'Keep replies suitable for a direct message: plain text, no markdown headings, no tables.',
];

const SMALL_TALK = /^\s*(hi+|hey+|hello+|hiya|yo|good (morning|afternoon|evening)|thanks?( you)?( so much)?|thank u|ty|ok(ay)?|cool|great|awesome|bye|goodbye|see (ya|you)|👍|🙏|❤️)[\s!.,]*$/i;

const BOT_QUESTION = /\b(are|r) (you|u) (a |an )?(bot|robot|real( person)?|human|ai|automated|a person|machine)\b|\bis this (a )?(bot|robot|automated|real person|ai)\b|\bam i (talking|chatting|speaking) (to|with) (a )?(bot|robot|real person|human|ai|machine)\b/i;

/** "Are you a bot?" is answered with the disclosure template, never with a claim to be human. */
export function isBotQuestion(text: string): boolean {
  return BOT_QUESTION.test(text);
}

/** Greetings and thanks are answered without knowledge; everything else must be grounded. */
export function isSmallTalk(text: string): boolean {
  return SMALL_TALK.test(text.trim());
}
