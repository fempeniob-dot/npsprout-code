/**
 * Postcard campaign configuration shared by the Postcard Studio UI and the mail API.
 *
 * NOTE: This is the bulk MailCampaign (postcard) system — separate from the Card Creator
 * (CardOrder / handwritten greeting cards). Do not merge the two.
 *
 * Pricing follows the industry norm for direct-mail tools: pay per piece, no plan gate.
 * Pieces are paid with the existing card-credit balance (User.cardCredits).
 *
 * Two tiers:
 *  - smart   → Thanks.io postcard. Printed in a realistic handwriting-style font. Cheaper.
 *  - premium → Handwrite.io note card. Written with a REAL pen by a handwriting robot, mailed in an envelope.
 */

export type MailTier = 'smart' | 'premium';

export interface MailTierOption {
  id: MailTier;
  label: string;
  tagline: string;
  description: string;
  provider: 'thanksio' | 'handwriteio';
  providerName: string;
  /** Piece type stored on MailCampaign.type */
  pieceType: 'postcard' | 'notecard';
  /** Friendly noun for UI copy ("postcard" / "note card"). */
  noun: string;
  /** Credits per piece — smart uses the per-size price instead. */
  credits: number;
  maxChars: number;
  /** Provider cost estimate (USD) — informational only. */
  providerCost: number;
  envKey: string;
}

export const MAIL_TIERS: MailTierOption[] = [
  {
    id: 'smart',
    label: 'Smart Postcard',
    tagline: 'Printed handwriting style',
    description: 'A full-color postcard with your note printed in a realistic handwriting font. Great value for reaching many offices.',
    provider: 'thanksio',
    providerName: 'Thanks.io',
    pieceType: 'postcard',
    noun: 'postcard',
    credits: 1,
    maxChars: 350,
    providerCost: 1.18,
    envKey: 'THANKSIO_API_KEY',
  },
  {
    id: 'premium',
    label: 'Premium Note Card',
    tagline: 'Real pen & ink',
    description: 'A folded note card written with a real pen by a handwriting robot, then mailed in a hand-addressed envelope. The most personal option.',
    provider: 'handwriteio',
    providerName: 'Handwrite.io',
    pieceType: 'notecard',
    noun: 'note card',
    credits: 1,
    maxChars: 500,
    providerCost: 1.24,
    envKey: 'HANDWRITE_API_KEY',
  },
];

export function mailTier(id: string | null | undefined): MailTierOption {
  return MAIL_TIERS.find((t) => t.id === id) ?? MAIL_TIERS[0];
}

/** Resolve the tier a saved MailCampaign row belongs to (by provider). */
export function tierForProvider(provider: string | null | undefined): MailTierOption {
  return MAIL_TIERS.find((t) => t.provider === provider) ?? MAIL_TIERS[0];
}

/**
 * Handwrite.io stationery (card fronts). Real ids from GET /v1/stationery (checked Sept 25, 2026).
 * The full live list is fetched when a key is present; these three are listed first and used as fallbacks.
 */
export const HANDWRITE_STATIONERY = [
  { id: '5ee796dedb3dce23d4c19edf', name: 'Plain White', description: 'Clean, timeless — lets your words stand out.', accent: '#f4f1ea' },
  { id: '5dc30239bc08d20016f1ec27', name: 'Classic Hello', description: 'A friendly hello — great for introducing your practice.', accent: '#f7f292' },
  { id: '5dc3025bbc08d20016f1ec28', name: 'Calm Thank You', description: 'A soft blue thank-you — ideal after a referral.', accent: '#a5d4e6' },
];

/** Handwrite.io handwriting styles (fallback names; the live list is fetched when a key is present). */
export const HANDWRITE_HANDWRITING = [
  { id: 'default', name: 'Provider default', sample: 'Looking forward to working together.' },
];

export const NOTECARD_SIZE_ID = 'notecard';

export type PostcardSize = '4x6' | '6x9';

export interface PostcardSizeOption {
  id: PostcardSize;
  label: string;
  description: string;
  credits: number;
  /** Max recommended handwritten characters for the message side. */
  maxChars: number;
  /** Provider cost estimate (USD, pay-as-you-go tier) — shown to admins only. */
  providerCost: number;
}

export const POSTCARD_SIZES: PostcardSizeOption[] = [
  {
    id: '4x6',
    label: 'Standard 4×6',
    description: 'Classic postcard. Best for a short, warm hello.',
    credits: 1,
    maxChars: 350,
    providerCost: 1.18,
  },
  {
    id: '6x9',
    label: 'Large 6×9',
    description: 'Stands out in the mail pile. Room for a fuller note.',
    credits: 2,
    maxChars: 600,
    providerCost: 1.65,
  },
];

export function postcardSize(id: string | null | undefined): PostcardSizeOption {
  return POSTCARD_SIZES.find((s) => s.id === id) ?? POSTCARD_SIZES[0];
}

/** Human label for a saved piece size (postcard sizes or the premium note card). */
export function pieceSizeLabel(size: string | null | undefined, provider?: string | null): string {
  if (size === NOTECARD_SIZE_ID || provider === 'handwriteio') return 'Premium note card';
  return postcardSize(size).label;
}

export interface PostcardDesign {
  id: string;
  name: string;
  description: string;
  /** Relative path under /public. Print file is exactly 1875×1275 (Thanks.io requirement). */
  image: string;
  thumb: string;
  accent: string;
}

export const POSTCARD_DESIGNS: PostcardDesign[] = [
  {
    id: 'calm-botanical',
    name: 'Calm Botanical',
    description: 'Soft eucalyptus watercolor on warm cream.',
    image: '/postcards/calm-botanical.jpg',
    thumb: '/postcards/calm-botanical-thumb.jpg',
    accent: '#7a9a7e',
  },
  {
    id: 'morning-light',
    name: 'Morning Light',
    description: 'Misty sunrise over a quiet lake.',
    image: '/postcards/morning-light.jpg',
    thumb: '/postcards/morning-light-thumb.jpg',
    accent: '#a48fd1',
  },
  {
    id: 'modern-minimal',
    name: 'Modern Minimal',
    description: 'Clean lavender and plum geometry.',
    image: '/postcards/modern-minimal.jpg',
    thumb: '/postcards/modern-minimal-thumb.jpg',
    accent: '#6f5fb5',
  },
  {
    id: 'warm-welcome',
    name: 'Warm Welcome',
    description: 'A bright, inviting office corner.',
    image: '/postcards/warm-welcome.jpg',
    thumb: '/postcards/warm-welcome-thumb.jpg',
    accent: '#c99a6b',
  },
  {
    id: 'gentle-waves',
    name: 'Gentle Waves',
    description: 'Flowing teal, sand and coral.',
    image: '/postcards/gentle-waves.jpg',
    thumb: '/postcards/gentle-waves-thumb.jpg',
    accent: '#3f9e9a',
  },
];

export function postcardDesign(id: string | null | undefined): PostcardDesign | undefined {
  return POSTCARD_DESIGNS.find((d) => d.id === id);
}

/** Thanks.io handwriting styles (numeric provider ids) with friendly names. */
export const POSTCARD_HANDWRITING = [
  { id: 4, name: 'Warm & Personal', sample: 'Looking forward to working together.' },
  { id: 12, name: 'Neat & Clear', sample: 'Looking forward to working together.' },
  { id: 7, name: 'Confident Script', sample: 'Looking forward to working together.' },
  { id: 2, name: 'Natural Flow', sample: 'Looking forward to working together.' },
];

export const POSTCARD_TEMPLATE_TYPES = [
  { id: 'introduction', name: 'Introduce my practice', hint: 'A first hello to a provider who could refer patients.' },
  { id: 'followup', name: 'Follow up', hint: 'A friendly nudge after an earlier email, call or visit.' },
  { id: 'thankyou', name: 'Thank you for a referral', hint: 'Gratitude that keeps the relationship warm.' },
] as const;

export type PostcardTemplateType = (typeof POSTCARD_TEMPLATE_TYPES)[number]['id'];

export const MAIL_STATUS_LABELS: Record<string, { label: string; tone: 'muted' | 'info' | 'success' | 'warn' }> = {
  reserved: { label: 'Pending · credits reserved', tone: 'info' },
  review_required: { label: 'Awaiting confirmation · do not resend', tone: 'warn' },
  draft: { label: 'Saved draft', tone: 'muted' },
  test: { label: 'Test send', tone: 'muted' },
  submitted: { label: 'Printing', tone: 'info' },
  processing: { label: 'Being written', tone: 'info' },
  written: { label: 'Written, ready to mail', tone: 'info' },
  mailed: { label: 'In the mail', tone: 'info' },
  complete: { label: 'In the mail', tone: 'success' },
  delivered: { label: 'Delivered', tone: 'success' },
  problem: { label: 'Needs attention', tone: 'warn' },
  cancelled: { label: 'Cancelled', tone: 'muted' },
  failed: { label: 'Needs attention', tone: 'warn' },
};

/** Split a single "name" field into first/last for providers that require both. */
export function splitName(full: string): { firstName: string; lastName: string } {
  const CREDENTIALS = /^(md|do|np|pa|pa-c|phd|psyd|dnp|fnp|pmhnp|rn|lcsw|lpc|lmft|aprn|crnp|cnm|dds|dmd|od|dpm|dc)$/i;
  const parts = (full || '')
    .replace(/,/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter((p) => p && !CREDENTIALS.test(p.replace(/\./g, '')));
  if (parts.length <= 1) return { firstName: parts[0] || 'Referral', lastName: 'Partner' };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}

/** A referral contact has everything the mail provider needs to address a piece. */
export function hasMailingAddress(c: {
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
}): boolean {
  return Boolean(c.address?.trim() && c.city?.trim() && c.state?.trim() && /^\d{5}(-\d{4})?$/.test((c.zipCode || '').trim()));
}
