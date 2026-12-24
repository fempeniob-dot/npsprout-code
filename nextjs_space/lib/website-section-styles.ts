/**
 * Per-section backgrounds + photo details for the practice website.
 *
 * Client- AND server-safe (no server imports). The editor canvas, the public
 * site renderer and the settings API all read from this one module so what the
 * provider sees while editing is exactly what visitors get after publishing.
 *
 * The hero is intentionally NOT styled here: its background IS the hero photo
 * (plus the theme overlay), which the photo tools already handle.
 */
import type { CSSProperties } from 'react';

export type SectionBgType = 'default' | 'color' | 'gradient' | 'image';
export type TextTone = 'auto' | 'light' | 'dark';

export interface SectionStyle {
  type: SectionBgType;
  color?: string;
  color2?: string;
  imageUrl?: string;
  /** Darkening overlay over a photo background, 0-90 (%). */
  overlay?: number;
  /** Text colour: auto picks by background brightness; light = white text. */
  tone?: TextTone;
}

export interface ImageMeta {
  alt?: string;
  /** Focal point in % (0-100) used as object-position. */
  focalX?: number;
  focalY?: number;
  /** How the photo fills its frame. 'cover' (default) crops to fill; 'contain' shows the whole photo. */
  fit?: 'cover' | 'contain';
  /** Zoom multiplier (1-3). Scales the photo within its frame toward the focal point. */
  zoom?: number;
  /** Short caption under the image (premium heroes). Empty string hides it. */
  caption?: string;
}

export type SectionStyles = Record<string, SectionStyle>;
export type ImageMetaMap = Record<string, ImageMeta>;

/** Sections that accept a custom background (hero excluded on purpose). */
export const STYLABLE_SECTIONS = [
  'credentials', 'about', 'whatToExpect', 'services', 'testimonials', 'insurance', 'faq', 'booking', 'contact',
];

/** Image slots that carry alt text / focal point. */
export const IMAGE_SLOTS = ['hero', 'provider'];

const HEX = /^#[0-9a-fA-F]{6}$/;

/** https URLs (no quotes/parens/whitespace) or the bundled /site-images/ library. */
export function safeImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s || s.length > 1000 || /[\s"'()\\<>]/.test(s)) return null;
  if (/^\/site-images\/[a-zA-Z0-9._-]+$/.test(s)) return s;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

const clamp = (n: unknown, lo: number, hi: number, dflt: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : dflt;
};

export function sanitizeSectionStyle(input: any, opts: { allowImage?: boolean } = {}): SectionStyle | null {
  if (!input || typeof input !== 'object') return null;
  const type: SectionBgType = ['default', 'color', 'gradient', 'image'].includes(input.type) ? input.type : 'default';
  if (type === 'default') return null;
  const tone: TextTone = ['auto', 'light', 'dark'].includes(input.tone) ? input.tone : 'auto';
  if (type === 'color') {
    if (!HEX.test(input.color || '')) return null;
    return { type, color: input.color, tone };
  }
  if (type === 'gradient') {
    if (!HEX.test(input.color || '') || !HEX.test(input.color2 || '')) return null;
    return { type, color: input.color, color2: input.color2, tone };
  }
  if (opts.allowImage === false) return null;
  const imageUrl = safeImageUrl(input.imageUrl);
  if (!imageUrl) return null;
  return { type, imageUrl, overlay: clamp(input.overlay, 0, 90, 45), tone };
}

export function sanitizeSectionStyles(input: unknown, opts: { allowImage?: boolean } = {}): SectionStyles {
  const out: SectionStyles = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const id of STYLABLE_SECTIONS) {
    const s = sanitizeSectionStyle((input as any)[id], opts);
    if (s) out[id] = s;
  }
  return out;
}

export function sanitizeImageMeta(input: unknown): ImageMetaMap {
  const out: ImageMetaMap = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const slot of IMAGE_SLOTS) {
    const m = (input as any)[slot];
    if (!m || typeof m !== 'object') continue;
    const meta: ImageMeta = {};
    if (typeof m.alt === 'string' && m.alt.trim()) meta.alt = m.alt.replace(/[<>]/g, '').trim().slice(0, 160);
    if (m.focalX !== undefined) meta.focalX = clamp(m.focalX, 0, 100, 50);
    if (m.focalY !== undefined) meta.focalY = clamp(m.focalY, 0, 100, 50);
    if (m.fit === 'contain') meta.fit = 'contain';
    if (m.zoom !== undefined) { const z = clamp(m.zoom, 1, 3, 1); if (z > 1) meta.zoom = Math.round(z * 100) / 100; }
    if (typeof m.caption === 'string') meta.caption = m.caption.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (Object.keys(meta).length) out[slot] = meta;
  }
  return out;
}

/** Relative luminance 0..1 of a #rrggbb colour. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export interface ResolvedBackground {
  style: CSSProperties;
  overlay?: CSSProperties;
  /** True when the background is dark enough to need light text. */
  dark: boolean;
}

/** Turn a stored style into render-ready CSS. Returns null for the default look. */
export function resolveSectionBackground(style: SectionStyle | null | undefined): ResolvedBackground | null {
  const s = style ? sanitizeSectionStyle(style) : null;
  if (!s) return null;
  let dark = false;
  let css: CSSProperties = {};
  let overlay: CSSProperties | undefined;
  if (s.type === 'color') {
    css = { backgroundColor: s.color };
    dark = luminance(s.color!) < 0.4;
  } else if (s.type === 'gradient') {
    css = { backgroundImage: `linear-gradient(135deg, ${s.color} 0%, ${s.color2} 100%)` };
    dark = (luminance(s.color!) + luminance(s.color2!)) / 2 < 0.4;
  } else if (s.type === 'image') {
    css = { backgroundImage: `url("${s.imageUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' };
    const o = s.overlay ?? 45;
    if (o > 0) overlay = { backgroundColor: `rgba(15, 23, 42, ${o / 100})` };
    dark = o >= 35;
  }
  if (s.tone === 'light') dark = true;
  if (s.tone === 'dark') dark = false;
  return { style: css, overlay, dark };
}

/** Friendly one-click presets derived from the theme colour. */
export function sectionBgPresets(themeColor: string): Array<{ id: string; label: string; style: SectionStyle }> {
  const base = HEX.test(themeColor) ? themeColor : '#6B46C1';
  return [
    { id: 'white', label: 'White', style: { type: 'color', color: '#ffffff' } },
    { id: 'mist', label: 'Mist', style: { type: 'color', color: '#f5f7fa' } },
    { id: 'warm', label: 'Warm sand', style: { type: 'color', color: '#faf6f0' } },
    { id: 'tint', label: 'Theme tint', style: { type: 'gradient', color: '#ffffff', color2: mix(base, '#ffffff', 0.86) } },
    { id: 'sage', label: 'Sage', style: { type: 'gradient', color: '#f3f7f4', color2: '#e3eee6' } },
    { id: 'deep', label: 'Deep theme', style: { type: 'gradient', color: base, color2: mix(base, '#0f172a', 0.45) } },
  ];
}

/** Blend two hex colours (t = share of b). */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `#${[16, 8, 0].map((sh) => c(sh).toString(16).padStart(2, '0')).join('')}`;
}

/** object-position for an image slot, e.g. "30% 60%". */
export function focalPosition(meta: ImageMeta | null | undefined): string | undefined {
  if (!meta || (meta.focalX === undefined && meta.focalY === undefined)) return undefined;
  return `${meta.focalX ?? 50}% ${meta.focalY ?? 50}%`;
}

/**
 * Combined object-fit / object-position / zoom style for a photo slot, so the
 * editor preview and the published site crop and scale a photo identically.
 */
export function imageAdjustStyle(meta: ImageMeta | null | undefined): CSSProperties {
  const pos = `${meta?.focalX ?? 50}% ${meta?.focalY ?? 50}%`;
  const objectFit: CSSProperties['objectFit'] = meta?.fit === 'contain' ? 'contain' : 'cover';
  const style: CSSProperties = { objectFit, objectPosition: pos };
  const zoom = meta?.zoom && meta.zoom > 1 ? Math.min(meta.zoom, 3) : 1;
  if (zoom > 1) {
    style.transform = `scale(${zoom})`;
    style.transformOrigin = pos;
  }
  return style;
}
