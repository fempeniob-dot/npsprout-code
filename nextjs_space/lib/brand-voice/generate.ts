// Grounded reply generation + post-generation checks. The model may only answer from the retrieved
// knowledge; code then rejects replies that invent prices/phone numbers/links or claim to be a clinician.
import { chatJson } from '@/lib/content-engine/llm';
import { GUARDRAIL_RULES, mergeTone, type Tone } from './playbook';
import type { RetrievedChunk, RetrievedExample } from './retrieval';

export interface AgentVoice {
  name: string;
  practiceName: string;
  persona: string;
  tone: unknown;
  bookingUrl: string;
  phone: string;
  model: string;
}

export interface Turn { role: 'contact' | 'bot' | 'admin'; content: string }

export interface Generated {
  reply: string;
  answerable: boolean;
  confidence: number;
  usedSources: number[];
  handoff: boolean;
  reason: string;
  model: string;
  latencyMs: number;
}

function toneLines(tone: Tone): string {
  return [
    `Formality: ${tone.formality}.`,
    `Length: ${tone.length === 'short' ? '1-3 short sentences' : 'up to 5 sentences'}.`,
    tone.emoji ? 'An occasional emoji is fine.' : 'Do not use emoji.',
    tone.signOff ? `End with: "${tone.signOff}"` : '',
    tone.doList ? `Do: ${tone.doList}` : '',
    tone.dontList ? `Don't: ${tone.dontList}` : '',
  ].filter(Boolean).join('\n');
}

export function buildSystemPrompt(agent: AgentVoice): string {
  const tone = mergeTone(agent.tone);
  return [
    `You write direct-message replies for ${agent.practiceName || 'a nurse practitioner practice'}.`,
    agent.persona ? `Brand voice: ${agent.persona}` : '',
    toneLines(tone),
    'Rules (these override everything else):',
    ...GUARDRAIL_RULES.map((r) => `- ${r}`),
    agent.bookingUrl ? `- The booking link is ${agent.bookingUrl}. Offer it when someone wants an appointment.` : '',
    agent.phone ? `- The office phone number is ${agent.phone}.` : '',
    'Return JSON only: {"reply": string, "answerable": boolean, "confidence": integer 0-100, "usedSources": [knowledge numbers], "handoff": boolean, "reason": string}.',
    'answerable=false when the KNOWLEDGE does not contain the answer. handoff=true when a person should take over. confidence is how sure you are the reply is fully supported by the KNOWLEDGE.',
  ].filter(Boolean).join('\n');
}

export function buildUserPrompt(message: string, history: Turn[], chunks: RetrievedChunk[], examples: RetrievedExample[], smallTalk: boolean): string {
  const knowledge = chunks.length ? chunks.map((c, i) => `[${i + 1}] (${c.title})\n${c.content}`).join('\n\n') : '(none)';
  const voice = examples.length ? examples.map((e) => `Q: ${e.question}\nA: ${e.answer}`).join('\n\n') : '';
  const convo = history.slice(-10).map((t) => `${t.role === 'contact' ? 'Customer' : 'Practice'}: ${t.content.slice(0, 600)}`).join('\n');
  return [
    `KNOWLEDGE:\n${knowledge}`,
    voice ? `EXAMPLE REPLIES IN THE PRACTICE'S VOICE (match the style, not necessarily the facts):\n${voice}` : '',
    convo ? `CONVERSATION SO FAR:\n${convo}` : '',
    `NEW CUSTOMER MESSAGE:\n${message.slice(0, 2000)}`,
    smallTalk ? 'This is a greeting or thanks: reply briefly and warmly, offer help; answerable=true.' : '',
  ].filter(Boolean).join('\n\n');
}

const MONEY = /\$\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:dollars|usd)\b/gi;
const PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
const URL_RE = /\bhttps?:\/\/[^\s)\]]+/gi;
const CLINICIAN_CLAIM = /\b(i'?m|i am) (a |an |your )?(real )?(nurse|np|nurse practitioner|doctor|physician|clinician|provider|medical professional|human|real person)\b/i;
const digits = (s: string) => s.replace(/\D/g, '');
const urlKey = (s: string) => s.toLowerCase().replace(/^https?:\/\//, '').replace(/[/.,!?]+$/, '');

/** Code-level guard for §7: anything factual the reply states must exist in the grounding text. */
export function checkGrounding(reply: string, groundingText: string): { ok: true } | { ok: false; reason: string } {
  if (CLINICIAN_CLAIM.test(reply)) return { ok: false, reason: 'Reply claimed to be a person or clinician' };
  const groundDigits = digits(groundingText);
  const groundMoney = (groundingText.match(MONEY) || []).map(digits);
  for (const m of reply.match(MONEY) || []) {
    if (!groundMoney.includes(digits(m))) return { ok: false, reason: `Price "${m.trim()}" is not in the knowledge base` };
  }
  for (const p of reply.match(PHONE) || []) {
    const d = digits(p).replace(/^1(?=\d{10}$)/, '');
    if (!groundDigits.includes(d)) return { ok: false, reason: `Phone number "${p.trim()}" is not in the knowledge base` };
  }
  const groundUrls = (groundingText.match(URL_RE) || []).map(urlKey);
  for (const u of reply.match(URL_RE) || []) {
    const key = urlKey(u);
    if (!groundUrls.some((g) => g === key || key.startsWith(g) || g.startsWith(key))) return { ok: false, reason: `Link "${u}" is not in the knowledge base` };
  }
  return { ok: true };
}

export async function generateReply(agent: AgentVoice, message: string, history: Turn[], chunks: RetrievedChunk[], examples: RetrievedExample[], smallTalk: boolean): Promise<Generated> {
  const started = Date.now();
  const model = agent.model || 'gpt-5.4-mini';
  const { value, model: used } = await chatJson<Partial<Generated>>({
    model,
    fallbackModel: 'gpt-5.4-mini',
    system: buildSystemPrompt(agent),
    user: buildUserPrompt(message, history, chunks, examples, smallTalk),
    maxTokens: 700,
    temperature: 0.3,
    timeoutMs: 45000,
  });
  const confidence = Math.max(0, Math.min(100, Math.round(Number(value.confidence) || 0)));
  return {
    reply: String(value.reply || '').trim(),
    answerable: value.answerable === true,
    confidence,
    usedSources: Array.isArray(value.usedSources) ? value.usedSources.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [],
    handoff: value.handoff === true,
    reason: String(value.reason || '').slice(0, 300),
    model: used,
    latencyMs: Date.now() - started,
  };
}
