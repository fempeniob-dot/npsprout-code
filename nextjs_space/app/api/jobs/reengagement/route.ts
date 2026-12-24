/**
 * Scheduled job: "We miss you" win-back email.
 * Runs daily. Emails members with no activity in the last 14 days, at most once
 * every 30 days, pointing them to their single next activation step.
 * `?dryRun=1` reports who would be emailed without sending anything.
 */
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized, sendEmail, appUrl } from '@/lib/jobs/auth';
import { emailShell } from '@/lib/jobs/email-html';
import { computeActivation } from '@/lib/activation';
import { isMemberEmailRecipient, memberAudienceWhere } from '@/lib/email-audience';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const INACTIVE_DAYS = 14;
const COOLDOWN_DAYS = 30;

async function run(req: Request) {
  if (!isJobAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = new URL(req.url);
  const onlyUserId = url.searchParams.get('userId');
  const force = url.searchParams.get('force') === '1' && Boolean(onlyUserId);
  const dryRun = url.searchParams.get('dryRun') === '1';

  const now = Date.now();
  const inactiveBefore = new Date(now - INACTIVE_DAYS * 86_400_000);
  const cooldownSince = new Date(now - COOLDOWN_DAYS * 86_400_000);

  const users = await prisma.user.findMany({
    where: {
      ...memberAudienceWhere(),
      createdAt: { lt: inactiveBefore },
      ...(onlyUserId ? { id: onlyUserId } : {}),
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      lastActiveAt: true,
      activatedAt: true,
      notificationPreference: { select: { weeklyDigest: true } },
      userEvents: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
      reengagementEmails: { where: { sentAt: { gte: cooldownSince } }, take: 1, select: { id: true } },
    },
  });

  const base = appUrl();
  const results = { dryRun, considered: users.length, skipped: 0, wouldSend: [] as string[], sent: 0, failed: 0, errors: [] as string[] };

  for (const user of users) {
    const lastSeen = [user.userEvents[0]?.createdAt, user.lastActiveAt]
      .filter((d): d is Date => Boolean(d))
      .sort((a, b) => b.getTime() - a.getTime())[0];
    const inactive = !lastSeen || lastSeen < inactiveBefore;
    const eligible =
      isMemberEmailRecipient(user) &&
      user.notificationPreference?.weeklyDigest !== false &&
      (force || (inactive && user.reengagementEmails.length === 0));
    if (!eligible) {
      results.skipped += 1;
      continue;
    }
    if (dryRun) {
      results.wouldSend.push(user.id);
      continue;
    }
    try {
      const activation = await computeActivation(user.id);
      const step = activation.nextStep;
      const firstName = (user.name || '').split(' ')[0] || 'there';
      const html = emailShell({
        heading: 'We miss you',
        intro: step
          ? `Hi ${firstName} — it has been a couple of weeks. The one thing that will move your practice forward right now: ${step.label.toLowerCase()}. ${step.detail}`
          : `Hi ${firstName} — it has been a couple of weeks. Your setup is complete, so the next win is keeping momentum: check your follow-ups and Growth Score.`,
        sections: [],
        cta: {
          label: step ? step.cta : 'Open your dashboard',
          href: `${base}${step ? step.href : '/dashboard'}`,
        },
        settingsUrl: `${base}/settings?tab=notifications`,
      });
      const res = await sendEmail({
        notificationId: process.env.NOTIF_ID_WE_MISS_YOU_WINBACK,
        to: user.email!,
        subject: step ? `One step to pick back up: ${step.label}` : 'We miss you at NP Sprout',
        html,
      });
      if (res.ok) {
        results.sent += 1;
        await prisma.reengagementEmail.create({ data: { userId: user.id, dayTrigger: INACTIVE_DAYS } });
      } else {
        results.failed += 1;
        results.errors.push(`${user.id}: ${res.error}`);
      }
    } catch (error) {
      results.failed += 1;
      results.errors.push(`${user.id}: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  console.log('[jobs/reengagement]', JSON.stringify({ ...results, wouldSend: results.wouldSend.length, errors: results.errors.length }));
  return NextResponse.json({ ok: true, ...results });
}

export async function POST(req: Request) {
  return run(req);
}

export async function GET(req: Request) {
  return run(req);
}
