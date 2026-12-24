import type { PracticeProfile, User } from '@prisma/client';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import { normalizeDeliveryModes } from '@/lib/practice-answer-options';

// Only first-party profile fields: never website-generated prose, inboxes or testimonials.
export function practiceSnapshot(user: Pick<User, 'name' | 'firstName' | 'lastName'>, p: PracticeProfile | null): PracticeFacts {
  const modes = normalizeDeliveryModes(p?.deliveryModes);
  const tele = modes.includes('Telehealth'), office = modes.includes('In-person');
  const answers = p?.onboardingAnswers as Record<string, unknown> | null;
  const insuranceNotSure = answers?.insuranceNotSure === true;
  return {
    clinicianName: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.name || '', lastName: user.lastName || '',
    credentials: p?.credentials || [], practiceName: p?.practiceName || '', phone: p?.phone || '',
    // No persisted address-publication consent exists in this pilot. Fail private.
    street: '', hideAddress: true, city: p?.serviceCities?.[0] || '', state: p?.states?.[0] || '', zip: '',
    websiteUrl: p?.website || '', bookingUrl: p?.bookingLink || '',
    visitMode: tele && office ? 'both' : tele ? 'telehealth' : office ? 'office' : 'unknown',
    licenseStates: p?.licenseStates?.length ? p.licenseStates : p?.states || [],
    insurances: insuranceNotSure ? [] : p?.insurances || [], insuranceNotSure,
    acceptingNewPatients: p?.acceptingNewPatients ?? null, specialties: p?.specialties || [],
    officeHours: p?.officeHours || null, feeModels: p?.feeModels || [], feeAmount: null, firstVisitDetails: null,
    provenance: { source: 'Practice Information', updatedAt: p?.updatedAt?.toISOString() || null, verification: 'Self-reported; clinician review required' },
  };
}
