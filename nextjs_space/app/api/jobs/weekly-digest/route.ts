/**
 * Scheduled job: build and email the Weekly Growth Digest.
 * Called by the platform scheduler every Sunday with the `x-jobs-secret` header.
 * Optional `?userId=` limits the run to one member (used for manual testing).
 * `?dryRun=1` reports who would be emailed without building or sending anything.
 * Each member gets at most one digest per week, even if the job runs twice.
 */
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized, sendEmail, appUrl } from '@/lib/jobs/auth';
import { emailShell } from '@/lib/jobs/email-html';
import { buildAndStoreDigest, lastWeekBounds, pillarLines } from '@/lib/digest/build';
import { isMemberEmailRecipient, memberAudienceWhere } from '@/lib/email-audience';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

async function run(req: Request) {
  if (!isJobAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = new URL(req.url);
  const onlyUserId = url.searchParams.get('userId');
  const dryRun = url.searchParams.get('dryRun') === '1';
  const { weekStart } = lastWeekBounds();

  const users = await prisma.user.findMany({
    where: {
      ...memberAudienceWhere(),
      ...(onlyUserId ? { id: onlyUserId } : {}),
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      notificationPreference: { select: { weeklyDigest: true } },
      weeklyDigests: { where: { weekStart, status: 'sent' }, take: 1, select: { id: true } },
    },
  });

  const base = appUrl();
  const results = {
    dryRun,
    weekStart: weekStart.toISOString().slice(0, 10),
    considered: users.length,
    skipped: 0,
    alreadySent: 0,
    wouldSend: [] as string[],
    sent: 0,
    failed: 0,
    errors: [] as string[],
  };

  for (const user of users) {
    if (!isMemberEmailRecipient(user) || user.notificationPreference?.weeklyDigest === false) {
      results.skipped += 1;
      continue;
    }
    if (user.weeklyDigests.length > 0) {
      results.alreadySent += 1;
      continue;
    }
    if (dryRun) {
      results.wouldSend.push(user.id);
      continue;
    }
    try {
      const { row, data, lines } = await buildAndStoreDigest(user.id);
      const firstName = (user.name || '').split(' ')[0] || 'there';
      const pillars = pillarLines(data);
      const html = emailShell({
        heading: 'Your week in review',
        intro: `Hi ${firstName} — ${lines.summary}`,
        sections: [
          { title: 'Website', items: [pillars.website] },
          { title: 'Referral network', items: [pillars.referrals] },
          { title: 'Directory listings', items: [pillars.listings] },
          ...(lines.highlights.length ? [{ title: 'Highlights', items: lines.highlights }] : []),
          { title: 'Your next step', items: lines.recommendations.slice(0, 1) },
        ],
        cta: {
          label: data.nextChecklistStep ? data.nextChecklistStep.cta : 'Open your dashboard',
          href: `${base}${data.nextChecklistStep ? data.nextChecklistStep.href : '/dashboard'}`,
        },
        settingsUrl: `${base}/settings?tab=notifications`,
      });
      const res = await sendEmail({
        notificationId: process.env.NOTIF_ID_WEEKLY_GROWTH_DIGEST,
        to: user.email,
        subject: `Your week in review · ${lines.summary.slice(0, 60)}`,
        html,
      });
      if (res.ok) {
        results.sent += 1;
        await prisma.weeklyDigest.update({ where: { id: row.id }, data: { status: 'sent' } });
      } else {
        results.failed += 1;
        results.errors.push(`${user.id}: ${res.error}`);
      }
    } catch (error) {
      results.failed += 1;
      results.errors.push(`${user.id}: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  }

  console.log('[jobs/weekly-digest]', JSON.stringify({ ...results, wouldSend: results.wouldSend.length, errors: results.errors.length }));
  return NextResponse.json({ ok: true, ...results });
}

export async function POST(req: Request) {
  return run(req);
}

export async function GET(req: Request) {
  return run(req);
}
