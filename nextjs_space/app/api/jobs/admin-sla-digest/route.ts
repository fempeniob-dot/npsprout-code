/**
 * Scheduled job: email admins a digest of assisted listing requests that are past SLA.
 * Called by the platform scheduler on weekday mornings with the `x-jobs-secret` header.
 * Optional `?dryRun=1` returns the computed payload without sending anything.
 * Sends nothing when no request is overdue.
 */
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { isJobAuthorized, sendEmail, appUrl } from '@/lib/jobs/auth';
import { emailShell } from '@/lib/jobs/email-html';
import { getPublisher } from '@/lib/listings/registry';
import { CHANNEL_BY_SLUG } from '@/lib/listings/directory-channels';
import { listTeam } from '@/lib/listings/auto-assign';
import { isPlaceholderEmail } from '@/lib/email-audience';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const SLA_KEY = 'listings_sla_days';
const DEFAULT_SLA_DAYS = 5;
const DAY = 24 * 60 * 60 * 1000;
const ASSIST_STATUSES = ['assist_requested', 'assist_in_progress', 'submitted'];
const OWNER_FALLBACK_EMAIL = 'fane.empenio@npcollaborator.com';
const UNASSIGNED = 'Unassigned';

async function readSlaDays(): Promise<number> {
  const cfg = await prisma.adminConfig.findUnique({ where: { key: SLA_KEY } });
  const raw = Number(cfg?.value);
  return Number.isFinite(raw) && raw >= 1 && raw <= 60 ? Math.round(raw) : DEFAULT_SLA_DAYS;
}

function memberLabel(u: {
  email: string | null;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  practiceProfile: { practiceName: string | null } | null;
}): string {
  const person = [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.name || u.email || 'Member';
  const practice = u.practiceProfile?.practiceName?.trim();
  return practice ? `${person} (${practice})` : person;
}

async function run(req: Request) {
  if (!isJobAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dryRun') === '1';

  const slaDays = await readSlaDays();
  const now = Date.now();
  const cutoff = new Date(now - slaDays * DAY);

  const rows = await prisma.listingStatus.findMany({
    where: { status: { in: ASSIST_STATUSES }, assistRequestedAt: { lt: cutoff } },
    orderBy: { assistRequestedAt: 'asc' },
    take: 500,
    select: {
      platform: true,
      status: true,
      assistAssignee: true,
      assistRequestedAt: true,
      user: {
        select: {
          email: true,
          name: true,
          firstName: true,
          lastName: true,
          practiceProfile: { select: { practiceName: true } },
        },
      },
    },
  });

  const base = appUrl();
  const queueUrl = `${base}/admin/listings?tab=queue&preset=overdue`;

  if (rows.length === 0) {
    const out = { ok: true, slaDays, overdue: 0, sent: 0, skipped: 'nothing overdue', dryRun };
    console.log('[jobs/admin-sla-digest]', JSON.stringify(out));
    return NextResponse.json(out);
  }

  // Group by assignee; unassigned first, then alphabetical.
  const groups = new Map<string, string[]>();
  let oldestDays = 0;
  for (const r of rows) {
    const key = (r.assistAssignee || '').trim() || UNASSIGNED;
    const ageDays = r.assistRequestedAt ? Math.floor((now - r.assistRequestedAt.getTime()) / DAY) : slaDays;
    oldestDays = Math.max(oldestDays, ageDays);
    const pubName = getPublisher(r.platform)?.name || CHANNEL_BY_SLUG[r.platform]?.name || r.platform;
    const stage = r.status === 'submitted' ? 'awaiting directory' : r.status === 'assist_in_progress' ? 'in progress' : 'waiting';
    const item = `${pubName} · ${memberLabel(r.user)} · ${ageDays}d old · ${stage}`;
    const list = groups.get(key) || [];
    list.push(item);
    groups.set(key, list);
  }
  const orderedKeys = [...groups.keys()].sort((a, b) => {
    if (a === UNASSIGNED) return -1;
    if (b === UNASSIGNED) return 1;
    return a.localeCompare(b);
  });
  const sections = orderedKeys.map((k) => {
    const items = groups.get(k) || [];
    const shown = items.slice(0, 15);
    if (items.length > shown.length) shown.push(`…and ${items.length - shown.length} more`);
    return { title: `${k} · ${items.length}`, items: shown };
  });

  const count = rows.length;
  const unassignedCount = groups.get(UNASSIGNED)?.length ?? 0;
  const eligibleReps = (await listTeam()).filter((t) => t.eligible).length;
  const noRepWarning =
    unassignedCount > 0 && eligibleReps === 0
      ? 'Auto-assign is idle: no fulfillment rep has a login email that can receive mail. Add a rep with a real email (Admin → Listings Ops → Settings → Team) or assign these from the queue.'
      : null;
  const heading = `${count} listing request${count === 1 ? '' : 's'} past SLA`;
  const intro = `SLA is ${slaDays} day${slaDays === 1 ? '' : 's'}. The oldest request has been waiting ${oldestDays} days. Assign each one from the queue so members hear back.${noRepWarning ? ` ${noRepWarning}` : ''}`;
  const html = emailShell({
    heading,
    intro,
    sections,
    cta: { label: 'Open the overdue queue', href: queueUrl },
    settingsUrl: `${base}/admin/config`,
  });
  const subject = `${heading} · ${orderedKeys[0] === UNASSIGNED ? `${groups.get(UNASSIGNED)?.length ?? 0} unassigned` : 'all assigned'}`;

  const admins = await prisma.user.findMany({ where: { role: 'admin', email: { not: '' } }, select: { email: true } });
  const recipients = Array.from(new Set(admins.map((a) => a.email).filter((e): e is string => Boolean(e) && !isPlaceholderEmail(e))));
  if (recipients.length === 0) recipients.push(OWNER_FALLBACK_EMAIL);

  const results = {
    ok: true,
    slaDays,
    overdue: count,
    oldestDays,
    byAssignee: Object.fromEntries(orderedKeys.map((k) => [k, groups.get(k)?.length ?? 0])),
    eligibleReps,
    noRepWarning,
    recipients: recipients.length,
    sent: 0,
    failed: 0,
    errors: [] as string[],
    dryRun,
    ...(dryRun ? { subject, sections } : {}),
  };

  if (!dryRun) {
    for (const to of recipients) {
      const res = await sendEmail({
        notificationId: process.env.NOTIF_ID_ADMIN_SLA_OVERDUE_DIGEST,
        to,
        subject,
        html,
      });
      if (res.ok) results.sent += 1;
      else {
        results.failed += 1;
        results.errors.push(res.error || 'send failed');
      }
    }
  }

  console.log('[jobs/admin-sla-digest]', JSON.stringify({ ...results, sections: undefined }));
  return NextResponse.json(results);
}

export async function POST(req: Request) {
  return run(req);
}

export async function GET(req: Request) {
  return run(req);
}
