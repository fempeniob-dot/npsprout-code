import { prisma } from '@/lib/db';
import { insuranceLabel, insuranceList, isPaymentOption } from '@/lib/insurance-options';
import { normalizeDeliveryModes, patientGroups, stringList } from '@/lib/practice-answer-options';
import { PUBLIC_ADDRESS_CONSENT_KEY } from '@/lib/practice-profile/consent';
import { US_STATES } from '@/lib/us-states';

/**
 * Everything the first draft may say about a practice. It is copied from the Practice Information and
 * never completed: what is empty here is left out of the draft, or marked in it as missing.
 */
export type StartFacts = {
  owner: string; practice: string; credentials: string[]; team: boolean;
  services: string[]; ages: string[]; groups: string[];
  video: boolean; office: boolean; states: string[]; licensed: boolean; cities: string[];
  /** Only with the member's saved consent to show it, and only when visits take place there. */
  address: string;
  phone: string; email: string; booking: string;
  bio: string; education: string; years: number | null; languages: string[];
  plans: string[]; payment: string[]; hours: string; accepting: boolean | null;
};

type Row = Record<string, any> | null | undefined;
const line = (value: unknown, max = 200) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const unique = (list: string[]) => list.filter((item, index) => list.findIndex(other => other.toLowerCase() === item.toLowerCase()) === index);
const state = (value: string) => US_STATES.find(item => item.code === value.trim().toUpperCase())?.name || value.trim();
const https = (value: unknown) => { const link = line(value, 500); return /^https?:\/\/[^\s<>"'`\\]+$/i.test(link) ? link : ''; };

export function factsFrom(user: Row, profile: Row, addressPublic = false): StartFacts {
  const p = profile || {}, modes = normalizeDeliveryModes(p.deliveryModes), who = patientGroups(p.ageGroups, p.populations);
  const paid = insuranceList(stringList(p.insurancePanels).length ? p.insurancePanels : p.insurances);
  const licensed = stringList(p.licenseStates), office = modes.includes('In-person');
  const street = [line(p.streetAddress), line(p.suite)].filter(Boolean).join(', '), city = stringList(p.serviceCities)[0] || '';
  const lead = [p.credentials, p.certifications].map(stringList).find(list => list.length) || [];
  return {
    owner: line(user?.name) || [line(user?.firstName), line(user?.lastName)].filter(Boolean).join(' '),
    practice: line(p.practiceName), credentials: unique(lead).slice(0, 6), team: p.practiceType === 'group',
    services: unique(stringList(p.specialties)).slice(0, 25), ages: who.ageGroups, groups: who.populations,
    video: modes.includes('Telehealth'), office,
    states: unique((licensed.length ? licensed : stringList(p.states)).map(state)), licensed: licensed.length > 0, cities: stringList(p.serviceCities),
    address: addressPublic && office && street ? [street, city, line(p.zipCode)].filter(Boolean).join(', ') : '',
    phone: line(p.phone, 40), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(line(p.contactEmail)) ? line(p.contactEmail) : '', booking: https(p.bookingLink),
    bio: typeof p.bio === 'string' ? p.bio.replace(/\r/g, '').trim().slice(0, 4000) : '', education: line(p.education, 300),
    years: Number.isInteger(p.yearsExperience) && p.yearsExperience > 0 ? p.yearsExperience : null, languages: unique(stringList(p.languages)).filter(item => item !== 'Other'),
    plans: paid.filter(item => !isPaymentOption(item)).map(insuranceLabel), payment: unique([...paid.filter(isPaymentOption), ...stringList(p.feeModels)]),
    hours: line(p.officeHours, 400), accepting: typeof p.acceptingNewPatients === 'boolean' ? p.acceptingNewPatients : null,
  };
}

/** The saved Practice Information. The sign-in email is never used: it was not given for patients. */
export async function readFacts(userId: string): Promise<StartFacts | null> {
  const [user, consent] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, firstName: true, lastName: true, practiceProfile: true } }),
    prisma.profileConsent.findFirst({ where: { userId, consentKey: PUBLIC_ADDRESS_CONSENT_KEY, revokedAt: null }, select: { id: true } }),
  ]);
  return user && factsFrom(user, user.practiceProfile, !!consent);
}

/** Webster needs a name and one service. Everything else can be added later. */
export const enoughToStart = (facts: StartFacts) => !!facts.owner && facts.services.length > 0;

// ── In words ─────────────────────────────────────────────────────────────────

/** "A", "A and B", "A, B and C". */
export const list = (items: string[]) => (items.length < 2 ? items[0] || '' : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
/** For the middle of a sentence. ADHD, PTSD/Trauma and names of people keep their capitals. */
export const lower = (value: string) => (/^[A-Z0-9]{2}|^LGBT/.test(value) ? value : value.charAt(0).toLowerCase() + value.slice(1));
export const psychiatric = (facts: StartFacts) => facts.credentials.some(item => /PMHNP|psychiatric/i.test(item));

const EVERYONE = ['Children (0–12)', 'Teens (13–17)', 'Adults (18–64)', 'Older adults (65+)'];
/** "adults", "children and teens", "people of all ages", or empty when the ages are not known. */
export const whoFor = (facts: StartFacts) => (EVERYONE.every(age => facts.ages.includes(age)) ? 'people of all ages' : list(facts.ages.map(age => lower(age.replace(/\s*\(.*\)$/, '')))));
/** A long list of states is a number in a sentence. The full list has its own place on the page. */
const places = (names: string[]) => (names.length > 4 ? `${names.length} states` : list(names));
/** "by video in Texas", "in person in Austin", or empty when it is not known. */
export function whereSeen(facts: StartFacts): string {
  const video = facts.video ? `by video${facts.states.length ? ` in ${places(facts.states)}` : ''}` : '';
  const office = facts.office ? `in person${facts.cities[0] ? ` in ${facts.cities[0]}` : ''}` : '';
  if (video || office) return [video, office].filter(Boolean).join(', and ');
  return facts.states.length ? `in ${places(facts.states)}` : '';
}
/** Exactly as in the Practice Information. A name that already carries its letters does not get them twice. */
export const signed = (facts: StartFacts) => [facts.owner, ...facts.credentials.filter(item => !facts.owner.toLowerCase().includes(item.toLowerCase()))].join(', ');
