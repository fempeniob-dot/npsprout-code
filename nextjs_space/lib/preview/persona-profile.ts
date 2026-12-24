// ===========================================================================
// Persona sandbox data — one consistent, fully-fictional practice profile per
// admin preview persona ("view as"). When an admin previews as a non-self
// persona, every preview surface reads THIS fixture instead of the real
// account's profile, so the real account's data (including any leftover test
// values like a "123123" ZIP) can never bleed into a persona preview, and each
// persona always shows its own consistent data.
//
// These are plain data + pure helpers (NOT 'use client'), importable from both
// client components and tests. Nothing here reads or writes the database.
// ===========================================================================
import type { PreviewPersonalization } from '@/lib/template-preview-settings';
import type { ActorId } from '@/components/actor-preview';

// The subset of the /api/profile response that preview surfaces consume.
export interface PersonaPracticeProfile {
  practiceName: string | null;
  specialties: string[];
  insurances: string[];
  states: string[];
  serviceCities: string[];
  certifications: string[];
  education: string | null;
  zipCode: string | null;
  phone: string | null;
  yearsExperience: number | null;
  bookingLink: string | null;
  logoUrl: string | null;
  onboardingAnswers: Record<string, unknown> | null;
}
export interface PersonaProfileResponse {
  name: string | null;
  email: string | null;
  practiceProfile: PersonaPracticeProfile;
}

const EMPTY_PROFILE: PersonaPracticeProfile = {
  practiceName: null,
  specialties: [],
  insurances: [],
  states: [],
  serviceCities: [],
  certifications: [],
  education: null,
  zipCode: null,
  phone: null,
  yearsExperience: null,
  bookingLink: null,
  logoUrl: null,
  onboardingAnswers: null,
};

// New Free User = a brand-new member with a completely EMPTY profile, so previews
// fall back to the template's own polished demo content (never the real account's
// values) and the member's own-site surfaces show clean placeholders.
export const PERSONA_FREE_NEW_USER: PersonaProfileResponse = {
  name: null,
  email: null,
  practiceProfile: { ...EMPTY_PROFILE },
};

// Pro User = one obviously-fictional, fully-populated practice. Consistent across
// every surface so a Pro preview always reads the same way.
export const PERSONA_PRO_USER: PersonaProfileResponse = {
  name: 'Dr. Jordan Rivera, PMHNP-BC',
  email: 'hello@riveramindhealth.example',
  practiceProfile: {
    practiceName: 'Rivera Mind Health',
    specialties: ['Anxiety', 'Depression', 'ADHD', 'Medication Management'],
    insurances: ['Aetna', 'Cigna', 'Blue Cross Blue Shield'],
    states: ['CO'],
    serviceCities: ['Denver'],
    certifications: ['PMHNP-BC'],
    education: 'MSN, University of Colorado',
    zipCode: '80203',
    phone: '(303) 555-0147',
    yearsExperience: 8,
    bookingLink: null,
    logoUrl: null,
    onboardingAnswers: null,
  },
};

// The persona's fixture profile, or null for 'self' (use the real account).
export function personaProfile(actor: ActorId | null | undefined): PersonaProfileResponse | null {
  if (actor === 'free_new_user') return PERSONA_FREE_NEW_USER;
  if (actor === 'advanced_user') return PERSONA_PRO_USER;
  return null;
}

// Build the template-preview personalization overlay from a profile response.
// Mirrors the mapping the preview surfaces already use for the real account, so
// a persona overlay and the real overlay are produced identically.
export function overlayFromProfile(u: PersonaProfileResponse): PreviewPersonalization {
  const p = u.practiceProfile ?? EMPTY_PROFILE;
  const cities = Array.isArray(p.serviceCities) ? p.serviceCities : [];
  const certs = Array.isArray(p.certifications) ? p.certifications : [];
  return {
    providerName: u.name || null,
    practiceName: p.practiceName || null,
    specialties: Array.isArray(p.specialties) && p.specialties.length ? p.specialties : null,
    insurances: Array.isArray(p.insurances) && p.insurances.length ? p.insurances : null,
    states: Array.isArray(p.states) && p.states.length ? p.states : null,
    city: cities[0] || null,
    zipCode: p.zipCode || null,
    credentials: certs.join(', ') || p.education || null,
    yearsExperience: typeof p.yearsExperience === 'number' ? p.yearsExperience : null,
    bookingUrl: p.bookingLink || null,
    phone: p.phone || null,
    email: u.email || null,
  };
}
