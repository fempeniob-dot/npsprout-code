/**
 * Loads the member's practice branding for outreach emails from Practice Info /
 * Brand Kit (PracticeProfile) and the website settings. One place, so the
 * composer preview and the real send always render the same identity.
 */
import type { OutreachBrand } from '@/lib/referral-email-template';

type UserLike = {
  id: string;
  name: string | null;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  profileImageUrl?: string | null;
  image?: string | null;
  practiceProfile?: {
    practiceName?: string | null;
    certifications?: string[] | null;
    specialties?: string[] | null;
    topSpecialties?: string[] | null;
    tagline?: string | null;
    phone?: string | null;
    website?: string | null;
    bookingLink?: string | null;
    logoUrl?: string | null;
    brandColor?: string | null;
    streetAddress?: string | null;
    suite?: string | null;
    /** The office city and state are the first of each list, as on mailed cards. */
    serviceCities?: string[] | null;
    states?: string[] | null;
    officeZip?: string | null;
    zipCode?: string | null;
    insurances?: string[] | null;
    services?: string[] | null;
  } | null;
  websiteSettings?: {
    contactPhone?: string | null;
    bookingUrl?: string | null;
    providerPhotoUrl?: string | null;
    primaryColor?: string | null;
    slug?: string | null;
    published?: boolean | null;
  } | null;
};

export interface OutreachIdentity extends OutreachBrand {
  /** Full "Street, City, ST ZIP" when complete; null otherwise (compliance footer needs it). */
  postalAddress: string | null;
  /** Missing pieces the composer can nudge about. */
  missing: Array<'logo' | 'photo' | 'address' | 'phone' | 'website'>;
  acceptsInsurance: string[];
  treats: string[];
  senderFirstName: string;
}

export function loadOutreachIdentity(user: UserLike, appUrl?: string): OutreachIdentity {
  const p = user.practiceProfile;
  const w = user.websiteSettings;
  // Empty when the member saved no name. Sending is refused then, as it is without a postal address.
  const senderName = (user.name?.trim() || [user.firstName, user.lastName].filter(Boolean).join(' ')).trim();
  const specialtyList = (p?.specialties && p.specialties.length ? p.specialties : p?.topSpecialties) || [];
  const zip = p?.officeZip || p?.zipCode || '';
  const street = p?.streetAddress?.trim();
  const city = p?.serviceCities?.[0]?.trim();
  const state = p?.states?.[0]?.trim();
  const postalAddress = street && city && state && zip ? `${[street, p?.suite?.trim()].filter(Boolean).join(', ')}, ${city}, ${state} ${zip}` : null;
  const practiceSite = w?.slug && w?.published && appUrl ? `${appUrl.replace(/\/$/, '')}/practice/${w.slug}` : '';
  const missing: OutreachIdentity['missing'] = [];
  if (!p?.logoUrl) missing.push('logo');
  if (!(w?.providerPhotoUrl || user.profileImageUrl || user.image)) missing.push('photo');
  if (!postalAddress) missing.push('address');
  if (!(p?.phone || w?.contactPhone)) missing.push('phone');
  if (!(p?.website || practiceSite)) missing.push('website');
  return {
    senderName,
    senderFirstName: senderName.split(/\s+/)[0] || senderName,
    credentials: (p?.certifications && p.certifications[0]) || '',
    practiceName: p?.practiceName || '',
    specialty: specialtyList.slice(0, 2).join(' & '),
    tagline: p?.tagline || '',
    phone: p?.phone || w?.contactPhone || '',
    website: p?.website || practiceSite,
    bookingLink: p?.bookingLink || w?.bookingUrl || '',
    photoUrl: w?.providerPhotoUrl || user.profileImageUrl || user.image || '',
    logoUrl: p?.logoUrl || '',
    brandColor: p?.brandColor || w?.primaryColor || '#4254e4',
    postalAddress,
    missing,
    acceptsInsurance: (p?.insurances || []).slice(0, 4),
    treats: specialtyList.slice(0, 4),
  };
}

export const IDENTITY_INCLUDE = { practiceProfile: true, websiteSettings: true } as const;
