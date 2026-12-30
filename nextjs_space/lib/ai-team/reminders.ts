// What the agents may remind a member of. It reads the same tasks and steps as Home and the Grow page, so there is one list.
// It only reads. To mark one as done: POST /api/daily-moves/complete with { moveId: id }, when canMarkDone(id) says so
// (lib/task-links.ts). The other ids are setup steps, which finish by themselves when the work is done.
import { getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { prisma } from '@/lib/db';
import { getFeatureAccess, routeToFeature } from '@/lib/feature-access';
import { JOURNEY_DONE_STAGE, JOURNEY_STEPS } from '@/lib/journey';
import { dailyTasks, reviewStepDone, reviewStepMoveId, reviewTasksDone } from '@/lib/member-tasks';
import { canOpenAgentChat, REVIEW_BUTTON, REVIEW_CHAT_HREF, REVIEW_STEP_ACTIONS, REVIEW_TASKS, STEP_ID, taskHref } from '@/lib/task-links';

export type MemberReminder = { id: string; agentId: AiAgent['id']; text: string; action?: { label: string; href: string }; done: boolean };

const AGENT_FOR: Record<string, AiAgent['id']> = {
  'Referral Building': 'maildred', 'Networking & Relationship': 'maildred', referrals: 'maildred',
  'Website & Digital Presence': 'webster', 'website-builder': 'webster',
};
/** Reviews and everything without its own agent come from Sprout, and so does work of an agent that is not available yet. */
const agentFor = (area: string) => {
  const agent = getAiAgent(AGENT_FOR[area]);
  return agent.available ? agent.id : 'sage';
};

/** At most three open tasks of this member. */
export async function memberReminders(userId: string): Promise<MemberReminder[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, plan: true, preferredGoal: true, websiteSettings: { select: { published: true } } },
  });
  if (!user || !canOpenAgentChat(user.role)) return [];
  const { journey, unlocked } = await getFeatureAccess(userId);

  const reminder = (id: string, area: string, text: string, label: string, href: string | null): MemberReminder => {
    const feature = href && routeToFeature(href.split(/[?#]/)[0]);
    const opens = href && (!feature || unlocked.includes(feature)); // no button to a page this member cannot use
    return { id, agentId: agentFor(area), text, ...(opens ? { action: { label, href } } : {}), done: false };
  };
  const step = (feature: string) => {
    const s = JOURNEY_STEPS.find((x) => x.feature === feature)!;
    return reminder(STEP_ID + feature, feature, s.title, s.cta, s.href);
  };

  // During setup the daily tasks are still hidden: only the current setup step counts.
  if (journey && journey.stage < JOURNEY_DONE_STAGE) return [step(JOURNEY_STEPS.find((s) => s.stage === journey.stage)!.feature)];

  const chat = unlocked.includes('dashboard');
  const [{ tasks, suppressed }, milestoneRows, contacts, reviewsDone] = await Promise.all([
    dailyTasks(user, chat),
    prisma.userMilestone.findMany({ where: { userId }, select: { milestone: true } }),
    prisma.referralContact.count({ where: { userId } }),
    reviewTasksDone(userId),
  ]);
  const milestones = new Set(milestoneRows.map((m) => m.milestone));
  const list: MemberReminder[] = [];
  if (!journey) { // members without the setup path: the same two steps, as the Grow page counts them
    if (!user.websiteSettings?.published && !milestones.has('website_published') && !milestones.has('website_generated')) list.push(step('website-builder'));
    if (!contacts && !milestones.has('first_referral_added')) list.push(step('referrals'));
  }
  for (const t of tasks) {
    if (!t.completed) list.push(reminder(t.id, t.category, t.review ? `${t.title}. ${t.description}` : t.title, t.review ? REVIEW_BUTTON : 'Do now', taskHref(t)));
  }

  // The review step of the Grow page, unless the same task is already in today's list, or the member put it off.
  const listed = tasks.some((t) => REVIEW_STEP_ACTIONS.includes(t.actionType));
  if (!listed && !suppressed.has('review_request') && !reviewStepDone(milestones, reviewsDone)) {
    const { title, text } = REVIEW_TASKS.review_request;
    const id = (await reviewStepMoveId(user.plan)) ?? `${STEP_ID}reviews`;
    list.splice(2, 0, reminder(id, 'Reviews & Reputation', `${title}. ${text}`, REVIEW_BUTTON, chat ? REVIEW_CHAT_HREF : null));
  }
  return list.slice(0, 3);
}
