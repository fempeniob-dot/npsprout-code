/**
 * Smart Nudge Rule Engine — Configurable, flexible rules.
 * Rules reference abstract event categories and feature slugs so they
 * automatically adapt when courses/features/flows change.
 */

import { REVIEW_NUDGE } from '@/lib/task-links';

export interface NudgeRule {
  id: string;
  nudgeType: 'activation' | 'engagement' | 'retention' | 'learning' | 'feature_discovery';
  title: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
  priority: number; // 1=highest
  channel: 'in_app' | 'email' | 'both';
  /** Cooldown in hours — don't fire again within this window */
  cooldownHours: number;
  /** TTL in hours — nudge expires after this */
  ttlHours: number;
  /** Maximum times this rule can fire per user (0 = unlimited) */
  maxPerUser: number;
  /** Evaluation function name — maps to evaluator in nudge-evaluator.ts */
  evaluator: string;
  /** Whether the rule is currently enabled */
  enabled: boolean;
}

/**
 * Nudge rules are defined here so they're easy to edit, add, or remove.
 * The evaluator field maps to functions in the nudge evaluation engine.
 * URLs use generic paths — if a feature moves, just update the ctaUrl here.
 */
export const NUDGE_RULES: NudgeRule[] = [
  // ── Activation (First 7 days) ──
  {
    id: 'no_bio_3d',
    nudgeType: 'activation',
    title: 'Create Your Professional Bio',
    message: "Your bio is the foundation of your online presence. Users who create a bio in their first week are 2.3× more likely to stay active.",
    ctaLabel: 'Generate Bio Now',
    ctaUrl: '/bio-generator',
    priority: 1,
    channel: 'in_app',
    cooldownHours: 72,
    ttlHours: 168,
    maxPerUser: 2,
    evaluator: 'no_core_action_since_signup',
    enabled: true,
  },
  {
    id: 'no_referral_5d',
    nudgeType: 'activation',
    title: 'Start Building Your Referral Network',
    message: 'Adding your first referral contact takes 30 seconds and unlocks the AI follow-up coach.',
    ctaLabel: 'Add First Contact',
    ctaUrl: '/referrals',
    priority: 2,
    channel: 'in_app',
    cooldownHours: 120,
    ttlHours: 336,
    maxPerUser: 2,
    evaluator: 'no_referral_contacts',
    enabled: true,
  },
  {
    id: 'onboarding_incomplete_2d',
    nudgeType: 'activation',
    title: 'Finish Your Practice Setup',
    message: 'Complete your practice profile to unlock personalized recommendations and AI-powered content.',
    ctaLabel: 'Complete Setup',
    ctaUrl: '/onboarding',
    priority: 1,
    channel: 'in_app',
    cooldownHours: 48,
    ttlHours: 168,
    maxPerUser: 3,
    evaluator: 'onboarding_incomplete',
    enabled: true,
  },

  // ── Engagement ──
  {
    id: 'streak_at_risk',
    nudgeType: 'engagement',
    title: 'Keep Your Streak Alive! 🔥',
    message: "You haven't completed a daily move today. Just one action keeps your streak going.",
    ctaLabel: 'See Today\'s Moves',
    ctaUrl: '/dashboard',
    priority: 2,
    channel: 'in_app',
    cooldownHours: 20,
    ttlHours: 24,
    maxPerUser: 0, // unlimited — daily reminder
    evaluator: 'streak_at_risk',
    enabled: true,
  },
  {
    id: 'inactive_3d',
    nudgeType: 'retention',
    title: 'We Miss You!',
    message: 'Your practice growth doesn\'t take a break. Even 5 minutes today can make a difference.',
    ctaLabel: 'Quick Win',
    ctaUrl: '/learning',
    priority: 3,
    channel: 'in_app',
    cooldownHours: 72,
    ttlHours: 168,
    maxPerUser: 0,
    evaluator: 'inactive_days',
    enabled: true,
  },
  {
    id: 'health_score_declining',
    nudgeType: 'retention',
    title: 'Your Engagement Score Dropped',
    message: 'Your health score has decreased. Let\'s get back on track with a quick action.',
    ctaLabel: 'Boost Your Score',
    ctaUrl: '/dashboard',
    priority: 2,
    channel: 'in_app',
    cooldownHours: 168,
    ttlHours: 336,
    maxPerUser: 0,
    evaluator: 'health_score_declining',
    enabled: true,
  },

  // ── Feature Discovery ──
  {
    id: 'unused_feature_cards',
    nudgeType: 'feature_discovery',
    title: 'Try Handwritten Cards',
    message: 'Handwritten cards have a 99% open rate. Send one to a referral partner and stand out.',
    ctaLabel: 'Create a Card',
    ctaUrl: '/tools/card-creator',
    priority: 4,
    channel: 'in_app',
    cooldownHours: 336,
    ttlHours: 720,
    maxPerUser: 2,
    evaluator: 'never_used_feature',
    enabled: true,
  },
  {
    id: 'unused_feature_social',
    nudgeType: 'feature_discovery',
    title: 'Create Social Media Content',
    message: 'Generate a week of social posts in under a minute with our AI content studio.',
    ctaLabel: 'Generate Posts',
    ctaUrl: '/social-content',
    priority: 5,
    channel: 'in_app',
    cooldownHours: 336,
    ttlHours: 720,
    maxPerUser: 2,
    evaluator: 'never_used_feature',
    enabled: true,
  },
  {
    id: 'unused_feature_reviews',
    nudgeType: 'feature_discovery',
    ...REVIEW_NUDGE,
    priority: 4,
    channel: 'in_app',
    cooldownHours: 336,
    ttlHours: 720,
    maxPerUser: 2,
    evaluator: 'never_used_feature',
    enabled: true,
  },

  // ── Learning ──
  {
    id: 'no_course_started',
    nudgeType: 'learning',
    title: 'Start Your First Course',
    message: 'The Growth Academy has bite-sized lessons designed for busy clinicians. Start with a 5-minute lesson.',
    ctaLabel: 'Browse Courses',
    ctaUrl: '/learning',
    priority: 3,
    channel: 'in_app',
    cooldownHours: 168,
    ttlHours: 336,
    maxPerUser: 3,
    evaluator: 'no_courses_started',
    enabled: true,
  },
  {
    id: 'course_stalled',
    nudgeType: 'learning',
    title: 'Continue Where You Left Off',
    message: 'You have an unfinished course. Pick up right where you stopped — it only takes a few minutes.',
    ctaLabel: 'Resume Learning',
    ctaUrl: '/learning',
    priority: 3,
    channel: 'in_app',
    cooldownHours: 168,
    ttlHours: 336,
    maxPerUser: 0,
    evaluator: 'course_stalled',
    enabled: true,
  },

  // ── Post-Unlock / Course Completion Contextual ──
  {
    id: 'course_completed_try_tool',
    nudgeType: 'activation',
    title: 'You Just Unlocked a New Tool! 🎉',
    message: 'You completed a course — now try the tool it unlocked. It takes under 60 seconds to get your first result.',
    ctaLabel: 'Try It Now',
    ctaUrl: '/dashboard',
    priority: 1,
    channel: 'in_app',
    cooldownHours: 4,
    ttlHours: 72,
    maxPerUser: 10,
    evaluator: 'course_just_completed',
    enabled: true,
  },
  {
    id: 'milestone_proximity',
    nudgeType: 'engagement',
    title: 'Almost There! 🏆',
    message: 'You\'re one action away from your next milestone. Complete it now to level up your transformation score.',
    ctaLabel: 'See What\'s Next',
    ctaUrl: '/dashboard',
    priority: 2,
    channel: 'in_app',
    cooldownHours: 48,
    ttlHours: 168,
    maxPerUser: 0,
    evaluator: 'near_milestone',
    enabled: true,
  },
  {
    id: 'feature_inactivity_14d',
    nudgeType: 'engagement',
    title: 'Your Referral Pipeline Needs Attention',
    message: 'You haven\'t checked your referral contacts in 2 weeks. Practices that nurture contacts monthly see 3× more referrals.',
    ctaLabel: 'Check Pipeline',
    ctaUrl: '/referrals',
    priority: 3,
    channel: 'in_app',
    cooldownHours: 336,
    ttlHours: 720,
    maxPerUser: 0,
    evaluator: 'feature_inactive_14d',
    enabled: true,
  },
  {
    id: 'gbp_post_stale_14d',
    nudgeType: 'engagement',
    title: 'Time for a New GBP Post 📝',
    message: 'Your last Google Business post was over 2 weeks ago. Weekly posts increase profile views by up to 70%.',
    ctaLabel: 'Create Post',
    ctaUrl: '/social-content',
    priority: 3,
    channel: 'in_app',
    cooldownHours: 336,
    ttlHours: 720,
    maxPerUser: 0,
    evaluator: 'content_stale_14d',
    enabled: true,
  },

  // ── Psychology Today Proactive Automation ──
  {
    id: 'pt_freshness_aging',
    nudgeType: 'engagement',
    title: 'Your PT Profile Is Getting Stale 📋',
    message: 'It\'s been over 25 days since your last Psychology Today refresh. PT rewards recently-updated profiles with better placement. A seasonal refresh is ready for you.',
    ctaLabel: 'Refresh Now',
    ctaUrl: '/psych-today?tab=profile-refresh',
    priority: 2,
    channel: 'in_app',
    cooldownHours: 168, // 7 days
    ttlHours: 336, // 14 days
    maxPerUser: 0, // recurring
    evaluator: 'pt_freshness_aging',
    enabled: true,
  },
  {
    id: 'pt_freshness_stale',
    nudgeType: 'retention',
    title: '⚠️ PT Profile Urgently Needs Attention',
    message: 'Your Psychology Today profile hasn\'t been updated in over 55 days. You\'re likely losing ranking. Refresh takes under 5 minutes — we\'ve pre-written seasonal copy for you.',
    ctaLabel: 'Fix It Now',
    ctaUrl: '/psych-today?tab=profile-refresh',
    priority: 1,
    channel: 'both',
    cooldownHours: 168,
    ttlHours: 336,
    maxPerUser: 0,
    evaluator: 'pt_freshness_stale',
    enabled: true,
  },
  {
    id: 'pt_seasonal_refresh',
    nudgeType: 'engagement',
    title: 'Your Monthly PT Refresh Is Ready ✨',
    message: 'A new seasonal bio angle is available for this month. We\'ve pre-generated copy you can review and paste into Psychology Today in under 5 minutes.',
    ctaLabel: 'View Seasonal Draft',
    ctaUrl: '/psych-today?tab=profile-refresh',
    priority: 3,
    channel: 'in_app',
    cooldownHours: 672, // 28 days
    ttlHours: 672,
    maxPerUser: 0,
    evaluator: 'pt_seasonal_available',
    enabled: true,
  },
  {
    id: 'pt_zip_rotation_due',
    nudgeType: 'engagement',
    title: 'Time to Rotate Your PT ZIP Codes 📍',
    message: 'It\'s been 2+ weeks since your last ZIP rotation. Rotating exposes your profile to new neighborhoods and triggers a freshness boost.',
    ctaLabel: 'Rotate ZIPs',
    ctaUrl: '/psych-today?tab=zip-rotation',
    priority: 3,
    channel: 'in_app',
    cooldownHours: 336, // 14 days
    ttlHours: 336,
    maxPerUser: 0,
    evaluator: 'pt_zip_rotation_due',
    enabled: true,
  },
  {
    id: 'pt_course_done_no_tool',
    nudgeType: 'activation',
    title: 'You Learned PT Strategy — Now Apply It! 🎯',
    message: 'You completed the Psychology Today course but haven\'t used the PT Optimizer yet. Your first profile build takes under 5 minutes.',
    ctaLabel: 'Build Your Profile',
    ctaUrl: '/psych-today?tab=profile-builder',
    priority: 1,
    channel: 'in_app',
    cooldownHours: 168,
    ttlHours: 336,
    maxPerUser: 3,
    evaluator: 'pt_course_complete_tool_unused',
    enabled: true,
  },
];

/** Map feature discovery rule IDs to the feature slugs they check */
export const FEATURE_RULE_MAP: Record<string, string[]> = {
  'unused_feature_cards': ['card-creator', '/tools/card-creator'],
  'unused_feature_social': ['social-content', '/social-content'],
  'unused_feature_reviews': ['reviews', '/reviews'],
};
