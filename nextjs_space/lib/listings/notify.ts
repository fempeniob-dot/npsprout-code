import { prisma } from '@/lib/db';
import { CHANNEL_BY_SLUG } from '@/lib/listings/directory-channels';
import { getPublisher } from '@/lib/listings/registry';

/**
 * Practice-facing email when the Directory Submission team posts a progress
 * update ("From our team") or a listing goes live. Fire-and-forget: never
 * throws, never blocks the admin save. Respects the practice's
 * `milestoneEmails` preference (defaults to on when no preference row exists).
 */

export type ListingNotifyKind = 'np_update' | 'live';

interface NotifyInput {
  userId: string;
  publisherName: string;
  kind: ListingNotifyKind;
  npUpdate?: string | null;
  profileUrl?: string | null;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function appOrigin() {
  return (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
}

function buildEmail(input: NotifyInput, firstName: string) {
  const origin = appOrigin();
  const listingsUrl = `${origin}/listings`;
  const greeting = firstName ? `Hi ${escapeHtml(firstName)},` : 'Hi there,';
  const pub = escapeHtml(input.publisherName);

  if (input.kind === 'live') {
    const link = input.profileUrl ? `<p style="margin:0 0 16px;"><a href="${escapeHtml(input.profileUrl)}" style="color:#23864f;font-weight:600;">View your ${pub} profile →</a></p>` : '';
    return {
      subject: `Your ${input.publisherName} listing is live`,
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#181e25;">
          <div style="background:#23864f;color:#fff;border-radius:12px 12px 0 0;padding:20px 24px;">
            <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.85;">Directory Submission</div>
            <h1 style="margin:6px 0 0;font-size:20px;">${pub} is live ✅</h1>
          </div>
          <div style="background:#fff;border:1px solid #e6e1d9;border-top:0;border-radius:0 0 12px 12px;padding:24px;">
            <p style="margin:0 0 12px;">${greeting}</p>
            <p style="margin:0 0 16px;line-height:1.55;">Good news — our team finished your <strong>${pub}</strong> submission and the listing is now live. New patients searching there can find your practice.</p>
            ${link}
            <div style="text-align:center;margin:20px 0 8px;">
              <a href="${listingsUrl}" style="display:inline-block;background:#23864f;color:#fff;padding:12px 26px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">See all your listings →</a>
            </div>
            <p style="font-size:12px;color:#8a8f98;text-align:center;margin:16px 0 0;">Tip: add this profile link to your email signature so referrers can verify you in one click.</p>
          </div>
        </div>`,
    };
  }

  const note = escapeHtml((input.npUpdate || '').trim()).replace(/\n/g, '<br/>');
  return {
    subject: `Update on your ${input.publisherName} listing`,
    html: `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#181e25;">
        <div style="background:#23864f;color:#fff;border-radius:12px 12px 0 0;padding:20px 24px;">
          <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.85;">Directory Submission</div>
          <h1 style="margin:6px 0 0;font-size:20px;">Progress on ${pub}</h1>
        </div>
        <div style="background:#fff;border:1px solid #e6e1d9;border-top:0;border-radius:0 0 12px 12px;padding:24px;">
          <p style="margin:0 0 12px;">${greeting}</p>
          <p style="margin:0 0 12px;line-height:1.55;">Our team posted a new update on your <strong>${pub}</strong> listing request:</p>
          <div style="background:#f6f3ee;border-left:4px solid #23864f;border-radius:8px;padding:14px 16px;margin:0 0 18px;line-height:1.55;">${note}</div>
          <div style="text-align:center;margin:20px 0 8px;">
            <a href="${listingsUrl}" style="display:inline-block;background:#23864f;color:#fff;padding:12px 26px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">Open Directory Listings →</a>
          </div>
          <p style="font-size:12px;color:#8a8f98;text-align:center;margin:16px 0 0;">If the update asks for something from you, replying inside the app keeps everything in one place.</p>
        </div>
      </div>`,
  };
}

export async function notifyPracticeListingUpdate(input: NotifyInput): Promise<{ sent: boolean; reason?: string }> {
  try {
    if (!process.env.NOTIF_ID_LISTING_UPDATE || !process.env.ABACUSAI_API_KEY || !process.env.WEB_APP_ID) {
      return { sent: false, reason: 'notifications_not_configured' };
    }
    if (input.kind === 'np_update' && !(input.npUpdate || '').trim()) return { sent: false, reason: 'empty_update' };

    const [user, prefs] = await Promise.all([
      prisma.user.findUnique({ where: { id: input.userId }, select: { email: true, name: true, firstName: true } }),
      prisma.notificationPreference.findUnique({ where: { userId: input.userId }, select: { milestoneEmails: true } }),
    ]);
    if (!user?.email) return { sent: false, reason: 'no_email' };
    if (prefs && prefs.milestoneEmails === false) return { sent: false, reason: 'opted_out' };

    const firstName = (user.firstName || user.name || '').trim().split(/\s+/)[0] || '';
    const { subject, html } = buildEmail(input, firstName);
    const origin = appOrigin();
    // A custom sender only works for a real hostname (localhost/preview-less dev falls back to the platform default).
    let senderEmail: string | undefined;
    try {
      const host = origin ? new URL(origin).hostname : '';
      if (host && host.includes('.') && host !== 'localhost') senderEmail = `noreply@${host}`;
    } catch { senderEmail = undefined; }

    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deployment_token: process.env.ABACUSAI_API_KEY,
        app_id: process.env.WEB_APP_ID,
        notification_id: process.env.NOTIF_ID_LISTING_UPDATE,
        subject,
        body: html,
        is_html: true,
        recipient_email: user.email,
        sender_email: senderEmail,
        sender_alias: 'NP Sprout',
      }),
    });
    if (!res.ok) {
      console.warn('[listings/notify] email rejected', res.status, (await res.text().catch(() => '')).slice(0, 200));
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true };
  } catch (e: any) {
    console.error('[listings/notify] failed', e?.message || e);
    return { sent: false, reason: 'exception' };
  }
}

/**
 * Admin-facing email when a member switches a directory ON and a new
 * fulfilment request lands in Listings Ops. Recipients = every user with the
 * admin role (falls back to the owner address used by the concierge alerts).
 * Fire-and-forget: never throws, never blocks the member's toggle.
 */
const OWNER_FALLBACK_EMAIL = 'fane.empenio@npcollaborator.com';

export async function notifyAdminsNewListingRequest(input: {
  userId: string;
  publisherName: string;
  publisherSlug: string;
}): Promise<{ sent: number; reason?: string }> {
  try {
    if (!process.env.NOTIF_ID_NEW_DIRECTORY_LISTING_REQUEST || !process.env.ABACUSAI_API_KEY || !process.env.WEB_APP_ID) {
      return { sent: 0, reason: 'notifications_not_configured' };
    }
    const [member, admins, openCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id: input.userId },
        select: { email: true, name: true, practiceProfile: { select: { practiceName: true, serviceCities: true, states: true } } },
      }),
      prisma.user.findMany({ where: { role: 'admin' }, select: { email: true } }),
      prisma.listingStatus.count({ where: { status: { in: ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted'] } } }),
    ]);
    const recipients = Array.from(new Set(admins.map((a) => a.email).filter(Boolean)));
    if (recipients.length === 0) recipients.push(OWNER_FALLBACK_EMAIL);

    const practice = escapeHtml(member?.practiceProfile?.practiceName || member?.name || member?.email || 'A member');
    const where = [member?.practiceProfile?.serviceCities?.[0], member?.practiceProfile?.states?.[0]].filter(Boolean).join(', ');
    const pub = escapeHtml(input.publisherName);
    const origin = appOrigin();
    const queueUrl = `${origin}/admin/listings?tab=queue&preset=assist_requested`;
    const subject = `New listing request: ${input.publisherName} — ${member?.practiceProfile?.practiceName || member?.name || member?.email || 'member'}`;
    const html = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#181e25;">
        <div style="background:#181e25;color:#fff;border-radius:12px 12px 0 0;padding:20px 24px;">
          <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.8;">Listings Ops · new request</div>
          <h1 style="margin:6px 0 0;font-size:20px;">${practice} wants ${pub}</h1>
        </div>
        <div style="background:#fff;border:1px solid #e6e1d9;border-top:0;border-radius:0 0 12px 12px;padding:24px;">
          <p style="margin:0 0 12px;line-height:1.55;"><strong>${practice}</strong>${where ? ` (${escapeHtml(where)})` : ''} just switched on <strong>${pub}</strong> in Directory Listings. The request is now in the queue as <em>Requested</em>.</p>
          <p style="margin:0 0 12px;line-height:1.55;">Open the queue to <strong>assign it to a representative</strong> (the Assign dropdown on the row).</p>
          <p style="margin:0 0 18px;line-height:1.55;color:#4b5563;">Open requests across all members: <strong>${openCount}</strong>.</p>
          <div style="text-align:center;margin:20px 0 8px;">
            <a href="${queueUrl}" style="display:inline-block;background:#23864f;color:#fff;padding:12px 26px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">Open the queue →</a>
          </div>
          <p style="font-size:12px;color:#8a8f98;text-align:center;margin:16px 0 0;">Member email: ${escapeHtml(member?.email || 'unknown')}</p>
        </div>
      </div>`;

    let senderEmail: string | undefined;
    try {
      const host = origin ? new URL(origin).hostname : '';
      if (host && host.includes('.') && host !== 'localhost') senderEmail = `noreply@${host}`;
    } catch { senderEmail = undefined; }

    const results = await Promise.all(
      recipients.map(async (recipient) => {
        const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deployment_token: process.env.ABACUSAI_API_KEY,
            app_id: process.env.WEB_APP_ID,
            notification_id: process.env.NOTIF_ID_NEW_DIRECTORY_LISTING_REQUEST,
            subject,
            body: html,
            is_html: true,
            recipient_email: recipient,
            sender_email: senderEmail,
            sender_alias: 'NP Sprout',
          }),
        });
        if (!res.ok) console.warn('[listings/notify-admin] email rejected', res.status, (await res.text().catch(() => '')).slice(0, 200));
        return res.ok;
      }),
    );
    return { sent: results.filter(Boolean).length };
  } catch (e: any) {
    console.error('[listings/notify-admin] failed', e?.message || e);
    return { sent: 0, reason: 'exception' };
  }
}

export type AssignedTask = { userId: string; platform: string };

/**
 * Rep-facing email when one or more directory tasks are assigned to them (by an admin or by
 * auto-assign). One email per rep per assignment batch. Never throws, never blocks the assignment.
 */
export async function notifyRepTasksAssigned(input: { repUserId: string; tasks: AssignedTask[]; assignedBy: string }): Promise<{ sent: boolean; reason?: string }> {
  try {
    if (!input.tasks.length) return { sent: false, reason: 'no_tasks' };
    if (!process.env.NOTIF_ID_FULFILLMENT_TASK_ASSIGNED || !process.env.ABACUSAI_API_KEY || !process.env.WEB_APP_ID) {
      return { sent: false, reason: 'notifications_not_configured' };
    }
    const rep = await prisma.user.findUnique({ where: { id: input.repUserId }, select: { email: true, name: true, firstName: true, role: true } });
    if (!rep?.email || rep.role !== 'fulfillment') return { sent: false, reason: 'not_an_active_rep' };
    // Placeholder team addresses (e.g. name@npteam.local) cannot receive mail.
    if (/\.local$/i.test(rep.email)) return { sent: false, reason: 'placeholder_email' };

    const members = await prisma.user.findMany({
      where: { id: { in: [...new Set(input.tasks.map((t) => t.userId))] } },
      select: { id: true, name: true, email: true, practiceProfile: { select: { practiceName: true } } },
    });
    const memberName = (id: string) => {
      const m = members.find((x) => x.id === id);
      return m?.practiceProfile?.practiceName || m?.name || m?.email || 'A practice';
    };
    const pubName = (slug: string) => CHANNEL_BY_SLUG[slug]?.name || getPublisher(slug)?.name || slug;
    const n = input.tasks.length;
    const shown = input.tasks.slice(0, 12);
    const first = shown[0];
    const firstName = (rep.firstName || rep.name || '').trim().split(/\s+/)[0] || '';
    const origin = appOrigin();
    const subject = n === 1
      ? `New task for you: ${pubName(first.platform)} for ${memberName(first.userId)}`
      : `${n} new directory tasks assigned to you`;
    const rows = shown.map((t) => `<li style="margin:0 0 6px;"><strong>${escapeHtml(pubName(t.platform))}</strong> — ${escapeHtml(memberName(t.userId))}</li>`).join('');
    const more = n > shown.length ? `<p style="margin:0 0 12px;color:#4b5563;">…and ${n - shown.length} more.</p>` : '';
    const html = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#181e25;">
        <div style="background:#23864f;color:#fff;border-radius:12px 12px 0 0;padding:20px 24px;">
          <div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.85;">Directory Fulfillment</div>
          <h1 style="margin:6px 0 0;font-size:20px;">${n === 1 ? 'A new task is yours' : `${n} new tasks are yours`}</h1>
        </div>
        <div style="background:#fff;border:1px solid #e6e1d9;border-top:0;border-radius:0 0 12px 12px;padding:24px;">
          <p style="margin:0 0 12px;">${firstName ? `Hi ${escapeHtml(firstName)},` : 'Hi there,'}</p>
          <p style="margin:0 0 12px;line-height:1.55;">${escapeHtml(input.assignedBy)} assigned ${n === 1 ? 'this directory listing' : 'these directory listings'} to you:</p>
          <ul style="margin:0 0 12px;padding-left:20px;line-height:1.5;">${rows}</ul>
          ${more}
          <div style="text-align:center;margin:20px 0 8px;">
            <a href="${origin}/fulfillment" style="display:inline-block;background:#23864f;color:#fff;padding:12px 26px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">Open my tasks →</a>
          </div>
          <p style="font-size:12px;color:#8a8f98;text-align:center;margin:16px 0 0;">Each task has the copy ready to paste and the steps for that directory.</p>
        </div>
      </div>`;

    let senderEmail: string | undefined;
    try {
      const host = origin ? new URL(origin).hostname : '';
      if (host && host.includes('.') && host !== 'localhost') senderEmail = `noreply@${host}`;
    } catch { senderEmail = undefined; }

    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deployment_token: process.env.ABACUSAI_API_KEY,
        app_id: process.env.WEB_APP_ID,
        notification_id: process.env.NOTIF_ID_FULFILLMENT_TASK_ASSIGNED,
        subject,
        body: html,
        is_html: true,
        recipient_email: rep.email,
        sender_email: senderEmail,
        sender_alias: 'NP Sprout',
      }),
    });
    if (!res.ok) {
      console.warn('[listings/notify-rep] email rejected', res.status, (await res.text().catch(() => '')).slice(0, 200));
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true };
  } catch (e: any) {
    console.error('[listings/notify-rep] failed', e?.message || e);
    return { sent: false, reason: 'exception' };
  }
}

/** Group assignments by rep and send one email each. */
export async function notifyRepsOfAssignments(assignments: { repUserId: string; task: AssignedTask }[], assignedBy: string): Promise<void> {
  const byRep = new Map<string, AssignedTask[]>();
  for (const a of assignments) byRep.set(a.repUserId, [...(byRep.get(a.repUserId) || []), a.task]);
  await Promise.all([...byRep].map(([repUserId, tasks]) => notifyRepTasksAssigned({ repUserId, tasks, assignedBy })));
}

// ---------------------------------------------------------------------------
// Account ownership handover (Phase 8 / 9)
// ---------------------------------------------------------------------------

/** Resolve the custom sender for the current deployed host (platform default off-host). */
function hostSender(): string | undefined {
  const origin = appOrigin();
  try {
    const host = origin ? new URL(origin).hostname : '';
    if (host && host.includes('.') && host !== 'localhost') return `noreply@${host}`;
  } catch { /* fall through */ }
  return undefined;
}

/**
 * Email the member a secure, single-use 48h link to retrieve a directory account
 * NP Sprout handed over. The password is never in the email \u2014 only the link.
 */
export async function notifyMemberAccountReady(input: {
  userId: string;
  publisherName: string;
  url: string;
  expiresAt: Date;
}): Promise<{ sent: boolean; reason?: string }> {
  try {
    if (!process.env.NOTIF_ID_DIRECTORY_ACCOUNT_READY_FOR_YOU || !process.env.ABACUSAI_API_KEY || !process.env.WEB_APP_ID) {
      return { sent: false, reason: 'notifications_not_configured' };
    }
    const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { email: true, name: true, firstName: true } });
    if (!user?.email) return { sent: false, reason: 'no_email' };
    const firstName = (user.firstName || user.name || '').trim().split(/\s+/)[0] || 'there';
    const pub = escapeHtml(input.publisherName);
    const expires = input.expiresAt.toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' });
    const subject = `Your ${input.publisherName} account is ready to hand over`;
    const html = `<p>Hi ${escapeHtml(firstName)},</p>
<p>Good news \u2014 your <strong>${pub}</strong> listing is live and the account is now ready to move fully into your name.</p>
<p>Use the secure button below to see the sign-in email and password for this account. For your security the link works <strong>once</strong> and expires on <strong>${escapeHtml(expires)} (ET)</strong>. After you open it, we remove our copy of the password \u2014 the account is yours.</p>
<p style="margin:24px 0"><a href="${input.url}" style="background:#23864f;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">Reveal my account login</a></p>
<p style="font-size:13px;color:#555">If the button doesn't work, paste this link into your browser:<br>${escapeHtml(input.url)}</p>
<p style="font-size:13px;color:#555">You'll be asked to sign in to NP Sprout first, so only you can see it.</p>
<p>\u2014 The NP Sprout team</p>`;
    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deployment_token: process.env.ABACUSAI_API_KEY,
        app_id: process.env.WEB_APP_ID,
        notification_id: process.env.NOTIF_ID_DIRECTORY_ACCOUNT_READY_FOR_YOU,
        subject, body: html, is_html: true,
        recipient_email: user.email,
        sender_email: hostSender(),
        sender_alias: 'NP Sprout',
      }),
    });
    if (!res.ok) { console.warn('[listings/handover-email] rejected', res.status); return { sent: false, reason: `http_${res.status}` }; }
    return { sent: true };
  } catch (e: any) {
    console.error('[listings/handover-email] failed', e?.message || e);
    return { sent: false, reason: 'exception' };
  }
}

/**
 * Forward one inbound email (that arrived at a handed-over designated address) to
 * the member's own inbox. Best-effort; never throws.
 */
export async function forwardListingMail(input: {
  to: string; // member's own email (forwardTo)
  fromName: string | null;
  fromAddress: string;
  subject: string;
  text: string;
  codes: string[];
}): Promise<{ sent: boolean; reason?: string }> {
  try {
    if (!process.env.NOTIF_ID_DIRECTORY_MAIL_FORWARDED || !process.env.ABACUSAI_API_KEY || !process.env.WEB_APP_ID) {
      return { sent: false, reason: 'notifications_not_configured' };
    }
    const sender = escapeHtml(input.fromName || input.fromAddress);
    const subject = `[Forwarded] ${input.subject || '(no subject)'}`.slice(0, 180);
    const codeLine = input.codes.length ? `<p style="font-size:15px"><strong>Code${input.codes.length > 1 ? 's' : ''}:</strong> ${input.codes.map(escapeHtml).join(', ')}</p>` : '';
    const html = `<p>A new message arrived at your old NP Sprout listings address and we've forwarded it to you.</p>
<p style="font-size:13px;color:#555">From: ${sender}</p>${codeLine}
<hr style="border:none;border-top:1px solid #eee;margin:16px 0">
<pre style="white-space:pre-wrap;font-family:inherit;font-size:14px;color:#181e25">${escapeHtml(input.text.slice(0, 6000))}</pre>`;
    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deployment_token: process.env.ABACUSAI_API_KEY,
        app_id: process.env.WEB_APP_ID,
        notification_id: process.env.NOTIF_ID_DIRECTORY_MAIL_FORWARDED,
        subject, body: html, is_html: true,
        recipient_email: input.to,
        sender_email: hostSender(),
        sender_alias: 'NP Sprout',
      }),
    });
    if (!res.ok) { console.warn('[listings/forward] rejected', res.status); return { sent: false, reason: `http_${res.status}` }; }
    return { sent: true };
  } catch (e: any) {
    console.error('[listings/forward] failed', e?.message || e);
    return { sent: false, reason: 'exception' };
  }
}
