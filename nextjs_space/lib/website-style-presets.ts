/**
 * Brand style presets for the site assistant — spacing, corner and button
 * styles that render instantly from the existing `brandStyle` Json (no DB
 * schema change; see components/website-brand.module.css). Validated against the
 * shared brandSchema so only known values are ever written.
 */
import { brandSchema } from '@/lib/website-experience';

export const SPACING_PRESETS = ['compact', 'comfortable', 'airy'] as const;
export const CORNER_PRESETS = ['crisp', 'soft', 'rounded'] as const;
export const BUTTON_PRESETS = ['solid', 'outline'] as const;

export interface StylePresetInput { spacing?: string; corners?: string; button?: string }
export type StylePresetResult =
  | { ok: true; value: Record<string, any>; label: string }
  | { ok: false; error: string };

/** Merge the requested preset(s) into the current brandStyle. */
export function applyStylePreset(current: Record<string, any>, input: StylePresetInput): StylePresetResult {
  const base = current?.brandStyle && typeof current.brandStyle === 'object' ? { ...current.brandStyle } : {};
  const next: Record<string, any> = { ...base };
  const changed: string[] = [];
  if (input.spacing != null) {
    if (!(SPACING_PRESETS as readonly string[]).includes(input.spacing)) return { ok: false, error: `Spacing must be one of: ${SPACING_PRESETS.join(', ')}.` };
    next.spacing = input.spacing; changed.push(`${input.spacing} spacing`);
  }
  if (input.corners != null) {
    if (!(CORNER_PRESETS as readonly string[]).includes(input.corners)) return { ok: false, error: `Corners must be one of: ${CORNER_PRESETS.join(', ')}.` };
    next.corners = input.corners; changed.push(`${input.corners} corners`);
  }
  if (input.button != null) {
    if (!(BUTTON_PRESETS as readonly string[]).includes(input.button)) return { ok: false, error: `Buttons must be one of: ${BUTTON_PRESETS.join(', ')}.` };
    next.button = input.button; changed.push(`${input.button} buttons`);
  }
  if (!changed.length) return { ok: false, error: 'Tell me what to change: spacing (compact/comfortable/airy), corners (crisp/soft/rounded) or buttons (solid/outline).' };
  const parsed = brandSchema.safeParse(next);
  if (!parsed.success) return { ok: false, error: 'Those style values are not valid.' };
  return { ok: true, value: parsed.data, label: `Set ${changed.join(', ')}` };
}
