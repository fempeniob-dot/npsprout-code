/**
 * Follow-up sequences for Email Outreach (§4.3 / §7.7 of the plan).
 * Default: Day 0 introduction, Day +5 nudge, Day +10 final note; optional
 * handwritten step on Day +14 (Pro, off by default).
 */
import { prisma } from '@/lib/db';
import { getPlanLimits } from '@/lib/plan-limits';

export type SequenceChannel = 'email' | 'handwritten';

export interface SequenceStep {
  dayOffset: number;
  channel: SequenceChannel;
  name: string;
  subject: string;
  body: string;
  /** Per-step override; null = use the member default / composer choice. */
  format?: 'plain' | 'branded' | null;
  enabled: boolean;
}

export const DEFAULT_SEQUENCE_ID = 'default-intro';

export const DEFAULT_INTRO_STEPS: SequenceStep[] = [
  {
    dayOffset: 0,
    channel: 'email',
    name: 'Introduction',
    enabled: true,
    subject: 'Introduction from {{my_name}} — {{my_specialty|psychiatric care}} nearby',
    body: [
      'Hi {{salutation|there}},',
      '',
      "I'm {{my_name}}, {{my_credential|PMHNP}} at {{my_practice|my practice}}. I work with adults and adolescents who need {{my_specialty|psychiatric medication management and therapy}}, and I often partner with {{specialty|primary care}} practices like {{practice|yours}} when a patient needs timely psychiatric support.",
      '',
      'New patients are usually seen within one to two weeks, I send a brief summary back to the referring clinician after the first visit, and I keep you in the loop on medication changes.',
      '',
      "If it would be useful, I'd be glad to send a one-page referral sheet or set up a short call. Either way, thank you for the work you do for our shared community.",
      '',
      'Warm regards,',
    ].join('\n'),
  },
  {
    dayOffset: 5,
    channel: 'email',
    name: 'Gentle follow-up',
    enabled: true,
    subject: 'Re: Introduction from {{my_name}}',
    body: [
      'Hi {{salutation|there}},',
      '',
      "Following up on my note from last week in case it landed at a busy moment. I'm accepting new patients for {{my_specialty|psychiatric care}} and can usually offer an intake within two weeks.",
      '',
      "If there's a colleague at {{practice|your office}} who handles referrals, I'm happy to send the details their way instead.",
      '',
      'Thank you,',
    ].join('\n'),
  },
  {
    dayOffset: 10,
    channel: 'email',
    name: 'Final note',
    enabled: true,
    subject: 'Last note — {{my_practice|referral partner}} for {{practice|your patients}}',
    body: [
      'Hi {{salutation|there}},',
      '',
      "I'll keep this short: if a patient ever needs {{my_specialty|psychiatric support}} and you'd like a partner who communicates back promptly, I'd be honored to help. My contact details are below, and this will be my last note unless I hear from you.",
      '',
      'Wishing you and your team a good season,',
    ].join('\n'),
  },
  {
    dayOffset: 14,
    channel: 'handwritten',
    name: 'Handwritten card (optional)',
    enabled: false,
    subject: '',
    body: 'Dear {{salutation|Doctor}}, a brief handwritten hello from {{my_name}} at {{my_practice}}. If a patient ever needs {{my_specialty}}, I would be glad to help. Warmly, {{my_first_name}}',
  },
];

export function parseSteps(raw: unknown): SequenceStep[] {
  if (!Array.isArray(raw)) return [];
  const out: SequenceStep[] = [];
  for (const s of raw) {
    if (!s || typeof s !== 'object') continue;
    const o = s as Record<string, unknown>;
    // Legacy shape: { day, subject, body } from the old follow-up route.
    const day = typeof o.dayOffset === 'number' ? o.dayOffset : typeof o.day === 'number' ? o.day : 0;
    out.push({
      dayOffset: Math.max(0, Math.min(90, Math.round(day))),
      channel: o.channel === 'handwritten' ? 'handwritten' : 'email',
      name: typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 60) : `Step ${out.length + 1}`,
      subject: typeof o.subject === 'string' ? o.subject.slice(0, 200) : '',
      body: typeof o.body === 'string' ? o.body.slice(0, 6000) : '',
      format: o.format === 'branded' ? 'branded' : o.format === 'plain' ? 'plain' : null,
      enabled: o.enabled === undefined ? true : Boolean(o.enabled),
    });
  }
  return out.sort((a, b) => a.dayOffset - b.dayOffset);
}

export function validateSteps(steps: SequenceStep[], plan: string | null | undefined): string[] {
  const errors: string[] = [];
  const enabled = steps.filter((s) => s.enabled);
  if (!enabled.length) errors.push('Enable at least one step.');
  if (steps.length > 8) errors.push('A sequence can have at most eight steps.');
  const limits = getPlanLimits(plan);
  if (enabled.some((s) => s.channel === 'handwritten') && !limits.brandedEmail) errors.push('Handwritten steps in a sequence require the Pro plan.');
  enabled.forEach((s, i) => {
    if (s.channel === 'email' && !s.subject.trim()) errors.push(`Step ${i + 1} (${s.name}) needs a subject.`);
    if (!s.body.trim()) errors.push(`Step ${i + 1} (${s.name}) needs a message.`);
  });
  for (let i = 1; i < enabled.length; i++) {
    if (enabled[i].dayOffset <= enabled[i - 1].dayOffset && enabled[i].channel === enabled[i - 1].channel) errors.push('Steps must be at least one day apart.');
  }
  return Array.from(new Set(errors));
}

/** Ensures the system default sequence row exists (idempotent) and returns it. */
export async function ensureDefaultSequence() {
  const existing = await prisma.outreachSequence.findFirst({ where: { isSystem: true, isDefault: true } });
  if (existing) return existing;
  return prisma.outreachSequence.create({
    data: {
      name: 'Introduction sequence',
      description: 'Three short emails over ten days. Stops automatically when the practice replies or clicks.',
      steps: DEFAULT_INTRO_STEPS as unknown as object[],
      isSystem: true,
      isDefault: true,
      isActive: true,
    },
  });
}

/** Sequences visible to a member: the system default plus their own. */
export async function listSequencesFor(userId: string) {
  const def = await ensureDefaultSequence();
  const own = await prisma.outreachSequence.findMany({ where: { userId, isActive: true }, orderBy: { createdAt: 'asc' } });
  return [def, ...own];
}

export function stepSendAt(enrolledAt: Date, step: SequenceStep): Date {
  return new Date(enrolledAt.getTime() + step.dayOffset * 86_400_000);
}
