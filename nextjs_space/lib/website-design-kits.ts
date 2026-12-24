import { GLASS_DESIGNS } from './website-glass-designs';
import { PW150K_DESIGNS } from './website-pw150k-designs';

// Design Kits — the layer that makes each template look like an individually
// commissioned, professionally-designed site rather than the same layout in a
// different color. A kit controls DECORATIVE + TYPOGRAPHIC personality:
//   - hero backdrop treatment (editorial rule, organic blobs, tech mesh, etc.)
//   - an "eyebrow" kicker above headings (a hallmark of designer sites)
//   - button + card radii, card treatment, section-title alignment & accent rule
//
// The public renderer reads a kit purely for presentation. When a site has no
// designStyle set, getDesignKit falls back to a neutral kit that reproduces the
// original look exactly — so every previously-published site is untouched.

export type HeroDecoration =
  | 'rule'      // thin editorial rules framing centered copy
  | 'blobs'     // soft organic gradient blobs
  | 'mesh'      // crisp multi-stop gradient mesh (telehealth/tech)
  | 'shapes'    // playful floating rounded shapes
  | 'airy'      // minimal, lots of negative space, single soft wash
  | 'band'      // sophisticated solid band with fine grid
  | 'none';

export type CardStyle = 'accent-bar' | 'soft' | 'lift' | 'outline' | 'default';

export interface DesignKit {
  id: string;
  /** Show a small uppercase/kicker label above hero + section headings. */
  showEyebrow: boolean;
  /** Tailwind classes for the eyebrow label. */
  eyebrowClass: string;
  /** Hero backdrop personality. */
  heroDecoration: HeroDecoration;
  /** Button corner radius. */
  btnRadius: string;
  /** Card corner radius. */
  cardRadius: string;
  /** Card visual treatment. */
  cardStyle: CardStyle;
  /** Extra classes appended to section <h2> titles. */
  sectionTitleClass: string;
  /** Show a short accent line beneath section titles. */
  accentUnderline: boolean;
  /** Default alignment for section titles. */
  sectionTitleAlign: 'center' | 'left';
  /** Letter-spacing feel for the big hero headline. */
  heroTitleClass: string;
}

const NEUTRAL: DesignKit = {
  id: 'neutral',
  showEyebrow: false,
  eyebrowClass: 'text-xs font-semibold uppercase tracking-[0.18em]',
  heroDecoration: 'none',
  btnRadius: 'rounded-xl',
  cardRadius: 'rounded-xl',
  cardStyle: 'default',
  sectionTitleClass: '',
  accentUnderline: false,
  sectionTitleAlign: 'center',
  heroTitleClass: 'tracking-tight',
};

const KITS: Record<string, DesignKit> = {
  'premium-atelier': { ...NEUTRAL, id: 'premium-atelier', showEyebrow: true, heroDecoration: 'none', btnRadius: 'rounded-md', cardRadius: 'rounded-md', cardStyle: 'accent-bar', sectionTitleAlign: 'left', sectionTitleClass: 'font-medium tracking-tight', accentUnderline: true },
  'premium-evergreen': { ...NEUTRAL, id: 'premium-evergreen', showEyebrow: true, heroDecoration: 'none', btnRadius: 'rounded-lg', cardRadius: 'rounded-2xl', cardStyle: 'soft', sectionTitleAlign: 'center', sectionTitleClass: 'font-medium' },
  'premium-meridian': { ...NEUTRAL, id: 'premium-meridian', showEyebrow: true, heroDecoration: 'none', btnRadius: 'rounded-md', cardRadius: 'rounded-md', cardStyle: 'outline', sectionTitleAlign: 'left', sectionTitleClass: 'tracking-tight', accentUnderline: true },
  // Calm & Clinical — authoritative medical-journal editorial feel.
  editorial: {
    id: 'editorial',
    showEyebrow: true,
    eyebrowClass: 'text-[11px] font-semibold uppercase tracking-[0.28em]',
    heroDecoration: 'rule',
    btnRadius: 'rounded-lg',
    cardRadius: 'rounded-xl',
    cardStyle: 'accent-bar',
    sectionTitleClass: 'tracking-tight',
    accentUnderline: true,
    sectionTitleAlign: 'center',
    heroTitleClass: 'tracking-tight leading-[1.05]',
  },
  // Warm & Human — soft, organic, approachable.
  'warm-organic': {
    id: 'warm-organic',
    showEyebrow: true,
    eyebrowClass: 'text-xs font-semibold uppercase tracking-[0.2em]',
    heroDecoration: 'blobs',
    btnRadius: 'rounded-full',
    cardRadius: 'rounded-3xl',
    cardStyle: 'soft',
    sectionTitleClass: '',
    accentUnderline: false,
    sectionTitleAlign: 'center',
    heroTitleClass: 'tracking-tight',
  },
  // Modern Telehealth — crisp, contemporary, SaaS-grade.
  'clean-tech': {
    id: 'clean-tech',
    showEyebrow: true,
    eyebrowClass: 'inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] px-3 py-1 rounded-full',
    heroDecoration: 'mesh',
    btnRadius: 'rounded-xl',
    cardRadius: 'rounded-2xl',
    cardStyle: 'lift',
    sectionTitleClass: 'tracking-tight',
    accentUnderline: false,
    sectionTitleAlign: 'center',
    heroTitleClass: 'tracking-tight leading-[1.08]',
  },
  // Family & Youth — bright, friendly, playful.
  'playful-bold': {
    id: 'playful-bold',
    showEyebrow: true,
    eyebrowClass: 'text-xs font-bold uppercase tracking-[0.16em]',
    heroDecoration: 'shapes',
    btnRadius: 'rounded-full',
    cardRadius: 'rounded-3xl',
    cardStyle: 'soft',
    sectionTitleClass: 'font-bold',
    accentUnderline: false,
    sectionTitleAlign: 'center',
    heroTitleClass: 'tracking-tight',
  },
  // Recovery & Compassion — serene, airy, spa-like.
  'serene-spa': {
    id: 'serene-spa',
    showEyebrow: true,
    eyebrowClass: 'text-[11px] font-medium uppercase tracking-[0.32em]',
    heroDecoration: 'airy',
    btnRadius: 'rounded-full',
    cardRadius: 'rounded-2xl',
    cardStyle: 'outline',
    sectionTitleClass: 'font-semibold tracking-tight',
    accentUnderline: true,
    sectionTitleAlign: 'center',
    heroTitleClass: 'tracking-tight leading-[1.1]',
  },
  // Elevated Slate — sophisticated, executive, refined.
  'executive-slate': {
    id: 'executive-slate',
    showEyebrow: true,
    eyebrowClass: 'text-[11px] font-semibold uppercase tracking-[0.3em]',
    heroDecoration: 'band',
    btnRadius: 'rounded-lg',
    cardRadius: 'rounded-lg',
    cardStyle: 'outline',
    sectionTitleClass: 'tracking-tight',
    accentUnderline: true,
    sectionTitleAlign: 'left',
    heroTitleClass: 'tracking-tight leading-[1.05]',
  },
};

for (const design of GLASS_DESIGNS) {
  KITS[`premium-${design.id}`] = {
    ...NEUTRAL, id: `premium-${design.id}`, showEyebrow: true,
    heroDecoration: 'none', btnRadius: 'rounded-xl', cardRadius: 'rounded-2xl',
    cardStyle: 'lift', sectionTitleAlign: design.id === 'opaline' || design.id === 'lumen' ? 'center' : 'left',
    sectionTitleClass: 'font-medium tracking-tight', accentUnderline: design.id === 'harbor' || design.id === 'quartz',
  };
}

// Premium Web 150K editorial templates. Each gets an eyebrow kicker and a
// restrained, designer-grade treatment; the pw150k module.css carries the
// per-design personality so the kit here stays neutral + tasteful.
const PW150K_CARD_STYLE: Record<string, CardStyle> = {
  sagewood: 'soft', ledger: 'outline', hearth: 'soft',
  folio: 'accent-bar', ember: 'lift', tidewater: 'lift',
};
for (const design of PW150K_DESIGNS) {
  KITS[`premium-${design.id}`] = {
    ...NEUTRAL, id: `premium-${design.id}`, showEyebrow: true,
    heroDecoration: 'none',
    btnRadius: design.id === 'ledger' || design.id === 'folio' ? 'rounded-md' : 'rounded-xl',
    cardRadius: design.id === 'ledger' || design.id === 'folio' ? 'rounded-lg' : 'rounded-2xl',
    cardStyle: PW150K_CARD_STYLE[design.id] || 'soft',
    sectionTitleAlign: design.hero === 'masthead' || design.hero === 'typographic' ? 'center' : 'left',
    sectionTitleClass: 'font-medium tracking-tight',
    accentUnderline: design.id === 'ledger' || design.id === 'folio' || design.id === 'tidewater',
  };
}

export function getDesignKit(designStyle?: string | null): DesignKit {
  if (designStyle && KITS[designStyle]) return KITS[designStyle];
  return NEUTRAL;
}
