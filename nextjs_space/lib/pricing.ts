/** Public catalog: Free and Pro. Legacy Starter IDs remain valid for existing subscriptions. */
import { PLAN_LIMITS } from '@/lib/plan-limits';
export type PlanId = 'free' | 'starter' | 'pro';
export interface PricingPlan {
  id: PlanId; name: string; tagline: string; blurb: string; publicPrice: number;
  memberPrice: number; period: string; featured?: boolean; badge?: string;
  cta: string; note: string; items: string[];
}
export const PRICING_HEADLINE = 'Start free. Experience the tools. Grow with Pro.';
export const PRICING_SUBHEAD = 'The same available member tools, with different usage allowances. Build your website, discover referral partners, and try outreach on Free. Pro gives you more capacity and managed services. Setup steps and release availability still apply.';
export const MEMBER_TOGGLE_LABEL = "I'm an NP Collaborator client";
export const MEMBER_NOTE = 'Pro is $199/month. Eligible NP Collaborator clients receive the $99/month member rate after verification; the toggle does not change your checkout price.';
export const DIRECTORY_FEE_NOTE = 'Third-party directory fees and domain registration are separate. No directory subscription is included in your software credits.';
export function includedLeadAllowance(plan: 'free' | 'pro'): string {
  const count = PLAN_LIMITS[plan].enrichmentsPerDay;
  return `${count} lead enrichment${count === 1 ? '' : 's'} per day included at no extra charge`;
}
export const PRICING_PLANS: PricingPlan[] = [
  { id: 'free', name: 'Free', tagline: 'Explore the full toolkit', blurb: 'Real tools and small allowances. No credit card required.', publicPrice: 0, memberPrice: 0, period: 'forever', cta: 'Start free', note: 'Welcome mail credit does not renew. Daily and monthly allowances reset in UTC.', items: [
    'Website publishing, premium templates, service pages and manual editing',
    '5 website AI build, suggestion or edit credits per calendar month',
    '1 welcome handwritten-mail credit — one standard real-pen note card, once per account',
    'Optional prepaid handwritten-mail packages at $3.72 per credit*',
    '10 Pro-format branded email sends per calendar month',
    includedLeadAllowance('free'),
    `${PLAN_LIMITS.free.contacts} saved contacts and ${PLAN_LIMITS.free.dailySearches} discovery searches per day`,
    `${PLAN_LIMITS.free.introDraftsPerMonth} AI outreach drafts and ${PLAN_LIMITS.free.imageGenerationsPerMonth} AI website image per month`,
    'Templates, follow-ups, listing tools and learning access, subject to setup and release availability',
  ] },
  { id: 'pro', name: 'Pro', tagline: 'More room to grow', blurb: 'The same toolkit with higher allowances and ongoing specialist services.', publicPrice: 199, memberPrice: 99, period: 'per month', featured: true, badge: 'MORE CAPACITY', cta: 'Choose Pro', note: 'Cancel anytime. Existing Pro prices and allowances are unchanged.', items: [
    'Everything available on Free, with higher usage limits',
    'Unlimited saved contacts, discovery searches and AI outreach drafts',
    'Unlimited website AI edits and AI website image generations',
    '25 outreach emails per day, including Pro-format branded email',
    includedLeadAllowance('pro'),
    `${PLAN_LIMITS.pro.activeSequenceEnrollments} active sequence enrollments`,
    '25 included handwritten-mail credits per calendar quarter; no rollover',
    'Optional prepaid handwritten-mail packages at $3.72 per credit*',
    'Managed directory setup, quarterly referral sourcing and monthly optimization',
  ] },
];
export interface PlanTableRow { label: string; free: string; pro: string; }
export interface PlanTable { title: string; rows: PlanTableRow[]; }
export const PRICING_TABLES: PlanTable[] = [
  { title: 'Same tools. Different capacity.', rows: [
    { label: 'Website publishing, premium templates and service pages', free: 'Included', pro: 'Included' },
    { label: 'Manual editing, photo uploads and embedded booking', free: 'Included', pro: 'Included' },
    { label: 'Custom domain connection (registration separate)', free: 'Included', pro: 'Included' },
    { label: 'Referral templates, inbox and follow-up tools', free: 'Included', pro: 'Included' },
    { label: 'Directory and market tools', free: 'Available member tools', pro: 'Available member tools' },
    { label: 'Setup and coming-soon restrictions', free: 'Still apply', pro: 'Release restrictions still apply' },
  ] },
  { title: 'Credits and usage explained', rows: [
    { label: 'Handwritten mail', free: '1 welcome credit, once', pro: '25 credits / calendar quarter; no rollover' },
    { label: 'Extra handwritten mail*', free: '$3.72 / credit in prepaid packages', pro: '$3.72 / credit in prepaid packages' },
    { label: 'Pro-format branded email', free: '10 sends / month', pro: 'Within 25-email daily limit' },
    { label: 'Total outreach emails', free: '10 / day', pro: '25 / day' },
    { label: 'Included lead enrichment (no extra charge)', free: `${PLAN_LIMITS.free.enrichmentsPerDay} contact / day`, pro: `${PLAN_LIMITS.pro.enrichmentsPerDay} contacts / day` },
    { label: 'Saved contacts', free: String(PLAN_LIMITS.free.contacts), pro: 'Unlimited' },
    { label: 'Discovery searches', free: `${PLAN_LIMITS.free.dailySearches} / day`, pro: 'Unlimited' },
    { label: 'AI outreach drafts', free: `${PLAN_LIMITS.free.introDraftsPerMonth} / month`, pro: 'Unlimited' },
    { label: 'Website AI builds and edits', free: '5 / month', pro: 'Unlimited' },
    { label: 'AI website images', free: `${PLAN_LIMITS.free.imageGenerationsPerMonth} / month`, pro: 'Unlimited' },
    { label: 'Active sequence enrollments', free: String(PLAN_LIMITS.free.activeSequenceEnrollments), pro: '100' },
    { label: 'Custom sequences', free: String(PLAN_LIMITS.free.customSequences), pro: 'Unlimited' },
  ] },
  { title: 'Managed services', rows: [
    { label: 'Directory setup performed by our team', free: 'Existing free-directory assistance', pro: 'Full managed directory service' },
    { label: 'Quarterly hand-picked referral sources', free: 'Self-serve discovery', pro: '25, refreshed quarterly' },
    { label: 'Ongoing specialist and monthly optimization', free: 'Self-serve tools', pro: 'Included' },
  ] },
];
export interface ComingSoonFeature { key: 'content-studio' | 'reputation' | 'one-click-seo'; title: string; line: string; }
export const COMING_SOON_NOTE = 'In development. Which plans include each one will be confirmed at release.';
export const COMING_SOON_FEATURES: ComingSoonFeature[] = [
  { key: 'content-studio', title: 'Content Studio', line: 'A weekly batch of posts and articles written for you. Nothing goes public until you approve it.' },
  { key: 'reputation', title: 'Reputation Management', line: 'Ask happy patients for reviews and keep an eye on what people say about your practice online.' },
  { key: 'one-click-seo', title: 'One-Click SEO', line: 'Tune your website and listings for Google search in a single click.' },
];
export const OWNERSHIP_POINTS = [
  'Keep access to your saved work when an allowance runs out.',
  'Review and confirm outreach before sending or spending mail credits.',
  'Credits are separate allowances, not an interchangeable cash wallet.',
  'No guaranteed patients, referrals or verified email addresses.',
];
export interface PricingFaq { q: string; a: string; }
export const PRICING_FAQ: PricingFaq[] = [
  { q: 'What is the difference between Free and Pro?', a: 'Free opens the available member toolkit with small usage allowances. Pro provides higher capacity and managed services. Admin-only and unreleased tools are not included, and setup prerequisites still apply.' },
  { q: 'What does the welcome mail credit cover?', a: 'One standard real-pen note card and its standard US mailing, once per account. It does not renew. Mailing requires a valid address, provider availability and your explicit approval. Existing purchased balances are preserved.' },
  { q: 'What does per diem mean for handwritten mail?', a: 'Per diem means optional prepaid pay-as-you-go packages, not a daily subscription. Buy 5, 10, 25, 50 or 100 mail credits. Each credit covers one standard handwritten introduction and standard US mailing. Purchased credits never expire. Pro’s included 25 credits reset each calendar quarter in UTC without rollover; the Free welcome credit is once per account.' },
  { q: 'When do my credits reset?', a: 'The 10 branded email sends reset on the first day of each calendar month at 00:00 UTC. Daily lead enrichment and search allowances reset at 00:00 UTC. Unused periodic allowances do not roll over; the welcome mail credit does not reset.' },
  { q: 'What counts as a branded email credit?', a: 'One recipient send using the Pro-format branded design uses one credit, including scheduled and sequence sends. Editing and previews do not. The daily email cap also applies. At the limit, choose plain email or wait for renewal; we never silently change your format.' },
  { q: 'How many lead enrichments are included?', a: `Free includes ${PLAN_LIMITS.free.enrichmentsPerDay} per day; Pro includes ${PLAN_LIMITS.pro.enrichmentsPerDay} per day at no extra charge. One enrichment searches available sources for a contact’s details, not a guaranteed new or qualified lead. Manual, bulk and automatic searches share the daily allowance, which resets at 00:00 UTC without rollover. Queued contacts wait for the next allowance. Evidence and confidence are shown where available; results can be incomplete. Mail credits are separate and cannot buy extra lead enrichments.` },
  { q: 'What happens when I run out?', a: 'Your saved work stays accessible. Wait for the applicable reset, use non-metered manual tools, or upgrade to Pro. Buy an optional prepaid mail package at $3.72 USD per credit. Purchased mail credits never expire; included credits are used first.' },
  { q: 'What happens to existing paid subscriptions?', a: 'Legacy subscriptions and balances are not automatically migrated or cancelled. Free and Pro are the plans offered to new members. Contact the team to discuss an existing plan.' },
  { q: 'Is there an NP Collaborator client rate?', a: 'Eligible clients receive the existing $99/month Pro rate after verification. The public Pro price remains $199/month. Confirm the actual price on checkout before paying.' },
];
export function planPriceLabel(id: PlanId, opts?: { member?: boolean }): string {
  if (id === 'starter') return opts?.member ? '$49/mo (legacy)' : '$99/mo (legacy)';
  const plan = PRICING_PLANS.find(p => p.id === id);
  return !plan || !plan.publicPrice ? '$0' : `$${opts?.member ? plan.memberPrice : plan.publicPrice}/mo`;
}
