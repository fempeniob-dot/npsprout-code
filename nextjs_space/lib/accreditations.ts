/**
 * ============================================================================
 * ACCREDITATION / RECOGNITION BANNERS  —  EASY-EDIT CONFIG
 * ============================================================================
 *
 * This file controls the accreditation / recognition badges that appear on
 * certificates, course landing pages, and the Academy.
 *
 * HOW TO ADD OR CHANGE A BADGE (no other files need to change):
 *   1. Copy one of the objects in the ACCREDITATIONS array below.
 *   2. Fill in the fields (see the type definition for what each one means).
 *   3. Set `enabled: true` to show it, or `enabled: false` to hide it.
 *   4. Save. The banners update everywhere automatically.
 *
 * COMPLIANCE — PLEASE READ:
 *   Only set `status: 'active'` and `enabled: true` for an accreditation you
 *   ACTUALLY hold and can document. If an application is in progress, use
 *   `status: 'pending'` — the banner will clearly label it as "in progress"
 *   so nothing is overstated. Never claim an accreditation you do not hold.
 *
 *   The placeholder entries below (marked PLACEHOLDER) are disabled by default.
 *   Replace their text with your real accrediting body details and flip
 *   `enabled` / `status` when you are ready.
 * ============================================================================
 */

export type AccreditationStatus = 'active' | 'pending';

export interface Accreditation {
  /** Stable unique id (letters, numbers, dashes). */
  id: string;
  /** Full name of the recognizing / accrediting body. */
  name: string;
  /** Very short label shown on compact chips (keep under ~28 chars). */
  shortLabel: string;
  /** One-line description shown on the full banner. */
  blurb: string;
  /** 'active' = held today · 'pending' = application in progress. */
  status: AccreditationStatus;
  /** Optional link to the accrediting body or verification page. */
  url?: string;
  /** lucide-react icon name — one of the keys in ICON_MAP (see component). */
  icon: 'shield' | 'award' | 'badge-check' | 'graduation-cap' | 'stamp';
  /** Master on/off switch. Only enabled entries ever render. */
  enabled: boolean;
}

export const ACCREDITATIONS: Accreditation[] = [
  {
    id: 'np-professional-development',
    name: 'NP Marketing Hub — Professional Development',
    shortLabel: 'Professional Development',
    blurb:
      'Practice-growth training designed specifically for psychiatric nurse practitioners.',
    status: 'active',
    icon: 'graduation-cap',
    enabled: true,
  },

  // ----------------------------------------------------------------------
  // PLACEHOLDERS — replace with your real accrediting bodies, then enable.
  // ----------------------------------------------------------------------
  {
    id: 'ancc-ce-placeholder',
    name: 'ANCC-Accredited Continuing Education (PLACEHOLDER)',
    shortLabel: 'ANCC CE (pending)',
    blurb:
      'Continuing-education credit accreditation — replace this text with your real provider details before enabling.',
    status: 'pending',
    icon: 'award',
    enabled: false,
  },
  {
    id: 'state-nursing-assoc-placeholder',
    name: 'State Nurses Association CE Provider (PLACEHOLDER)',
    shortLabel: 'State NA CE (pending)',
    blurb:
      'State nurses association continuing-education recognition — replace with your real details before enabling.',
    status: 'pending',
    icon: 'stamp',
    enabled: false,
  },
];

/** Returns only the badges that should be shown (enabled === true). */
export function getActiveAccreditations(): Accreditation[] {
  return ACCREDITATIONS.filter((a) => a.enabled);
}

/** True if there is at least one badge to show. */
export function hasAccreditations(): boolean {
  return getActiveAccreditations().length > 0;
}
