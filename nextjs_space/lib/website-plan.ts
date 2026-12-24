/**
 * Website product tiers.
 *
 * Free  → "Basic site": a one-page practice website with the core sections,
 *          all specialty templates, manual editing, and the small
 *          "Made with NP Sprout" line in the footer.
 * Starter → "Full site": everything in Basic plus dedicated service pages
 *          (their own URLs, indexable), "Write with AI" conversational editing,
 *          photo uploads (hero + provider photo), and the ability to remove
 *          the footer line.
 * Pro   → same website as Starter (Pro adds referral/outreach volume, not website
 *          features).
 *
 * This is the single source of truth used by the API routes (hard gate) and the
 * builder UI (locked states + upgrade nudges). Pricing/limits for referrals live
 * in app/api/subscription/route.ts.
 */

export type WebsitePlan = 'free' | 'starter' | 'pro';

export type WebsiteFeature =
  | 'service-pages'   // dedicated service pages with their own URLs
  | 'ai-editing'      // "Write with AI" conversational editor
  | 'photo-uploads'   // hero image + provider photo uploads
  | 'remove-badge'
  | 'premium-templates'   // hide the "Made with NP Sprout" footer line
  | 'embedded-booking';   // in-page scheduling calendar embed (keeps visitors on the site)

const STARTER_FEATURES: WebsiteFeature[] = [
  'service-pages',
  'ai-editing',
  'photo-uploads',
  'remove-badge',
  'premium-templates',
  'embedded-booking',
];

export function normalizeWebsitePlan(plan: unknown): WebsitePlan {
  return plan === 'pro' || plan === 'starter' ? plan : 'free';
}

export function websitePlanAllows(plan: unknown, feature: WebsiteFeature): boolean {
  // Feature access is shared; costly actions enforce their own usage allowance.
  return STARTER_FEATURES.includes(feature);
}

/** Standard 403 payload returned by website APIs when a Free user hits a Starter feature. */
export function upgradeRequired(feature: WebsiteFeature) {
  return {
    error: UPGRADE_MESSAGES[feature],
    upgrade: 'pro' as const,
    feature,
  };
}

export const UPGRADE_MESSAGES: Record<WebsiteFeature, string> = {
  'premium-templates': 'Premium templates are included with Expanded on Starter and Pro. Your current design remains available.',
  'service-pages': 'Dedicated service pages are part of the Starter website. Upgrade to add pages with their own URLs.',
  'ai-editing': 'Write with AI is part of the Starter website. You can still edit every field by hand on the Basic site.',
  'photo-uploads': 'Photo uploads are part of the Starter website.',
  'remove-badge': 'Removing the footer line is part of the Starter website.',
  'embedded-booking': 'The embedded booking calendar is part of the Starter website. On the Basic site, booking uses a button that links to your scheduler.',
};

/** Plain-language summary used on pricing/marketing surfaces. Keep in sync with the gates above. */
export const WEBSITE_TIER_SUMMARY = {
  free: {
    label: 'Essential website',
    items: [
      'One-page practice website, live today',
      'Core sections: about, services, insurance, FAQ, booking, contact',
      'Booking button that links out to your scheduler',
      'Six psychiatry-specific templates',
      'Edit every line yourself',
      'Your provider photo',
    ],
  },
  starter: {
    label: 'Expanded website',
    items: [
      'Embedded booking calendar — patients book without leaving your site',
      'Dedicated service pages with their own URLs',
      'Write with AI: describe a change, it edits the copy',
      'Premium templates and custom hero images',
      'No "Made with" footer line',
    ],
  },
} as const;
