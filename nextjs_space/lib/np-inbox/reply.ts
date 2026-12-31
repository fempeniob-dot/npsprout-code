import { prisma } from '@/lib/db';
import { addressOptedOut, sendViaPlatform, publicBaseUrl } from '@/lib/outreach/send';
import { getNpMailbox } from '@/lib/np-inbox/mailbox';
import { gapProblem } from '@/lib/inbox-draft';

/** Escape text for safe HTML embedding. */
function esc(s: string) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Wrap a plain-text reply in a simple, on-brand HTML email. */
export function replyHtml(body: string, opts: { quoted?: { from: string; subject: string; text: string } | null } = {}) {
  const paras = body.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;line-height:1.6;color:#0b102e;font-size:15px;">${esc(p).replace(/\n/g, '<br/>')}</p>`).join('');
  const quoted = opts.quoted
    ? `<div style="margin-top:20px;padding-left:12px;border-left:3px solid #e2e8f0;color:#64748b;font-size:13px;"><p style="margin:0 0 6px;">On a previous message, ${esc(opts.quoted.from)} wrote:</p><div style="white-space:pre-wrap;">${esc(opts.quoted.text).slice(0, 2000)}</div></div>`
    : '';
  return `<div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;">${paras}${quoted}</div>`;
}

/** Display name to send replies under (practice name → provider name → email). */
export async function senderAlias(userId: string): Promise<string> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, firstName: true, lastName: true, email: true, practiceProfile: { select: { practiceName: true } } },
  });
  return (
    u?.practiceProfile?.practiceName ||
    [u?.firstName, u?.lastName].filter(Boolean).join(' ') ||
    u?.name ||
    u?.email ||
    'Your practice'
  );
}

export interface NpReplyArgs {
  userId: string;
  to: string;
  subject: string;
  body: string;
  req?: Request;
  quoted?: { from: string; subject: string; text: string } | null;
}

/**
 * Send a reply from the practice owner. Recipient's "Reply-To" is the owner's
 * provisioned mailbox so any further reply routes back into the in-app inbox.
 */
export async function sendNpReply(a: NpReplyArgs): Promise<{ ok: boolean; error?: string }> {
  const to = (a.to || '').trim();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { ok: false, error: 'A valid recipient email is required.' };
  if (!a.body.trim()) return { ok: false, error: 'Message cannot be empty.' };
  const gap = gapProblem(`${a.subject || ''}\n${a.body}`);
  if (gap) return { ok: false, error: gap };
  if (await addressOptedOut(a.userId, to)) return { ok: false, error: 'This person opted out of your emails, so nothing was sent.' };

  const mailbox = await getNpMailbox(a.userId);
  const alias = await senderAlias(a.userId);
  const subject = a.subject?.trim() || 'Re: your message';
  const html = replyHtml(a.body, { quoted: a.quoted });

  // Reply-To is the provisioned address when the mailbox can receive mail;
  // otherwise fall back to the owner's own email so nothing bounces.
  let replyTo: string | null = null;
  if (mailbox?.live && mailbox.address) {
    replyTo = mailbox.address;
  } else {
    const u = await prisma.user.findUnique({ where: { id: a.userId }, select: { email: true } });
    replyTo = u?.email || null;
  }

  const res = await sendViaPlatform({
    to,
    subject,
    html,
    replyTo,
    alias,
    baseUrl: publicBaseUrl(a.req),
  });
  return res.ok ? { ok: true } : { ok: false, error: res.error || 'Could not send the reply.' };
}
