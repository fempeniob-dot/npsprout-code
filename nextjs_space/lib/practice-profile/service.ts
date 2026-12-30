/**
 * Practice profile service — the ONE read/write path for Practice Information.
 *
 * PracticeProfile (plus the additive PracticeInterviewState / ProfileConsent /
 * PracticeContentDraft tables) is the canonical record. The Home hub form
 * (`/api/practice-assets`) and the Practice Interview Agent (`/api/practice-interview/*`)
 * both call `savePracticeAnswers` with the same body keys, so nothing can drift.
 *
 * The body shape and every normalisation rule below were lifted verbatim from the
 * previous `/api/practice-assets` PUT handler; behaviour is unchanged for the form.
 */
import { prisma } from '@/lib/db';
import { freeAddress } from '@/lib/website-workspace/address';
import { practiceInformationComplete, practiceInformationChecks } from '@/lib/journey';
import { phoneValidationError } from '@/lib/phone-validation';
import { patientGroups, normalizeDeliveryModes } from '@/lib/practice-answer-options';
import { insuranceList, insuranceNotSure, insuranceMetadata } from '@/lib/insurance-options';
import type { PracticeProfile, User, WebsiteSettings } from '@prisma/client';

import { DONE_FOR_YOU_CONSENT_KEY, DONE_FOR_YOU_CONSENT_TEXT, PUBLIC_ADDRESS_CONSENT_KEY } from './consent';
export { DONE_FOR_YOU_CONSENT_KEY, DONE_FOR_YOU_CONSENT_TEXT, PUBLIC_ADDRESS_CONSENT_KEY, PUBLIC_ADDRESS_CONSENT_TEXT } from './consent';

function firstOr(arr: unknown, fallback = ''): string {
  return Array.isArray(arr) && arr.length > 0 ? String(arr[0] ?? '') : fallback;
}

/** The flat Practice Information view the hub form and the interview both read. */
export function practiceAssetsView(
  user: Pick<User, 'id' | 'email' | 'name'>,
  p: PracticeProfile | null,
  w: WebsiteSettings | null,
) {
  return {
    hasPracticeProfile: !!p,
    fullName: user.name ?? '',
    serviceCities: p?.serviceCities ?? [],
    onboardingAnswers: p?.onboardingAnswers ?? {},
    practiceName: p?.practiceName ?? '',
    specialties: p?.specialties ?? [],
    city: firstOr(p?.serviceCities),
    state: firstOr(p?.states),
    zipCode: p?.zipCode ?? '',
    contactEmail: p?.contactEmail ?? w?.contactEmail ?? user.email ?? '',
    phone: p?.phone ?? w?.contactPhone ?? '',
    website: p?.website ?? '',
    bookingLink: p?.bookingLink ?? w?.bookingUrl ?? '',
    tagline: p?.tagline ?? '',
    brandColor: p?.brandColor ?? w?.primaryColor ?? '#6B46C1',
    logoUrl: p?.logoUrl ?? '',
    providerPhotoUrl: w?.providerPhotoUrl ?? '',
    accountEmail: user.email ?? '',
    // Directory listing intake
    npi: p?.npi ?? '',
    licensedStates: (p?.licenseStates?.length ? p.licenseStates : (p?.states ?? [])).join(', '),
    insurances: (p?.insurancePanels?.length ? p.insurancePanels : (p?.insurances ?? [])).join(', '),
    insuranceNotSure: !p?.insurancePanels?.length && !p?.insurances?.length && insuranceNotSure(p?.onboardingAnswers),
    fees: (p?.feeModels ?? []).join(', '),
    yearsExperience: p?.yearsExperience != null ? String(p.yearsExperience) : '',
    bio: p?.bio ?? '',
    intakeNote: p?.listingsIntakeNote ?? '',
    authorized: !!p?.listingsIntakeAt,
    // Practice Information
    practiceType: p?.practiceType ?? 'solo',
    streetAddress: p?.streetAddress ?? '',
    suite: p?.suite ?? '',
    licenseNumber: p?.licenseNumber ?? '',
    credentials: p?.credentials ?? [],
    education: p?.education ?? '',
    certifications: (p?.certifications ?? []).join(', '),
    languages: p?.languages ?? [],
    ...patientGroups(p?.ageGroups, p?.populations),
    deliveryModes: normalizeDeliveryModes(p?.deliveryModes),
    acceptingNewPatients: p?.acceptingNewPatients ?? null,
    officeHours: p?.officeHours ?? '',
    // First-run state
    welcomeSeen: !!p?.welcomeSeenAt,
    practiceInfoSkipped: !!p?.practiceInfoSkippedAt,
    interviewCompleted: !!p?.interviewCompletedAt,
    // A published NP Sprout website replaces the Brand Kit "Website (optional)" link.
    internalSitePublished: !!w?.published,
    internalSiteSlug: w?.slug ?? '',
  };
}

export type PracticeAssetsView = ReturnType<typeof practiceAssetsView>;

/** Canonical profile for a member: the flat view plus consent and interview state. */
export async function getCanonicalProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { practiceProfile: true, websiteSettings: true, practiceInterviewState: true },
  });
  if (!user) return null;
  const consents = await prisma.profileConsent.findMany({
    where: { userId, revokedAt: null },
    orderBy: { acceptedAt: 'desc' },
    select: { consentKey: true, version: true, acceptedAt: true },
  });
  const profile = user.practiceProfile;
  const view = practiceAssetsView(user, profile, user.websiteSettings);
  return {
    user: { id: user.id, email: user.email, name: user.name },
    profile,
    view,
    checks: practiceInformationChecks(profile),
    informationComplete: practiceInformationComplete(profile),
    consents,
    hasConsent: (key: string) => consents.some(c => c.consentKey === key),
    interview: user.practiceInterviewState,
  };
}

/**
 * Public-safe projection: street, suite and ZIP are omitted unless the member
 * explicitly consented to a public address. Fails private.
 */
export async function getPublicProfile(userId: string) {
  const canonical = await getCanonicalProfile(userId);
  if (!canonical) return null;
  const { view } = canonical;
  const addressPublic = canonical.hasConsent(PUBLIC_ADDRESS_CONSENT_KEY);
  return {
    practiceName: view.practiceName,
    specialties: view.specialties,
    city: view.city,
    state: view.state,
    zipCode: addressPublic ? view.zipCode : '',
    streetAddress: addressPublic ? view.streetAddress : '',
    suite: addressPublic ? view.suite : '',
    addressPublic,
    phone: view.phone,
    bookingLink: view.bookingLink,
    website: view.website,
    tagline: view.tagline,
    bio: view.bio,
    credentials: view.credentials,
    languages: view.languages,
    ageGroups: view.ageGroups,
    populations: view.populations,
    deliveryModes: view.deliveryModes,
    acceptingNewPatients: view.acceptingNewPatients,
    insurances: view.insurances,
    fees: view.fees,
    officeHours: view.officeHours,
    logoUrl: view.logoUrl,
  };
}

export type SaveResult =
  | { ok: true; profile: PracticeProfile; informationComplete: boolean; missingInformation: string[] }
  | { ok: false; status: number; error: string; field?: string };

/**
 * Save a partial set of Practice Information answers. Every key is optional and
 * `undefined` means "leave untouched" — identical to the hub form's PUT body.
 */
export async function savePracticeAnswers(
  user: Pick<User, 'id' | 'name'>,
  body: Record<string, any>,
  options: { source?: 'form' | 'interview' } = {},
): Promise<SaveResult> {
  const phoneError = phoneValidationError(body?.phone);
  if (phoneError) return { ok: false, status: 400, error: phoneError, field: 'phone' };

  const str = (v: unknown): string | undefined =>
    v === undefined ? undefined : String(v ?? '').trim();
  const arr = (v: unknown): string[] | undefined =>
    v === undefined ? undefined : (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);

  const practiceName = str(body?.practiceName);
  const specialties = arr(body?.specialties);
  const city = str(body?.city);
  const state = str(body?.state);
  const zipCode = str(body?.zipCode);
  const contactEmail = str(body?.contactEmail);
  const phone = str(body?.phone);
  const website = str(body?.website);
  const bookingLink = str(body?.bookingLink);
  const tagline = str(body?.tagline);
  const brandColor = str(body?.brandColor);
  const logoUrl = str(body?.logoUrl);

  // Directory listing intake fields
  const splitList = (v: unknown): string[] | undefined =>
    v === undefined ? undefined : Array.isArray(v) ? v.map((s) => String(s).trim()).filter(Boolean) : String(v ?? '').split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean);
  const npi = str(body?.npi);
  const licensedStates = splitList(body?.licensedStates);
  if (body?.insuranceNotSure !== undefined && typeof body.insuranceNotSure !== 'boolean') return { ok: false, status: 400, error: 'Insurance status must be true or false.' };
  const insuranceChanged = body?.insurances !== undefined || body?.insuranceNotSure !== undefined;
  const insurances = body?.insuranceNotSure === true ? [] : body?.insurances === undefined ? undefined : insuranceList(body.insurances);
  const fees = splitList(body?.fees);
  const bio = str(body?.bio);
  const intakeNote = str(body?.intakeNote);
  const yearsRaw = body?.yearsExperience;
  const yearsExperience =
    yearsRaw === undefined || String(yearsRaw ?? '').trim() === ''
      ? undefined
      : Number.parseInt(String(yearsRaw), 10);
  const authorized = body?.authorized === undefined ? undefined : Boolean(body.authorized);

  // Practice Information fields
  const practiceType = str(body?.practiceType);
  const streetAddress = str(body?.streetAddress);
  const suite = str(body?.suite);
  const licenseNumber = str(body?.licenseNumber);
  const credentials = arr(body?.credentials);
  const education = str(body?.education);
  const certifications = splitList(body?.certifications);
  const languages = arr(body?.languages);
  const ageGroups = arr(body?.ageGroups);
  const populations = arr(body?.populations);
  const deliveryModes = body?.deliveryModes === undefined ? undefined : normalizeDeliveryModes(body.deliveryModes);
  const acceptingNewPatients =
    body?.acceptingNewPatients === undefined || body?.acceptingNewPatients === null
      ? undefined
      : Boolean(body.acceptingNewPatients);
  const officeHours = str(body?.officeHours);
  // First-run flags (write-once timestamps)
  const welcomeSeen = body?.welcomeSeen === true;
  const practiceInfoSkipped = body?.practiceInfoSkipped === true;
  const interviewCompleted = body?.interviewCompleted === true;

  // --- PracticeProfile (source of truth for the hub) ---
  const profileData: Record<string, any> = {};
  if (practiceName !== undefined) profileData.practiceName = practiceName || null;
  if (specialties !== undefined) profileData.specialties = specialties;
  // `city` is the first service city; keep any additional service cities already saved.
  const existingProfile = city !== undefined || licensedStates !== undefined || authorized || insuranceChanged
    ? await prisma.practiceProfile.findUnique({ where: { userId: user.id }, select: { serviceCities: true, states: true, listingsIntakeAt: true, onboardingAnswers: true } })
    : null;
  if (city !== undefined) {
    const rest = (existingProfile?.serviceCities ?? []).slice(1).filter((c) => c.trim().toLowerCase() !== city.toLowerCase());
    profileData.serviceCities = city ? [city, ...rest] : rest;
  }
  if (state !== undefined) profileData.states = state ? [state] : [];
  if (zipCode !== undefined) profileData.zipCode = zipCode || null;
  if (contactEmail !== undefined) profileData.contactEmail = contactEmail || null;
  if (phone !== undefined) profileData.phone = phone || null;
  if (website !== undefined) {
    // Locked once the NP Sprout website is published (it becomes the practice website).
    const site = await prisma.websiteSettings.findUnique({ where: { userId: user.id }, select: { published: true } });
    if (!site?.published) profileData.website = website || null;
  }
  if (bookingLink !== undefined) profileData.bookingLink = bookingLink || null;
  if (tagline !== undefined) profileData.tagline = tagline || null;
  if (brandColor !== undefined) profileData.brandColor = brandColor || null;
  if (logoUrl !== undefined) profileData.logoUrl = logoUrl || null;

  // Directory listing intake
  if (npi !== undefined) profileData.npi = npi || null;
  if (licensedStates !== undefined) {
    profileData.licenseStates = licensedStates;
    // GET reads states[0] as the practice location. Keep its primary state
    // separate from license order, or a reload pairs the wrong state with the
    // saved city/ZIP and the address picker then replaces the member's ZIP.
    if (licensedStates.length > 0) {
      const primaryState = state || existingProfile?.states[0];
      profileData.states = primaryState
        ? [primaryState, ...licensedStates.filter(value => value !== primaryState)]
        : licensedStates;
    }
  }
  if (insurances !== undefined) {
    profileData.insurancePanels = insurances;
    profileData.insurances = insurances;
  }
  if (insuranceChanged) profileData.onboardingAnswers = insuranceMetadata(existingProfile?.onboardingAnswers, body.insuranceNotSure === true);
  if (fees !== undefined) profileData.feeModels = fees;
  if (bio !== undefined) profileData.bio = bio || null;
  if (intakeNote !== undefined) profileData.listingsIntakeNote = intakeNote || null;
  if (yearsExperience !== undefined)
    profileData.yearsExperience = Number.isNaN(yearsExperience) ? null : yearsExperience;

  // Practice Information
  if (practiceType !== undefined && practiceType) profileData.practiceType = practiceType;
  if (streetAddress !== undefined) profileData.streetAddress = streetAddress || null;
  if (suite !== undefined) profileData.suite = suite || null;
  if (licenseNumber !== undefined) profileData.licenseNumber = licenseNumber || null;
  if (credentials !== undefined) profileData.credentials = credentials;
  if (education !== undefined) profileData.education = education || null;
  if (certifications !== undefined) profileData.certifications = certifications;
  if (languages !== undefined) profileData.languages = languages;
  if (ageGroups !== undefined || populations !== undefined) {
    const existingGroups = await prisma.practiceProfile.findUnique({ where: { userId: user.id }, select: { ageGroups: true, populations: true } });
    Object.assign(profileData, patientGroups(ageGroups ?? existingGroups?.ageGroups, populations ?? existingGroups?.populations));
  }
  if (deliveryModes !== undefined) profileData.deliveryModes = deliveryModes;
  if (acceptingNewPatients !== undefined) profileData.acceptingNewPatients = acceptingNewPatients;
  if (officeHours !== undefined) profileData.officeHours = officeHours || null;
  if (welcomeSeen) profileData.welcomeSeenAt = new Date();
  if (practiceInfoSkipped) profileData.practiceInfoSkippedAt = new Date();
  if (interviewCompleted) profileData.interviewCompletedAt = new Date();

  // Authorization stamps the intake time once (kept, not cleared, if unchecked later).
  if (authorized && !existingProfile?.listingsIntakeAt) profileData.listingsIntakeAt = new Date();

  const savedProfile = await prisma.practiceProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, practiceType: 'solo', ...profileData },
    update: profileData,
  });

  // Versioned consent record: the exact sentence shown is stored with each new acceptance.
  if (authorized) {
    const existing = await prisma.profileConsent.findFirst({ where: { userId: user.id, consentKey: DONE_FOR_YOU_CONSENT_KEY, revokedAt: null }, select: { id: true } });
    if (!existing) {
      await prisma.profileConsent.create({ data: { userId: user.id, consentKey: DONE_FOR_YOU_CONSENT_KEY, version: 1, text: DONE_FOR_YOU_CONSENT_TEXT, source: options.source ?? 'form' } });
    }
  }

  // --- Mirror shared brand fields onto WebsiteSettings ---
  const wData: Record<string, any> = {};
  if (brandColor !== undefined && brandColor) wData.primaryColor = brandColor;
  if (contactEmail !== undefined) wData.contactEmail = contactEmail || null;
  if (phone !== undefined) wData.contactPhone = phone || null;
  if (bookingLink !== undefined && bookingLink) wData.bookingUrl = bookingLink;
  if (Object.keys(wData).length > 0) {
    const existing = await prisma.websiteSettings.findUnique({ where: { userId: user.id } });
    if (existing) {
      await prisma.websiteSettings.update({ where: { userId: user.id }, data: wData });
    } else {
      // Slug is required + unique. Derive a stable, collision-resistant one.
      const base = (practiceName || user.name || 'practice')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'practice';
      // An address another practice has or had is never given out again.
      await prisma.$transaction(async tx => {
        const slug = await freeAddress(tx, user.id, `${base}-${user.id.slice(-6)}`);
        await tx.websiteSettings.create({ data: { userId: user.id, slug, ...wData } });
      }, { maxWait: 5000, timeout: 15_000 });
    }
  }

  return {
    ok: true,
    profile: savedProfile,
    informationComplete: practiceInformationComplete(savedProfile),
    missingInformation: practiceInformationChecks(savedProfile).filter(check => !check.done).map(check => check.label),
  };
}
