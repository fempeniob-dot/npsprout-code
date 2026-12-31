import type { StartFacts } from '@/lib/website-start/facts';

/**
 * Curated design ideas and CSS recipes (7 gradients + 7 patterns) for Webster's plan call.
 * Every recipe uses the website's color tokens (`--wash`, `--tint`, `--surface`, `--primary`, `--accent`)
 * and passes `cleanPageCss` (including safe SVG data-URLs for `waves` and `grain`).
 */
export type Recipe = { kind: 'gradient' | 'pattern'; good: string; css: string };

export const RECIPES: Record<string, Recipe> = {
  horizon: {
    kind: 'gradient',
    good: 'calm sky-to-water light across hero or closing bands',
    css: '.rc-horizon{background:linear-gradient(180deg,var(--background) 0%,var(--wash) 58%,var(--tint) 100%)}',
  },
  mesh: {
    kind: 'gradient',
    good: 'soft overlapping pools of color behind sparse text',
    css: '.rc-mesh{background:radial-gradient(60% 60% at 15% 20%,var(--tint) 0%,transparent 70%),radial-gradient(50% 50% at 85% 30%,var(--wash) 0%,transparent 70%),var(--surface)}',
  },
  spotlight: {
    kind: 'gradient',
    good: 'gentle halo drawing focus behind a headline or portrait',
    css: '.rc-spotlight{background:radial-gradient(circle at 50% 25%,var(--tint) 0%,var(--surface) 55%,var(--background) 100%)}',
  },
  bands: {
    kind: 'gradient',
    good: 'crisp layered color bands without harsh borders',
    css: '.rc-bands{background:linear-gradient(180deg,var(--background) 0%,var(--background) 38%,var(--surface) 38%,var(--surface) 72%,var(--wash) 72%,var(--wash) 100%)}',
  },
  sweep: {
    kind: 'gradient',
    good: 'subtle diagonal morning light across wide banners',
    css: '.rc-sweep{background:linear-gradient(135deg,var(--surface) 0%,var(--wash) 52%,var(--tint) 100%)}',
  },
  'gradient-edge': {
    kind: 'gradient',
    good: 'quiet surface fading cleanly into the next section',
    css: '.rc-gradient-edge{background:linear-gradient(180deg,var(--tint) 0%,var(--surface) 45%,var(--background) 100%)}',
  },
  'living-gradient': {
    kind: 'gradient',
    good: 'slow breathing light drift (triggers pause button automatically)',
    css: '@keyframes rc-drift{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}.rc-living-gradient{background:linear-gradient(120deg,var(--surface),var(--wash),var(--tint));background-size:180% 180%;animation:rc-drift 18s ease-in-out infinite}',
  },
  dots: {
    kind: 'pattern',
    good: 'fine editorial dot texture behind cards or callouts',
    css: '.rc-dots{background-color:var(--surface);background-image:radial-gradient(var(--tint) 1.5px,transparent 1.5px);background-size:20px 20px}',
  },
  grid: {
    kind: 'pattern',
    good: 'architectural hairline grid for structured telehealth or ADHD pages',
    css: '.rc-grid{background-color:var(--background);background-image:linear-gradient(to right,var(--tint) 1px,transparent 1px),linear-gradient(to bottom,var(--tint) 1px,transparent 1px);background-size:32px 32px}',
  },
  weave: {
    kind: 'pattern',
    good: 'soft diagonal linen weave for warm, tactile sections',
    css: '.rc-weave{background-color:var(--surface);background-image:repeating-linear-gradient(45deg,var(--wash) 0 1px,transparent 1px 14px),repeating-linear-gradient(-45deg,var(--wash) 0 1px,transparent 1px 14px)}',
  },
  rings: {
    kind: 'pattern',
    good: 'subtle concentric ripples for calm mental health openings',
    css: '.rc-rings{background-color:var(--surface);background-image:repeating-radial-gradient(circle at 80% 30%,transparent 0 28px,var(--tint) 28px 29px)}',
  },
  scallop: {
    kind: 'pattern',
    good: 'gentle repeating arcs along calm band transitions',
    css: '.rc-scallop{background-color:var(--wash);background-image:radial-gradient(circle at 50% 100%,var(--background) 18px,transparent 19px);background-size:48px 24px;background-repeat:repeat-x}',
  },
  waves: {
    kind: 'pattern',
    good: 'organic layered wave band built with a safe inline SVG pattern',
    css: '.rc-waves{background-color:var(--surface);background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 120 24\'%3E%3Cpath d=\'M0 12 Q30 0 60 12 T120 12 V24 H0 Z\' fill=\'%23dae5eb\'/%3E%3C/svg%3E");background-size:120px 24px;background-repeat:repeat-x;background-position:bottom}',
  },
  grain: {
    kind: 'pattern',
    good: 'subtle paper-grain overlay so flat surfaces feel warm and tactile',
    css: '.rc-grain{background-color:var(--surface);background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 60 60\'%3E%3Ccircle cx=\'8\' cy=\'14\' r=\'1\' fill=\'%2315222e\' fill-opacity=\'0.06\'/%3E%3Ccircle cx=\'36\' cy=\'22\' r=\'1\' fill=\'%2315222e\' fill-opacity=\'0.05\'/%3E%3Ccircle cx=\'50\' cy=\'48\' r=\'1\' fill=\'%2315222e\' fill-opacity=\'0.06\'/%3E%3C/svg%3E");background-size:60px 60px}',
  },
};

export type SiteIdea = {
  id: string;
  name: string;
  fits: string[];
  mood: string[];
  idea: string;
  layout: string;
  colors: string;
  letters: [heading: string, body: string];
  movement?: string;
  from: string;
};

export const SITE_IDEAS: SiteIdea[] = [
  { id: 'coastal-horizon', name: 'Coastal Horizon', fits: ['anxiety', 'telehealth', 'adults'], mood: ['calm', 'open', 'blue'], idea: 'Open water space with wide margins and a single wave horizon divider', layout: 'Asymmetric split hero, wide quiet statement band, 3-step horizontal flow, FAQ accordion', colors: 'Deep sea primary, slate ink, airy mist wash, muted coral action detail', letters: ['Fraunces', 'Inter'], movement: 'slow gentle fade', from: 'ui-ux-pro-max' },
  { id: 'quiet-ledger', name: 'Quiet Ledger', fits: ['private pay', 'adults', 'seniors'], mood: ['editorial', 'trustworthy', 'minimal'], idea: 'Printed journal feel with hairline rules, generous left alignment, and numbered notes', layout: 'Typography-first hero, two-column reading index, ruled service list, calm closing note', colors: 'Ink navy, warm ivory paper, soft sage rule lines, deep ink buttons', letters: ['Newsreader', 'Source Sans 3'], from: 'styles-editorial' },
  { id: 'botanical-grove', name: 'Botanical Grove', fits: ['family', 'holistic', 'wellness'], mood: ['warm', 'green', 'natural'], idea: 'Overlapping leaf silhouettes and organic rounded masks echoing grounded care', layout: 'Framed hero beside portrait, alternating soft surface bands, care pillar row, warm contact band', colors: 'Forest green primary, mossy secondary, soft linen surface, terracotta accent', letters: ['Lora', 'DM Sans'], from: 'ui-ux-pro-max' },
  { id: 'morning-window', name: 'Morning Window', fits: ['depression', 'sleep', 'perinatal'], mood: ['gentle', 'warm', 'hopeful'], idea: 'Gradual dawn transition from calm night slate into warm sunlit cream', layout: 'Full-width sunrise hero, quiet expectations strip, vertical story stack, rounded booking card', colors: 'Midnight plum-slate ink, dawn peach wash, soft cream surface, deep slate buttons', letters: ['Playfair Display', 'Plus Jakarta Sans'], movement: 'living sunrise gradient', from: 'taste-skill' },
  { id: 'clear-grid', name: 'Clear Grid', fits: ['adhd', 'telehealth', 'executives'], mood: ['modern', 'crisp', 'structured'], idea: 'Modular bento rhythm with crisp corners and zero clutter so visitors scan in seconds', layout: 'Compact headline hero, bento quick-facts grid, dark contrast middle band, short checklist', colors: 'Crisp charcoal, electric-free ocean blue, cool white grid, warm amber dot accent', letters: ['Bricolage Grotesque', 'Figtree'], from: 'ui-ux-pro-max' },
  { id: 'cut-paper', name: 'Cut Paper', fits: ['children', 'teens', 'family'], mood: ['friendly', 'playful', 'bright'], idea: 'Layered geometric paper shapes with clean edges and clear everyday words', layout: 'Shape-framed opening, playful stepped care path, parent FAQ block, bright closing CTA', colors: 'Teal primary, sunny ochre detail, crisp white background, soft sky tint', letters: ['Fredoka', 'Nunito Sans'], from: 'styles-organic' },
  { id: 'soft-stone', name: 'Soft Stone', fits: ['skin', 'hormones', 'wellness'], mood: ['calm', 'luxury', 'neutral'], idea: 'Tactile pebble geometry, low-contrast neutral layers, and whisper-quiet borders', layout: 'Centered editorial opening, stone-tinted feature triptych, single calm bio band, hairline footer', colors: 'Warm charcoal, soft sage stone, alabaster canvas, muted olive buttons', letters: ['Cormorant Garamond', 'Inter'], from: 'ui-ux-pro-max' },
  { id: 'architect-line', name: 'Architect Line', fits: ['telehealth', 'private pay', 'adults'], mood: ['minimal', 'sharp', 'confident'], idea: 'Fine horizontal drafting rules and generous negative space with zero decorative noise', layout: 'Oversized left-aligned H1, ruled two-column services, crisp credentials strip, direct CTA', colors: 'Off-black ink, crisp chalk white, cool grey hairline, single pine accent', letters: ['Space Grotesk', 'IBM Plex Sans'], from: 'styles-swiss' },
  { id: 'garden-postcards', name: 'Garden Postcards', fits: ['women', 'perinatal', 'family'], mood: ['warm', 'soft', 'inviting'], idea: 'Framed postcard vignettes with subtle grain texture and relaxed serif headings', layout: 'Two-frame opening, staggered service notes, personal letter bio, warm contact card', colors: 'Muted raspberry primary, cream paper, dusty rose wash, deep plum ink', letters: ['DM Serif Display', 'Work Sans'], from: 'impeccable' },
  { id: 'atlas-map', name: 'Atlas Map', fits: ['telehealth', 'multi-state', 'adults'], mood: ['clear', 'grounded', 'structured'], idea: 'Fine contour-line aesthetic highlighting license states and video visit simplicity', layout: 'Hero with state strip, service map-line list, visit expectations timeline, clean booking band', colors: 'Deep pine ink, pale sage wash, crisp white, warm ochre highlight', letters: ['Instrument Serif', 'Manrope'], from: 'taste-skill' },
  { id: 'sunlit-pantry', name: 'Sunlit Pantry', fits: ['primary care', 'weight', 'wellness'], mood: ['fresh', 'bright', 'active'], idea: 'Clean daylight palette with pill accents and balanced two-column reading comfort', layout: 'Bright daylight hero, quick overview pills, alternating detail bands, simple contact form', colors: 'Olive primary, crisp lemon tint, bright white canvas, warm orange CTA', letters: ['Plus Jakarta Sans', 'Inter'], from: 'ui-ux-pro-max' },
  { id: 'calm-monograph', name: 'Calm Monograph', fits: ['trauma', 'grief', 'adults'], mood: ['quiet', 'safe', 'serious'], idea: 'Wide calm margins, understated contrast, and steady unhurried pacing from top to bottom', layout: 'Quiet text hero, single-column manifesto, paced FAQ details, low-key contact ending', colors: 'Deep slate green, mist white, soft pebble surface, warm taupe detail', letters: ['Libre Baskerville', 'Source Sans 3'], from: 'styles-editorial' },
  { id: 'studio-index', name: 'Studio Index', fits: ['adhd', 'executives', 'coaching'], mood: ['bold', 'modern', 'fast'], idea: 'Numbered index table layout where every service sits one glance away', layout: 'Bold headline banner, numbered index rows, high-contrast approach band, minimal footer', colors: 'Carbon ink, warm white, cool ice tint, bold cobalt accent', letters: ['Syne', 'Inter'], from: 'projects-portfolio' },
  { id: 'evening-library', name: 'Evening Library', fits: ['sleep', 'depression', 'adults'], mood: ['cozy', 'calm', 'deep'], idea: 'Warm twilight reading band paired with sunlit cream pages for restful contrast', layout: 'Deep navy opening band, warm cream content sections, gentle process steps, calm contact footer', colors: 'Deep indigo-slate, soft parchment cream, muted gold line detail', letters: ['Merriweather', 'Open Sans'], from: 'ui-ux-pro-max' },
  { id: 'civic-clarity', name: 'Civic Clarity', fits: ['primary care', 'insurance', 'seniors'], mood: ['clear', 'accessible', 'trustworthy'], idea: 'Extra-legible proportions, high contrast buttons, and straightforward landmark navigation', layout: 'High-contrast opening, clear quick-facts strip, boxed service overview, accessible contact section', colors: 'Strong navy primary, pure white, soft sky tint, crisp black ink', letters: ['Atkinson Hyperlegible', 'Atkinson Hyperlegible'], from: 'ux-guidelines' },
  { id: 'linen-salon', name: 'Linen Salon', fits: ['women', 'hormones', 'wellness'], mood: ['soft', 'warm', 'elevated'], idea: 'Subtle woven linen backdrop with curved arch portrait framing and calm serif voice', layout: 'Arch-framed hero, balanced two-column philosophy, subtle tinted FAQ band, quiet footer', colors: 'Warm clay primary, oat linen surface, deep espresso ink, soft sand wash', letters: ['Spectral', 'Karla'], from: 'impeccable' },
  { id: 'harbor-signal', name: 'Harbor Signal', fits: ['urgent', 'addiction', 'adults'], mood: ['steady', 'direct', 'clear'], idea: 'Clear wayfinding visual hierarchy with immediate phone/booking visibility and calm honesty', layout: 'Direct hero with call action, simple how-it-works trio, transparent insurance/fees band, contact form', colors: 'Harbor blue-green, crisp white, fog grey surface, deep slate text', letters: ['Inter', 'Inter'], from: 'ui-ux-pro-max' },
  { id: 'terracotta-court', name: 'Terracotta Court', fits: ['family', 'couples', 'community'], mood: ['warm', 'welcoming', 'earthy'], idea: 'Sun-warmed plaster hues paired with clean rounded containers and friendly direct copy', layout: 'Split warm hero, neighborhood-feel story band, three rounded care blocks, inviting booking end', colors: 'Terracotta primary, warm sand surface, deep olive ink, cream background', letters: ['DM Serif Text', 'DM Sans'], from: 'styles-organic' },
  { id: 'paper-fold', name: 'Paper Fold', fits: ['teens', 'students', 'adhd'], mood: ['fresh', 'crisp', 'approachable'], idea: 'Offset layered cards with crisp 1px outlines echoing notebooks and clear thinking', layout: 'Clean left-aligned hero, offset card grid, quick answers accordion, bright final band', colors: 'Crisp indigo, soft mint wash, clean white paper, charcoal ink', letters: ['Outfit', 'Inter'], from: 'taste-skill' },
  { id: 'meadow-notes', name: 'Meadow Notes', fits: ['pediatrics', 'autism', 'family'], mood: ['gentle', 'calm', 'kind'], idea: 'Soft rounded spacing, gentle leaf-green accents, and reassuring predictable page rhythm', layout: 'Calm welcome hero, parent-friendly quick facts, predictable first-visit steps, clear FAQ', colors: 'Soft sage primary, buttercream tint, deep pine text, crisp white cards', letters: ['Quicksand', 'Nunito Sans'], from: 'ui-ux-pro-max' },
  { id: 'magazine-spread', name: 'Magazine Spread', fits: ['private pay', 'wellness', 'hormones'], mood: ['editorial', 'modern', 'refined'], idea: 'Magazine-style drop proportions, crisp column dividers, and breathing room around every quote', layout: 'Full-width masthead hero, magazine split features, quiet provider profile, minimal index footer', colors: 'Forest ink, warm newsprint, pale sage accent, charcoal body', letters: ['Fraunces', 'Plus Jakarta Sans'], from: 'styles-editorial' },
  { id: 'alpine-air', name: 'Alpine Air', fits: ['telehealth', 'stress', 'burnout'], mood: ['cool', 'crisp', 'spacious'], idea: 'High-altitude lightness with cool blue-grey tints and minimal straight-edge geometry', layout: 'Airy wide hero, thin-bordered service rows, focused dark respite band, direct contact ending', colors: 'Glacier slate, crisp white, icy blue tint, deep charcoal text', letters: ['Manrope', 'Inter'], from: 'ui-ux-pro-max' },
  { id: 'calm-canvas', name: 'Calm Canvas', fits: ['therapy', 'couples', 'adults'], mood: ['minimal', 'warm', 'quiet'], idea: 'Art-gallery restraint where empty space does the calming work around clear words', layout: 'Single focal hero, generous padded intro, soft photo-and-note pair, clean closing form', colors: 'Warm stone, soft bone white, muted cedar accent, deep umber ink', letters: ['Cormorant Garamond', 'DM Sans'], from: 'impeccable' },
  { id: 'weekday-rhythm', name: 'Weekday Rhythm', fits: ['primary care', 'telehealth', 'busy adults'], mood: ['practical', 'friendly', 'modern'], idea: 'Streamlined timeline layout answering time, cost, and next steps before the first scroll ends', layout: 'Action-ready hero, 3-item timeline strip, compact service cards, straightforward contact band', colors: 'Deep teal, soft cloud surface, crisp white, muted amber highlight', letters: ['Work Sans', 'Inter'], from: 'landing-patterns' },
];

const hashString = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

/** Picks five fitting ideas: member's words first, then practice facts, deterministic tie-break by websiteId. */
export function ideasFor(wishes: string, facts: StartFacts, websiteId: string): SiteIdea[] {
  const wishWords = new Set((wishes || '').toLowerCase().match(/[a-z]+/g) || []);
  const factWords = new Set([
    ...facts.services, ...facts.ages, ...facts.groups, ...(facts.video ? ['telehealth'] : []), ...(facts.office ? ['in-person'] : []),
  ].join(' ').toLowerCase().match(/[a-z]+/g) || []);
  const scored = SITE_IDEAS.map((idea, index) => {
    let score = 0;
    for (const word of idea.mood) if (wishWords.has(word)) score += 6;
    for (const word of idea.fits) {
      if (wishWords.has(word)) score += 5;
      if (factWords.has(word)) score += 2;
    }
    const tie = hashString(`${websiteId}:${idea.id}:${index}`) % 1000;
    return { idea, score, tie };
  });
  scored.sort((a, b) => b.score - a.score || a.tie - b.tie);
  return scored.slice(0, 5).map(item => item.idea);
}
