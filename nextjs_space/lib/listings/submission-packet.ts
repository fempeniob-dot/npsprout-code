import type { PracticeProfile } from '@prisma/client';

/** Facts only: no generated credentials, inferred consent, or personal-email fallback. */
export function submissionPacket(
  member: { firstName?: string | null; lastName?: string | null; name?: string | null },
  profile: Partial<PracticeProfile> | null,
  accountEmail: string | null,
) {
  const p = profile ?? {};
  const fields: { label: string; value: string; over: boolean }[] = [];
  const add = (label: string, value: unknown) => fields.push({ label, value: Array.isArray(value) ? value.join('\n') : value == null ? '' : String(value), over: false });
  add('First name', member.firstName);
  add('Last name', member.lastName);
  add('Provider name', [member.firstName, member.lastName].filter(Boolean).join(' ') || member.name);
  add('Registration email', accountEmail);
  add('Practice name', p.practiceName);
  add('Credentials', p.credentials);
  add('NPI', p.npi);
  add('License number', p.licenseNumber);
  add('Licensed states', p.licenseStates?.length ? p.licenseStates : p.states);
  add('Phone', p.phone);
  add('Street address', [p.streetAddress, p.suite].filter(Boolean).join(' '));
  add('Cities served', p.serviceCities);
  add('ZIP code', p.officeZip || p.zipCode);
  add('Website', p.website);
  add('Booking link', p.bookingLink);
  add('Bio', p.bio);
  add('Specialties', p.topSpecialties?.length ? p.topSpecialties : p.specialties);
  add('Insurance accepted', p.insurancePanels?.length ? p.insurancePanels : p.insurances);
  add('Fee model', p.feeModels?.length ? p.feeModels : p.feeModel);
  add('Education', p.education);
  add('Certifications', p.certifications);
  add('Languages', p.languages);
  add('Ages served', p.ageGroups);
  add('Delivery modes', p.deliveryModes);
  add('Accepting new patients', p.acceptingNewPatients == null ? null : p.acceptingNewPatients ? 'Yes' : 'No');
  add('Office hours', p.officeHours);
  const needed = ['Provider name', 'Practice name', 'Phone', 'Licensed states', 'ZIP code', 'Bio', 'Specialties'];
  const missing = fields.filter(f => needed.includes(f.label) && !f.value.trim()).map(f => f.label);
  const teamTasks = [
    ...(!accountEmail ? ['Prepare the designated listings email before registration.'] : []),
    'Check this directory accepts the provider’s credential and services; a waitlist is not a submission.',
    'Confirm authorization, directory terms, required verification and any fees with the member before submitting.',
    'Review the saved facts and the directory’s own required fields. Never invent missing information.',
  ];
  return { fields, missing, teamTasks, ready: missing.length === 0 && !!accountEmail, source: 'Practice Information', accountEmail };
}
export type SubmissionPacket = ReturnType<typeof submissionPacket>;

export function memberListingStage(status: string | null | undefined, missing: string[] = []) {
  if (status === 'live') return 'Live';
  if (status === 'submitted') return 'Submitted';
  if (status === 'paused') return 'Paused';
  if (status === 'needs_np_action' || (['assist_requested', 'assist_in_progress'].includes(status || '') && missing.length)) return 'Needs information';
  if (status === 'assist_in_progress' || status === 'in_progress') return 'Preparing';
  return 'Queued';
}
