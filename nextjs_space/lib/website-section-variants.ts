// Structured layout variants per section. NOT freeform — each variant is a
// pre-built, mobile-safe arrangement. The canvas editor and the public site
// both read from this single source of truth so previews stay faithful.

export interface SectionVariant {
  id: string;
  name: string;
  hint: string;
}

export const SECTION_VARIANTS: Record<string, SectionVariant[]> = {
  hero: [
    { id: 'centered', name: 'Centered', hint: 'Headline centered over a soft background' },
    { id: 'split', name: 'Split with photo', hint: 'Text on the left, your photo on the right' },
    { id: 'left', name: 'Left aligned', hint: 'Compact, left-aligned headline' },
  ],
  about: [
    { id: 'photo-left', name: 'Photo beside text', hint: 'Portrait next to your story' },
    { id: 'stacked', name: 'Photo on top', hint: 'Photo above, text below — great on mobile' },
    { id: 'text-only', name: 'Text only', hint: 'Just your story, no photo' },
  ],
  faq: [
    { id: 'cards', name: 'Open answers', hint: 'All answers visible at a glance' },
    { id: 'accordion', name: 'Expandable answers', hint: 'One question at a time, less scrolling' },
  ],
  contact: [
    { id: 'side-by-side', name: 'Side by side', hint: 'Message form beside contact details' },
    { id: 'stacked', name: 'Stacked', hint: 'One clear column for a simple next step' },
  ],
  services: [
    { id: 'cards', name: 'Cards', hint: 'Two-column cards with icons' },
    { id: 'list', name: 'Simple list', hint: 'A clean checklist' },
    { id: 'compact', name: 'Compact chips', hint: 'Space-saving pill layout' },
  ],
};

export const DEFAULT_VARIANTS: Record<string, string> = {
  hero: 'centered',
  about: 'photo-left',
  services: 'cards',
  faq: 'cards',
  contact: 'side-by-side',
};

export function variantOf(
  map: Record<string, string> | null | undefined,
  sectionId: string,
): string {
  const v = map && map[sectionId];
  if (v && (SECTION_VARIANTS[sectionId] || []).some((x) => x.id === v)) return v;
  return DEFAULT_VARIANTS[sectionId] || '';
}

export function hasVariants(sectionId: string): boolean {
  return Array.isArray(SECTION_VARIANTS[sectionId]) && SECTION_VARIANTS[sectionId].length > 1;
}

// Curated image library shipped with the app (public/site-images).
export interface LibraryImage {
  id: string;
  url: string;
  label: string;
}

export const IMAGE_LIBRARY: LibraryImage[] = [
  { id: 'therapy-office', url: '/site-images/therapy-office.webp', label: 'Calm office' },
  { id: 'wellness-light', url: '/site-images/wellness-light.webp', label: 'Bright wellness' },
  { id: 'consultation', url: '/site-images/consultation.jpeg', label: 'Consultation' },
  { id: 'abstract-calm', url: '/site-images/abstract-calm.jpg', label: 'Abstract calm' },
];
