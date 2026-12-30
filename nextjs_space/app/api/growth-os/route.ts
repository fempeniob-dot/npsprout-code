export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { reviewStepDone, reviewStepMoveId, reviewTasksDone } from '@/lib/member-tasks';
import { REVIEW_BUTTON, REVIEW_CHAT_HREF, REVIEW_TASKS } from '@/lib/task-links';
import { agentChatOpen, getMvpMode, isComingSoonHref } from '@/lib/feature-access';

/**
 * GET /api/growth-os
 * The unified "Practice Growth OS" model. Fuses each growth pillar's LEARN state
 * (Academy course progress) and ACT state (channel activation) into a single loop
 * so the home surface can always show the one highest-value next move and make
 * finishing a lesson visibly "light up" the tool it unlocks (and vice versa).
 *
 * Computed defensively from data we already collect — no new tables.
 */

// Pillar definition: fuses a growth channel + its tool + its Academy course.
const PILLARS = [
  {
    id: 'psych_today',
    label: 'Psychology Today',
    toolHref: '/psych-today#easy-start',
    toolLabel: 'PT Optimizer',
    courseSlug: 'psychology-today',
    courseTitle: 'Psychology Today: Your Hidden Goldmine',
  },
  {
    id: 'google',
    label: 'Google Business',
    toolHref: '/community-groups#easy-start',
    toolLabel: 'Google Business',
    courseSlug: 'community-groups',
    courseTitle: 'Community Groups That Convert',
  },
  {
    id: 'referrals',
    label: 'Referral Network',
    toolHref: '/referrals?tab=discover',
    toolLabel: 'Referral Builder',
    courseSlug: 'referral-relationships',
    courseTitle: 'Referral Relationships That Last',
  },
  {
    id: 'website',
    label: 'Practice Website',
    toolHref: '/my-website',
    toolLabel: 'My Website',
    courseSlug: 'practice-website',
    courseTitle: 'Your Practice Website: What Matters',
  },
  {
    id: 'reviews',
    label: 'Reviews',
    toolHref: REVIEW_CHAT_HREF,
    toolLabel: 'a chat with Sprout',
    courseSlug: 'getting-reviews',
    courseTitle: 'Getting Reviews Without Being Awkward',
  },
] as const;

// Persona routing: order the 5 pillars by what matters most for each goal.
// Values mirror the onboarding preferredGoal field on the User model.
const PERSONA_ORDER: Record<string, string[]> = {
  referrals: ['referrals', 'website', 'reviews', 'psych_today', 'google'],
  visibility: ['psych_today', 'google', 'website', 'reviews', 'referrals'],
  patients: ['psych_today', 'reviews', 'website', 'google', 'referrals'],
  brand: ['website', 'reviews', 'psych_today', 'referrals', 'google'],
};

const PERSONA_META: Record<string, { label: string; headline: string }> = {
  referrals: { label: 'Grow referrals', headline: 'Build your referral engine first, then compound it across every channel.' },
  visibility: { label: 'Get found', headline: 'Own local search first, then turn that visibility into booked patients.' },
  patients: { label: 'Fill my schedule', headline: 'Start where patients decide, then widen how they discover you.' },
  brand: { label: 'Build trust', headline: 'Establish a credible presence first, then amplify it everywhere.' },
  default: { label: 'Grow my practice', headline: 'One guided path. Learn each move, then put it live. No guesswork.' },
};

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { practiceProfile: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const profile = user.practiceProfile;

    const [milestoneRows, referringCount, website, gbp, courses, completedLessons, recentLogs, reviewsDone, reviewMoveId, chat] = await Promise.all([
      prisma.userMilestone.findMany({ where: { userId: user.id }, select: { milestone: true } }).catch(() => []),
      prisma.referralContact.count({ where: { userId: user.id } }).catch(() => 0),
      prisma.websiteSettings.findUnique({ where: { userId: user.id }, select: { published: true } }).catch(() => null),
      prisma.gbpAutopilot.findUnique({ where: { userId: user.id }, select: { enabled: true } }).catch(() => null),
      prisma.course.findMany({
        orderBy: { order: 'asc' },
        include: { lessons: { orderBy: { order: 'asc' }, select: { id: true, slug: true } } },
      }).catch(() => [] as any[]),
      prisma.userLessonProgress.findMany({ where: { userId: user.id, completed: true }, select: { lessonId: true } }).catch(() => []),
      prisma.actionLog.findMany({ where: { userId: user.id, completed: true }, orderBy: { completedAt: 'desc' }, select: { completedAt: true }, take: 100 }).catch(() => []),
      reviewTasksDone(user.id).catch(() => 0),
      reviewStepMoveId(user.plan).catch(() => null),
      agentChatOpen(user.id).catch(() => false),
    ]);

    const m = new Set((milestoneRows as { milestone: string }[]).map((r) => r.milestone));
    const completedSet = new Set((completedLessons as { lessonId: string }[]).map((l) => l.lessonId));

    // Per-course lesson progress keyed by course slug.
    const courseProgress: Record<string, { completed: number; total: number }> = {};
    let academyCompleted = 0;
    let academyTotal = 0;
    const firstNextLesson: { title: string; courseSlug: string; lessonSlug: string } | null = null;
    for (const course of courses as any[]) {
      let c = 0;
      for (const lesson of course.lessons) {
        academyTotal++;
        if (completedSet.has(lesson.id)) { c++; academyCompleted++; }
      }
      courseProgress[course.slug] = { completed: c, total: course.lessons.length };
    }

    // ACT signals. A website that was made keeps counting as done, so nobody drops back a step.
    const acted: Record<string, boolean> = {
      psych_today: m.has('pt_profile_optimized') || m.has('first_bio_generated') || !!profile?.ptProfileUrl || (profile?.topSpecialties || []).length >= 3,
      google: !!gbp?.enabled || m.has('gbp_autopilot_enabled') || m.has('first_gbp_post') || m.has('gbp_post_approved'),
      referrals: (referringCount || 0) > 0 || m.has('first_referral_added'),
      website: !!website?.published || m.has('website_published') || m.has('website_generated'),
      reviews: reviewStepDone(m, reviewsDone), // no tool makes this happen: the member marks the task as done
    };
    // Nothing may be called live on a milestone alone: that reads the saved website setting.
    const websiteOffline = !website?.published;

    // Compute streak (unique consecutive days of completed actions).
    let streak = 0;
    if ((recentLogs as any[]).length > 0) {
      const uniqueDays = new Set((recentLogs as any[]).map((log) => {
        const d = new Date(log.completedAt);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      }));
      const sortedDays = Array.from(uniqueDays).sort().reverse();
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
      const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`;
      if (sortedDays[0] === todayStr || sortedDays[0] === yesterdayStr) {
        streak = 1;
        for (let i = 1; i < sortedDays.length; i++) {
          const pDate = new Date(sortedDays[i - 1].replace(/(\d+)-(\d+)-(\d+)/, '$1/$2/$3'));
          const cDate = new Date(sortedDays[i].replace(/(\d+)-(\d+)-(\d+)/, '$1/$2/$3'));
          const diff = (pDate.getTime() - cDate.getTime()) / (1000 * 60 * 60 * 24);
          if (Math.abs(diff - 1) < 0.5) streak++; else break;
        }
      }
    }

    // Build pillar objects with fused learn/act state.
    const pillars = PILLARS.map((p) => {
      const cp = courseProgress[p.courseSlug] || { completed: 0, total: 0 };
      const learned = cp.total > 0 && cp.completed >= cp.total;
      const inProgress = cp.completed > 0 && !learned;
      const isActed = !!acted[p.id];
      const notLive = p.id === 'website' && isActed && websiteOffline;

      let state: 'mastered' | 'apply' | 'level_up' | 'start';
      let ctaLabel: string;
      let ctaHref: string;
      let ctaKind: 'act' | 'learn' | 'done';
      let hint: string;

      if (learned && isActed) {
        state = 'mastered';
        ctaLabel = 'Review';
        ctaHref = p.toolHref;
        ctaKind = 'done';
        hint = notLive ? 'Learned. Your website is not live right now.' : 'Learned and live — keep it fresh.';
      } else if (learned && !isActed) {
        state = 'apply';
        ctaLabel = `Put it live`;
        ctaHref = p.toolHref;
        ctaKind = 'act';
        hint = 'You finished the lesson — now activate it in the tool.';
      } else if (!learned && isActed) {
        state = 'level_up';
        ctaLabel = 'Level up';
        ctaHref = `/academy/${p.courseSlug}`;
        ctaKind = 'learn';
        hint = notLive ? 'You made a website, but it is not live right now.' : 'You are doing this — the course makes it noticeably better.';
      } else {
        state = 'start';
        ctaLabel = 'Start here';
        ctaHref = p.toolHref;
        ctaKind = 'act';
        hint = 'Get your first win, then the lesson deepens it.';
      }

      // The review step is a task to do on Google. Its button opens Sprout's chat, if this member has that chat.
      const isTask = p.id === 'reviews';
      const toolHref = isTask && !chat ? `/academy/${p.courseSlug}` : p.toolHref;
      if (isTask) {
        if (state === 'apply' || state === 'start') { ctaLabel = REVIEW_BUTTON; hint = REVIEW_TASKS.review_request.text; }
        if (state === 'mastered') hint = 'Learned and done. Keep asking every patient the same way.';
        if (ctaKind !== 'learn') ctaHref = toolHref;
      }

      return {
        id: p.id,
        label: p.label,
        toolHref,
        toolLabel: p.toolLabel,
        courseSlug: p.courseSlug,
        courseTitle: p.courseTitle,
        courseHref: `/academy/${p.courseSlug}`,
        learned,
        inProgress,
        acted: isActed,
        live: isActed && !notLive,
        lessonsCompleted: cp.completed,
        lessonsTotal: cp.total,
        state,
        cta: { label: ctaLabel, href: ctaHref, kind: ctaKind },
        hint,
        // What the member can mark as done on the Grow page, with the same route as on Home.
        task: isTask ? { moveId: isActed ? null : reviewMoveId, text: REVIEW_TASKS.review_request.text, chat } : null,
      };
    });

    const pillarsMastered = pillars.filter((p) => p.state === 'mastered').length;

    // ===== Persona routing: build the ordered "Grow My Practice" journey =====
    const goal = (user.preferredGoal || '').toLowerCase();
    const order = PERSONA_ORDER[goal] || PILLARS.map((p) => p.id);
    const personaMeta = PERSONA_META[goal] || PERSONA_META.default;
    const byId: Record<string, typeof pillars[number]> = {};
    for (const p of pillars) byId[p.id] = p;

    const orderedPillars = order.map((id) => byId[id]).filter(Boolean);
    // The current step is the first pillar in persona order that is not yet mastered.
    const currentIdx = orderedPillars.findIndex((p) => p.state !== 'mastered');
    const currentPillarId = currentIdx >= 0 ? orderedPillars[currentIdx].id : null;

    const journey = orderedPillars.map((p, i) => {
      let status: 'done' | 'current' | 'upcoming';
      if (p.state === 'mastered') status = 'done';
      else if (i === currentIdx) status = 'current';
      else status = 'upcoming';
      return { ...p, position: i + 1, status };
    });

    const persona = { goal: goal || null, label: personaMeta.label, headline: personaMeta.headline };

    // ===== Weekly alternating focus =====
    // Every week we nudge ONE clear move, alternating learn <-> do so the loop
    // keeps pulling people back to exactly the right step of their journey.
    const isoWeek = (() => {
      const d = new Date();
      const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      const dayNum = (target.getUTCDay() + 6) % 7;
      target.setUTCDate(target.getUTCDate() - dayNum + 3);
      const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
      const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
      firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
      return 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
    })();
    const focusPillar = currentPillarId ? byId[currentPillarId] : null;
    let weeklyFocus: any = null;
    if (focusPillar) {
      const mode: 'learn' | 'do' = isoWeek % 2 === 0 ? 'do' : 'learn';
      if (mode === 'learn') {
        weeklyFocus = {
          mode: 'learn',
          eyebrow: "This week's focus: learn",
          title: focusPillar.courseTitle,
          subtitle: `A quick lesson to sharpen your ${focusPillar.label.toLowerCase()}.`,
          ctaLabel: 'Do this lesson',
          href: focusPillar.courseHref,
        };
      } else {
        weeklyFocus = {
          mode: 'do',
          eyebrow: "This week's focus: take action",
          title: `Work on ${focusPillar.label}`,
          subtitle: focusPillar.task?.text ?? `Open ${focusPillar.toolLabel} and make one concrete move.`,
          ctaLabel: !focusPillar.task ? `Open ${focusPillar.toolLabel}` : chat ? REVIEW_BUTTON : 'Do this lesson',
          href: focusPillar.toolHref,
        };
      }
    } else {
      weeklyFocus = {
        mode: 'learn',
        eyebrow: "This week's focus",
        title: 'Go for your Strategist certificate',
        subtitle: 'You mastered every pillar — lock in the credential and share it.',
        ctaLabel: 'Open the Academy',
        href: '/academy',
      };
    }


    // Pick the single highest-value next step.
    // Priority: apply (learned, not live) > start (no win yet) > level_up (deepen).
    const pickOrder: Array<'apply' | 'start' | 'level_up'> = ['apply', 'start', 'level_up'];
    let nextStep: any = null;
    // Focused release: skip pillars whose tool is parked as "Coming soon"
    const mvpMode = await getMvpMode();
    const eligible = pillars.filter((p) => !isComingSoonHref(p.toolHref, mvpMode));
    for (const wanted of pickOrder) {
      const found = eligible.find((p) => p.state === wanted);
      if (found) {
        const titleMap: Record<string, string> = {
          apply: `Put ${found.label} to work`,
          start: `Activate ${found.label}`,
          level_up: `Master ${found.label}`,
        };
        const subMap: Record<string, string> = {
          apply: 'You finished the lesson. Two minutes to make it live and start getting found.',
          start: 'The fastest first win. The tool does the heavy lifting for you.',
          level_up: `You’re already doing this — the ${found.courseTitle} course makes it work harder.`,
        };
        nextStep = {
          pillarId: found.id,
          title: titleMap[wanted],
          subtitle: found.task && wanted !== 'level_up' ? found.task.text : subMap[wanted],
          ctaLabel: found.task && !chat ? 'Do this lesson' : found.cta.label,
          href: found.cta.href,
          kind: found.cta.kind,
        };
        break;
      }
    }

    if (!nextStep) {
      // Everything mastered — point at the Academy endgame / certificate.
      nextStep = {
        pillarId: 'academy',
        title: `All ${pillars.length} pillars mastered`,
        subtitle: 'Go for your Master NP Marketing Strategist certificate and share it where your peers can see it.',
        ctaLabel: 'Open the Academy',
        href: '/academy',
        kind: 'learn',
      };
    }

    return NextResponse.json({
      pillars,
      persona,
      journey,
      currentPillarId,
      weeklyFocus,
      pillarsMastered,
      totalPillars: pillars.length,
      nextStep,
      academyProgress: { completed: academyCompleted, total: academyTotal },
      streak,
    });
  } catch (error) {
    console.error('growth-os error:', error);
    return NextResponse.json({ error: 'Failed to load growth OS' }, { status: 500 });
  }
}