// Website design proposer — produces a DESIGN-ONLY patch for the Website Builder.
//
// Used by both the first-time guided wizard and the "Rebuild your website" flow.
// It never touches the practice's content (hero/about/services copy, contact,
// testimonials, booking). It only proposes a fresh LOOK: a starting template plus
// "slight changes" — a different font pairing, small layout adjustments per section,
// and a color accent. Everything it returns uses values the public renderer
// already understands, so a proposal can never break a site.

import { GALLERY_TEMPLATES, getGalleryTemplate, type GalleryTemplate } from '@/lib/website-template-gallery';

// ---- Valid value sets (must match the public renderer) --------------------
const HERO_VARIANTS = ['centered', 'split', 'left'] as const;
const ABOUT_VARIANTS = ['photo-left', 'stacked', 'text-only'] as const;
const SERVICES_VARIANTS = ['cards', 'list', 'compact'] as const;

// Font pairings that are safe for every plan vs. the premium editorial set.
const CORE_FONTS = ['system-clean', 'editorial-trust', 'modern-sans', 'warm-humanist', 'calm-rounded'];
const PREMIUM_FONTS = ['hanken-soft', 'schibsted-pro', 'young-hearth', 'newsreader-editorial', 'bricolage-ember', 'onest-clean'];

// Design personality kits the renderer knows (unknown ids fall back to neutral).
const CORE_KITS = ['warm-organic', 'clean-tech', 'serene-spa', 'executive-slate', 'editorial', 'playful-bold'];

// ---- Easy-language style vibes (what a non-marketer picks from) ------------
export interface DesignVibe {
  id: string;
  label: string;
  emoji: string;
  blurb: string;
  /** Accent colors that feel right for this vibe. */
  accents: string[];
  /** Font pairings that match the mood (ids from website-theme-presets). */
  fonts: string[];
  /** Gallery filter tags / themes to bias template choice toward. */
  tags: string[];
}

export const DESIGN_VIBES: DesignVibe[] = [
  {
    id: 'calm',
    label: 'Calm & soothing',
    emoji: '\uD83C\uDF3F',
    blurb: 'Soft, gentle, easy on the eyes',
    accents: ['#0D7490', '#047857', '#0f766e', '#334155'],
    fonts: ['warm-humanist', 'calm-rounded', 'system-clean'],
    tags: ['anxiety-depression', 'recovery', 'adults'],
  },
  {
    id: 'warm',
    label: 'Warm & friendly',
    emoji: '\uD83E\uDD1D',
    blurb: 'Approachable and welcoming',
    accents: ['#B45309', '#c2410c', '#9a3412', '#624c3c'],
    fonts: ['warm-humanist', 'calm-rounded', 'editorial-trust'],
    tags: ['child-youth', 'adults', 'recovery'],
  },
  {
    id: 'modern',
    label: 'Modern & clean',
    emoji: '\u2728',
    blurb: 'Fresh, simple, up to date',
    accents: ['#4254e4', '#0D7490', '#6B46C1', '#243d56'],
    fonts: ['modern-sans', 'system-clean', 'onest-clean'],
    tags: ['telehealth', 'adults'],
  },
  {
    id: 'bold',
    label: 'Bold & confident',
    emoji: '\uD83D\uDD25',
    blurb: 'Strong colors, stands out',
    accents: ['#6B46C1', '#4254e4', '#b91c1c', '#9a3412'],
    fonts: ['modern-sans', 'bricolage-ember', 'editorial-trust'],
    tags: ['adults', 'trauma'],
  },
  {
    id: 'classic',
    label: 'Classic & trusted',
    emoji: '\uD83C\uDFDB\uFE0F',
    blurb: 'Timeless and professional',
    accents: ['#074469', '#334155', '#243d56', '#1e3a5f'],
    fonts: ['editorial-trust', 'newsreader-editorial', 'system-clean'],
    tags: ['adults', 'anxiety-depression'],
  },
];

export function getDesignVibe(id?: string | null): DesignVibe | undefined {
  return DESIGN_VIBES.find(v => v.id === id);
}

export interface ProposedDesign {
  templateId: string;
  templateName: string;
  vibeId?: string;
  patch: {
    theme: string;
    tone: string;
    primaryColor: string;
    fontPairing: string;
    designStyle: string;
    sectionVariants: Record<string, string>;
    heroImageUrl?: string;
  };
  /** Short, friendly notes describing the tweaks we made. */
  notes: string[];
}

const FONT_LABELS: Record<string, string> = {
  'system-clean': 'Clean & Simple',
  'editorial-trust': 'Editorial Trust',
  'modern-sans': 'Modern Sans',
  'warm-humanist': 'Warm & Human',
  'calm-rounded': 'Calm & Rounded',
  'hanken-soft': 'Soft Grotesk',
  'schibsted-pro': 'Precise Grotesk',
  'young-hearth': 'Hearth Serif',
  'newsreader-editorial': 'Folio Editorial',
  'bricolage-ember': 'Ember Display',
  'onest-clean': 'Tidewater Sans',
};

const HERO_LABELS: Record<string, string> = { centered: 'centered', split: 'side-by-side', left: 'left-aligned' };
const ABOUT_LABELS: Record<string, string> = { 'photo-left': 'photo beside text', stacked: 'stacked', 'text-only': 'text only' };
const SERVICES_LABELS: Record<string, string> = { cards: 'cards', list: 'list', compact: 'compact' };

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function chance(p: number): boolean {
  return Math.random() < p;
}
function isHex(v?: string): boolean {
  return !!v && /^#[0-9a-fA-F]{6}$/.test(v.trim());
}

export interface ProposeOptions {
  vibe?: string;
  baseColor?: string;
  canPremium?: boolean;
  /** Avoid re-proposing the same template on a re-roll. */
  excludeTemplateId?: string;
}

/**
 * Builds a design-only proposal: a random eligible template with slight changes
 * to its font, section layouts and color accent. Deterministic value sets keep
 * it safe for the renderer; the randomness is purely cosmetic.
 */
export function proposeDesign(opts: ProposeOptions = {}): ProposedDesign {
  const { vibe, baseColor, canPremium = false, excludeTemplateId } = opts;
  const vibeDef = getDesignVibe(vibe);

  // 1) Eligible pool (respect plan), then bias toward the chosen vibe's tags.
  let pool = GALLERY_TEMPLATES.filter(t => canPremium || !t.premium);
  if (!pool.length) pool = [...GALLERY_TEMPLATES];
  if (vibeDef) {
    const matched = pool.filter(t =>
      t.filterTags?.some(tag => vibeDef.tags.includes(tag)) || vibeDef.tags.includes(t.theme),
    );
    if (matched.length) pool = matched;
  }
  // Avoid repeating the previous proposal when we can.
  let choices = pool;
  if (excludeTemplateId && pool.length > 1) {
    const trimmed = pool.filter(t => t.id !== excludeTemplateId);
    if (trimmed.length) choices = trimmed;
  }
  const base: GalleryTemplate = pick(choices);

  const notes: string[] = [`Starting look: ${base.name}`];

  // 2) Font pairing — keep the template's or swap for a mood-matched one.
  const fontPool = canPremium ? [...CORE_FONTS, ...PREMIUM_FONTS] : CORE_FONTS;
  const vibeFonts = (vibeDef?.fonts || []).filter(f => fontPool.includes(f));
  let fontPairing = base.fontPairing;
  if (vibeFonts.length && chance(0.7)) {
    fontPairing = pick(vibeFonts);
  } else if (chance(0.5)) {
    fontPairing = pick(fontPool);
  }
  if (!fontPool.includes(fontPairing)) fontPairing = fontPool[0];
  if (fontPairing !== base.fontPairing) {
    notes.push(`New font: ${FONT_LABELS[fontPairing] || fontPairing}`);
  }

  // 3) Section layouts — small adjustments per section.
  const sectionVariants: Record<string, string> = { ...base.sectionVariants };
  const layoutNotes: string[] = [];
  if (chance(0.6)) {
    const next = pick(HERO_VARIANTS.filter(v => v !== sectionVariants.hero));
    sectionVariants.hero = next;
    layoutNotes.push(`hero ${HERO_LABELS[next]}`);
  }
  if (chance(0.5)) {
    const next = pick(ABOUT_VARIANTS.filter(v => v !== sectionVariants.about));
    sectionVariants.about = next;
    layoutNotes.push(`about ${ABOUT_LABELS[next]}`);
  }
  if (chance(0.5)) {
    const next = pick(SERVICES_VARIANTS.filter(v => v !== sectionVariants.services));
    sectionVariants.services = next;
    layoutNotes.push(`services as ${SERVICES_LABELS[next]}`);
  }
  if (layoutNotes.length) notes.push(`Layout tweaks: ${layoutNotes.join(', ')}`);

  // 4) Color accent — your chosen color, else a vibe accent, else the template's.
  let primaryColor = base.primaryColor;
  if (isHex(baseColor)) {
    primaryColor = baseColor!.trim();
    notes.push('Using your chosen color');
  } else if (vibeDef && chance(0.8)) {
    primaryColor = pick(vibeDef.accents);
    notes.push('Fresh color accent');
  } else if (chance(0.5)) {
    primaryColor = pick([...vibeDef?.accents || [], base.accentColor, base.primaryColor].filter(Boolean) as string[]);
    notes.push('Fresh color accent');
  }

  // 5) Design personality kit — usually keep the template's, occasionally swap.
  let designStyle = base.designStyle;
  if (chance(0.3)) {
    designStyle = pick(CORE_KITS.filter(k => k !== designStyle));
  }

  return {
    templateId: base.id,
    templateName: base.name,
    vibeId: vibeDef?.id,
    patch: {
      theme: base.theme,
      tone: base.tone,
      primaryColor,
      fontPairing,
      designStyle,
      sectionVariants,
      heroImageUrl: base.demo.heroImageUrl,
    },
    notes,
  };
}

/** Builds a design-only patch from an explicit template (manual selection). */
export function designPatchFromTemplate(templateId: string): ProposedDesign['patch'] | null {
  const t = getGalleryTemplate(templateId);
  if (!t) return null;
  return {
    theme: t.theme,
    tone: t.tone,
    primaryColor: t.primaryColor,
    fontPairing: t.fontPairing,
    designStyle: t.designStyle,
    sectionVariants: t.sectionVariants,
    heroImageUrl: t.demo.heroImageUrl,
  };
}
