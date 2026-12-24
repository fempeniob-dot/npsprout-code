import { prisma } from '@/lib/db';

/**
 * Homepage variation + split test.
 *
 * Three homepages exist:
 *  - 'original'          → components/landing-page.tsx (A1: the pre-Sept-2026 marketing page, untouched)
 *  - 'original-enhanced' → components/landing-page-a2.tsx (A2: A1's copy and sections in the editorial design)
 *  - 'ownership'         → components/landing-page-v2.tsx (B: simplified variation)
 *
 * Which one anonymous visitors see is controlled by the AdminConfig key
 * `landing_variant_mode` (Admin → Config → Homepage): a variant id or 'split'.
 * In 'split' mode visitors are assigned 50/50 between A1 and B and the choice is pinned in a cookie.
 * `/?v=<variant>` always previews a specific variant.
 */

export type LandingVariant = 'original' | 'original-enhanced' | 'ownership' | 'redesign';
export const LANDING_VARIANTS: LandingVariant[] = ['redesign', 'original', 'original-enhanced', 'ownership'];
export type LandingMode = LandingVariant | 'split';

export const LANDING_MODE_KEY = 'landing_variant_mode';
export const LANDING_COOKIE = 'landing_variant';
/** Set by the on-page variation switch; pins a previewer to one variation regardless of mode. */
export const LANDING_PREVIEW_COOKIE = 'landing_preview';

export const LANDING_VARIANT_LABELS: Record<LandingVariant, string> = {
  redesign: 'Default · Redesign',
  original: 'A1 · Original',
  'original-enhanced': 'A2 · Original, redesigned',
  ownership: 'B · Simplified',
};
/** Compact labels for tight spaces (the floating switch on phones). */
export const LANDING_VARIANT_SHORT_LABELS: Record<LandingVariant, string> = {
  redesign: 'New',
  original: 'A1',
  'original-enhanced': 'A2',
  ownership: 'B',
};
export const DEFAULT_LANDING_MODE: LandingMode = 'redesign';

export function isLandingVariant(v: unknown): v is LandingVariant {
  return typeof v === 'string' && (LANDING_VARIANTS as string[]).includes(v);
}

export function isLandingMode(v: unknown): v is LandingMode {
  return isLandingVariant(v) || v === 'split';
}

export async function getLandingMode(): Promise<LandingMode> {
  try {
    const row = await prisma.adminConfig.findUnique({ where: { key: LANDING_MODE_KEY } });
    if (!row) {
      await prisma.adminConfig.create({
        data: {
          key: LANDING_MODE_KEY,
          value: DEFAULT_LANDING_MODE,
          category: 'landing',
          label: 'Homepage shown to visitors: ownership | original | original-enhanced | split',
        },
      });
      return DEFAULT_LANDING_MODE;
    }
    return isLandingMode(row.value) ? row.value : DEFAULT_LANDING_MODE;
  } catch (error) {
    console.error('[landing-variant] mode lookup failed, using default:', error);
    return DEFAULT_LANDING_MODE;
  }
}

export function resolveLandingVariant(opts: {
  mode: LandingMode;
  override?: string | null;
  cookie?: string | null;
  preview?: string | null;
}): { variant: LandingVariant; pin: boolean } {
  const { mode, override, cookie, preview } = opts;
  if (isLandingVariant(override)) {
    // Explicit preview. Pin it only while split-testing so the visitor stays consistent.
    return { variant: override, pin: mode === 'split' };
  }
  if (isLandingVariant(preview)) {
    // The on-page switch was used: keep showing what the previewer picked.
    return { variant: preview, pin: false };
  }
  if (mode !== 'split') return { variant: mode, pin: false };
  if (isLandingVariant(cookie)) return { variant: cookie, pin: false };
  return { variant: Math.random() < 0.5 ? 'original' : 'ownership', pin: true };
}
