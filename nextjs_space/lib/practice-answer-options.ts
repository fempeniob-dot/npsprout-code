import { insuranceList } from './insurance-options';

// Shared labels for onboarding and Practice Information. Keep unknown/legacy
// selections visible; normalizing a label must not expand a clinical age range.
export const AGE_GROUP_OPTIONS = ['Children (0–12)', 'Teens (13–17)', 'Adults (18–64)', 'Older adults (65+)'];
export const POPULATION_OPTIONS = ['Veterans', 'LGBTQ+', 'Perinatal/Postpartum', 'College Students', 'First Responders', 'Couples'];
export const DELIVERY_OPTIONS = ['In-person', 'Telehealth'];
// Quick-pick lists shared by the Practice Information form and the Practice Interview Agent.
export const SPECIALTY_OPTIONS = [
  'Anxiety', 'Depression', 'ADHD', 'Bipolar Disorder', 'PTSD/Trauma',
  'OCD', 'Insomnia/Sleep', 'Substance Use', 'Eating Disorders',
  'Schizophrenia/Psychosis', 'Autism Spectrum', 'Personality Disorders',
  'Grief & Loss', 'Anger Management', 'Women\'s Mental Health',
];
export const CREDENTIAL_OPTIONS = ['PMHNP-BC', 'FNP-C', 'FNP-BC', 'AGNP-C', 'PNP', 'DNP', 'PhD', 'APRN', 'CRNP'];
export const LANGUAGE_OPTIONS = ['English', 'Spanish', 'Mandarin', 'Tagalog', 'Vietnamese', 'Arabic', 'French', 'Other'];
export const PRACTICE_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'solo', label: 'Solo practice' },
  { value: 'group', label: 'Group practice' },
  { value: 'telehealth', label: 'Telehealth-only' },
  { value: 'starting', label: 'Just getting started' },
];

export function stringList(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === 'string').map(v => v.trim()).filter(Boolean))] : [];
}
const labelKey = (value: string) => value.trim().toLowerCase().replace(/[–—]/g, '-');
const AGE_ALIASES: Record<string, string> = {
  adults: 'Adults (18–64)',
  'adolescents (13-17)': 'Teens (13–17)',
  'children (6-12)': 'Children (6–12)', // NOT equivalent to ages 0–12.
  'older adults/geriatric': 'Older adults (65+)',
};

export function normalizeAgeGroups(value: unknown): string[] {
  return stringList(stringList(value).map(v => AGE_ALIASES[labelKey(v)] || AGE_GROUP_OPTIONS.find(o => labelKey(o) === labelKey(v)) || v));
}
export function normalizePopulations(value: unknown): string[] {
  return stringList(stringList(value).map(v => POPULATION_OPTIONS.find(o => labelKey(o) === labelKey(v)) || v));
}

// Old onboarding mixed ages and population focuses into one list. Split only
// known population labels; never discard unrecognized clinical selections.
export function patientGroups(ages: unknown, populations?: unknown) {
  const old = stringList(ages);
  const isPopulation = (v: string) => POPULATION_OPTIONS.some(o => labelKey(o) === labelKey(v));
  return {
    ageGroups: normalizeAgeGroups(old.filter(v => !isPopulation(v))),
    populations: normalizePopulations([...old.filter(isPopulation), ...stringList(populations)]),
  };
}
export function optionsWithSaved(options: string[], selected: string[]): string[] {
  return stringList([...options, ...selected]);
}
export function normalizeDeliveryModes(value: unknown): string[] {
  return stringList(stringList(value).flatMap(v => {
    const key = labelKey(v);
    if (key === 'hybrid' || key === 'both') return ['In-person', 'Telehealth'];
    if (/^(telehealth|telehealth only|virtual|online)$/.test(key)) return ['Telehealth'];
    if (/^(in-person|in person|in-person only|office)$/.test(key)) return ['In-person'];
    return [v];
  }));
}
export function serviceModel(value: unknown): string {
  const modes = normalizeDeliveryModes(value);
  if (modes.includes('Telehealth') && modes.includes('In-person')) return 'both';
  if (modes.includes('Telehealth')) return 'telehealth';
  if (modes.includes('In-person')) return 'in-person';
  return '';
}
export function deliveryFromModel(model: string, saved: unknown = []): string[] {
  // Preserve any nonstandard delivery details from older profiles.
  const extra = normalizeDeliveryModes(saved).filter(v => !DELIVERY_OPTIONS.includes(v));
  return [...(model === 'both' ? DELIVERY_OPTIONS : model === 'telehealth' ? ['Telehealth'] : model === 'in-person' ? ['In-person'] : []), ...extra];
}

export const PREFILL_FIELDS = ['practiceName', 'practiceType', 'specialties', 'licensedStates', 'city', 'zipCode', 'phone', 'insurances', 'ageGroups', 'populations', 'deliveryModes'] as const;
export function hasAnswer(value: unknown): boolean {
  return Array.isArray(value) ? stringList(value).length > 0 : typeof value === 'string' && !!value.trim();
}
export function sameAnswer(left: unknown, right: unknown): boolean {
  const comparable = (v: unknown) => Array.isArray(v) ? JSON.stringify(stringList(v).sort()) : typeof v === 'string' ? v.trim() : v;
  return comparable(left) === comparable(right);
}
export function onboardingAnswers(body: Record<string, unknown>) {
  const groups = patientGroups(body.ageGroups, body.populations);
  const answers: Record<string, string | string[]> = {
    practiceName: String(body.practiceName || '').trim(), practiceType: String(body.practiceType || ''),
    specialties: stringList(body.specialties), licensedStates: stringList(body.states).join(', '),
    city: stringList(body.serviceCities)[0] || '', zipCode: String(body.zipCode || ''), phone: String(body.phone || ''),
    insurances: stringList(body.insurances).join(', '), ...groups,
    deliveryModes: normalizeDeliveryModes(body.deliveryModes),
  };
  return Object.fromEntries(Object.entries(answers).filter(([, value]) => hasAnswer(value)));
}

export interface OnboardingForm {
  fullName: string; practiceName: string; practiceType: string; specialties: string[];
  ageGroups: string[]; populations: string[]; insurances: string[]; insuranceNotSure: boolean; states: string;
  serviceCities: string; zipCode: string; phone: string; preferredGoal: string; telehealth: string;
}
export const EMPTY_ONBOARDING: OnboardingForm = {
  fullName: '', practiceName: '', practiceType: 'solo', specialties: [], ageGroups: [], populations: [],
  insurances: [], insuranceNotSure: false, states: '', serviceCities: '', zipCode: '', phone: '', preferredGoal: '', telehealth: 'both',
};

export function prefillOnboarding(data: Record<string, any>, signupName: string, draft?: Partial<OnboardingForm>): OnboardingForm {
  const groups = patientGroups(data.ageGroups, data.populations);
  const saved: OnboardingForm = {
    ...EMPTY_ONBOARDING, fullName: data.fullName || signupName,
    practiceName: data.practiceName || '', practiceType: data.practiceType || 'solo',
    specialties: stringList(data.specialties), ...groups,
    insurances: insuranceList(data.insurances), insuranceNotSure: data.insuranceNotSure === true,
    states: data.licensedStates || '', serviceCities: stringList(data.serviceCities).join(', ') || data.city || '',
    phone: data.phone || '', zipCode: data.zipCode || '', telehealth: serviceModel(data.deliveryModes) || 'both',
  };
  if (!draft) return saved;
  // Explicit edits (including clearing a value) in this member's draft win.
  const merged = { ...saved, ...draft };
  const oldDraftGroups = patientGroups(draft.ageGroups ?? draft.populations, draft.ageGroups ? draft.populations : []);
  if (draft.ageGroups || draft.populations) Object.assign(merged, oldDraftGroups);
  return merged;
}
