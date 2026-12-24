/**
 * Registry of everything the Site assistant can highlight on the page.
 *
 * A "target key" names one markable thing: a copy field ("heroTitle"), a FAQ
 * line ("faq:2:a"), a photo ("img:hero"), a section background ("bg:about"),
 * a video ("video:<id>") or a whole section ("section:faq"). resolveTarget()
 * turns a key into a friendly label + kind, and scopeFields() maps a selection
 * to the settings fields the AI may change. Client- AND server-safe.
 */

export type TargetKind = 'text' | 'image' | 'background' | 'video' | 'section';

export interface EditTarget {
  field: string;
  section: string;
  /** Full label, e.g. "Hero \u00b7 Headline". */
  label: string;
  /** Short label used in chips, e.g. "Headline". */
  short: string;
}

export interface ResolvedTarget extends EditTarget {
  key: string;
  kind: TargetKind;
  /** True when AI must not rewrite it (testimonials, provider headshot). */
  aiLocked?: boolean;
}

export const EDIT_TARGETS: Record<string, EditTarget> = {
  heroTitle: { field: 'heroTitle', section: 'hero', label: 'Hero \u00b7 Headline', short: 'Headline' },
  heroSubtitle: { field: 'heroSubtitle', section: 'hero', label: 'Hero \u00b7 Subtitle', short: 'Subtitle' },
  aboutContent: { field: 'aboutContent', section: 'about', label: 'About', short: 'About' },
  servicesContent: { field: 'servicesContent', section: 'services', label: 'Services', short: 'Services' },
  ctaLabel: { field: 'ctaLabel', section: 'hero', label: 'Appointment button', short: 'Button' },
  contactEmail: { field: 'contactEmail', section: 'contact', label: 'Contact email', short: 'Email' },
  contactPhone: { field: 'contactPhone', section: 'contact', label: 'Contact phone', short: 'Phone' },
  bookingUrl: { field: 'bookingUrl', section: 'booking', label: 'Appointment link', short: 'Booking link' },
  seoTitle: { field: 'seoTitle', section: 'seo', label: 'SEO \u00b7 Page title', short: 'SEO title' },
  seoDescription: { field: 'seoDescription', section: 'seo', label: 'SEO \u00b7 Description', short: 'SEO description' },
};

/** Plain-copy field keys that can be marked on the page. */
export const SCOPE_FIELDS = Object.keys(EDIT_TARGETS);

/** Map a section id to the editable copy fields it exposes. */
export const SECTION_FIELDS: Record<string, string[]> = {
  hero: ['heroTitle', 'heroSubtitle', 'ctaLabel'],
  about: ['aboutContent'],
  services: ['servicesContent', 'servicesList'],
  whatToExpect: ['whatToExpect', 'processSteps'],
  credentials: ['credentials'],
  insurance: ['insurance'],
  faq: ['faqItems'],
  testimonials: ['testimonials'],
  contact: ['contactEmail', 'contactPhone'],
  booking: ['bookingUrl'],
  seo: ['seoTitle', 'seoDescription'],
};

const SECTION_NAMES: Record<string, string> = {
  hero: 'Hero', credentials: 'Credentials', about: 'About', services: 'Services', whatToExpect: 'What to expect',
  process: 'Process', insurance: 'Insurance', faq: 'FAQ', testimonials: 'Testimonials', booking: 'Booking', contact: 'Contact',
  localNeed: 'Local need', seo: 'SEO', nav: 'Navigation', footer: 'Footer',
};
export const sectionName = (id: string) => SECTION_NAMES[id] || id;

/** Describe any target key. Unknown keys fall back to the raw key. */
export function resolveTarget(key: string): ResolvedTarget {
  const base = EDIT_TARGETS[key];
  if (base) return { ...base, key, kind: 'text' };
  const parts = key.split(':');
  if (parts[0] === 'faq') {
    const n = Number(parts[1]) + 1;
    const isQ = parts[2] === 'q';
    return { key, kind: 'text', field: 'faqItems', section: 'faq', label: `FAQ ${n} · ${isQ ? 'Question' : 'Answer'}`, short: `FAQ ${n}${isQ ? ' Q' : ' A'}` };
  }
  if (parts[0] === 'testimonial') {
    const isName = parts[2] === 'name';
    return { key, kind: 'text', field: 'testimonials', section: 'testimonials', label: `Testimonial ${Number(parts[1]) + 1}${isName ? ' · Name' : ''}`, short: `Testimonial ${Number(parts[1]) + 1}${isName ? ' name' : ''}`, aiLocked: true };
  }
  if (parts[0] === 'svc') {
    const n = Number(parts[1]) + 1;
    return { key, kind: 'text', field: 'servicesList', section: 'services', label: `Service ${n}`, short: `Service ${n}` };
  }
  if (parts[0] === 'step') {
    const n = Number(parts[1]) + 1;
    return { key, kind: 'text', field: 'whatToExpect', section: 'whatToExpect', label: `Step ${n}`, short: `Step ${n}` };
  }
  if (parts[0] === 'cred') {
    const n = Number(parts[1]) + 1;
    return { key, kind: 'text', field: 'credentials', section: 'credentials', label: `Credential ${n}`, short: `Credential ${n}` };
  }
  if (parts[0] === 'ins') {
    const n = Number(parts[1]) + 1;
    return { key, kind: 'text', field: 'insurance', section: 'insurance', label: `Insurance ${n}`, short: `Insurance ${n}` };
  }
  if (key === 'nav:bar') {
    return { key, kind: 'section', field: '', section: 'nav', label: 'Top bar', short: 'Top bar' };
  }
  if (key === 'nav:cta') {
    return { key, kind: 'text', field: 'ctaLabel', section: 'hero', label: 'Book Now button', short: 'Book Now' };
  }
  if (parts[0] === 'heading') {
    const sid = parts[1] || '';
    return { key, kind: 'text', field: '', section: sid, label: `${sectionName(sid)} heading`, short: `${sectionName(sid)} heading` };
  }
  if (parts[0] === 'nav') {
    return { key, kind: 'text', field: 'navLinks', section: 'nav', label: `Nav \u00b7 ${parts[1] || 'link'}`, short: 'Nav link' };
  }
  if (parts[0] === 'footer') {
    return { key, kind: 'text', field: 'footerText', section: 'footer', label: 'Footer', short: 'Footer' };
  }
  if (parts[0] === 'img') {
    const provider = parts[1] === 'provider';
    return { key, kind: 'image', field: provider ? 'providerPhotoUrl' : 'heroImageUrl', section: provider ? 'about' : 'hero', label: provider ? 'Your photo' : 'Hero photo', short: provider ? 'Your photo' : 'Hero photo', aiLocked: provider };
  }
  if (parts[0] === 'bg') {
    return { key, kind: 'background', field: 'sectionStyles', section: parts[1], label: `${sectionName(parts[1])} background`, short: `${sectionName(parts[1])} bg` };
  }
  if (parts[0] === 'video') {
    return { key, kind: 'video', field: 'videoBlocks', section: '', label: 'Video', short: 'Video' };
  }
  if (parts[0] === 'section') {
    return { key, kind: 'section', field: '', section: parts[1], label: `${sectionName(parts[1])} section`, short: sectionName(parts[1]) };
  }
  return { key, kind: 'text', field: key, section: '', label: key, short: key };
}

/** Build a human label for a set of selected keys, e.g. "Headline + Subtitle". */
export function targetLabel(keys: string[]): string {
  if (!keys.length) return '';
  return keys.map((k) => resolveTarget(k).short).join(' + ');
}

export interface ScopeInfo {
  /** Settings fields the AI may change for this selection. */
  fields: string[];
  /** Sections touched by the selection (for backgrounds / layouts). */
  sections: string[];
  /** Photo targets the AI may propose to generate/edit ('hero' or 'bg:<id>'). */
  photoTargets: string[];
  /** Human notes about marked items the AI will not rewrite. */
  locked: string[];
}

/** Map marked keys to the fields / photo targets the AI may touch. */
export function scopeFields(keys: string[]): ScopeInfo {
  const fields = new Set<string>();
  const sections = new Set<string>();
  const photoTargets = new Set<string>();
  const locked = new Set<string>();
  for (const key of keys) {
    const t = resolveTarget(key);
    if (t.section) sections.add(t.section);
    if (t.aiLocked) { locked.add(t.label); continue; }
    if (t.kind === 'text') {
      if (t.field) fields.add(t.field);
      else (SECTION_FIELDS[t.section] || []).forEach((f) => fields.add(f)); // fixed headings → the section's copy
    }
    else if (t.kind === 'image') photoTargets.add('hero');
    else if (t.kind === 'background') { fields.add('sectionStyles'); photoTargets.add(`bg:${t.section}`); }
    else if (t.kind === 'section' && t.section === 'nav') {
      ['ctaLabel', 'primaryColor', 'fontPairing'].forEach((f) => fields.add(f));
    }
    else if (t.kind === 'section') {
      (SECTION_FIELDS[t.section] || []).forEach((f) => fields.add(f));
      fields.add('sectionVariants');
      fields.add('enabledSections');
      if (t.section !== 'hero') { fields.add('sectionStyles'); photoTargets.add(`bg:${t.section}`); } else photoTargets.add('hero');
    }
  }
  return { fields: Array.from(fields), sections: Array.from(sections), photoTargets: Array.from(photoTargets), locked: Array.from(locked) };
}
