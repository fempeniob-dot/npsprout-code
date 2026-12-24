// Premium Web 150K — six editorial template designs generated from the
// premium-web-150k.md algorithm. Each design is a distinct "layout family":
// its own palette (never pure #fff/#000, one accent), its own type pairing,
// a signature hero move, and QUIET motion (transform/opacity/clip-path only,
// always with a prefers-reduced-motion fallback). The public renderer and the
// editable canvas dispatch to <Pw150kPracticeHero> and apply the .site class
// from pw150k-practice.module.css when the chosen design matches.

export interface Pw150kTokens {
  bg: string; surface: string; ink: string; ink2: string;
  accent: string; accentInk: string; dark: string; onDark: string;
}

export interface Pw150kDesign {
  id: string;
  name: string;
  tagline: string;
  palette: string;      // human-readable palette name
  tokens: Pw150kTokens;
  fontPairing: string;  // id in FONT_PAIRINGS
  hero: string;         // data-pw-hero layout key
  signature: string;    // short description of the signature move
  about: 'text-only' | 'stacked' | 'photo-left';
  services: 'cards' | 'list' | 'compact';
  title: string;
  subtitle: string;
  image: string;
}

export const PW150K_DESIGNS: Pw150kDesign[] = [
  {
    id: 'sagewood',
    name: 'Sagewood',
    tagline: 'Stone and sage. Room to settle.',
    palette: 'Stone & Sage',
    tokens: { bg: '#F4F6F0', surface: '#E8EDE5', ink: '#19221A', ink2: '#566158', accent: '#639374', accentInk: '#345D46', dark: '#18281E', onDark: '#F1F3ED' },
    fontPairing: 'hanken-soft',
    hero: 'expand',
    signature: 'Hero image expands into full bleed on entrance.',
    about: 'text-only',
    services: 'cards',
    title: 'A calmer way to begin your care.',
    subtitle: 'Get to know the practice, read how sessions work, and reach out when the time feels right.',
    image: 'https://cdn.abacus.ai/images/c0e2bfec-a2d3-49c7-9711-15b03facb30e.png',
  },
  {
    id: 'ledger',
    name: 'Ledger',
    tagline: 'Navy and brass. Clear and exact.',
    palette: 'Navy & Brass',
    tokens: { bg: '#F6F9FB', surface: '#EBEFF4', ink: '#0B1628', ink2: '#4C5666', accent: '#A97E2C', accentInk: '#162C55', dark: '#09152C', onDark: '#EFF2F6' },
    fontPairing: 'schibsted-pro',
    hero: 'ledger',
    signature: 'Hairline ledger rows draw in beside the headline.',
    about: 'stacked',
    services: 'list',
    title: 'Precise, steady psychiatric care.',
    subtitle: 'A clear picture of the practice and a simple path to your first conversation.',
    image: 'https://cdn.abacus.ai/images/ed5944a4-a2a3-436f-8834-384391ff38aa.png',
  },
  {
    id: 'hearth',
    name: 'Hearth',
    tagline: 'Forest and brass. Warm and grounded.',
    palette: 'Forest & Brass',
    tokens: { bg: '#F7EFE0', surface: '#EDE4D0', ink: '#101F13', ink2: '#4A5A4D', accent: '#C38C37', accentInk: '#1F4D32', dark: '#0E2517', onDark: '#F5EEE0' },
    fontPairing: 'young-hearth',
    hero: 'fullbleed',
    signature: 'Full-bleed photo with a scrim and a rising wordmark.',
    about: 'text-only',
    services: 'cards',
    title: 'Care that feels like a warm room.',
    subtitle: 'Learn how the practice works, what a first visit covers, and how to take the next step.',
    image: 'https://cdn.abacus.ai/images/3091dc5c-85a0-4289-b065-fac7a2322556.png',
  },
  {
    id: 'folio',
    name: 'Folio',
    tagline: 'Oxblood editorial. Confident and literary.',
    palette: 'Oxblood Editorial',
    tokens: { bg: '#F7F2F0', surface: '#EEE6E3', ink: '#161010', ink2: '#5B4F4F', accent: '#97242D', accentInk: '#831826', dark: '#250E0E', onDark: '#F2EDEB' },
    fontPairing: 'newsreader-editorial',
    hero: 'masthead',
    signature: 'Editorial masthead with an image chip set into the headline.',
    about: 'stacked',
    services: 'list',
    title: 'Thoughtful care, written in plain terms.',
    subtitle: 'An honest look at the practice and a clear way to start the conversation.',
    image: 'https://cdn.abacus.ai/images/12d2b2e4-f1cd-4245-9ee9-d0f4be2b8152.png',
  },
  {
    id: 'ember',
    name: 'Ember',
    tagline: 'Bone and ember. Quiet with a spark.',
    palette: 'Bone & Ember',
    tokens: { bg: '#F9F6F3', surface: '#F0ECE8', ink: '#1A1511', ink2: '#5A544F', accent: '#E56731', accentInk: '#9C3200', dark: '#130E0B', onDark: '#F1EEEA' },
    fontPairing: 'bricolage-ember',
    hero: 'typographic',
    signature: 'Giant typographic hero with a reveal of the opening line.',
    about: 'text-only',
    services: 'compact',
    title: 'Space to think. Support to move forward.',
    subtitle: 'Read how care works here and reach out whenever you feel ready.',
    image: 'https://cdn.abacus.ai/images/c382cbaa-9eee-46a8-8b6f-00004da094ea.png',
  },
  {
    id: 'tidewater',
    name: 'Tidewater',
    tagline: 'Graphite and teal. Modern and exact.',
    palette: 'Graphite & Teal',
    tokens: { bg: '#F9FAFC', surface: '#EEF0F4', ink: '#0D0F15', ink2: '#545861', accent: '#0E7C86', accentInk: '#0A5057', dark: '#0A0D14', onDark: '#F0F2F4' },
    fontPairing: 'onest-clean',
    hero: 'route',
    signature: 'A route line draws itself from first contact to first visit.',
    about: 'stacked',
    services: 'cards',
    title: 'A clear route to feeling steadier.',
    subtitle: 'See how the practice works and follow a simple path to your first appointment.',
    image: 'https://cdn.abacus.ai/images/02d7472d-b1be-489c-bfba-f86b52135f7c.png',
  },
];

export function getPw150kDesign(style?: string | null): Pw150kDesign | undefined {
  return PW150K_DESIGNS.find(design => `premium-${design.id}` === style);
}
