import { z, type ZodTypeAny } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

/**
 * generateStructured — the ONE way the app asks an LLM for JSON.
 *
 * Reliability ladder (see three-pillars-plan §B): prose + regex ≈ 80–95% →
 * JSON mode ≈ 95–99% → strict JSON-schema response_format + validate + repair ≈ 99%+.
 *
 * 1. Zod schema → JSON Schema (zod-to-json-schema, MIT) sent as `response_format.json_schema` (strict).
 * 2. Reply parsed, then validated with the same Zod schema.
 * 3. On failure the validation errors are fed back and the model repairs its own output.
 *    Retry count is returned so callers can log it — a retry rate > 2 means the prompt or
 *    schema is wrong, not the model.
 */

export interface StructuredOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  /** Repair attempts after the first reply. Default 2. */
  retries?: number;
  /** Optional tag for logs. */
  label?: string;
}

export interface StructuredResult<T> {
  data: T;
  retries: number;
  model: string;
  latencyMs: number;
  /** true when over-long strings were clamped deterministically after the model failed to shorten them */
  coerced?: boolean;
}

export class StructuredGenerationError extends Error {
  issues: string[];
  raw: string;
  constructor(message: string, issues: string[], raw: string) {
    super(message);
    this.name = 'StructuredGenerationError';
    this.issues = issues;
    this.raw = raw;
  }
}

const DEFAULT_MODEL = 'gpt-5.4-mini';
const ENDPOINT = 'https://apps.abacus.ai/v1/chat/completions';

function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first >= 0 && last > first) return text.slice(first, last + 1);
  return text.trim();
}

function formatIssues(err: z.ZodError, parsed?: unknown): string[] {
  return err.issues.slice(0, 12).map((i) => {
    const where = i.path.join('.') || '(root)';
    if (i.code === 'too_big' && i.type === 'string' && parsed) {
      const current = getAtPath(parsed, i.path);
      const len = typeof current === 'string' ? current.length : undefined;
      return `${where}: ${i.message}${len != null ? ` (currently ${len} characters — rewrite it shorter, do not just trim words)` : ''}`;
    }
    return `${where}: ${i.message}`;
  });
}

function getAtPath(obj: unknown, path: (string | number)[]): unknown {
  let cur: any = obj;
  for (const key of path) {
    if (cur == null) return undefined;
    cur = cur[key as any];
  }
  return cur;
}

function setAtPath(obj: unknown, path: (string | number)[], value: unknown) {
  let cur: any = obj;
  for (let i = 0; i < path.length - 1; i++) {
    if (cur == null) return;
    cur = cur[path[i] as any];
  }
  if (cur != null) cur[path[path.length - 1] as any] = value;
}

/** Cut a string to `max` characters on a word boundary, keeping sentence punctuation tidy. */
export function clampText(value: string, max: number): string {
  const t = value.trim().replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.'), cut.lastIndexOf('; '));
  if (lastStop > max * 0.55) return cut.slice(0, lastStop + 1).trim();
  const atWord = cut.lastIndexOf(' ');
  return (atWord > max * 0.5 ? cut.slice(0, atWord) : cut).replace(/[\s,;:&-]+$/, '').trim();
}

/**
 * Last-resort deterministic repair: when the only remaining issues are strings that are too long,
 * clamp them ourselves instead of failing the whole page. Any other issue kind is left alone.
 */
function coerceTooBigStrings<S extends ZodTypeAny>(schema: S, parsed: unknown): { ok: true; data: z.infer<S> } | { ok: false } {
  let current = parsed;
  for (let round = 0; round < 3; round++) {
    const check = schema.safeParse(current);
    if (check.success) return { ok: true, data: check.data };
    const fixable = check.error.issues.filter((i) => i.code === 'too_big' && i.type === 'string');
    if (!fixable.length || fixable.length !== check.error.issues.length) return { ok: false };
    current = JSON.parse(JSON.stringify(current));
    for (const issue of fixable) {
      const val = getAtPath(current, issue.path);
      if (typeof val === 'string') setAtPath(current, issue.path, clampText(val, Number((issue as any).maximum)));
    }
  }
  return { ok: false };
}

async function callChat(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  jsonSchema: Record<string, unknown>,
  schemaName: string,
  opts: Required<Pick<StructuredOptions, 'model' | 'temperature' | 'maxTokens'>>,
  strict: boolean
): Promise<string> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  if (!apiKey) throw new Error('LLM API key not configured');

  const body: Record<string, unknown> = {
    model: opts.model,
    messages,
    temperature: opts.temperature,
    max_tokens: opts.maxTokens,
  };
  body.response_format = strict
    ? { type: 'json_schema', json_schema: { name: schemaName, schema: jsonSchema, strict: true } }
    : { type: 'json_object' };

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    // Some routes reject strict schemas (unsupported keywords); fall back to json_object once.
    if (strict && res.status === 400) return callChat(messages, jsonSchema, schemaName, opts, false);
    throw new Error(`LLM API error (${res.status}): ${err.slice(0, 300)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}

export async function generateStructured<S extends ZodTypeAny>(
  schema: S,
  system: string,
  user: string,
  options: StructuredOptions = {}
): Promise<StructuredResult<z.infer<S>>> {
  const started = Date.now();
  const model = options.model || DEFAULT_MODEL;
  const temperature = options.temperature ?? 0.3;
  const maxTokens = options.maxTokens ?? 4000;
  const retries = options.retries ?? 2;
  const label = options.label || 'structured';

  const jsonSchema = zodToJsonSchema(schema, { name: label, $refStrategy: 'none', target: 'openApi3' }) as Record<string, unknown>;
  // zodToJsonSchema wraps in definitions when a name is given; unwrap for response_format.
  const rootSchema = ((jsonSchema as any).definitions?.[label] ?? jsonSchema) as Record<string, unknown>;

  const schemaText = JSON.stringify(rootSchema);
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    {
      role: 'system',
      content: `${system}\n\nReturn ONLY a JSON object that validates against this JSON Schema. No prose, no markdown fences, no extra keys.\nSCHEMA:\n${schemaText}`,
    },
    { role: 'user', content: user },
  ];

  let attempt = 0;
  let lastRaw = '';
  let lastIssues: string[] = [];
  let lastParsed: unknown = null;
  while (attempt <= retries) {
    const raw = await callChat(messages, rootSchema, label.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60), { model, temperature, maxTokens }, true);
    lastRaw = raw;
    let parsed: unknown = null;
    let parseError = '';
    try {
      parsed = JSON.parse(extractJson(raw));
    } catch (e: any) {
      parseError = e?.message || 'invalid JSON';
    }
    if (parsed !== null) {
      const check = schema.safeParse(parsed);
      if (check.success) {
        if (attempt > 0) console.warn(`[structured:${label}] recovered after ${attempt} repair(s)`);
        return { data: check.data, retries: attempt, model, latencyMs: Date.now() - started };
      }
      lastIssues = formatIssues(check.error, parsed);
      lastParsed = parsed;
    } else {
      lastIssues = [`JSON parse error: ${parseError}`];
    }
    attempt += 1;
    if (attempt > retries) break;
    // Repair turn: show the model its own output and the exact validation errors.
    messages.push({ role: 'assistant', content: raw.slice(0, 12000) });
    messages.push({
      role: 'user',
      content: `Your JSON failed validation. Fix ONLY these problems and return the complete corrected JSON object (same content otherwise):\n- ${lastIssues.join('\n- ')}`,
    });
  }
  if (lastParsed) {
    const coerced = coerceTooBigStrings(schema, lastParsed);
    if (coerced.ok) {
      console.warn(`[structured:${label}] clamped over-long strings after ${retries} repair(s):`, lastIssues.slice(0, 3));
      return { data: coerced.data, retries: attempt, model, latencyMs: Date.now() - started, coerced: true };
    }
  }
  console.error(`[structured:${label}] failed after ${retries} repair(s):`, lastIssues.slice(0, 5));
  throw new StructuredGenerationError(`Generation did not produce valid ${label} after ${retries + 1} attempts`, lastIssues, lastRaw);
}
