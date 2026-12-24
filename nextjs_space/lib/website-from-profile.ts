/**
 * Canonical "Practice Information -> website" mapper.
 *
 * One place that turns a PracticeProfile (+ owning User) into everything the
 * website generators need, so the instant draft, the AI rewrite, and the
 * full-generate path can never drift. Historically each route read its own
 * partial subset of the profile and most collected fields (ages, populations,
 * delivery modes, accepting-new-patients, hours, languages, fees, address,
 * education, years) were silently dropped. This module consumes ALL of them.
 *
 * Nothing here writes to the database or sends email; it is pure mapping.
 */
import type { PlaybookContext } from '@/lib/website-copy-playbook';
import {
  normalizeAgeGroups,
  normalizePopulations,
  normalizeDeliveryModes,
  serviceModel,
} from '@/lib/practice-answer-options';

const arr = (v: any): string[] =>
  Array.isArray(v) ? v.map((x) => String(x || '').trim()).filter(Boolean) : [];
const str = (v: any): string => (typeof v === 'string' ? v.trim() : '');

/** Narrow delivery/age selections into the single `audience` the playbook expects. */
export function deriveAudience(profile: any): PlaybookContext['audience'] {
  const model = serviceModel(profile?.deliveryModes); // '', 'telehealth', 'in-person', 'both'
  const ages = normalizeAgeGroups(profile?.ageGroups);
  const servesKids = ages.some((a) => /child|teen|adolesc/i.test(a));
  const servesAdults = ages.some((a) => /adult|older/i.test(a));
  // Youth-facing wording wins when children/teens are served.
  if (servesKids && !servesAdults) return 'families';
  if (servesKids && servesAdults) return 'families';
  if (model === 'telehealth') return 'telehealth';
  if (model === 'in-person') return 'in-person';
  return 'adults';
}

export interface ProfileOverrides {
  practiceName?: string;
  providerName?: string;
  credentials?: string;
  concerns?: string[];
  audience?: string;
  city?: string;
  states?: string[];
  insurances?: string[];
  bookingUrl?: string;
  phone?: string;
}

/**
 * The deterministic context consumed by buildInstantDraft / the AI copywriter.
 * Keeps the exact PlaybookContext shape so existing callers keep working, but
 * fills `audience` from the real profile instead of defaulting to "adults".
 */
export function websiteContextFromProfile(
  user: any,
  profile: any,
  overrides: ProfileOverrides = {},
): PlaybookContext {
  const p = profile || {};
  const providerName =
    overrides.providerName ??
    (str(user?.name) || `${str(user?.firstName)} ${str(user?.lastName)}`.trim());
  const practiceName =
    overrides.practiceName ?? (str(p.practiceName) || providerName || 'My Practice');
  const credentials =
    overrides.credentials ?? (arr(p.certifications).join(', ') || str(p.credentials) || str(p.education));
  return {
    practiceName,
    providerName,
    credentials,
    concerns: overrides.concerns?.length ? overrides.concerns : arr(p.specialties),
    audience: overrides.audience || deriveAudience(p),
    city: overrides.city ?? (arr(p.serviceCities)[0] || str(p.states?.[0]) || ''),
    states: overrides.states?.length ? overrides.states : arr(p.states),
    insurances: overrides.insurances?.length ? overrides.insurances : arr(p.insurances),
    bookingUrl: overrides.bookingUrl ?? str(p.bookingLink),
    email: str(user?.email),
    phone: overrides.phone ?? str(p.phone),
  };
}

/**
 * A full, structured dump of the practice facts for the AI prompt. This is what
 * lets generated copy actually reflect who the NP serves (ages, populations,
 * delivery, availability, hours, languages, fees) instead of only name + city.
 * Only states facts that are on file; empty fields are omitted by the caller.
 */
export function profileFactsForPrompt(user: any, profile: any) {
  const p = profile || {};
  const model = serviceModel(p.deliveryModes);
  return {
    practiceName: str(p.practiceName),
    providerName: str(user?.name) || `${str(user?.firstName)} ${str(user?.lastName)}`.trim(),
    credentials: arr(p.certifications).join(', ') || str(p.credentials),
    education: str(p.education),
    yearsExperience: p.yearsExperience ?? null,
    tagline: str(p.tagline),
    bio: str(p.bio),
    specialties: arr(p.specialties),
    topSpecialties: arr(p.topSpecialties),
    ageGroups: normalizeAgeGroups(p.ageGroups),
    populations: normalizePopulations(p.populations),
    deliveryModel: model, // telehealth | in-person | both | ''
    deliveryModes: normalizeDeliveryModes(p.deliveryModes),
    acceptingNewPatients: typeof p.acceptingNewPatients === 'boolean' ? p.acceptingNewPatients : null,
    officeHours: str(p.officeHours),
    languages: arr(p.languages),
    feeModel: str(p.feeModel),
    feeModels: arr(p.feeModels),
    insurances: arr(p.insurances),
    states: arr(p.states),
    licenseStates: arr(p.licenseStates),
    city: arr(p.serviceCities)[0] || '',
    serviceCities: arr(p.serviceCities),
    streetAddress: str(p.streetAddress),
    suite: str(p.suite),
    zipCode: str(p.zipCode) || str(p.officeZip),
    phone: str(p.phone),
    email: str(user?.email),
    bookingLink: str(p.bookingLink),
    logoUrl: str(p.logoUrl),
  };
}

/** Human-readable one-liner used in the "update from my info" preview. */
export function profileSummaryLine(user: any, profile: any): string {
  const f = profileFactsForPrompt(user, profile);
  const bits: string[] = [];
  if (f.specialties.length) bits.push(f.specialties.slice(0, 4).join(', '));
  if (f.ageGroups.length) bits.push(f.ageGroups.join(', '));
  if (f.deliveryModel) bits.push(f.deliveryModel === 'both' ? 'in-person & telehealth' : f.deliveryModel);
  if (f.states.length) bits.push(f.states.join(', '));
  if (f.insurances.length) bits.push(`${f.insurances.length} insurance plan${f.insurances.length > 1 ? 's' : ''}`);
  if (f.acceptingNewPatients === true) bits.push('accepting new patients');
  return bits.join(' \u00b7 ');
}

/**
 * A stable signature of the profile fields that affect the website. Used to tell
 * whether Practice Information changed since the site was last built/synced, so
 * the builder can show a gentle "update from my info" nudge. Order-insensitive
 * for list fields.
 */
export function profileSignature(user: any, profile: any): string {
  const f = profileFactsForPrompt(user, profile);
  const norm = (v: any): any => {
    if (Array.isArray(v)) return v.map((x) => String(x).trim().toLowerCase()).filter(Boolean).sort();
    if (v === null || v === undefined) return '';
    return String(v).trim().toLowerCase();
  };
  const keys = [
    'practiceName', 'providerName', 'credentials', 'education', 'yearsExperience',
    'tagline', 'bio', 'specialties', 'topSpecialties', 'ageGroups', 'populations',
    'deliveryModel', 'acceptingNewPatients', 'officeHours', 'languages', 'feeModel',
    'feeModels', 'insurances', 'states', 'licenseStates', 'city', 'serviceCities',
    'streetAddress', 'suite', 'zipCode', 'phone', 'bookingLink',
  ] as const;
  const payload = keys.map((k) => [k, norm((f as any)[k])]);
  // Short, deterministic hash so we never store a huge blob.
  const json = JSON.stringify(payload);
  let h = 5381;
  for (let i = 0; i < json.length; i++) h = ((h << 5) + h + json.charCodeAt(i)) >>> 0;
  return `v1_${h.toString(36)}_${json.length.toString(36)}`;
}
