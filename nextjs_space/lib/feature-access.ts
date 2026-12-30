import { prisma } from '@/lib/db';
import { buildJourney, practiceInformationComplete, type JourneyInfo } from '@/lib/journey';
import { isOnboardingV2Enabled } from '@/lib/onboarding/flag';
import { canOpenAgentChat, REVIEW_CHAT_HREF, REVIEW_TASKS } from '@/lib/task-links';
import { getOnboardingState } from '@/lib/onboarding/state';

// Maps course slugs to the dashboard features they unlock
export const COURSE_FEATURE_MAP: Record<string, { feature: string; href: string; label: string; description: string }> = {
  'referral-relationships': {
    feature: 'referrals',
    href: '/referrals',
    label: 'Referral Builder',
    description: 'Build and track your referral partner pipeline',
  },
  // Reviews is coming soon (see ALWAYS_COMING_SOON), so this lesson leads to Sprout's chat.
  'getting-reviews': {
    feature: 'reviews',
    href: REVIEW_CHAT_HREF,
    label: 'Google reviews with Sprout',
    description: REVIEW_TASKS.review_request.text,
  },
  'psychology-today': {
    feature: 'psych-today',
    href: '/psych-today',
    label: 'PT Optimizer',
    description: 'Optimize your Psychology Today profile for more inquiries',
  },
  'community-groups': {
    feature: 'community-groups',
    href: '/community-groups',
    label: 'Community Groups',
    description: 'Discover and engage with local professional communities',
  },
  'building-your-brand': {
    feature: 'bio-generator',
    href: '/bio-generator',
    label: 'AI Bio Generator',
    description: 'Create compelling professional bios with AI assistance',
  },
  'practice-website': {
    feature: 'website-builder',
    href: '/my-website',
    label: 'My Website',
    description: 'Make your practice website and change it by telling Webster what you want',
  },
  'analytics-for-clinicians': {
    feature: 'analytics',
    href: '/analytics',
    label: 'Analytics',
    description: 'Track your marketing performance with actionable insights',
  },
};

// Features that require a specific number of completed courses
export const MILESTONE_FEATURES: Record<string, { coursesRequired: number; label: string; href: string; description: string }> = {
  'dashboard': {
    coursesRequired: 2,
    label: 'Daily Moves',
    href: '/dashboard',
    description: 'Your daily action plan — unlocks after completing 2 courses',
  },
};

// Features always available to everyone
export const ALWAYS_AVAILABLE = ['learning', 'growth-guide', 'settings', 'social-content', 'telehealth-marketing', 'insurance-credentialing', 'patient-experience', 'psych-today', 'growth-advisor', 'content-calendar', 'follow-up-sequences', 'lead-attribution', 'google-visibility', 'listings', 'market-intelligence', 'templates'];

// Features that are pro-only (no course unlocks them)
export const PRO_ONLY_FEATURES: string[] = [];

export interface FeatureAccessResult {
  unlocked: string[];         // feature keys that are unlocked
  locked: LockedFeatureInfo[];  // features still locked with unlock info
  completedCourses: string[];  // slugs of completed courses
  completedCount: number;
  isProUser: boolean;
  isAcademyUser: boolean;
  mvpMode: MvpMode;            // 'focused' = MVP release (website + referrals + academy); 'full' = every tool
  journey?: JourneyInfo | null; // website-first setup path for new members (null = not gated)
}

export interface LockedFeatureInfo {
  feature: string;
  href: string;
  label: string;
  description: string;
  unlockMethod: 'course' | 'milestone' | 'pro' | 'coming-soon';
  courseSlug?: string;         // which course unlocks it
  courseTitle?: string;
  coursesRequired?: number;    // for milestone features
  firstLessonSlug?: string;    // deep-link target for the "one quick lesson" unlock
  quickUnlock?: boolean;       // true when a single completed lesson unlocks this tool
  arrives?: string;            // coming-soon: release label ("Next up", "Coming soon", "Later")
  closest?: ClosestLiveTool[]; // coming-soon: live tools that cover part of the job today
}

export interface ClosestLiveTool {
  label: string;   // button label
  href: string;    // live route
  note: string;    // one line: why this covers part of the job today
}

// ---------------------------------------------------------------------------
// MVP focus mode
// ---------------------------------------------------------------------------
// The MVP release is deliberately a two-promise product: a patient-ready
// practice website + a referral network (find → outreach → handwritten card),
// taught by the free Academy. Every other tool stays in the codebase, keeps its
// route and its full description, but renders a "coming soon" screen that sends
// people to the course that teaches it and to the closest live tool.
//
// The mode is a single admin switch (AdminConfig key `mvp_focus_mode`) that
// applies to EVERY account — there are no grandfathered users.
export type MvpMode = 'focused' | 'full';
export const MVP_FOCUS_CONFIG_KEY = 'mvp_focus_mode';

// Features that stay live in focused mode.
export const MVP_FOCUS_FEATURES = [
  'website-builder',
  'listings',          // directory listings — live in the focused release
  'google-visibility', // Get Found on Google — kept in the MVP (user decision, Sept 2026)
  'referrals',
  'follow-up-sequences',
  'templates',          // outreach templates power the referral contact sheet
  'market-intelligence', // live in the focused release (Pro feature) — Oct 2026
  'lead-attribution',    // live in the focused release — Oct 2026
  'learning',
  'growth-guide',
  'dashboard',
  'settings',
];

export interface ComingSoonTool {
  feature: string;
  href: string;
  label: string;
  description: string;   // the tool's real description — kept verbatim, never watered down
  courseSlug: string;    // "Learn it now" — the Academy course that teaches this tool
  arrives: string;       // release label; months are set when a date is committed
  closest: ClosestLiveTool[];
}

export const COMING_SOON_TOOLS: Record<string, ComingSoonTool> = {
  reviews: {
    feature: 'reviews',
    href: '/reviews',
    label: 'Reviews',
    description: 'Ask patients for a review, write replies that keep their privacy, and collect private feedback.',
    courseSlug: 'getting-reviews',
    arrives: 'Coming soon',
    closest: [
      { label: 'Open Get Found on Google', href: '/get-found-on-google', note: 'A complete Google Business Profile is where patients will leave their reviews, so set that up first.' },
    ],
  },
  'psych-today': {
    feature: 'psych-today',
    href: '/psych-today',
    label: 'Psychology Today Optimizer',
    description: 'Optimize your Psychology Today profile for more inquiries — headline, first-line hook, specialties, ZIP rotation and a fresh-profile schedule that keeps you ranking.',
    courseSlug: 'psychology-today',
    arrives: 'Next up',
    closest: [
      { label: 'Polish your About text in My Website', href: '/my-website', note: 'Your About and services copy is the same material as a PT profile — write it once here, then paste it into Psychology Today by hand for now.' },
    ],
  },
  'community-groups': {
    feature: 'community-groups',
    href: '/community-groups',
    label: 'Community Groups',
    description: 'Discover and engage with local professional communities — find the Facebook groups, associations and forums where your referral sources already gather.',
    courseSlug: 'community-groups',
    arrives: 'Coming soon',
    closest: [
      { label: 'Use the Community Intro Post template', href: '/referrals?tab=pipeline', note: 'The Warm-stage contact sheet already includes a community intro post you can adapt today.' },
    ],
  },
  'bio-generator': {
    feature: 'bio-generator',
    href: '/bio-generator',
    label: 'Write My Bio',
    description: 'Create compelling professional bios with AI assistance — the right length and tone for directories, your website, and outreach emails.',
    courseSlug: 'building-your-brand',
    arrives: 'Coming soon',
    closest: [
      { label: 'Write your bio in My Website', href: '/my-website', note: 'The About text on your website is your bio. Webster can write or change it for you.' },
    ],
  },
  'social-content': {
    feature: 'social-content',
    href: '/content',
    label: 'Content Studio',
    description: 'Social posts, a content calendar, and outreach templates written for psychiatric practices — HIPAA-safe by default.',
    courseSlug: 'building-your-brand',
    arrives: 'Later',
    closest: [
      { label: 'Add your services to My Website', href: '/my-website', note: 'Your services and answers to common questions on your own site do more for new patients than a social post — start there.' },
    ],
  },
  'content-calendar': {
    feature: 'content-calendar',
    href: '/content-calendar',
    label: 'Content Calendar',
    description: 'Plan and schedule posts across Google, LinkedIn and Facebook from one calendar.',
    courseSlug: 'building-your-brand',
    arrives: 'Later',
    closest: [
      { label: 'Add your services to My Website', href: '/my-website', note: 'Your website is the content that matters first — put it live, then plan posts that point to it.' },
    ],
  },
  'growth-advisor': {
    feature: 'growth-advisor',
    href: '/growth-advisor',
    label: 'Ask the Coach',
    description: 'An AI growth coach that knows your practice profile, pipeline and progress — ask anything about marketing your practice.',
    courseSlug: 'analytics-for-clinicians',
    arrives: 'Later',
    closest: [
      { label: 'See your Daily Moves on Home', href: '/dashboard', note: 'Home already picks your next best move from your pipeline and website progress.' },
      { label: 'Get AI help on a contact', href: '/referrals?tab=pipeline', note: 'Every contact sheet suggests the next outreach step and drafts it for you.' },
    ],
  },
  analytics: {
    feature: 'analytics',
    href: '/analytics',
    label: 'My Results',
    description: 'Track your marketing performance with actionable insights — where inquiries come from and what to do next.',
    courseSlug: 'analytics-for-clinicians',
    arrives: 'Later',
    closest: [
      { label: 'Pipeline stats in My Referral Network', href: '/referrals?tab=pipeline', note: 'The pipeline header shows contacts by stage, response rate and referrals received.' },
    ],
  },
};

export const COMING_SOON_FEATURE_KEYS = Object.keys(COMING_SOON_TOOLS);

// Not ready for anyone yet, so these stay parked in full mode too.
export const ALWAYS_COMING_SOON = ['reviews'];
const comingSoonIn = (feature: string, mode: MvpMode) =>
  (mode === 'focused' ? COMING_SOON_FEATURE_KEYS : ALWAYS_COMING_SOON).includes(feature);

// Read the release mode. Defaults to 'focused' (the MVP release) when the
// switch has never been set; seeds the AdminConfig row so it appears in the
// Admin Hub → Config page where it can be flipped to 'full'.
export async function getMvpMode(): Promise<MvpMode> {
  try {
    const row = await prisma.adminConfig.findUnique({ where: { key: MVP_FOCUS_CONFIG_KEY } });
    if (!row) {
      await prisma.adminConfig.upsert({
        where: { key: MVP_FOCUS_CONFIG_KEY },
        update: {},
        create: { key: MVP_FOCUS_CONFIG_KEY, value: true, category: 'release', label: 'MVP Focus Mode (website + referrals + academy only)' },
      });
      return 'focused';
    }
    return row.value === false ? 'full' : 'focused';
  } catch (err) {
    console.error('getMvpMode failed, defaulting to focused', err);
    return 'focused';
  }
}

// Apply focus mode to a computed access result: anything outside the focus
// list is parked behind the coming-soon variant of the lock screen. In full
// mode only the tools that are not ready for anyone are parked.
export function applyFocusMode(result: FeatureAccessResult, courseTitles: Map<string, string>): FeatureAccessResult {
  const mode = result.mvpMode;
  const open = (feature: string) => !comingSoonIn(feature, mode) && (mode === 'full' || MVP_FOCUS_FEATURES.includes(feature));
  const unlocked = result.unlocked.filter(open);
  const locked: LockedFeatureInfo[] = result.locked.filter((l) => open(l.feature));
  for (const tool of Object.values(COMING_SOON_TOOLS).filter((t) => comingSoonIn(t.feature, mode))) {
    locked.push({
      feature: tool.feature,
      href: tool.href,
      label: tool.label,
      description: tool.description,
      unlockMethod: 'coming-soon',
      courseSlug: tool.courseSlug,
      courseTitle: courseTitles.get(tool.courseSlug) ?? tool.courseSlug,
      arrives: tool.arrives,
      closest: tool.closest,
    });
  }
  return { ...result, unlocked, locked };
}

// Reverse map: feature key → course slug
export const FEATURE_TO_COURSE: Record<string, string> = Object.entries(COURSE_FEATURE_MAP).reduce(
  (acc, [courseSlug, { feature }]) => ({ ...acc, [feature]: courseSlug }),
  {} as Record<string, string>
);

export async function getFeatureAccess(userId: string): Promise<FeatureAccessResult> {
  const [mvpMode, base, journey, v2] = await Promise.all([
    getMvpMode(),
    computeFeatureAccess(userId),
    computeJourney(userId).catch((err) => {
      console.error('[feature-access] journey failed:', err);
      return null;
    }),
    isOnboardingV2Enabled().catch(() => false),
  ]);
  const result = applyFocusMode({ ...base.result, mvpMode }, base.courseTitles);
  let finalJourney = mvpMode === 'focused' ? journey : null;
  // onboarding_v2: for members who ARE on the setup ladder, swap in the single
  // source of truth. Same sticky stage logic as before, plus the live-truth view
  // (live checkmarks, "needs attention", "x of 4"). Flag OFF → untouched.
  if (v2 && finalJourney) {
    try {
      const state = await getOnboardingState(userId);
      finalJourney = state.journey;
    } catch (err) {
      console.error('[feature-access] onboarding_v2 selector failed, keeping legacy journey', err);
    }
  }
  return { ...result, journey: finalJourney };
}

// Website-first setup ladder (focused release) for Free and Starter members:
//   published website → first referral contact → first listing requested → all open.
// A generated-but-unpublished draft does not count, and there is no grandfathering:
// the ladder is evaluated in order, so contacts or listings without a published
// site still leave the member at stage 1. Pro members, admins and Academy accounts
// are never gated.
async function computeJourney(userId: string): Promise<JourneyInfo | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, plan: true, signupSource: true, websiteSettings: { select: { published: true } }, practiceProfile: { select: { practiceName: true, specialties: true, states: true, licenseStates: true, zipCode: true, bio: true } } },
  });
  if (!user || user.role === 'admin' || user.signupSource === 'academy' || user.plan === 'pro') return null;

  const [milestones, contactCount, listingRequestedRow] = await Promise.all([
    prisma.userMilestone.findMany({
      where: { userId, milestone: { in: ['website_published', 'first_referral_added', 'first_listing_live'] } },
      select: { milestone: true },
    }),
    // Sample contacts seeded at onboarding must not count as the member's first real contact.
    prisma.referralContact.count({ where: { userId, isSample: false } }),
    // "Requested" = the member asked us to list them (assist lane) or the listing is already live.
    prisma.listingStatus.findFirst({
      where: {
        userId,
        OR: [
          { assistRequestedAt: { not: null } },
          { markedLiveAt: { not: null } },
          { status: { in: ['assist_requested', 'in_progress', 'submitted', 'live'] } },
        ],
      },
      select: { id: true },
    }),
  ]);
  const has = (m: string) => milestones.some((row) => row.milestone === m);
  const websitePublished = !!user.websiteSettings?.published || has('website_published');
  const networkStarted = contactCount > 0 || has('first_referral_added');
  const listingRequested = !!listingRequestedRow || has('first_listing_live');
  return buildJourney(practiceInformationComplete(user.practiceProfile), websitePublished, listingRequested, networkStarted);
}

/** Can this member open the agents' chat? Mirrors proxy.ts and the 'dashboard' gate on /agents, so no button leads to a locked page. */
export async function agentChatOpen(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, plan: true, signupSource: true } });
  if (!user || !canOpenAgentChat(user.role)) return false;
  if (user.plan === 'pro' || user.signupSource !== 'academy') return true;
  return (await computeFeatureAccess(userId)).result.unlocked.includes('dashboard');
}

async function computeFeatureAccess(userId: string): Promise<{ result: FeatureAccessResult; courseTitles: Map<string, string> }> {
  const [user, courseProgressList, lessonProgressList, courses] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { plan: true, signupSource: true } }),
    prisma.userCourseProgress.findMany({
      where: { userId, completedAt: { not: null } },
      select: { course: { select: { slug: true } } },
    }),
    // Education cross-sell loop: a single completed lesson "quick-unlocks" the mapped tool
    prisma.userLessonProgress.findMany({
      where: { userId, completed: true },
      select: { lesson: { select: { course: { select: { slug: true } } } } },
    }),
    prisma.course.findMany({
      select: {
        slug: true,
        title: true,
        lessons: { orderBy: { order: 'asc' }, take: 1, select: { slug: true } },
      },
    }),
  ]);

  // Courses with at least one completed lesson (quick-unlock qualifier)
  const quickUnlockedCourses = new Set(
    lessonProgressList.map((lp) => lp.lesson.course.slug)
  );
  const firstLessonByCourse = new Map(
    courses.map((c) => [c.slug, c.lessons[0]?.slug])
  );

  const isProUser = user?.plan === 'pro';
  const isAcademyUser = user?.signupSource === 'academy';
  const completedCourses = courseProgressList.map((p) => p.course.slug);
  const completedCount = completedCourses.length;
  const courseMap = new Map(courses.map((c) => [c.slug, c.title]));
  const mvpMode: MvpMode = 'full'; // overwritten by getFeatureAccess

  // Pro users get everything
  if (isProUser) {
    const allFeatures = [
      ...Object.values(COURSE_FEATURE_MAP).map((f) => f.feature),
      ...Object.keys(MILESTONE_FEATURES),
      ...PRO_ONLY_FEATURES,
      ...ALWAYS_AVAILABLE,
    ];
    return { result: { unlocked: allFeatures, locked: [], completedCourses, completedCount, isProUser, isAcademyUser, mvpMode }, courseTitles: courseMap };
  }

  // Direct signup users (non-academy) get everything unlocked too — they're the "normal" flow
  if (!isAcademyUser) {
    const allFeatures = [
      ...Object.values(COURSE_FEATURE_MAP).map((f) => f.feature),
      ...Object.keys(MILESTONE_FEATURES),
      ...ALWAYS_AVAILABLE,
    ];
    // Pro-only features are still locked for free direct users
    const locked: LockedFeatureInfo[] = PRO_ONLY_FEATURES.map((f) => ({
      feature: f,
      href: f === 'market-intelligence' ? '/market-intelligence' : '/templates',
      label: f === 'market-intelligence' ? 'Market Intel' : 'Templates',
      description: f === 'market-intelligence' ? 'Deep market analysis for your area' : 'Professional outreach templates',
      unlockMethod: 'pro' as const,
    }));
    return { result: { unlocked: allFeatures, locked, completedCourses, completedCount, isProUser, isAcademyUser, mvpMode }, courseTitles: courseMap };
  }

  // Academy users: progressive unlocking based on course completions
  const unlocked: string[] = [...ALWAYS_AVAILABLE];
  const locked: LockedFeatureInfo[] = [];

  // Course-based unlocks.
  // Education cross-sell loop: completing the full course OR just ONE lesson of the
  // mapped course unlocks the tool. The single-lesson path keeps the unlock cheap so
  // clinicians step into the Academy at the moment of need instead of hitting a wall.
  for (const [courseSlug, featureInfo] of Object.entries(COURSE_FEATURE_MAP)) {
    if (completedCourses.includes(courseSlug) || quickUnlockedCourses.has(courseSlug)) {
      unlocked.push(featureInfo.feature);
    } else {
      locked.push({
        feature: featureInfo.feature,
        href: featureInfo.href,
        label: featureInfo.label,
        description: featureInfo.description,
        unlockMethod: 'course',
        courseSlug,
        courseTitle: courseMap.get(courseSlug) ?? courseSlug,
        firstLessonSlug: firstLessonByCourse.get(courseSlug),
        quickUnlock: true,
      });
    }
  }

  // Milestone-based unlocks (Daily Moves requires 2 courses)
  for (const [feature, info] of Object.entries(MILESTONE_FEATURES)) {
    if (completedCount >= info.coursesRequired) {
      unlocked.push(feature);
    } else {
      locked.push({
        feature,
        href: info.href,
        label: info.label,
        description: info.description,
        unlockMethod: 'milestone',
        coursesRequired: info.coursesRequired,
      });
    }
  }

  // Pro-only features
  for (const f of PRO_ONLY_FEATURES) {
    locked.push({
      feature: f,
      href: f === 'market-intelligence' ? '/market-intelligence' : '/templates',
      label: f === 'market-intelligence' ? 'Market Intel' : 'Templates',
      description: f === 'market-intelligence' ? 'Deep market analysis for your area' : 'Professional outreach templates',
      unlockMethod: 'pro',
    });
  }

  return { result: { unlocked, locked, completedCourses, completedCount, isProUser, isAcademyUser, mvpMode }, courseTitles: courseMap };
}

// Map a dashboard route to its feature key
/**
 * True when an href points at a tool that is parked as "Coming soon". Used by recommenders (Next Best Action, Growth OS,
 * dashboard milestones) so they never nudge people toward a locked tool.
 * Pass `mode` from getMvpMode(); in full mode only ALWAYS_COMING_SOON is filtered.
 */
export function isComingSoonHref(href: string | null | undefined, mode: MvpMode): boolean {
  if (!href) return false;
  const path = href.split(/[?#]/)[0];
  const feature = routeToFeature(path);
  return !!feature && comingSoonIn(feature, mode);
}

export function routeToFeature(pathname: string): string | null {
  const routeMap: Record<string, string> = {
    '/dashboard': 'dashboard',
    '/workspace': 'dashboard',
    '/agents': 'dashboard',
    '/needs-ok': 'dashboard',
    '/referrals': 'referrals',
    '/reviews': 'reviews',
    '/psych-today': 'psych-today',
    '/community-groups': 'community-groups',
    '/market-intelligence': 'market-intelligence',
    '/bio-generator': 'bio-generator',
    '/templates': 'templates',
    '/website-builder': 'website-builder',
    '/my-website': 'website-builder',
    '/analytics': 'analytics',
    '/learning': 'learning',
    '/growth-guide': 'growth-guide',
    '/settings': 'settings',
    '/social-content': 'social-content',
    '/content': 'social-content',
    '/content-calendar': 'content-calendar',
    '/follow-up-sequences': 'follow-up-sequences',
    '/card-orders': 'referrals',
    '/get-found-on-google': 'google-visibility',
    '/growth-advisor': 'growth-advisor',
    '/lead-attribution': 'lead-attribution',
  };
  return routeMap[pathname] ?? null;
}
