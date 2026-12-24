/**
 * Certificate Program Utilities
 * Derives program progress from existing course completions.
 * No new DB models needed — uses existing Certificate + CourseProgress data.
 */

import { CERTIFICATE_PROGRAMS, TARGET_PERSONAS, type CertificateProgram, type PersonaProfile } from './certificate-program-data';

export interface ProgramProgress {
  program: CertificateProgram;
  completedCourses: string[];   // slugs that are done
  totalCourses: number;
  completedCount: number;
  progressPercent: number;
  isComplete: boolean;
  isStarted: boolean;
  nextCourseSlugs: string[];    // remaining slugs in order
}

/**
 * Calculate progress for all programs given a set of completed course slugs.
 */
export function calculateAllProgramProgress(
  completedSlugs: Set<string>
): ProgramProgress[] {
  return CERTIFICATE_PROGRAMS.map((program) => {
    const completedInProgram = program.courses.filter((slug) => completedSlugs.has(slug));
    const remaining = program.courses.filter((slug) => !completedSlugs.has(slug));
    const total = program.courses.length;
    const done = completedInProgram.length;
    return {
      program,
      completedCourses: completedInProgram,
      totalCourses: total,
      completedCount: done,
      progressPercent: total > 0 ? Math.round((done / total) * 100) : 0,
      isComplete: done >= total,
      isStarted: done > 0,
      nextCourseSlugs: remaining,
    };
  });
}

/**
 * Map preferredGoal → recommended program ID.
 * Falls back to 'practice-launch-accelerator' for unknown goals.
 */
const GOAL_TO_PROGRAM: Record<string, string> = {
  referrals: 'practice-launch-accelerator',
  visibility: 'visibility-maximizer',
  patients: 'patient-growth-engine',
  brand: 'content-authority-builder',
};

export function getRecommendedProgramId(preferredGoal: string | null): string {
  if (!preferredGoal) return 'practice-launch-accelerator';
  return GOAL_TO_PROGRAM[preferredGoal] || 'practice-launch-accelerator';
}

export function getRecommendedProgram(preferredGoal: string | null): CertificateProgram | undefined {
  const id = getRecommendedProgramId(preferredGoal);
  return CERTIFICATE_PROGRAMS.find((p) => p.id === id);
}

/**
 * Get the persona profile that matches a preferredGoal.
 */
const GOAL_TO_PERSONA: Record<string, string> = {
  referrals: 'new-grad',
  visibility: 'telehealth-expander',
  patients: 'established-solo',
  brand: 'aspiring-thought-leader',
};

export function getPersonaForGoal(preferredGoal: string | null): PersonaProfile | undefined {
  if (!preferredGoal) return undefined;
  const personaId = GOAL_TO_PERSONA[preferredGoal];
  return TARGET_PERSONAS.find((p) => p.id === personaId);
}

/**
 * Get the tier configuration for display.
 */
export const TIER_CONFIG = {
  foundation: {
    label: 'Foundation',
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    gradient: 'from-emerald-500 to-emerald-600',
    emoji: '🌱',
  },
  specialist: {
    label: 'Specialist',
    color: 'text-blue-700',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    gradient: 'from-blue-500 to-blue-600',
    emoji: '⚡',
  },
  mastery: {
    label: 'Mastery',
    color: 'text-amber-700',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    gradient: 'from-amber-500 to-amber-600',
    emoji: '👑',
  },
} as const;
