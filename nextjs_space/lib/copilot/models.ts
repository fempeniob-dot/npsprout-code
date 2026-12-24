// NP Sprout Copilot — model catalogue. Lists the chat models available on the
// Abacus gateway the app already uses, so the extension can switch models.
import { completionResponse } from './completion-response';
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
