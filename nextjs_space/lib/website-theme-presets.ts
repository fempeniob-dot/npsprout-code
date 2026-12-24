// Curated, conversion-validated design presets for the practice website builder.
// Palettes are calm + trust-forward (research-backed for psychiatric care).
// Font pairings load from Google Fonts on demand (display=swap) and are applied
// via CSS variables --font-heading / --font-body on the site root.

export interface ThemePalette {
  id: string;
  name: string;
  primaryColor: string;
  description: string;
}

// Keep primaryColor as the single source of truth (accents are derived with alpha).
export const THEME_PALETTES: ThemePalette[] = [
  { id: 'calm-navy', name: 'Calm Navy', primaryColor: '#074469', description: 'Clinical, trustworthy, steady' },
  { id: 'healing-teal', name: 'Healing Teal', primaryColor: '#0D7490', description: 'Fresh, modern, telehealth-friendly' },
  { id: 'warm-terracotta', name: 'Warm Terracotta', primaryColor: '#B45309', description: 'Human, approachable, grounded' },
  { id: 'gentle-violet', name: 'Gentle Violet', primaryColor: '#6B46C1', description: 'Reassuring and contemporary' },
  { id: 'forest-calm', name: 'Forest Calm', primaryColor: '#047857', description: 'Natural, balanced, recovery-minded' },
  { id: 'slate-pro', name: 'Slate Professional', primaryColor: '#334155', description: 'Understated, executive, minimal' },
];

export interface FontPairing {
  id: string;
  name: string;
  heading: string;   // CSS font-family value for headings
  body: string;      // CSS font-family value for body text
  googleHref: string; // Google Fonts stylesheet href (empty = system fonts)
  sample: string;
}

const SYS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const FONT_PAIRINGS: FontPairing[] = [
  {
    id: 'system-clean',
    name: 'Clean & Simple',
    heading: SYS,
    body: SYS,
    googleHref: '',
    sample: 'The default — crisp and fast-loading',
  },
  {
    id: 'editorial-trust',
    name: 'Editorial Trust',
    heading: "'Merriweather', Georgia, serif",
    body: "'Inter', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Merriweather:wght@700&display=swap',
    sample: 'Serif headlines convey credibility',
  },
  {
    id: 'modern-sans',
    name: 'Modern Sans',
    heading: "'Poppins', " + SYS,
    body: "'Inter', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Poppins:wght@600;700&display=swap',
    sample: 'Friendly, contemporary, telehealth',
  },
  {
    id: 'warm-humanist',
    name: 'Warm & Human',
    heading: "'Lora', Georgia, serif",
    body: "'Source Sans 3', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Lora:wght@600;700&family=Source+Sans+3:wght@400;500&display=swap',
    sample: 'Approachable warmth with polish',
  },
  {
    id: 'calm-rounded',
    name: 'Calm & Rounded',
    heading: "'Nunito', " + SYS,
    body: "'Nunito', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=swap',
    sample: 'Soft, soothing, family-friendly',
  },
  // --- Premium Web 150K pairings (used by the six editorial templates) ---
  {
    id: 'hanken-soft',
    name: 'Sagewood Grotesk',
    heading: "'Hanken Grotesk', " + SYS,
    body: "'Hanken Grotesk', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&display=swap',
    sample: 'Soft humanist grotesk, calm and open',
  },
  {
    id: 'schibsted-pro',
    name: 'Ledger Grotesk',
    heading: "'Schibsted Grotesk', " + SYS,
    body: "'Schibsted Grotesk', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700&display=swap',
    sample: 'Precise editorial grotesk, exact and clear',
  },
  {
    id: 'young-hearth',
    name: 'Hearth Serif',
    heading: "'Young Serif', Georgia, serif",
    body: "'Hanken Grotesk', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Young+Serif&family=Hanken+Grotesk:wght@400;500;600&display=swap',
    sample: 'Warm display serif over a soft grotesk',
  },
  {
    id: 'newsreader-editorial',
    name: 'Folio Editorial',
    heading: "'Newsreader', Georgia, serif",
    body: "'Figtree', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Newsreader:wght@400;500;600&family=Figtree:wght@400;500&display=swap',
    sample: 'Literary serif with a quiet modern sans',
  },
  {
    id: 'bricolage-ember',
    name: 'Ember Display',
    heading: "'Bricolage Grotesque', " + SYS,
    body: "'Hanken Grotesk', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=Hanken+Grotesk:wght@400;500;600&display=swap',
    sample: 'Bold expressive display with a calm body',
  },
  {
    id: 'onest-clean',
    name: 'Tidewater Sans',
    heading: "'Onest', " + SYS,
    body: "'Onest', " + SYS,
    googleHref: 'https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&display=swap',
    sample: 'Modern geometric sans, exact and clean',
  },
];

export const DEFAULT_FONT_PAIRING = 'system-clean';

export function getFontPairing(id?: string | null): FontPairing {
  return FONT_PAIRINGS.find((f) => f.id === id) || FONT_PAIRINGS[0];
}

// Returns the inline style object with the font CSS variables for a given pairing.
export function fontVars(id?: string | null): React.CSSProperties {
  const fp = getFontPairing(id);
  return {
    ['--font-heading' as any]: fp.heading,
    ['--font-body' as any]: fp.body,
    fontFamily: 'var(--font-body)',
  } as React.CSSProperties;
}
