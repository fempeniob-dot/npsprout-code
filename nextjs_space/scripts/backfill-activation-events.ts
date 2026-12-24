/**
 * One-off, idempotent backfill of activation events from existing tables so
 * the admin funnel isn't empty on day one.
 *
 * Run from nextjs_space with the .env sourced:
 *   set -a && . ./.env && set +a && node_modules/.bin/tsx scripts/backfill-activation-events.ts
 *
 * Safe to re-run: every write checks for an existing (user, event) row first,
 * and it only ever inserts UserEvent rows with eventType 'activation'.
 */
import { PrismaClient } from '@prisma/client';
import { ACTIVATION_EVENTS, ACTIVATION_EVENT_TYPE } from '../lib/analytics/events';

const prisma = new PrismaClient();
const written: Record<string, number> = {};

async function once(userId: string, name: string, createdAt: Date, metadata: Record<string, unknown>) {
  const existing = await prisma.userEvent.findFirst({ where: { userId, eventType: ACTIVATION_EVENT_TYPE, eventName: name }, select: { id: true } });
  if (existing) return;
  await prisma.userEvent.create({ data: { userId, eventType: ACTIVATION_EVENT_TYPE, eventName: name, metadata: JSON.stringify({ ...metadata, backfilled: true }), page: 'backfill', createdAt } });
  written[name] = (written[name] ?? 0) + 1;
}

async function main() {
  // profile_completed
  const profiles = await prisma.practiceProfile.findMany({ select: { userId: true, bio: true, specialties: true, states: true, updatedAt: true } });
  for (const p of profiles) {
    if (p.bio && p.specialties.length && p.states.length) await once(p.userId, ACTIVATION_EVENTS.PROFILE_COMPLETED, p.updatedAt, { source: 'profile' });
  }

  // website_generated / website_published
  const sites = await prisma.websiteSettings.findMany({ select: { userId: true, slug: true, published: true, publishedAt: true, createdAt: true } });
  for (const s of sites) {
    await once(s.userId, ACTIVATION_EVENTS.WEBSITE_GENERATED, s.createdAt, { slug: s.slug });
    if (s.published) await once(s.userId, ACTIVATION_EVENTS.WEBSITE_PUBLISHED, s.publishedAt ?? s.createdAt, { slug: s.slug });
  }

  // listing_assist_requested / listing_live (first occurrence per user)
  const listingEvents = await prisma.listingEvent.findMany({ where: { kind: { in: ['requested', 'status'] } }, orderBy: { createdAt: 'asc' }, select: { userId: true, publisher: true, kind: true, toStatus: true, createdAt: true } });
  for (const e of listingEvents) {
    if (e.kind === 'requested') await once(e.userId, ACTIVATION_EVENTS.LISTING_ASSIST_REQUESTED, e.createdAt, { publisher: e.publisher });
    if (e.kind === 'status' && e.toStatus === 'live') await once(e.userId, ACTIVATION_EVENTS.LISTING_LIVE, e.createdAt, { publisher: e.publisher });
  }
  // Listings that are live without an event row (older data)
  const liveRows = await prisma.listingStatus.findMany({ where: { status: 'live' }, select: { userId: true, platform: true, markedLiveAt: true, updatedAt: true } });
  for (const r of liveRows) await once(r.userId, ACTIVATION_EVENTS.LISTING_LIVE, r.markedLiveAt ?? r.updatedAt, { publisher: r.platform });
  const requestedRows = await prisma.listingStatus.findMany({ where: { assistRequestedAt: { not: null } }, select: { userId: true, platform: true, assistRequestedAt: true } });
  for (const r of requestedRows) await once(r.userId, ACTIVATION_EVENTS.LISTING_ASSIST_REQUESTED, r.assistRequestedAt as Date, { publisher: r.platform });

  // referral_contact_added (first contact per user)
  const contacts = await prisma.referralContact.findMany({ orderBy: { createdAt: 'asc' }, select: { id: true, userId: true, source: true, createdAt: true } });
  for (const c of contacts) await once(c.userId, ACTIVATION_EVENTS.REFERRAL_CONTACT_ADDED, c.createdAt, { contactId: c.id, source: c.source });

  // handwritten_intro_sent (from ContactActivity letter_sent / card_sent)
  const acts = await prisma.contactActivity.findMany({ where: { type: { in: ['letter_sent', 'card_sent', 'postcard_sent'] } }, orderBy: { createdAt: 'asc' }, select: { type: true, createdAt: true, contact: { select: { userId: true } } } });
  for (const a of acts) await once(a.contact.userId, ACTIVATION_EVENTS.HANDWRITTEN_INTRO_SENT, a.createdAt, { via: a.type });

  // lesson_completed / certificate_earned
  const lessons = await prisma.userLessonProgress.findMany({ where: { completed: true }, orderBy: { completedAt: 'asc' }, select: { userId: true, completedAt: true, lesson: { select: { slug: true } } } });
  for (const l of lessons) await once(l.userId, ACTIVATION_EVENTS.LESSON_COMPLETED, l.completedAt ?? new Date(), { lessonSlug: l.lesson.slug });
  const certs = await prisma.certificate.findMany({ orderBy: { completedAt: 'asc' }, select: { userId: true, completedAt: true, certificateNumber: true } });
  for (const c of certs) await once(c.userId, ACTIVATION_EVENTS.CERTIFICATE_EARNED, c.completedAt, { certificateNumber: c.certificateNumber });

  console.log('Backfill complete. Rows written:', written);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
