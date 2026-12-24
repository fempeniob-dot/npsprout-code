/**
 * Atelier — the single premium design family for v2 practice sites.
 *
 * One family, three moods (Linen / Slate / Moss). Tokens are exposed as CSS
 * variables on the site root so a palette swap never touches a section
 * component. Primitive → semantic → component.
 */
import type { CSSProperties } from 'react';
import type { Palette, HeroImageRole } from './schema';

export interface AtelierPalette {
  label: string;
  mood: string;
  /** page background */
  bg: string;
  /** raised surface (cards, forms) */
  surface: string;
  /** alternate band background */
  band: string;
  /** primary text */
  ink: string;
  /** secondary text */
  muted: string;
  /** hairline borders */
  line: string;
  /** accent (buttons, eyebrows) */
  accent: string;
  /** text on accent */
  accentInk: string;
  /** soft accent tint */
  tint: string;
}

export const ATELIER_PALETTES: Record<Palette, AtelierPalette> = {
  linen: {
    label: 'Linen',
    mood: 'Warm neutral — paper, oat, terracotta',
    bg: '#faf7f2',
    surface: '#ffffff',
    band: '#f1ebe1',
    ink: '#2b2622',
    muted: '#6b615a',
    line: '#e4dccf',
    accent: '#9a5b3c',
    accentInk: '#ffffff',
    tint: '#f5e8df',
  },
  slate: {
    label: 'Slate',
    mood: 'Cool clinical — fog, graphite, deep teal',
    bg: '#f6f8f9',
    surface: '#ffffff',
    band: '#e9eef1',
    ink: '#1f272e',
    muted: '#5b6770',
    line: '#d9e0e5',
    accent: '#1f5f6b',
    accentInk: '#ffffff',
    tint: '#e2eef0',
  },
  moss: {
    label: 'Moss',
    mood: 'Calm green — sage, bark, moss',
    bg: '#f7f8f4',
    surface: '#ffffff',
    band: '#eaeee3',
    ink: '#22281f',
    muted: '#5f685a',
    line: '#dbe1d2',
    accent: '#4d6b45',
    accentInk: '#ffffff',
    tint: '#e5ecdd',
  },
};

/** CSS custom properties for the site root. */
export function paletteVars(palette: Palette): CSSProperties {
  const p = ATELIER_PALETTES[palette] ?? ATELIER_PALETTES.linen;
  return {
    '--at-bg': p.bg,
    '--at-surface': p.surface,
    '--at-band': p.band,
    '--at-ink': p.ink,
    '--at-muted': p.muted,
    '--at-line': p.line,
    '--at-accent': p.accent,
    '--at-accent-ink': p.accentInk,
    '--at-tint': p.tint,
    backgroundColor: p.bg,
    color: p.ink,
  } as CSSProperties;
}

/**
 * Curated, non-cliché imagery already shipped in /public/site-images.
 * Tagged by palette so Linen never gets a cool-blue photo.
 */
export interface CuratedImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

const CALM_INTERIOR: CuratedImage = {
  src: '/site-images/therapy-office.webp',
  alt: 'A quiet, softly lit consultation room with a chair and plant',
  width: 1600,
  height: 1067,
};
const LIGHT: CuratedImage = {
  src: '/site-images/wellness-light.webp',
  alt: 'Morning light falling across a calm, uncluttered room',
  width: 1600,
  height: 1067,
};
const ABSTRACT: CuratedImage = {
  src: '/site-images/abstract-calm.jpg',
  alt: 'Soft abstract texture in muted tones',
  width: 1600,
  height: 1067,
};
const CONSULT: CuratedImage = {
  src: '/site-images/consultation.jpeg',
  alt: 'A clinician listening during a calm consultation',
  width: 1600,
  height: 1067,
};

const IMAGE_BY_ROLE: Record<Palette, Partial<Record<HeroImageRole, CuratedImage>>> = {
  linen: { 'calm-interior': CALM_INTERIOR, light: LIGHT, abstract: ABSTRACT, provider: CONSULT },
  slate: { 'calm-interior': CALM_INTERIOR, light: LIGHT, abstract: ABSTRACT, provider: CONSULT },
  moss: { 'calm-interior': CALM_INTERIOR, light: LIGHT, abstract: ABSTRACT, provider: CONSULT },
};

export function curatedImage(palette: Palette, role: HeroImageRole): CuratedImage | null {
  if (role === 'none') return null;
  return IMAGE_BY_ROLE[palette]?.[role] ?? IMAGE_BY_ROLE.linen[role] ?? null;
}

/** Crisis line shown in the footer of every page (compliance rule). */
export const CRISIS_LINE = 'If you are in crisis or thinking about harming yourself, call or text 988 (Suicide & Crisis Lifeline) or go to your nearest emergency room. This website is not monitored for emergencies.';

export const CONTACT_DISCLAIMER = 'Please do not include health details or medication names in this form. It is for scheduling and general questions only.';
