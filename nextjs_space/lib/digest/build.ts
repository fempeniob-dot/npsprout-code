import { prisma } from '@/lib/db';
import { computeActivation, type ActivationStep } from '@/lib/activation';

/**
 * Builds the weekly digest for one member from real data and stores it in
 * WeeklyDigest, so the in-app card and the Sunday email show the same thing.
 * Pure data — no AI text — so it is cheap, deterministic and never invents facts.
 */
export interface DigestData {
  weekStart: Date;
  weekEnd: Date;
  growthScore: number | null;
  growthScoreDelta: number | null;
  listingsWentLive: string[];
  followUpsDue: { name: string; organization: string | null; dueAt: Date | null }[];
  newContacts: number;
  introsMailed: number;
  nextLesson: { title: string; href: string } | null;
  nextChecklistStep: ActivationStep | null;
  activationCompleted: number;
  activationTotal: number;
  /** Website: booking + phone + contact link clicks and page views in the last 7 days. */
  websiteViews: number;
  websiteActions: number;
  /** Referral network */
  referralsReceived: number;
  emailsSent: number;
  emailReplies: number;
  topPartner: string | null;
  /** Listings: average NAP consistency across verified live listings (0–100). */
  avgNapScore: number | null;
}

/** Monday 00:00 → Sunday 23:59:59 of the week that just ended (relative to `now`). */
export function lastWeekBounds(now = new Date()): { weekStart: Date; weekEnd: Date } {
  const dayOfWeek = now.getDay();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - ((dayOfWeek + 6) % 7) - 7);
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);
  return { weekStart, weekEnd };
}

const PUBLISHER_LABELS: Record<string, string> = {
  psychology_today: 'Psychology Today',
  zocdoc: 'Zocdoc',
  healthgrades: 'Healthgrades',
  google_business: 'Google Business Profile',
};

function publisherLabel(key: string): string {
  return PUBLISHER_LABELS[key] ?? key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function buildDigest(userId: string, now = new Date()): Promise<DigestData> {
  const { weekStart, weekEnd } = lastWeekBounds(now);
  const weekAgo = new Date(now.getTime() - 7 * 86400000);
  const twoWeeksAgo = new Date(now.getTime() - 14 * 86400000);
  const soon = new Date(now.getTime() + 7 * 86400000);

  const [scores, liveEvents, followUps, newContacts, introsMailed, activation, completedLessonIds] = await Promise.all([
    prisma.growthScoreSnapshot.findMany({
      where: { userId, date: { gte: twoWeeksAgo } },
      orderBy: { date: 'desc' },
      select: { score: true, date: true },
    }),
    prisma.listingEvent.findMany({
      where: { userId, toStatus: 'live', createdAt: { gte: weekAgo } },
      select: { publisher: true },
      distinct: ['publisher'],
    }),
    prisma.referralContact.findMany({
      where: { userId, nextFollowUpAt: { lte: soon } },
      orderBy: { nextFollowUpAt: 'asc' },
      take: 5,
      select: { name: true, practiceName: true, nextFollowUpAt: true },
    }),
    prisma.referralContact.count({ where: { userId, createdAt: { gte: weekAgo } } }),
    prisma.mailCampaign.count({
      where: { userId, status: { in: ['submitted', 'processing', 'mailed', 'delivered', 'sent'] }, createdAt: { gte: weekAgo } },
    }),
    computeActivation(userId),
    prisma.userLessonProgress.findMany({
      where: { userId, completedAt: { not: null } },
      select: { lessonId: true },
    }),
  ]);

  const [site, referralActs, emailsSent, emailReplies, napRows] = await Promise.all([
    prisma.websiteSettings.findUnique({ where: { userId }, select: { id: true } }),
    prisma.contactActivity.findMany({
      where: { type: 'referral_received', createdAt: { gte: weekAgo }, contact: { userId } },
      select: { contact: { select: { name: true } } },
    }),
    prisma.outreachEmail.count({ where: { userId, isTest: false, sentAt: { gte: weekAgo } } }),
    prisma.outreachEmail.count({ where: { userId, isTest: false, repliedAt: { gte: weekAgo } } }),
    prisma.listingStatus.findMany({ where: { userId, status: 'live', napScore: { not: null } }, select: { napScore: true } }),
  ]);
  const metricAgg = site
    ? await prisma.websiteDailyMetric.aggregate({
        where: { websiteSettingsId: site.id, day: { gte: weekAgo } },
        _sum: { views: true, booking: true, phone: true, contact: true },
      })
    : null;
  const websiteViews = metricAgg?._sum.views ?? 0;
  const websiteActions = (metricAgg?._sum.booking ?? 0) + (metricAgg?._sum.phone ?? 0) + (metricAgg?._sum.contact ?? 0);
  const partnerCounts = new Map<string, number>();
  for (const a of referralActs) partnerCounts.set(a.contact.name, (partnerCounts.get(a.contact.name) ?? 0) + 1);
  const topPartner = [...partnerCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const avgNapScore = napRows.length
    ? Math.round(napRows.reduce((s, r) => s + (r.napScore ?? 0), 0) / napRows.length)
    : null;

  const latest = scores[0] ?? null;
  const weekOld = scores.find((s) => s.date <= weekAgo) ?? null;
  const growthScore = latest?.score ?? null;
  const growthScoreDelta = latest && weekOld ? latest.score - weekOld.score : null;

  // Next lesson = first lesson (by course order, then lesson order) not yet completed.
  const done = new Set(completedLessonIds.map((l) => l.lessonId));
  const lessons = await prisma.lesson.findMany({
    where: { id: { notIn: [...done].slice(0, 500) } },
    orderBy: [{ course: { order: 'asc' } }, { order: 'asc' }],
    take: 1,
    select: { title: true, slug: true, course: { select: { slug: true } } },
  });
  const nextLesson = lessons[0]
    ? { title: lessons[0].title, href: `/learning/${lessons[0].course.slug}/${lessons[0].slug}` }
    : null;

  return {
    weekStart,
    weekEnd,
    growthScore,
    growthScoreDelta,
    listingsWentLive: liveEvents.map((e) => publisherLabel(e.publisher)),
    followUpsDue: followUps.map((f) => ({ name: f.name, organization: f.practiceName ?? null, dueAt: f.nextFollowUpAt ?? null })),
    newContacts,
    introsMailed,
    nextLesson,
    nextChecklistStep: activation.nextStep,
    activationCompleted: activation.completed,
    activationTotal: activation.total,
    websiteViews,
    websiteActions,
    referralsReceived: referralActs.length,
    emailsSent,
    emailReplies,
    topPartner,
    avgNapScore,
  };
}

/** One line per pillar for the email and card. */
export function pillarLines(d: DigestData): { website: string; referrals: string; listings: string } {
  const website = d.websiteViews || d.websiteActions
    ? `${d.websiteViews} page view${d.websiteViews === 1 ? '' : 's'} and ${d.websiteActions} booking, phone or contact click${d.websiteActions === 1 ? '' : 's'}.`
    : 'No website activity recorded this week.';
  const refParts: string[] = [];
  if (d.referralsReceived) refParts.push(`${d.referralsReceived} referral${d.referralsReceived === 1 ? '' : 's'} received${d.topPartner ? ` (top partner: ${d.topPartner})` : ''}`);
  if (d.emailsSent) refParts.push(`${d.emailsSent} introduction email${d.emailsSent === 1 ? '' : 's'} sent`);
  if (d.emailReplies) refParts.push(`${d.emailReplies} repl${d.emailReplies === 1 ? 'y' : 'ies'}`);
  if (d.introsMailed) refParts.push(`${d.introsMailed} handwritten card${d.introsMailed === 1 ? '' : 's'} mailed`);
  const referrals = refParts.length ? `${refParts.join(', ')}.` : 'No referral activity this week.';
  const listingParts: string[] = [];
  if (d.listingsWentLive.length) listingParts.push(`${d.listingsWentLive.join(', ')} went live`);
  if (d.avgNapScore !== null) listingParts.push(`name/address/phone consistency ${d.avgNapScore}%`);
  const listings = listingParts.length ? `${listingParts.join('; ')}.` : 'No verified listings yet.';
  return { website, referrals, listings };
}

/** Plain-language lines derived from the data; shared by the card and the email. */
export function digestLines(d: DigestData): { summary: string; highlights: string[]; recommendations: string[] } {
  const highlights: string[] = [];
  if (d.listingsWentLive.length) highlights.push(`${d.listingsWentLive.join(', ')} went live this week.`);
  if (d.newContacts) highlights.push(`${d.newContacts} new referral contact${d.newContacts === 1 ? '' : 's'} added.`);
  if (d.introsMailed) highlights.push(`${d.introsMailed} handwritten introduction${d.introsMailed === 1 ? '' : 's'} mailed.`);
  if (d.referralsReceived) highlights.push(`${d.referralsReceived} referral${d.referralsReceived === 1 ? '' : 's'} received${d.topPartner ? ` — ${d.topPartner} sent the most` : ''}.`);
  if (d.emailReplies) highlights.push(`${d.emailReplies} introduction email repl${d.emailReplies === 1 ? 'y' : 'ies'}.`);
  if (d.websiteActions) highlights.push(`${d.websiteActions} booking, phone or contact click${d.websiteActions === 1 ? '' : 's'} on your website.`);
  if (d.growthScoreDelta !== null && d.growthScoreDelta !== 0) {
    highlights.push(`Growth Score ${d.growthScoreDelta > 0 ? 'up' : 'down'} ${Math.abs(d.growthScoreDelta)} to ${d.growthScore}.`);
  } else if (d.growthScore !== null) {
    highlights.push(`Growth Score holding at ${d.growthScore}.`);
  }

  const recommendations: string[] = [];
  if (d.nextChecklistStep) recommendations.push(d.nextChecklistStep.label);
  if (d.followUpsDue.length) {
    const first = d.followUpsDue[0];
    recommendations.push(
      d.followUpsDue.length === 1
        ? `Follow up with ${first.name}${first.organization ? ` (${first.organization})` : ''}.`
        : `${d.followUpsDue.length} follow-ups are due — start with ${first.name}.`,
    );
  }
  if (d.nextLesson) recommendations.push(`Next lesson: ${d.nextLesson.title}`);

  const summary = d.nextChecklistStep
    ? `You are ${d.activationCompleted} of ${d.activationTotal} setup steps in. ${highlights[0] ?? 'A quiet week.'} Your next step: ${d.nextChecklistStep.label.toLowerCase()}.`
    : `${highlights[0] ?? 'A quiet week — nothing changed on your accounts.'} ${recommendations[0] ? `This week: ${recommendations[0].replace(/\.$/, '')}.` : ''}`.trim();

  return { summary, highlights, recommendations };
}

/** Build + persist (upsert on user/week). Returns the stored row id and the data. */
export async function buildAndStoreDigest(userId: string, now = new Date()) {
  const data = await buildDigest(userId, now);
  const lines = digestLines(data);
  const row = await prisma.weeklyDigest.upsert({
    where: { userId_weekStart: { userId, weekStart: data.weekStart } },
    update: {
      summary: lines.summary,
      highlights: JSON.stringify(lines.highlights),
      recommendations: JSON.stringify(lines.recommendations),
      metrics: JSON.stringify(metricsFor(data)),
      aiModel: 'rules-v1',
    },
    create: {
      userId,
      weekStart: data.weekStart,
      weekEnd: data.weekEnd,
      summary: lines.summary,
      highlights: JSON.stringify(lines.highlights),
      recommendations: JSON.stringify(lines.recommendations),
      metrics: JSON.stringify(metricsFor(data)),
      aiModel: 'rules-v1',
      status: 'generated',
    },
  });
  return { row, data, lines };
}

function metricsFor(d: DigestData): Record<string, number> {
  const m: Record<string, number> = {
    newContacts: d.newContacts,
    introsMailed: d.introsMailed,
    listingsLive: d.listingsWentLive.length,
    followUpsDue: d.followUpsDue.length,
    checklistDone: d.activationCompleted,
    checklistTotal: d.activationTotal,
    websiteViews: d.websiteViews,
    websiteActions: d.websiteActions,
    referralsReceived: d.referralsReceived,
    emailsSent: d.emailsSent,
    emailReplies: d.emailReplies,
  };
  if (d.avgNapScore !== null) m.avgNapScore = d.avgNapScore;
  if (d.growthScore !== null) m.growthScore = d.growthScore;
  if (d.growthScoreDelta !== null) m.growthScoreDelta = d.growthScoreDelta;
  return m;
}
