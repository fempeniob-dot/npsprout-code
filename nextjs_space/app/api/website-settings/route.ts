export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { z } from 'zod';
import { ArchitectureSchema } from '@/lib/website-architecture';
import { phoneValidationError } from '@/lib/phone-validation';
import { brandSchema, contentSnapshot, publicationSnapshot, validEmbedUrl } from '@/lib/website-experience';
import { prisma } from '@/lib/db';
import { Prisma } from '@prisma/client';
import { recordEvent } from '@/lib/analytics/server';
import { ACTIVATION_EVENTS } from '@/lib/analytics/events';
import { isPremiumDesign } from '@/lib/website-template-gallery';
import { websitePlanAllows, upgradeRequired } from '@/lib/website-plan';
import { sanitizeVideoBlocks } from '@/lib/video-embed';
import { sanitizeSectionStyles, sanitizeImageMeta } from '@/lib/website-section-styles';
import { freeUserPreviewActive } from '@/lib/preview-actor';
import { profileSignature, profileSummaryLine } from '@/lib/website-from-profile';
import { changeAddress, cleanAddress, freeAddress } from '@/lib/website-workspace/address';

/** The practice details that savePracticeAnswers also keeps on this row. They may be saved here whatever builder the website is in. Everything else in this route is older website content. */
const PRACTICE_KEYS = ['contactEmail', 'contactPhone', 'bookingUrl', 'primaryColor'] as const;
class Refused extends Error { constructor(public status: number, public answer: { error: string; field?: string }) { super(answer.error); } }
const newBuilder = () => new Refused(409, { error: 'This was not saved. You have a website in My Website now, so change it there.' });
const taken = () => new Refused(409, { error: 'That website address is already in use. Choose a different address in Settings.', field: 'slug' });

/** The address goes first and on its own, because changeAddress has its own transaction. A refused address stops the whole request. */
async function moveAddress(websiteId: string, userId: string, address: string): Promise<void> {
  const result = await changeAddress(websiteId, userId, address).catch(e => { console.error('Website address:', e instanceof Error ? e.name : 'failed'); return 'failed' as const; });
  if (result === 'taken') throw taken();
  if (result === 'failed') throw new Refused(500, { error: "I couldn't confirm that your address changed. Nothing else was saved. Reload the page to check.", field: 'slug' });
}

/**
 * Locks the settings row and makes sure there is still no website in the new builder. A move also waits for this row,
 * and then sees that the older website changed. The new builder's own row is only read, so there is no lock to wait for in the other order.
 */
async function lockOlder(tx: Prisma.TransactionClient, websiteId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "WebsiteSettings" WHERE id = ${websiteId} FOR UPDATE`;
  if (await tx.visualWebsite.findUnique({ where: { id: websiteId }, select: { id: true } })) throw newBuilder();
}

// The editor canvas personalizes the site nav / About / credentials strip from
// the owner's account + practice profile. Without this the canvas falls back
// to "Your Name" / "Your Practice". Shared by GET and PUT so a save never
// strips the personalization out of the client's settings state.
const SETTINGS_INCLUDE = {
  servicePages: { orderBy: { sortOrder: 'asc' as const } },
  user: {
    select: {
      name: true, firstName: true, lastName: true, email: true,
      practiceProfile: {
        select: {
          practiceName: true, logoUrl: true, certifications: true, yearsExperience: true,
          insurances: true, states: true, serviceCities: true, specialties: true,
          phone: true, bookingLink: true, bio: true, education: true, credentials: true, acceptingNewPatients: true,
          zipCode: true, googlePlaceId: true,
        },
      },
    },
  },
};

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // Admin "New Free User" preview: a brand-new member has no website yet.
    if (freeUserPreviewActive(session)) return NextResponse.json(null);
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const settings = await prisma.websiteSettings.findUnique({
      where: { userId: user.id },
      include: SETTINGS_INCLUDE,
    });
    if (!settings) return NextResponse.json(null);
    // Compute a signature of the CURRENT Practice Information so the builder can
    // tell whether the profile changed since the site was last built/synced and
    // offer a gentle "update from my info" nudge. Full profile is fetched here
    // because SETTINGS_INCLUDE only carries the subset the canvas renders.
    const profile = await prisma.practiceProfile.findUnique({ where: { userId: user.id } });
    const profileSignatureCurrent = profileSignature(user, profile);
    const stored = (settings as any).profileSyncSignature as string | null;
    const profileChanged = !!stored && stored !== profileSignatureCurrent;
    return NextResponse.json({
      ...settings,
      profileSignatureCurrent,
      profileChanged,
      profileSummary: profileSummaryLine(user, profile),
    });
  } catch (error) {
    console.error('Get website settings error:', error);
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  let addressChanged = false;
  try {
    const session = await auth();
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { email: session.user.email } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'That request was not complete, so nothing was saved.' }, { status: 400 });
    const existing = await prisma.websiteSettings.findUnique({ where: { userId: user.id }, include: { servicePages: { select: { slug: true } } } });
    const inNewBuilder = !!existing && !!(await prisma.visualWebsite.findUnique({ where: { id: existing.id }, select: { id: true } }));
    // Before anything below fills in a field that was not sent.
    if (inNewBuilder) {
      const same = (key: string) => key === 'published' && body.published === existing.published;
      if (Object.keys(body).some(key => body[key] !== undefined && !same(key) && !['slug', 'expectedUpdatedAt', ...PRACTICE_KEYS].includes(key))) throw newBuilder();
    }
    if (body.siteArchitecture !== undefined && body.siteArchitecture !== null) {
      const parsed = ArchitectureSchema.safeParse(body.siteArchitecture);
      if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid website page map.' }, { status: 400 });
      body.siteArchitecture = parsed.data;
    }
    const phoneError = phoneValidationError(body?.contactPhone);
    if (phoneError) return NextResponse.json({ error: phoneError, field: 'contactPhone' }, { status: 400 });
    if (body.whatToExpect !== undefined) {
      const steps = z.array(z.object({ title: z.string().max(200), description: z.string().max(5000).optional() })).max(20).nullable().safeParse(body.whatToExpect);
      if (!steps.success) return NextResponse.json({ error: 'Each step needs a text heading and description (up to 20 steps).' }, { status: 400 });
      body.whatToExpect = steps.data;
    }
    if (body.brandStyle !== undefined && !brandSchema.safeParse(body.brandStyle).success) return NextResponse.json({ error: 'Choose one of the available brand styles.' }, { status: 400 });
    for (const key of ['seoTitle', 'seoDescription']) {
      if (body[key] !== undefined && (typeof body[key] !== 'string' || body[key].length > (key === 'seoTitle' ? 100 : 300))) return NextResponse.json({ error: 'Shorten the search title or description.' }, { status: 400 });
    }
    if (body.stickyBooking !== undefined && typeof body.stickyBooking !== 'boolean') return NextResponse.json({ error: 'Invalid mobile booking setting.' }, { status: 400 });
    // A blank editor submits an empty address. Preserve an existing address or
    // allocate one from the full unique user ID; never save the shared empty slug.
    const blankAddress = body.slug == null || (typeof body.slug === 'string' && !body.slug.trim());
    const address = blankAddress ? (existing && !existing.slug ? `practice-${user.id}` : null) : body.slug === existing?.slug ? null : cleanAddress(body.slug);
    if (!address && !blankAddress && body.slug !== existing?.slug) return NextResponse.json({ error: 'Use small letters, numbers and dashes in the website address. Start and end with a letter or a number, with 3 to 60 in total.', field: 'slug' }, { status: 400 });
    if (body.siteArchitecture?.pages?.some((p: any) => existing?.servicePages.some(s => s.slug === p.slug))) return NextResponse.json({ error: 'A page address is already used by an existing service page. Choose a different address to preserve its link.' }, { status: 400 });
    if (body.restoreVersionId) {
      if (!existing) return NextResponse.json({ error: 'Save a draft first.' }, { status: 409 });
      const version = await prisma.websiteVersion.findFirst({ where: { id: String(body.restoreVersionId), websiteSettingsId: existing.id } });
      if (!version) return NextResponse.json({ error: 'Version not found.' }, { status: 404 });
      const restored = contentSnapshot(version.content);
      if (isPremiumDesign(restored.designStyle) && restored.designStyle !== existing.designStyle && !websitePlanAllows(user.plan, 'premium-templates')) return NextResponse.json(upgradeRequired('premium-templates'), { status: 403 });
      if (!websitePlanAllows(user.plan, 'remove-badge')) restored.hideBuiltWith = existing.hideBuiltWith === true;
      if (body.expectedUpdatedAt !== existing.updatedAt.toISOString()) return NextResponse.json({ error: 'Your draft changed in another tab. Reload before restoring.' }, { status: 409 });
      const updated = await prisma.$transaction(async tx => {
        await lockOlder(tx, existing.id);
        const result = await tx.websiteSettings.updateMany({ where: { id: existing.id, updatedAt: existing.updatedAt }, data: { ...restored, ...(existing.published && !existing.publishedContent ? { publishedContent: contentSnapshot(existing) } : {}) } });
        if (!result.count) throw new Error('VERSION_CONFLICT');
        await tx.websiteVersion.create({ data: { websiteSettingsId: existing.id, name: 'Safety copy before restore', content: contentSnapshot(existing) } });
        return tx.websiteSettings.findUnique({ where: { id: existing.id }, include: SETTINGS_INCLUDE });
      });
      return NextResponse.json(updated);
    }
    // Publishing no longer hard-blocks on unfinished items: owners can publish
    // and fix the flagged items afterward (the UI surfaces them as a side
    // reminder). The live page is kept safe by publicationSnapshot(), which
    // strips anything that would break it for visitors (e.g. a broken booking
    // link). We still compute the issues so the response can carry them for the
    // client's post-publish nudge.
    if (isPremiumDesign(body?.designStyle) && body.designStyle !== existing?.designStyle && !websitePlanAllows(user.plan, 'premium-templates')) {
      return NextResponse.json(upgradeRequired('premium-templates'), { status: 403 });
    }
    if (body?.bookingUrl && !/^https?:\/\//i.test(body.bookingUrl)) {
      return NextResponse.json({ error: 'Use a complete appointment link starting with https:// or http://.' }, { status: 400 });
    }

    if (existing && inNewBuilder) {
      if (typeof body.expectedUpdatedAt === 'string' && body.expectedUpdatedAt !== existing.updatedAt.toISOString()) return NextResponse.json({ error: 'draft_conflict', updatedAt: existing.updatedAt.toISOString() }, { status: 409 });
      if (address) { await moveAddress(existing.id, user.id, address); addressChanged = address !== existing.slug; }
      const data = Object.fromEntries(PRACTICE_KEYS.filter(key => body[key] !== undefined).map(key => [key, body[key]]));
      if (Object.keys(data).length) await prisma.websiteSettings.update({ where: { id: existing.id }, data });
      addressChanged = false;
      return NextResponse.json(await prisma.websiteSettings.findUnique({ where: { id: existing.id }, include: SETTINGS_INCLUDE }));
    }

    // Embedded in-page booking calendar is a Starter/Pro feature. Free plans can
    // only link out with a button, so downgrade any embed request to 'link' and
    // never persist an embed URL from a plan that isn't entitled to it.
    if (!websitePlanAllows(user.plan, 'embedded-booking')) {
      if (body && typeof body === 'object') {
        if (body.bookingType === 'embed') body.bookingType = 'link';
        body.bookingEmbedUrl = null;
      }
    } else if (body?.bookingType === 'embed' && body?.bookingEmbedUrl && !validEmbedUrl(body.bookingEmbedUrl)) {
      return NextResponse.json({ error: 'Use a complete https:// scheduling link to embed the calendar on your page.' }, { status: 400 });
    }

    // Removing the footer line is a Starter website feature. Free plans always
    // show it, whatever the client sends.
    if (!websitePlanAllows(user.plan, 'remove-badge') && body && typeof body === 'object') {
      body.hideBuiltWith = existing?.hideBuiltWith === true;
    }

    // Embedded videos are added through the AI editor canvas (a Starter/Pro
    // feature). Free plans can't add or change them, and every persisted block
    // is sanitized to an allowlisted host — raw embed code never reaches the DB.
    if (body && typeof body === 'object' && body.videoBlocks !== undefined) {
      if (!websitePlanAllows(user.plan, 'ai-editing')) {
        body.videoBlocks = Array.isArray((existing as any)?.videoBlocks) ? (existing as any).videoBlocks : [];
      } else {
        body.videoBlocks = sanitizeVideoBlocks(body.videoBlocks);
      }
    }

    // Section backgrounds + photo details also come from the AI editor canvas.
    // Free plans keep whatever is stored; Starter/Pro values are sanitized.
    if (body && typeof body === 'object') {
      const canEdit = websitePlanAllows(user.plan, 'ai-editing');
      if (body.sectionStyles !== undefined) {
        body.sectionStyles = canEdit ? sanitizeSectionStyles(body.sectionStyles, { allowImage: true }) : ((existing as any)?.sectionStyles ?? {});
      }
      if (body.imageMeta !== undefined) {
        body.imageMeta = canEdit ? sanitizeImageMeta(body.imageMeta) : ((existing as any)?.imageMeta ?? {});
      }
    }

    // Content fields that make up a "published snapshot". When the user hits
    // Publish we freeze these into publishedContent so the live site only
    // changes on an explicit publish (drafts autosave without going live).
    const buildSnapshot = publicationSnapshot;
    const isPublish = body?.publish === true;
    const isUnpublish = body?.unpublish === true;

    // Conflict safety for autosaves: when the client tells us which revision it
    // last saw, refuse to overwrite a newer one (e.g. edited in another tab).
    if (typeof body?.expectedUpdatedAt === 'string' && existing && body.expectedUpdatedAt !== existing.updatedAt.toISOString()) {
      return NextResponse.json({ error: 'draft_conflict', updatedAt: existing.updatedAt.toISOString() }, { status: 409 });
    }

    // Persistent undo/redo stack. Validated + capped so a runaway client can't
    // bloat the row: ≤30 entries per side, ≤300 KB serialized, or it's dropped.
    let editHistory: any = undefined;
    if (body?.editHistory !== undefined) {
      const h = body.editHistory;
      if (h === null) editHistory = Prisma.JsonNull;
      else if (h && typeof h === 'object' && Array.isArray(h.past) && Array.isArray(h.future)) {
        const trimmed = { past: h.past.slice(-30), future: h.future.slice(0, 30), updatedAt: new Date().toISOString() };
        if (JSON.stringify(trimmed).length <= 300_000) editHistory = trimmed;
      }
    }

    if (existing && address) { await moveAddress(existing.id, user.id, address); addressChanged = address !== existing.slug; }
    const settings = await prisma.$transaction(async tx => {
    // The first address: locks the list of old addresses before the settings row, as changeAddress does.
    const wanted = address ?? `practice-${user.id}`, first = existing ? existing.slug : await freeAddress(tx, user.id, wanted);
    if (address && !existing && first !== address) throw taken();
    if (existing) await lockOlder(tx, existing.id);
    return tx.websiteSettings.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        siteArchitecture: body.siteArchitecture ?? Prisma.JsonNull,
        slug: first,
        published: false,
        theme: body?.theme ?? 'professional',
        tone: body?.tone ?? 'warm',
        enabledSections: body?.enabledSections ?? ['hero', 'about', 'services', 'contact'],
        heroTitle: body?.heroTitle ?? null,
        heroSubtitle: body?.heroSubtitle ?? null,
        aboutContent: body?.aboutContent ?? null,
        servicesContent: body?.servicesContent ?? null,
        processSteps: body?.processSteps ?? null,
        whatToExpect: body?.whatToExpect ?? undefined,
        faqItems: body?.faqItems ?? null,
        testimonials: body?.testimonials ?? null,
        contactEmail: body?.contactEmail ?? user.email,
        contactPhone: body?.contactPhone ?? null,
        primaryColor: body?.primaryColor ?? '#6B46C1',
        bookingUrl: body?.bookingUrl ?? null,
        sectionVariants: body?.sectionVariants ?? undefined,
        fontPairing: body?.fontPairing ?? undefined,
        designStyle: body?.designStyle ?? undefined,
        heroImageUrl: body?.heroImageUrl ?? undefined,
        providerPhotoUrl: body?.providerPhotoUrl ?? undefined,
        hideBuiltWith: body?.hideBuiltWith ?? undefined,
        ctaLabel: body?.ctaLabel ?? undefined,
        copySource: body?.copySource ?? undefined,
        brandStyle: body?.brandStyle ?? undefined,
        seoTitle: body?.seoTitle ?? undefined,
        seoDescription: body?.seoDescription ?? undefined,
        stickyBooking: body?.stickyBooking ?? false,
        bookingType: body?.bookingType ?? undefined,
        bookingEmbedUrl: body?.bookingEmbedUrl ?? undefined,
        videoBlocks: body?.videoBlocks ?? undefined,
        sectionStyles: body?.sectionStyles ?? undefined,
        imageMeta: body?.imageMeta ?? undefined,
        aiDraftFields: body?.aiDraftFields ?? undefined,
        ...(body?.profileSyncSignature !== undefined && { profileSyncSignature: body.profileSyncSignature }),
        ...(isPublish ? { published: true, publishedAt: new Date(), publishedContent: buildSnapshot({ ...existing, ...body }) } : {}),
      },
      update: {
        ...(existing?.published && !existing.publishedContent ? { publishedContent: contentSnapshot(existing) } : {}),
        ...(body?.siteArchitecture !== undefined && { siteArchitecture: body.siteArchitecture ?? Prisma.JsonNull }),

        ...(body?.theme !== undefined && { theme: body.theme }),
        ...(body?.tone !== undefined && { tone: body.tone }),
        ...(body?.enabledSections !== undefined && { enabledSections: body.enabledSections }),
        ...(body?.heroTitle !== undefined && { heroTitle: body.heroTitle }),
        ...(body?.heroSubtitle !== undefined && { heroSubtitle: body.heroSubtitle }),
        ...(body?.aboutContent !== undefined && { aboutContent: body.aboutContent }),
        ...(body?.servicesContent !== undefined && { servicesContent: body.servicesContent }),
        ...(body?.processSteps !== undefined && { processSteps: body.processSteps }),
        ...(body?.whatToExpect !== undefined && { whatToExpect: body.whatToExpect }),
        ...(body?.faqItems !== undefined && { faqItems: body.faqItems }),
        ...(body?.testimonials !== undefined && { testimonials: body.testimonials }),
        ...(body?.contactEmail !== undefined && { contactEmail: body.contactEmail }),
        ...(body?.contactPhone !== undefined && { contactPhone: body.contactPhone }),
        ...(body?.primaryColor !== undefined && { primaryColor: body.primaryColor }),
        ...(body?.bookingUrl !== undefined && { bookingUrl: body.bookingUrl }),
        ...(body?.sectionVariants !== undefined && { sectionVariants: body.sectionVariants }),
        ...(body?.fontPairing !== undefined && { fontPairing: body.fontPairing }),
        ...(body?.designStyle !== undefined && { designStyle: body.designStyle }),
        ...(body?.heroImageUrl !== undefined && { heroImageUrl: body.heroImageUrl }),
        ...(body?.providerPhotoUrl !== undefined && { providerPhotoUrl: body.providerPhotoUrl }),
        ...(body?.hideBuiltWith !== undefined && { hideBuiltWith: body.hideBuiltWith }),
        ...(body?.ctaLabel !== undefined && { ctaLabel: body.ctaLabel }),
        ...(body?.copySource !== undefined && { copySource: body.copySource }),
        ...(body?.brandStyle !== undefined && { brandStyle: body.brandStyle }),
        ...(body?.seoTitle !== undefined && { seoTitle: body.seoTitle }),
        ...(body?.seoDescription !== undefined && { seoDescription: body.seoDescription }),
        ...(body?.stickyBooking !== undefined && { stickyBooking: body.stickyBooking }),
        ...(body?.bookingType !== undefined && { bookingType: body.bookingType }),
        ...(body?.bookingEmbedUrl !== undefined && { bookingEmbedUrl: body.bookingEmbedUrl }),
        ...(body?.videoBlocks !== undefined && { videoBlocks: body.videoBlocks }),
        ...(body?.sectionStyles !== undefined && { sectionStyles: body.sectionStyles }),
        ...(body?.imageMeta !== undefined && { imageMeta: body.imageMeta }),
        ...(body?.aiDraftFields !== undefined && { aiDraftFields: body.aiDraftFields }),
        ...(body?.profileSyncSignature !== undefined && { profileSyncSignature: body.profileSyncSignature }),
        ...(editHistory !== undefined && { editHistory }),
        ...(isPublish ? { published: true, publishedAt: new Date(), publishedContent: buildSnapshot({ ...existing, ...body }) } : {}),
        ...(isUnpublish ? { published: false } : {}),
      },
      include: SETTINGS_INCLUDE,
    });
    }, { maxWait: 5000, timeout: 15_000 });
    addressChanged = false;

    if (isPublish) await recordEvent(user.id, ACTIVATION_EVENTS.WEBSITE_PUBLISHED, { slug: settings.slug, via: 'settings' });

    return NextResponse.json(settings);
  } catch (error) {
    // The address is saved on its own, so when a later step fails, say so.
    if (addressChanged) {
      console.error('Update website settings after the address:', error);
      return NextResponse.json({ error: "Your new website address is saved, but I couldn't confirm your other changes. Reload the page to check." }, { status: error instanceof Refused ? error.status : 500 });
    }
    if (error instanceof Refused) return NextResponse.json(error.answer, { status: error.status });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && String(error.meta?.target).includes('slug')) {
      return NextResponse.json({ error: 'That website address is already in use. Choose a different address in Settings.', field: 'slug' }, { status: 409 });
    }
    console.error('Update website settings error:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
