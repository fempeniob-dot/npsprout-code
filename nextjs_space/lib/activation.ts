import { prisma } from '@/lib/db';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { recordEvent } from '@/lib/analytics/server';

/**
 * The five-step activation checklist shown on Home until every step is done.
 * Each step is derived from real data (never a stored flag), so it can never
 * drift from what the member actually did. Order = the order we want them
 * to do things in.
 */
export interface ActivationStep {
  id: 'profile' | 'website' | 'listings' | 'contacts' | 'intro';
  label: string;
  detail: string;
  done: boolean;
  href: string;
  cta: string;
  /** Progress inside the step, e.g. 2 of 3 listings requested. */
  progress?: { current: number; target: number };
}

export interface ActivationSummary {
  steps: ActivationStep[];
  completed: number;
  total: number;
  nextStep: ActivationStep | null;
  /** ISO timestamp once all steps are done; null while still activating. */
  activatedAt: string | null;
  /** True on the request that flipped the member to activated (for a one-time celebration). */
  justActivated: boolean;
}

const LISTINGS_TARGET = 3;
const CONTACTS_TARGET = 5;

/** Short labels for the 5 steps, in order — used by admin reporting (People page) to name a member's next step. */
export const ACTIVATION_STEP_LABELS: readonly string[] = [
  'Complete practice profile',
  'Generate practice website',
  `Request ${LISTINGS_TARGET} directory listings`,
  `Add ${CONTACTS_TARGET} referral contacts`,
  'Mail first handwritten introduction',
];
const ASSISTED_STATUSES = ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted', 'live', 'requested', 'in_progress'];

export async function computeActivation(userId: string, opts?: { empty?: boolean }): Promise<ActivationSummary> {
  const empty = !!opts?.empty;
  const [user, profile, website, listings, contacts, intros] = empty
    ? [null, null, null, 0, 0, 0] as const
    : await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { activatedAt: true } }),
    prisma.practiceProfile.findUnique({
      where: { userId },
      select: { bio: true, specialties: true, states: true },
    }),
    prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true } }),
    prisma.listingStatus.count({
      where: {
        userId,
        OR: [{ assistRequestedAt: { not: null } }, { status: { in: ASSISTED_STATUSES } }],
      },
    }),
    prisma.referralContact.count({ where: { userId } }),
    prisma.mailCampaign.count({
      where: { userId, status: { in: ['submitted', 'processing', 'mailed', 'delivered', 'sent'] } },
    }),
  ]);

  const profileDone = Boolean(profile?.bio && profile.specialties.length > 0 && profile.states.length > 0);

  const steps: ActivationStep[] = [
    {
      id: 'profile',
      label: 'Complete your practice profile',
      detail: 'Your bio, specialties and the states you serve power everything else.',
      done: profileDone,
      href: '/settings',
      cta: 'Finish profile',
    },
    {
      id: 'website',
      label: 'Generate your practice website',
      detail: 'A first draft takes about a minute. You can polish it any time.',
      done: Boolean(website),
      href: '/my-website',
      cta: 'Build my website',
    },
    {
      id: 'listings',
      label: `Request ${LISTINGS_TARGET} directory listings`,
      detail: 'We submit them for you. Psychology Today, Healthgrades and WebMD are the usual first three.',
      done: listings >= LISTINGS_TARGET,
      href: '/listings',
      cta: 'Request listings',
      progress: { current: Math.min(listings, LISTINGS_TARGET), target: LISTINGS_TARGET },
    },
    {
      id: 'contacts',
      label: `Add ${CONTACTS_TARGET} referral contacts`,
      detail: 'Local physicians, therapists and clinics who could send patients your way.',
      done: contacts >= CONTACTS_TARGET,
      href: '/referrals?tab=pipeline',
      cta: 'Add contacts',
      progress: { current: Math.min(contacts, CONTACTS_TARGET), target: CONTACTS_TARGET },
    },
    {
      id: 'intro',
      label: 'Mail your first handwritten introduction',
      detail: 'A real pen-on-paper note gets opened. This is where referrals start.',
      done: intros >= 1,
      href: '/referrals?tab=cards',
      cta: 'Send an introduction',
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  const nextStep = steps.find((s) => !s.done) ?? null;

  let activatedAt = user?.activatedAt ?? null;
  let justActivated = false;
  if (!empty && completed === steps.length && !activatedAt) {
    activatedAt = new Date();
    justActivated = true;
    try {
      await prisma.user.update({
        where: { id: userId },
        data: { activatedAt, activationStep: steps.length },
      });
      await recordEvent(userId, ACTIVATION_EVENTS.CHECKLIST_COMPLETED, { steps: steps.length }, { once: true });
    } catch (error) {
      console.error('[activation] failed to persist activatedAt:', error);
    }
  } else if (!empty && user && !activatedAt) {
    // Keep activationStep roughly in sync for admin reporting; cheap and best-effort.
    prisma.user
      .updateMany({ where: { id: userId, activationStep: { not: completed } }, data: { activationStep: completed } })
      .catch(() => undefined);
  }

  return {
    steps,
    completed,
    total: steps.length,
    nextStep,
    activatedAt: activatedAt ? activatedAt.toISOString() : null,
    justActivated,
  };
}
