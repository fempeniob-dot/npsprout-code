// Where a task leads, in one place. Safe for the browser: no server imports.
// The Reviews page is coming soon, so a review task says what to do on Google itself and its
// button opens Sprout's chat with a request typed in. The member reads it and sends it.

export const REVIEW_BUTTON = 'Ask Sprout to help';
const REVIEW_CATEGORY = 'Reviews & Reputation';

/** Opens Sprout's chat with the text in the box. components/ai-team/agents-panel.tsx never sends it by itself. */
export const sproutChatHref = (request: string) => `/agents?agent=sage&ask=${encodeURIComponent(request)}`;

/** proxy.ts sends team accounts away from every member page, so they have no agent chat. */
export const canOpenAgentChat = (role: string | null | undefined) => role !== 'fulfillment' && role !== 'fulfillment_disabled';

export type ReviewTask = { title: string; text: string; why: string; ask: string };

export const REVIEW_TASKS: Record<'review_request' | 'review_respond' | 'review_signature', ReviewTask> = {
  review_request: {
    title: 'Ask your patients for a Google review',
    text: 'Copy the review link from your Business Profile on Google and share it with your patients. Ask every patient the same way, and offer nothing in return.',
    why: 'People who look for care often read reviews on Google.',
    ask: 'Please walk me through asking for Google reviews. I want to ask every patient the same way and offer nothing in return.',
  },
  review_respond: {
    title: 'Reply to a review on Google',
    text: 'Open your Business Profile on Google and write a short, polite reply to a review. Never say or suggest that the person is your patient.',
    why: 'People who look for care often read your replies too.',
    ask: 'Please explain how to reply to a Google review without saying or suggesting that the person is a patient. I will write the reply myself.',
  },
  review_signature: {
    title: 'Add your Google review link to your email signature',
    text: 'Copy the review link from your Business Profile on Google and paste it into your email signature. Use the same neutral line for everyone, such as "Leave a review on Google".',
    why: 'Everyone you write to then sees the same invitation.',
    ask: 'Please walk me through adding my Google review link to my email signature, with one neutral line that is the same for everyone.',
  },
};

/** The review tasks that count for the review step, once the member marked one as done. */
export const REVIEW_STEP_ACTIONS = ['review_request', 'review_respond'];
export const REVIEW_CHAT_HREF = sproutChatHref(REVIEW_TASKS.review_request.ask);

/** The review task behind a daily task, or null. An admin's own review task keeps its text and gets the general request. */
export function reviewTaskFor(task: { actionType?: string | null; category?: string | null; title?: string | null; description?: string | null; whyItAppears?: string | null }): ReviewTask | null {
  const known = REVIEW_TASKS[task.actionType as keyof typeof REVIEW_TASKS];
  if (known) return known;
  if (task.category !== REVIEW_CATEGORY) return null;
  return { title: task.title || REVIEW_TASKS.review_request.title, text: task.description || REVIEW_TASKS.review_request.text, why: task.whyItAppears || REVIEW_TASKS.review_request.why, ask: REVIEW_TASKS.review_request.ask };
}

const pathOf = (href: string) => href.split(/[?#]/)[0];
export const isReviewsHref = (href: string | null | undefined) => !!href && /^\/reviews(\/|$)/.test(pathOf(href));

/** An address saved before the change, as it should open today. Every other address comes back exactly as it was. */
export function currentHref(href: string): string {
  if (isReviewsHref(href)) return REVIEW_CHAT_HREF;
  if (/^\/website-builder(\/|$)/.test(pathOf(href))) return /[?&]view=domain\b/.test(href) ? '/my-website/settings' : '/my-website';
  return href;
}

export const isReviewLink = (href: string | null | undefined) => isReviewsHref(href) || href === REVIEW_CHAT_HREF;

/** The page of a saved help article. An article about reviews opens the page with the review task: support staff paste this address into their answers. */
export const articlePath = (path: string | null) => (path && isReviewsHref(path) ? '/get-found-on-google' : path && currentHref(path));

/** A saved lesson's button. A member who has no agent chat yet gets no button to it. */
export function currentTool(tool: { toolSpotlight: string | null; toolName: string | null }, chat: boolean): { toolSpotlight: string | null; toolName: string | null } {
  const saved = tool.toolSpotlight, now = saved ? currentHref(saved) : saved;
  if (!chat && isReviewLink(saved)) return { toolSpotlight: null, toolName: null };
  if (now === saved) return { toolSpotlight: saved, toolName: tool.toolName };
  return { toolSpotlight: now, toolName: isReviewsHref(saved) ? 'Sprout' : 'My Website' };
}

export const REVIEW_NUDGE = {
  title: 'Ask for reviews on Google',
  message: REVIEW_TASKS.review_request.text,
  ctaLabel: REVIEW_BUTTON,
  ctaUrl: REVIEW_CHAT_HREF,
};

/** A saved nudge as the member should read it today. Nothing saved changes. */
export function currentNudge<T extends { triggerRule: string; title: string; message: string; ctaLabel: string | null; ctaUrl: string | null }>(nudge: T, chat: boolean): T {
  if (nudge.triggerRule === 'unused_feature_reviews' || isReviewsHref(nudge.ctaUrl)) {
    return { ...nudge, ...REVIEW_NUDGE, ...(chat ? {} : { ctaLabel: null, ctaUrl: null }) };
  }
  return nudge.ctaUrl ? { ...nudge, ctaUrl: currentHref(nudge.ctaUrl) } : nudge;
}

// Where “Do now” sends the member. Keyed first by the move’s actionType, with a
// category fallback so admin-created moves still route somewhere sensible.
const ACTION_ROUTES: Record<string, string> = {
  referral_research: '/referrals',
  intro_email: '/follow-up-sequences',
  follow_up: '/follow-up-sequences',
  drop_by: '/referrals',
  lunch_invite: '/referrals',
  pt_zip_rotate: '/psych-today',
  pt_refresh: '/psych-today',
  group_post: '/community-groups',
  join_group: '/community-groups',
  gbp_update: '/get-found-on-google',
  keyword_update: '/get-found-on-google',
  bio_update: '/bio-generator',
  thank_you_note: '/card-orders',
  linkedin_engage: '/social-content',
  awareness_post: '/social-content',
  blog_post: '/content',
  site_speed: '/my-website',
  nap_check: '/listings',
};
const CATEGORY_ROUTES: Record<string, string> = {
  'Referral Building': '/referrals',
  'Networking & Relationship': '/referrals',
  'Community Engagement': '/community-groups',
  'Content & Visibility': '/content',
  'Bio & Profile Updates': '/bio-generator',
  'Website & Digital Presence': '/my-website',
};
/** Null for a review task of a member without the agents' chat: they do it on Google and mark it as done. */
export const taskHref = (task: { actionType: string; category: string; review?: { href: string | null } }): string | null =>
  task.review ? task.review.href : ACTION_ROUTES[task.actionType] || CATEGORY_ROUTES[task.category] || '/dashboard';

/** Reminders whose id starts with this are setup steps. All others are tasks a member can mark as done. */
export const STEP_ID = 'step:';
export const canMarkDone = (reminderId: string) => !reminderId.startsWith(STEP_ID);
