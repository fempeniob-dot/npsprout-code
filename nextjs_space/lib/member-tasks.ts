// The member's own tasks, read in one place: Home, the Grow page and the agents' reminders all use this list.
// Nothing here saves anything.
import type { MoveTemplate } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getMvpMode } from '@/lib/feature-access';
import { REVIEW_STEP_ACTIONS, reviewTaskFor, sproutChatHref } from '@/lib/task-links';

export const DAY_MS = 86_400_000;

/** The day a task belongs to. MoveInteraction.moveDate is a UTC day, so the list and the saving both use that one. */
export function taskDay(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return { start, end: new Date(start.getTime() + DAY_MS), key: start.toISOString().slice(0, 10) };
}

// While the app is in focused-release mode (Website + Referral Network + Academy live),
// only serve moves that a member can actually complete with the tools that are live.
const FOCUSED_MOVE_TYPES = new Set([
  'referral_research', 'intro_email', 'follow_up', 'drop_by', 'thank_you_note', 'lunch_invite',
  'linkedin_engage', 'blog_post', 'site_speed', 'nap_check',
]);

// Goal → category priority mapping for personalized ordering
const GOAL_CATEGORY_MAP: Record<string, { primary: string[]; secondary: string[] }> = {
  referrals: {
    primary: ['Referral Building', 'Networking & Relationship'],
    secondary: ['Community Engagement'],
  },
  visibility: {
    primary: ['Content & Visibility', 'Bio & Profile Updates'],
    secondary: ['Website & Digital Presence'],
  },
  patients: {
    primary: ['Reviews & Reputation', 'Community Engagement'],
    secondary: ['Content & Visibility'],
  },
  brand: {
    primary: ['Bio & Profile Updates', 'Website & Digital Presence'],
    secondary: ['Content & Visibility'],
  },
  website: {
    primary: ['Website & Digital Presence'],
    secondary: ['Referral Building', 'Networking & Relationship'],
  },
};

export interface DailyTask {
  id: string;
  category: string;
  title: string;
  description: string;
  actionType: string;
  points: number;
  difficulty: string;
  duration: string;
  whyItAppears: string;
  completed: boolean;
  completedAt: string | null;
  /** Only on a review task: the link to Sprout's chat, or null for a member without that chat. */
  review?: { href: string | null };
}

const memberMoves = (plan: string) => ({ isActive: true, OR: [{ proOnly: false }, { proOnly: plan === 'pro' }] });

/** Today's (at most three) daily tasks, and the task types the member put off. A task is done when that task was marked as done today. */
export async function dailyTasks(
  user: { id: string; plan: string; preferredGoal: string | null },
  chat: boolean,
  opts: { goal?: string | null; now?: Date } = {},
): Promise<{ tasks: DailyTask[]; suppressed: Set<string> }> {
  const day = taskDay(opts.now);
  const [mvpMode, fetched, recent, completions] = await Promise.all([
    getMvpMode(),
    prisma.moveTemplate.findMany({ where: memberMoves(user.plan), orderBy: { sortOrder: 'asc' } }),
    // A move snoozed with "Later" hides for the rest of today; a move marked "Not relevant" hides for 30 days.
    prisma.moveInteraction.findMany({
      where: { userId: user.id, event: { in: ['later', 'not_relevant'] }, createdAt: { gte: new Date(day.start.getTime() - 30 * DAY_MS) } },
      select: { actionType: true, event: true, moveDate: true },
    }),
    prisma.moveInteraction.findMany({
      where: { userId: user.id, event: 'completed', moveDate: day.key },
      select: { templateId: true, createdAt: true },
    }),
  ]);
  const suppressed = new Set(recent.filter((i) => i.event === 'not_relevant' || i.moveDate === day.key).map((i) => i.actionType));
  const open = fetched.filter((t) => (mvpMode !== 'focused' || FOCUSED_MOVE_TYPES.has(t.actionType)) && !suppressed.has(t.actionType));

  // An explicit goal overrides the stored one (onboarding previews a goal before it is saved).
  const goal = opts.goal && GOAL_CATEGORY_MAP[opts.goal] ? opts.goal : user.preferredGoal;
  const goalMap = goal ? GOAL_CATEGORY_MAP[goal] : null;
  const rank = (t: MoveTemplate) => (!goalMap ? 0 : goalMap.primary.includes(t.category) ? 0 : goalMap.secondary.includes(t.category) ? 1 : 2);
  const doneAt = new Map(completions.map((c) => [c.templateId, c.createdAt]));

  const tasks = [...open].sort((a, b) => rank(a) - rank(b) || a.sortOrder - b.sortOrder).slice(0, 3).map((t): DailyTask => {
    const review = reviewTaskFor(t);
    return {
      id: t.id,
      category: t.category,
      title: review?.title ?? t.title,
      description: review?.text ?? t.description,
      actionType: t.actionType,
      points: t.points,
      difficulty: t.difficulty,
      duration: t.duration,
      whyItAppears: review?.why || t.whyItAppears || `A small next step aligned with your ${goal ? 'goals' : 'practice'}${t.category ? ` (${t.category})` : ''}.`,
      completed: doneAt.has(t.id),
      completedAt: doneAt.get(t.id)?.toISOString() ?? null,
      ...(review ? { review: { href: chat ? sproutChatHref(review.ask) : null } } : {}),
    };
  });
  return { tasks, suppressed };
}

/** The saved task behind the review step. Marking it as done, here or on Home, finishes the step. */
export async function reviewStepMoveId(plan: string): Promise<string | null> {
  const move = await prisma.moveTemplate.findFirst({ where: { ...memberMoves(plan), actionType: 'review_request' }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], select: { id: true } });
  return move?.id ?? null;
}

/** The review step counts what the member marked as done. The milestones are older ways to finish it. */
export const reviewStepDone = (milestones: Set<string>, tasksDone: number) =>
  tasksDone > 0 || milestones.has('first_review_request') || milestones.has('review_request') || milestones.has('review_respond');

export const reviewTasksDone = (userId: string) =>
  prisma.actionLog.count({ where: { userId, completed: true, actionType: { in: REVIEW_STEP_ACTIONS } } });
