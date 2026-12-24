import { z } from 'zod/v4';

// Client-safe contract shared by the existing versioned learning service and teaching UI.
export const SkillSpec = z.object({
  purpose: z.string().min(12).max(600),
  trigger: z.string().min(5).max(400),
  prerequisites: z.string().max(1000),
  steps: z.array(z.string().min(3).max(600)).min(2).max(12),
  expectedOutcome: z.string().min(8).max(600),
  verification: z.array(z.string().min(5).max(500)).min(1).max(8),
  recovery: z.string().min(10).max(800),
  safety: z.string().min(10).max(800),
  sourceId: z.string().max(100).optional(),
  memoryId: z.string().max(100).optional(),
});
export type Procedure = z.infer<typeof SkillSpec>;
export const TeachingReview = z.object({
  title: z.string().min(3).max(120),
  spec: SkillSpec,
  questions: z.array(z.string().min(1).max(400)).max(5),
  warnings: z.array(z.string().min(1).max(400)).max(6),
});
export type SkillReview = z.infer<typeof TeachingReview>;
export const Rehearsal = z.object({
  output: z.string().min(1).max(6000),
  checks: z.array(z.object({ name: z.string().min(1).max(500), result: z.enum(['pass', 'needs_work', 'not_tested']), detail: z.string().max(600) })).min(1).max(8),
  limitations: z.array(z.string().max(500)).min(1).max(6),
});
export type SkillRehearsal = z.infer<typeof Rehearsal>;
