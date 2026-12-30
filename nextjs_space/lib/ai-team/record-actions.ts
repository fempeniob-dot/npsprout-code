import { prisma } from '@/lib/db';
import { WebsiteEditError, promisedOutcome } from '@/lib/visual-builder/edit';
import { stable } from '@/lib/visual-builder/comparison';
import type { DirectChange } from './direct-changes';

/** Practice details and referral contacts an agent may change on request, each with a way back. */
const PRACTICE_LABELS = {
  practiceName: 'practice name', tagline: 'tagline', bio: 'bio', bookingLink: 'booking link', website: 'website address',
  phone: 'phone', contactEmail: 'contact email', specialties: 'specialties', serviceCities: 'cities served', brandColor: 'brand colour',
  insurances: 'insurance plans', officeHours: 'office hours', acceptingNewPatients: 'accepting new patients',
} as const;
export type PracticePatch = Partial<Record<keyof typeof PRACTICE_LABELS, unknown>>;
type Fields = Record<string, unknown>;

const say = (value: unknown): string => (value === null || value === undefined || value === '' ? 'empty' : value === true ? 'yes' : value === false ? 'no' : Array.isArray(value) ? value.join(', ') || 'empty' : String(value)).slice(0, 2500);
const change = (value: Omit<DirectChange, 'id' | 'status' | 'at' | 'live'>): DirectChange => ({ id: crypto.randomUUID(), status: 'done', live: true, at: Date.now(), ...value });

/** These two decide where patients end up, so they wait for one tap. */
export const practiceReasons = (patch: PracticePatch) => [
  ...('bookingLink' in patch ? ['This changes where patients book.'] : []),
  ...('website' in patch ? ['This changes the website address your practice gives out.'] : []),
];

export async function changePractice(userId: string, patch: PracticePatch): Promise<DirectChange> {
  for (const key of ['tagline', 'bio'] as const) { const promise = typeof patch[key] === 'string' ? promisedOutcome(patch[key] as string) : null; if (promise) throw new WebsiteEditError(`"${promise}" promises a medical result, so it can't go in the practice details.`); }
  return prisma.$transaction(async tx => {
    const was = await tx.practiceProfile.findUnique({ where: { userId } }) as Fields | null;
    const fields = (Object.keys(patch) as (keyof typeof PRACTICE_LABELS)[]).filter(key => stable(was?.[key] ?? null) !== stable(patch[key]));
    if (!fields.length) throw new WebsiteEditError('The practice details already say that, so there was nothing to change.');
    const next = Object.fromEntries(fields.map(key => [key, patch[key]]));
    await tx.practiceProfile.upsert({ where: { userId }, create: { userId, ...next }, update: next });
    const before = Object.fromEntries(fields.map(key => [key, was?.[key] ?? (Array.isArray(patch[key]) ? [] : null)]));
    return change({
      kind: 'practice', title: `Updated your ${fields.map(key => PRACTICE_LABELS[key]).join(', ')}`,
      lines: fields.map(key => `${PRACTICE_LABELS[key][0].toUpperCase()}${PRACTICE_LABELS[key].slice(1)}: ${say(before[key])} → ${say(next[key])}`),
      href: '/practice-info', undo: { before, after: next },
    });
  });
}

/** Swaps fields back only while nobody has touched them since. */
const untouched = (current: Fields, expected: Fields) => Object.keys(expected).every(key => stable(current[key] ?? null) === stable(expected[key] ?? null));
const MOVED_ON = 'This was changed again after that, so I left it as it is.';

const CONTACT_LABELS: Record<string, string> = { name: 'name', practiceName: 'practice', specialty: 'specialty', email: 'email', phone: 'phone', city: 'city', state: 'state', website: 'website', stage: 'stage', notes: 'notes' };
const STAGES: Record<string, string> = { to_contact: 'to contact', contacted: 'contacted', replied: 'replied', meeting: 'meeting', partner: 'partner', not_a_fit: 'not a fit' };

export function contactAdded(contact: { id: string; name: string }, data: Fields): DirectChange {
  return change({ kind: 'referral', title: `Added ${contact.name} to your referral list`, lines: [`Added ${contact.name}${data.practiceName ? ` at ${data.practiceName}` : ''}`], href: '/referrals', undo: { created: contact.id, data } });
}
export async function changeContact(userId: string, contactId: string, patch: Fields): Promise<DirectChange> {
  return prisma.$transaction(async tx => {
    const was = await tx.referralContact.findFirst({ where: { id: contactId, userId } }) as (Fields & { id: string; name: string }) | null;
    if (!was) throw new WebsiteEditError('Contact not found.');
    const fields = Object.keys(patch).filter(key => key in CONTACT_LABELS && stable(was[key] ?? null) !== stable(patch[key]));
    if (!fields.length) throw new WebsiteEditError('That contact already says that, so there was nothing to change.');
    const after = Object.fromEntries(fields.map(key => [key, patch[key]])), before = Object.fromEntries(fields.map(key => [key, was[key] ?? null]));
    await tx.referralContact.update({ where: { id: was.id }, data: after });
    const show = (key: string, value: unknown) => (key === 'stage' ? STAGES[String(value)] ?? say(value) : say(value));
    return change({ kind: 'referral', title: `Updated ${was.name}`, lines: fields.map(key => `${was.name}, ${CONTACT_LABELS[key]}: ${show(key, before[key])} → ${show(key, after[key])}`), href: '/referrals', undo: { contactId: was.id, before, after } });
  });
}

/** Returns the undo record to keep, because putting a removed contact back gives it a new id. */
export async function turnRecordChange(userId: string, item: DirectChange, direction: 'UNDO' | 'REDO'): Promise<Record<string, unknown>> {
  const undo = item.undo as { before?: Fields; after?: Fields; contactId?: string; created?: string; data?: Fields } | undefined;
  if (!undo) throw new WebsiteEditError("This change can't be undone from here.");
  return prisma.$transaction(async tx => {
    if (undo.created) {
      if (direction === 'REDO') { const made = await tx.referralContact.create({ data: { ...(undo.data as any), userId }, select: { id: true } }); return { ...undo, created: made.id }; }
      const contact = await tx.referralContact.findFirst({ where: { id: undo.created, userId }, include: { _count: { select: { activities: true, mailCampaigns: true, outreachEmails: true, outreachReplies: true } } } });
      if (!contact) throw new WebsiteEditError('That contact was already removed.');
      if (Object.values(contact._count).some(Boolean) || !untouched(contact as unknown as Fields, undo.data || {})) throw new WebsiteEditError(`${contact.name} has been worked on since, so I left the contact in your list.`);
      await tx.referralContact.delete({ where: { id: contact.id } });
      return undo;
    }
    const [from, to] = direction === 'UNDO' ? [undo.after!, undo.before!] : [undo.before!, undo.after!];
    if (item.kind === 'practice') {
      const now = await tx.practiceProfile.findUnique({ where: { userId } }) as Fields | null;
      if (!now || !untouched(now, from)) throw new WebsiteEditError(MOVED_ON);
      await tx.practiceProfile.update({ where: { userId }, data: to as any });
    } else {
      const now = await tx.referralContact.findFirst({ where: { id: undo.contactId, userId } }) as Fields | null;
      if (!now || !untouched(now, from)) throw new WebsiteEditError(MOVED_ON);
      await tx.referralContact.update({ where: { id: undo.contactId }, data: to as any });
    }
    return undo;
  });
}
