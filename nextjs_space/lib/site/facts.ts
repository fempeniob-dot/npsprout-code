import { prisma } from '@/lib/db';
import { displayProviderName, realTestimonials } from '@/lib/website-placeholder-testimonials';
import { getPublicPracticeEmail } from '@/lib/np-inbox/mailbox';
import type { PracticeFacts } from '@/lib/site/generate';

/**
 * Build the grounded fact sheet the v2 site generator is allowed to use.
 * Everything here comes from the member's own profile / website settings —
 * the generator is forbidden from inventing anything not present in it.
 */
export async function buildPracticeFacts(userId: string): Promise<{ facts: PracticeFacts; missing: string[] } | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      firstName: true,
      lastName: true,
      email: true,
      practiceProfile: true,
      websiteSettings: { select: { providerPhotoUrl: true, testimonials: true, contactEmail: true } },
    },
  });
  if (!user) return null;
  const p: any = user.practiceProfile ?? {};
  const ws: any = user.websiteSettings ?? {};

  const deliveryModes: string[] = Array.isArray(p.deliveryModes) ? p.deliveryModes : [];
  const hasTele = deliveryModes.some((m: string) => /tele|virtual|online/i.test(m));
  const hasInPerson = deliveryModes.some((m: string) => /person|office/i.test(m));
  const careModel: PracticeFacts['careModel'] = hasTele && hasInPerson ? 'both' : hasTele ? 'telehealth' : hasInPerson ? 'in-person' : 'both';

  const providerName = displayProviderName(user) || '';
  const practiceName = String(p.practiceName || '').trim() || (providerName ? `${providerName}, PMHNP` : '');

  const testimonials = realTestimonials((ws.testimonials as any[]) ?? []).map((t: any) => ({
    name: String(t.name),
    quote: String(t.quote),
    context: t.context ? String(t.context) : undefined,
  }));

  const facts: PracticeFacts = {
    practiceName,
    providerName,
    credentials: Array.isArray(p.credentials) && p.credentials.length ? p.credentials : Array.isArray(p.certifications) ? p.certifications : [],
    city: Array.isArray(p.serviceCities) && p.serviceCities[0] ? String(p.serviceCities[0]) : '',
    state: Array.isArray(p.states) && p.states[0] ? String(p.states[0]) : undefined,
    phone: p.phone || undefined,
    email: (await getPublicPracticeEmail(userId)) || p.contactEmail || ws.contactEmail || user.email || undefined,
    bookingUrl: p.bookingLink || undefined,
    specialties: Array.isArray(p.specialties) ? p.specialties : [],
    insurances: Array.isArray(p.insurances) ? p.insurances : [],
    telehealthStates: Array.isArray(p.states) ? p.states : [],
    careModel,
    languages: Array.isArray(p.languages) ? p.languages : [],
    ageGroups: Array.isArray(p.ageGroups) ? p.ageGroups : [],
    yearsExperience: typeof p.yearsExperience === 'number' ? p.yearsExperience : null,
    education: p.education || null,
    bio: p.bio || null,
    tagline: p.tagline || null,
    acceptingNewPatients: typeof p.acceptingNewPatients === 'boolean' ? p.acceptingNewPatients : null,
    officeHours: p.officeHours || null,
    feeModels: Array.isArray(p.feeModels) ? p.feeModels : [],
    providerPhotoUrl: ws.providerPhotoUrl || null,
    logoUrl: p.logoUrl || null,
    testimonials,
  };

  const missing: string[] = [];
  if (!facts.practiceName) missing.push('practiceName');
  if (!facts.providerName) missing.push('providerName');
  if (!facts.specialties.length) missing.push('specialties');
  if (!facts.telehealthStates.length && !facts.city) missing.push('location');
  if (!facts.phone && !facts.email && !facts.bookingUrl) missing.push('contact');

  return { facts, missing };
}

export function slugForPractice(practiceName: string, userId: string): string {
  const base = (practiceName || 'practice')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'practice';
  return `${base}-${userId.slice(0, 6)}`;
}
