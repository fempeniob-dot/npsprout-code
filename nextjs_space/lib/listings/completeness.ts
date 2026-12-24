/**
 * Profile completeness per directory, computed from the member's Practice Information.
 * Each directory has its own list of fields that matter most to that directory's profile.
 */
export interface CompletenessProfile {
  practiceName?: string | null;
  phone?: string | null;
  streetAddress?: string | null;
  zipCode?: string | null;
  officeZip?: string | null;
  npi?: string | null;
  licenseNumber?: string | null;
  licenseStates?: string[];
  states?: string[];
  bio?: string | null;
  specialties?: string[];
  topSpecialties?: string[];
  insurances?: string[];
  insurancePanels?: string[];
  feeModel?: string | null;
  feeModels?: string[];
  hasHeadshot?: boolean;
  logoUrl?: string | null;
  education?: string | null;
  languages?: string[];
  ageGroups?: string[];
  deliveryModes?: string[];
  acceptingNewPatients?: boolean | null;
  bookingLink?: string | null;
  website?: string | null;
  officeHours?: string | null;
  credentials?: string[];
}

type Field = { key: string; label: string; ok: (p: CompletenessProfile) => boolean };

const has = (v?: string | null) => !!v && v.trim().length > 0;
const any = (...lists: (string[] | undefined)[]) => lists.some(l => (l?.length ?? 0) > 0);

const F: Record<string, Field> = {
  name: { key: 'name', label: 'Practice name', ok: p => has(p.practiceName) },
  phone: { key: 'phone', label: 'Phone', ok: p => has(p.phone) },
  address: { key: 'address', label: 'Office address', ok: p => has(p.streetAddress) && (has(p.zipCode) || has(p.officeZip)) },
  npi: { key: 'npi', label: 'NPI', ok: p => has(p.npi) },
  license: { key: 'license', label: 'License', ok: p => has(p.licenseNumber) || any(p.licenseStates, p.states) },
  bio: { key: 'bio', label: 'Bio (a few sentences)', ok: p => (p.bio?.trim().length ?? 0) >= 150 },
  specialties: { key: 'specialties', label: 'Specialties', ok: p => any(p.topSpecialties, p.specialties) },
  insurance: { key: 'insurance', label: 'Insurance or fees', ok: p => any(p.insurancePanels, p.insurances, p.feeModels) || has(p.feeModel) },
  photo: { key: 'photo', label: 'Headshot', ok: p => !!p.hasHeadshot || has(p.logoUrl) },
  education: { key: 'education', label: 'Education', ok: p => has(p.education) || any(p.credentials) },
  languages: { key: 'languages', label: 'Languages', ok: p => any(p.languages) },
  ages: { key: 'ages', label: 'Ages served', ok: p => any(p.ageGroups) },
  modes: { key: 'modes', label: 'In-person or telehealth', ok: p => any(p.deliveryModes) },
  accepting: { key: 'accepting', label: 'Accepting new patients', ok: p => p.acceptingNewPatients !== null && p.acceptingNewPatients !== undefined },
  booking: { key: 'booking', label: 'Booking link', ok: p => has(p.bookingLink) },
  hours: { key: 'hours', label: 'Office hours', ok: p => has(p.officeHours) },
};

export const COMPLETENESS_FIELDS: Record<string, Field[]> = {
  'psychology-today': [F.name, F.phone, F.address, F.license, F.bio, F.specialties, F.insurance, F.photo, F.ages, F.modes, F.accepting, F.languages],
  healthgrades: [F.name, F.phone, F.address, F.npi, F.education, F.specialties, F.insurance, F.photo, F.languages, F.accepting],
  zocdoc: [F.name, F.phone, F.address, F.npi, F.license, F.bio, F.specialties, F.insurance, F.photo, F.booking, F.hours, F.modes],
};

export interface Completeness { percent: number; missing: string[] }

export function completenessFor(slug: string, p: CompletenessProfile | null | undefined): Completeness | null {
  const fields = COMPLETENESS_FIELDS[slug];
  if (!fields) return null;
  const profile = p ?? {};
  const missing = fields.filter(f => !f.ok(profile)).map(f => f.label);
  return { percent: Math.round(((fields.length - missing.length) / fields.length) * 100), missing };
}
