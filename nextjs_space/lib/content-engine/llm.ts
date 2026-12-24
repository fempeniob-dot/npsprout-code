// Shared JSON chat helper for the content engine. Same gateway and key the
// rest of the app uses; no other provider. Never logs prompt contents.
import { StudioError } from '@/lib/content-studio/contracts';

export interface ChatJsonArgs { model: string; system: string; user: string; maxTokens: number; temperature?: number; timeoutMs?: number; signal?: AbortSignal; fallbackModel?: string }

export async function chatJson<T = unknown>(args: ChatJsonArgs): Promise<{ value: T; raw: string; model: string }> {
  if (!process.env.ABACUSAI_API_KEY) throw new StudioError(503, 'AI drafting is not configured.');
  // Same model twice (malformed JSON is usually a one-off), then the fallback model if any.
  const models = [args.model, args.model, ...(args.fallbackModel && args.fallbackModel !== args.model ? [args.fallbackModel] : [])];
  let lastError: unknown;
  for (const model of models) {
    if (lastError instanceof StudioError && lastError.status === 503) break;
    const controller = new AbortController();
    const abort = () => controller.abort();
    args.signal?.addEventListener('abort', abort, { once: true });
    if (args.signal?.aborted) controller.abort();
    const timer = setTimeout(abort, args.timeoutMs ?? 120000);
    try {
      const response = await fetch('https://apps.abacus.ai/v1/chat/completions', {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ABACUSAI_API_KEY}` },
        body: JSON.stringify({ model, temperature: args.temperature ?? 0.2, max_tokens: args.maxTokens, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: args.system }, { role: 'user', content: args.user }] }),
      });
      if (!response.ok) { lastError = new StudioError(502, 'AI drafting was unavailable.'); continue; }
      const result = await response.json();
      const raw: string = result?.choices?.[0]?.message?.content || '';
      const value = parseJsonObject<T>(raw);
      if (value === undefined) { lastError = new StudioError(502, 'The AI returned malformed JSON.'); continue; }
      return { value, raw, model };
    } catch (error) {
      if (args.signal?.aborted) throw new StudioError(408, 'Generation stopped or timed out.');
      if (controller.signal.aborted) { lastError = new StudioError(408, 'The AI call timed out.'); continue; }
      lastError = error;
    } finally { clearTimeout(timer); args.signal?.removeEventListener('abort', abort); }
  }
  throw lastError instanceof Error ? lastError : new StudioError(502, 'AI drafting was unavailable.');
}

// Tolerates a ```json fence, leading/trailing prose around the object, and raw
// control characters (newlines, tabs) that models sometimes leave inside strings.
export function parseJsonObject<T>(raw: string): T | undefined {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const candidates = [trimmed];
  const start = trimmed.indexOf('{'); const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start && (start > 0 || end < trimmed.length - 1)) candidates.push(trimmed.slice(start, end + 1));
  for (const candidate of candidates) {
    try { return JSON.parse(candidate) as T; } catch { /* try the repaired form */ }
    try { return JSON.parse(escapeControlCharsInStrings(candidate)) as T; } catch { /* next candidate */ }
  }
  return undefined;
}

// Escapes literal control characters that appear inside JSON string literals.
function escapeControlCharsInStrings(text: string) {
  let out = ''; let inString = false; let escaped = false;
  for (const ch of text) {
    if (inString) {
      if (escaped) { out += ch; escaped = false; continue; }
      if (ch === '\\') { out += ch; escaped = true; continue; }
      if (ch === '"') { inString = false; out += ch; continue; }
      const code = ch.charCodeAt(0);
      if (code < 0x20) { out += code === 10 ? '\\n' : code === 13 ? '\\r' : code === 9 ? '\\t' : ''; continue; }
      out += ch; continue;
    }
    if (ch === '"') inString = true;
    out += ch;
  }
  return out;
}
