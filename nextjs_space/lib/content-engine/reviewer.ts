// Prompt C reviewer. Fails closed: an unparsable verdict blocks.
import { z } from 'zod';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import { chatJson } from './llm';
import { REVIEWER_SYSTEM, reviewerUser } from './prompts';
import { ENGINE_MODELS, PASS_SCORE, type Brief, type EngineMode, type MechanicalIssue, type Verdict } from './types';

const num = z.coerce.number().min(0).max(100);
export const verdictSchema = z.object({
  schema_version: z.literal(1).or(z.coerce.number()).transform(() => 1 as const),
  overall_score: num,
  rating: z.string().max(40).default(''),
  categories: z.record(z.string(), z.coerce.number()).default({}),
  p0_open: z.array(z.object({ code: z.string().max(10), evidence: z.string().max(1000).default(''), fix: z.string().max(1000).default('') })).max(20).default([]),
  issues: z.array(z.object({ severity: z.enum(['Critical', 'High', 'Medium', 'Low']).catch('Medium'), location: z.string().max(300).default(''), problem: z.string().max(1000), fix: z.string().max(1000).default('') })).max(40).default([]),
  counts: z.record(z.string(), z.coerce.number()).default({}),
  not_applicable: z.array(z.string().max(300)).max(40).default([]),
  top_3_priorities: z.array(z.string().max(400)).max(5).default([]),
  blocking: z.boolean(),
  reason: z.string().max(600).default(''),
});

export function ratingFor(score: number) {
  return score >= 95 ? 'Exceptional' : score >= 90 ? 'Strong' : score >= 80 ? 'Acceptable' : score >= 65 ? 'Below Standard' : 'Rewrite';
}

export function invalidVerdict(reason: string): Verdict {
  return { schema_version: 1, overall_score: 0, rating: 'Rewrite', categories: {}, p0_open: [], issues: [], counts: {}, not_applicable: [], top_3_priorities: [], blocking: true, reason, source: 'invalid' };
}

// Hard mechanical failures become a verdict so the writer's repair round sees the same shape.
export function mechanicalVerdict(issues: MechanicalIssue[]): Verdict {
  const hard = issues.filter(i => i.hard);
  return {
    schema_version: 1, overall_score: 0, rating: 'Rewrite', categories: {},
    p0_open: hard.map(i => ({ code: i.code.startsWith('P0') ? i.code : 'P0-6', evidence: '', fix: i.message })),
    issues: issues.filter(i => !i.hard).map(i => ({ severity: 'Medium' as const, location: i.code, problem: i.message, fix: i.message })),
    counts: {}, not_applicable: [], top_3_priorities: hard.slice(0, 3).map(i => i.message),
    blocking: hard.length > 0, reason: hard.length ? `Mechanical check failed: ${hard[0].message}` : 'Mechanical checks passed', source: 'mechanical',
  };
}

export async function reviewDraft(args: { mode: EngineMode; topic: string; facts: PracticeFacts; brief?: Brief; sourceText?: string; draft: string; meta?: unknown; light?: boolean; signal?: AbortSignal; deps?: { chat?: typeof chatJson } }): Promise<{ verdict: Verdict; model?: string }> {
  const chat = args.deps?.chat || chatJson;
  const model = args.light ? ENGINE_MODELS.lightReview() : ENGINE_MODELS.review();
  const fallbackModel = args.light ? undefined : ENGINE_MODELS.reviewFallback();
  try {
    const { value, model: used } = await chat<unknown>({ model, fallbackModel, system: REVIEWER_SYSTEM, user: reviewerUser(args), maxTokens: args.light ? 2000 : 3500, temperature: 0, signal: args.signal });
    const parsed = verdictSchema.safeParse(value);
    if (!parsed.success) return { verdict: invalidVerdict('Reviewer returned an invalid verdict; the draft stays blocked until a review succeeds.'), model: used };
    const v = parsed.data;
    const score = Math.round(v.overall_score);
    // Decision rule is enforced in code, not trusted from the model.
    const blocking = v.blocking || score < PASS_SCORE || v.p0_open.length > 0;
    return { verdict: { ...v, overall_score: score, rating: v.rating || ratingFor(score), blocking, reason: v.reason || (blocking ? `overall ${score}/100 below ${PASS_SCORE}` : 'passes threshold'), source: 'reviewer' }, model: used };
  } catch (error) {
    if (args.signal?.aborted) throw error;
    return { verdict: invalidVerdict(`Reviewer unavailable: ${error instanceof Error ? error.message : 'unknown error'}`), model };
  }
}
