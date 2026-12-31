// NP Sprout Copilot — model catalogue. Lists the chat models available on the
// Abacus gateway the app already uses, so the extension can switch models.
import { CompletionError, completionResponse, isBrokenConnection } from './completion-response';
const GATEWAY = 'https://apps.abacus.ai/v1';

export type CopilotModel = { id: string; label: string; vision: boolean; recommended?: boolean };

export const DEFAULT_MODEL = process.env.COPILOT_DEFAULT_MODEL || 'gemini-3.8-flash';

// Families known to accept image input on the gateway. Anything else is text-only
// (the extension then sends the element map without a screenshot).
const VISION_PATTERNS = [/^gpt-5/i, /^gpt-6/i, /^claude-/i, /^gemini-/i, /qwen.*(vl|3\.8)/i, /gemma-4/i, /^o[34]/i, /pixtral/i, /llama-4/i, /kimi/i, /glm-5/i];
const EXCLUDE_PATTERNS = [/embed/i, /tts/i, /whisper/i, /image-gen/i, /dall-e/i, /nano_banana|nano-banana/i, /sora/i, /veo/i, /flux/i, /imagen/i, /transcri/i, /rerank/i, /moderation/i, /realtime/i, /audio/i, /video/i, /^route-llm$/i];
const RECOMMENDED = new Set(['gemini-3.8-flash', 'claude-sonnet-5', 'claude-haiku-5-5', 'gpt-5.4-mini', 'google/gemma-4-31b-it', 'Qwen/Qwen3.8-27B']);

const FALLBACK: CopilotModel[] = [
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash', vision: true, recommended: true },
  { id: 'claude-sonnet-5', label: 'claude-sonnet-5', vision: true, recommended: true },
  { id: 'claude-haiku-5-5', label: 'claude-haiku-5-5', vision: true, recommended: true },
  { id: 'gpt-5.4-mini', label: 'gpt-5.4-mini', vision: true, recommended: true },
  { id: 'google/gemma-4-31b-it', label: 'google/gemma-4-31b-it (open source)', vision: true, recommended: true },
  { id: 'Qwen/Qwen3.8-27B', label: 'Qwen/Qwen3.8-27B (open source)', vision: true, recommended: true },
  { id: 'openai/gpt-oss-120b', label: 'openai/gpt-oss-120b (open source)', vision: false },
];

let cache: { at: number; models: CopilotModel[] } | null = null;

export function isVisionModel(id: string) {
  return VISION_PATTERNS.some((p) => p.test(id));
}

export async function listModels(): Promise<CopilotModel[]> {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.models;
  const key = process.env.ABACUSAI_API_KEY;
  if (!key) return FALLBACK;
  try {
    const res = await fetch(`${GATEWAY}/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return FALLBACK;
    const data = (await res.json()) as { data?: Array<{ id: string }> };
    const ids = (data.data || []).map((m) => m.id).filter((id) => id && !EXCLUDE_PATTERNS.some((p) => p.test(id)));
    if (!ids.length) return FALLBACK;
    const openSource = /\//.test.bind(/\//);
    const models: CopilotModel[] = ids.map((id) => ({ id, label: openSource(id) ? `${id} (open source)` : id, vision: isVisionModel(id), recommended: RECOMMENDED.has(id) }));
    models.sort((a, b) => Number(Boolean(b.recommended)) - Number(Boolean(a.recommended)) || a.id.localeCompare(b.id));
    cache = { at: Date.now(), models };
    return models;
  } catch {
    return FALLBACK;
  }
}

export async function resolveModel(requested?: string | null): Promise<CopilotModel> {
  const models = await listModels();
  const found = requested ? models.find((m) => m.id === requested) : undefined;
  if (found) return found;
  return models.find((m) => m.id === DEFAULT_MODEL) || models[0];
}

export type ChatContent = string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } } | { type: 'file'; file: { filename: string; file_data: string } }>;
export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: ChatContent };

export async function chatCompletion(args: { model: string; messages: ChatMessage[]; maxTokens?: number; temperature?: number; json?: boolean; timeoutMs?: number }): Promise<string> {
  const key = process.env.ABACUSAI_API_KEY;
  if (!key) throw new Error('AI is not configured on the server (ABACUSAI_API_KEY missing).');
  const data = await completionResponse(() => fetch(`${GATEWAY}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(args.timeoutMs ?? 90_000),
    body: JSON.stringify({
      model: args.model,
      temperature: args.temperature ?? 0.2,
      max_tokens: Math.max(args.maxTokens ?? 2200, 2200),
      stream: false,
      ...(args.json ? { response_format: { type: 'json_object' } } : {}),
      messages: args.messages,
    }),
  }));
  return data.choices[0].message.content;
}

export type TextAnswer = { text: string; cut: boolean; tokens: { in: number; out: number } | null };

const delay = (ms: number) => new Promise((done) => setTimeout(done, ms));
const RETRYABLE = new Set([502, 503, 504]);

/**
 * Long text call over the same connection as chatCompletion. Accepts either SSE streaming (`data: ...`)
 * or a whole JSON response (`{ choices: [...] }`), chosen from the beginning of the body (`{` or `data:`).
 * Retries once after 1.5s on 502/503/504 or a broken connection only before any text has arrived; never retries 429.
 */
export async function chatText(a: {
  model: string;
  messages: ChatMessage[];
  maxTokens: number;
  temperature?: number;
  idleMs?: number;
  timeoutMs?: number;
  stopped?: () => Promise<boolean>;
  fetchImpl?: typeof fetch;
  retryDelayMs?: number;
  apiKey?: string;
}): Promise<TextAnswer> {
  const key = a.apiKey ?? process.env.ABACUSAI_API_KEY;
  if (!key) throw new Error('AI is not configured on the server (ABACUSAI_API_KEY missing).');
  const doFetch = a.fetchImpl ?? fetch;
  const idleMs = a.idleMs ?? 60_000;
  const timeoutMs = a.timeoutMs ?? 240_000;
  const retryDelayMs = a.retryDelayMs ?? 1500;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (await a.stopped?.()) return { text: '', cut: true, tokens: null };
    const controller = new AbortController();
    const overall = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
    let idle: ReturnType<typeof setTimeout> | undefined;
    const bumpIdle = () => { if (idle) clearTimeout(idle); idle = setTimeout(() => controller.abort(new Error('idle')), idleMs); };
    let text = '';
    let cut = false;
    let tokens: { in: number; out: number } | null = null;
    try {
      bumpIdle();
      const res = await doFetch(`${GATEWAY}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        signal: controller.signal,
        body: JSON.stringify({
          model: a.model,
          temperature: a.temperature ?? 0.35,
          max_tokens: a.maxTokens,
          stream: true,
          messages: a.messages,
        }),
      });
      if (!res.ok) {
        if (attempt === 0 && RETRYABLE.has(res.status)) { await delay(retryDelayMs); continue; }
        throw new CompletionError(
          res.status === 429 ? 'The AI service is busy. Please try again shortly.' : `The AI service could not complete the request (HTTP ${res.status}).`,
          res.status === 429 ? 429 : 502,
        );
      }
      if (!res.body) {
        const raw = await res.text();
        bumpIdle();
        const trimmed = raw.trim();
        if (trimmed.startsWith('data:')) return parseSseChunk(raw);
        return parseJsonAnswer(raw);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let firstChecked = false;
      let isJson = false;
      let sawDone = false;
      try {
        while (true) {
          if (await a.stopped?.()) { cut = true; controller.abort(new Error('stopped')); break; }
          const { value, done } = await reader.read();
          if (done) break;
          bumpIdle();
          buffer += decoder.decode(value, { stream: true });
          if (!firstChecked && buffer.trim()) {
            firstChecked = true;
            isJson = buffer.trimStart().startsWith('{');
          }
          if (isJson) continue;
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          for (const line of lines) {
            const parsed = readSseLine(line);
            if (!parsed) continue;
            if (parsed.done) sawDone = true;
            if (parsed.text) text += parsed.text;
            if (parsed.cut) cut = true;
            if (parsed.tokens) tokens = parsed.tokens;
          }
        }
        buffer += decoder.decode();
        if (isJson && buffer.trim()) {
          return parseJsonAnswer(buffer);
        }
        if (buffer.trim()) {
          const tail = parseSseChunk(buffer);
          text += tail.text;
          if (tail.cut) cut = true;
          if (tail.sawDone) sawDone = true;
          if (tail.tokens) tokens = tail.tokens;
        }
        if (!isJson && !sawDone && text) cut = true;
      } catch (err) {
        if (text) return { text, cut: true, tokens };
        throw err;
      }
      return { text, cut, tokens };
    } catch (error) {
      if (text) return { text, cut: true, tokens };
      if (attempt === 0 && isBrokenConnection(error)) { await delay(retryDelayMs); continue; }
      throw isBrokenConnection(error) ? new CompletionError('The AI service could not be reached. Please try again shortly.') : error;
    } finally {
      clearTimeout(overall);
      if (idle) clearTimeout(idle);
    }
  }
  throw new CompletionError('The AI service did not answer. Please try again shortly.');
}

function readUsage(usage: any): { in: number; out: number } | null {
  if (!usage || (typeof usage.prompt_tokens !== 'number' && typeof usage.completion_tokens !== 'number')) return null;
  return { in: Number(usage.prompt_tokens || 0), out: Number(usage.completion_tokens || 0) };
}

function parseJsonAnswer(raw: string): TextAnswer {
  const data = JSON.parse(raw);
  const choice = data?.choices?.[0];
  const text = typeof choice?.message?.content === 'string' ? choice.message.content : '';
  const cut = choice?.finish_reason === 'length';
  return { text, cut, tokens: readUsage(data?.usage) };
}

function readSseLine(line: string): { text: string; cut: boolean; done: boolean; tokens: { in: number; out: number } | null } | null {
  const s = line.trim();
  if (!s.startsWith('data:')) return null;
  const payload = s.slice(5).trim();
  if (payload === '[DONE]') return { text: '', cut: false, done: true, tokens: null };
  try {
    const evt = JSON.parse(payload);
    const choice = evt?.choices?.[0];
    const text = typeof choice?.delta?.content === 'string' ? choice.delta.content : typeof choice?.message?.content === 'string' ? choice.message.content : '';
    return { text, cut: choice?.finish_reason === 'length', done: false, tokens: readUsage(evt?.usage) };
  } catch {
    return null;
  }
}

function parseSseChunk(raw: string): TextAnswer & { sawDone: boolean } {
  let text = '';
  let cut = false;
  let sawDone = false;
  let tokens: { in: number; out: number } | null = null;
  for (const line of raw.split(/\r?\n/)) {
    const parsed = readSseLine(line);
    if (!parsed) continue;
    if (parsed.done) sawDone = true;
    if (parsed.text) text += parsed.text;
    if (parsed.cut) cut = true;
    if (parsed.tokens) tokens = parsed.tokens;
  }
  if (!sawDone && text) cut = true;
  return { text, cut, tokens, sawDone };
}
