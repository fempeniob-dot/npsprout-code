import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { htmlToText, normalizeAddress, parseRaw, type ParsedMail } from '@/lib/listings/mailbox';
import { stopActiveRuns } from '@/lib/outreach/send';
import { emailHash, normalizeEmail } from '@/lib/outreach/rules';
import { isAllowedAgain } from '@/lib/outreach/allow-again';
import { ensureOutreachMailbox, markInboundMailLive, splitTag, taggedAddress } from '@/lib/outreach/reply-address';

/**
 * Outreach Inbox: replies from doctors' offices to member outreach.
 * Inbound path: Cloudflare catch-all -> Email Worker -> POST /api/listing-mail/inbound -> routeOutreachInbound().
 * Matching: plus-tag (outreach email id) -> In-Reply-To -> sender = contact email -> sender domain = practice domain.
 */

const FREEMAIL = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'aol.com', 'icloud.com', 'me.com', 'mac.com', 'proton.me', 'protonmail.com', 'comcast.net', 'att.net', 'verizon.net', 'sbcglobal.net', 'ymail.com', 'gmx.com', 'mail.com']);

export type MatchMethod = 'token' | 'thread' | 'sender' | 'domain' | 'manual' | 'none';
export type ReplyIntent = 'reply' | 'opt_out' | 'auto_reply';

// ---------- text helpers ----------

/** Splits a reply into the new message and the quoted history ("On … wrote:", Outlook headers, "> " blocks). */
export function splitQuoted(text: string): { main: string; quoted: string } {
  const t = (text || '').replace(/\r\n/g, '\n');
  const patterns = [
    /^[ \t]*On [^\n]{0,200}(\n[^\n]{0,200})?\bwrote:[ \t]*$/m,
    /^[ \t]*-{2,}\s*Original Message\s*-{2,}/mi,
    /^[ \t]*_{8,}[ \t]*\n[ \t]*From:/m,
    /^[ \t]*From:[^\n]+\n[ \t]*(Sent|Date):[^\n]+/mi,
    /^[ \t]*>[^\n]*(\n[ \t]*>[^\n]*)+/m,
  ];
  let idx = -1;
  for (const re of patterns) {
    const m = re.exec(t);
    if (m && (idx < 0 || m.index < idx)) idx = m.index;
  }
  if (idx <= 0) return { main: t.trim(), quoted: '' };
  const main = t.slice(0, idx).trim();
  return main ? { main, quoted: t.slice(idx).trim() } : { main: t.trim(), quoted: '' };
}

export function makeSnippet(main: string) {
  return main.replace(/\s+/g, ' ').trim().slice(0, 180);
}

const AUTO_SUBJECT = /^(auto(matic)?[ -]?(reply|response)|out of (the )?office|ooo\b|away from (my|the) (desk|office)|on vacation|on leave|autoreply|undeliverable|delivery status notification|mail delivery (failed|subsystem)|returned mail|delivery failure)/i;
const OPT_OUT = /\b(unsubscribe|remove (us|me|our (office|practice|clinic|email))|take (us|me|our [a-z]+) off|stop (emailing|e-mailing|contacting|sending)|do not (contact|email|e-mail|send)|don'?t (contact|email|e-mail|send)|please stop|not interested|no longer (wish|want|interested)|opt(ed)? out)\b/i;

export function detectIntent(a: { subject: string; main: string; from: string; autoSubmitted?: boolean }): ReplyIntent {
  const from = a.from.toLowerCase();
  const subj = a.subject.replace(/^(re|fw|fwd):\s*/i, '');
  if (a.autoSubmitted || AUTO_SUBJECT.test(subj) || /^(mailer-daemon|postmaster)@/.test(from)) return 'auto_reply';
  if (OPT_OUT.test(a.main.slice(0, 1500))) return 'opt_out';
  return 'reply';
}

/** Minimal hardening for HTML shown in a sandboxed, CSP-locked iframe (no scripts, no remote loads). */
export function sanitizeEmailHtml(html: string): string {
  return html
    .replace(/<(script|style|iframe|object|embed|form|meta|link|base|svg|math)[\s\S]*?(<\/\1>|$)/gi, (m, tag) => (String(tag).toLowerCase() === 'style' ? m.replace(/@import[^;]+;/gi, '').replace(/url\([^)]*\)/gi, 'none') : ''))
    .replace(/<(meta|link|base|input|button)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*(javascript|vbscript|data:text\/html)[^"']*\2/gi, '$1="#"')
    .slice(0, 300_000);
}

function domainOf(email: string | null | undefined) {
  return (email || '').toLowerCase().split('@')[1] || '';
}

function hostOf(url: string | null | undefined) {
  return (url || '').toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0].replace(/^www\./, '');
}

// ---------- matching ----------

type Match = { method: MatchMethod; contactId: string | null; outreachEmailId: string | null; isTest: boolean };

async function latestEmailTo(userId: string, contactId: string) {
  return prisma.outreachEmail.findFirst({
    where: { userId, contactId, status: { in: ['sent', 'delivered', 'opened', 'clicked', 'replied', 'test'] } },
    orderBy: [{ isTest: 'asc' }, { sentAt: 'desc' }],
    select: { id: true, isTest: true },
  });
}

export async function matchReply(a: { userId: string; tag: string | null; from: string; inReplyTo?: string | null; references?: string | null }): Promise<Match> {
  if (a.tag && /^[a-z0-9]{10,40}$/.test(a.tag)) {
    const e = await prisma.outreachEmail.findFirst({ where: { id: a.tag, userId: a.userId }, select: { id: true, contactId: true, isTest: true } });
    if (e) return { method: 'token', contactId: e.contactId, outreachEmailId: e.id, isTest: e.isTest };
  }
  const threadIds = [a.inReplyTo, ...(a.references || '').split(/\s+/)].map((s) => (s || '').trim()).filter(Boolean).slice(0, 10);
  if (threadIds.length) {
    const e = await prisma.outreachEmail.findFirst({ where: { userId: a.userId, providerMessageId: { in: threadIds } }, select: { id: true, contactId: true, isTest: true } });
    if (e) return { method: 'thread', contactId: e.contactId, outreachEmailId: e.id, isTest: e.isTest };
  }
  const from = normalizeAddress(a.from);
  if (from) {
    const c = await prisma.referralContact.findFirst({ where: { userId: a.userId, isSample: false, email: { equals: from, mode: 'insensitive' } }, orderBy: { lastContactedAt: 'desc' }, select: { id: true } });
    if (c) {
      const e = await latestEmailTo(a.userId, c.id);
      return { method: 'sender', contactId: c.id, outreachEmailId: e?.id ?? null, isTest: e?.isTest ?? false };
    }
    const domain = domainOf(from);
    if (domain && !FREEMAIL.has(domain)) {
      const candidates = await prisma.referralContact.findMany({
        where: { userId: a.userId, isSample: false, OR: [{ email: { endsWith: `@${domain}`, mode: 'insensitive' } }, { website: { contains: domain, mode: 'insensitive' } }] },
        orderBy: { lastContactedAt: 'desc' },
        select: { id: true, email: true, website: true },
        take: 10,
      });
      const exact = candidates.find((x) => domainOf(x.email) === domain || hostOf(x.website) === domain);
      if (exact) {
        const e = await latestEmailTo(a.userId, exact.id);
        return { method: 'domain', contactId: exact.id, outreachEmailId: e?.id ?? null, isTest: e?.isTest ?? false };
      }
    }
  }
  return { method: 'none', contactId: null, outreachEmailId: null, isTest: false };
}

// ---------- pipeline ----------

/**
 * What the manual "They replied" button does, for an email reply: mark the sent email replied, mark the
 * contact engaged (move to warm unless they asked to stop), log the reply on the timeline, stop sequences.
 * Opt-out replies also put the partner's addresses on the member's do-not-email list (CAN-SPAM). There is no undo.
 */
export async function applyReplyToPipeline(a: { userId: string; replyId: string; contactId: string; outreachEmailId: string | null; snippet: string; intent: ReplyIntent; fromEmail: string; at?: Date }) {
  const at = a.at ?? new Date();
  const contact = await prisma.referralContact.findFirst({ where: { id: a.contactId, userId: a.userId }, select: { id: true, email: true, stage: true, repliedAt: true } });
  if (!contact) return { movedToWarm: false, suppressed: false };
  if (a.outreachEmailId) {
    await prisma.outreachEmail.updateMany({ where: { id: a.outreachEmailId, userId: a.userId, repliedAt: null }, data: { repliedAt: at, status: 'replied' } });
  }
  const data: Prisma.ReferralContactUpdateInput = { repliedAt: at, lastEngagedAt: at };
  let movedToWarm = false;
  if (a.intent === 'reply' && (contact.stage === 'to_contact' || contact.stage === 'contacted')) {
    data.stage = 'warm';
    movedToWarm = true;
  }
  await prisma.referralContact.update({ where: { id: contact.id }, data });
  await prisma.contactActivity.create({
    data: {
      contactId: contact.id,
      type: 'reply_received',
      description: a.intent === 'opt_out' ? `Replied by email and asked not to be emailed: “${a.snippet.slice(0, 140)}”` : `Replied by email: “${a.snippet.slice(0, 140)}”`,
      metadata: { replyId: a.replyId, emailId: a.outreachEmailId, intent: a.intent, source: 'inbox' },
    },
  });
  if (movedToWarm) {
    await prisma.contactActivity.create({ data: { contactId: contact.id, type: 'stage_change', description: `Moved from ${contact.stage} to warm after an email reply`, metadata: { replyId: a.replyId } } });
  }
  let suppressed = false;
  // Both the address they wrote from and the one we have on file.
  if (a.intent === 'opt_out') suppressed = await suppressAddresses(a.userId, [a.fromEmail, contact.email], 'reply_opt_out');
  await stopActiveRuns(contact.id, a.intent === 'opt_out' ? 'asked_to_stop' : 'replied').catch((e) => console.error('[inbox] stopActiveRuns', e));
  return { movedToWarm, suppressed };
}

/**
 * Every opt-out saves its own dated row, also when the address is already on the list. A saved written request is
 * compared with the newest opt-out by date (allow-again.ts), so a skipped row could let emails out again.
 */
export async function suppressAddress(userId: string, email: string, reason: string): Promise<boolean> {
  const norm = normalizeEmail(email);
  const hash = emailHash(norm);
  await prisma.emailSuppression.create({ data: { userId, emailHash: hash, email: norm, reason } });
  return true;
}

export async function suppressAddresses(userId: string, emails: Array<string | null | undefined>, reason: string): Promise<boolean> {
  const list = Array.from(new Set(emails.filter((e): e is string => Boolean(e?.trim())).map(normalizeEmail)));
  for (const e of list) await suppressAddress(userId, e, reason);
  return list.length > 0;
}

export async function isAddressSuppressed(userId: string, email: string) {
  const hash = emailHash(normalizeEmail(email));
  if (await prisma.emailSuppression.findFirst({ where: { emailHash: hash, userId: null }, select: { id: true } })) return true;
  const own = await prisma.emailSuppression.findFirst({ where: { emailHash: hash, userId }, select: { id: true } });
  return Boolean(own) && !(await isAllowedAgain({ userId, email }));
}

// ---------- ingest ----------

export async function findOutreachMailbox(to: string) {
  const { base } = splitTag(to);
  if (!base) return null;
  return prisma.outreachMailbox.findUnique({ where: { address: base } });
}

export type OutreachInbound = ParsedMail & { to: string; source?: 'cloudflare' | 'forwardemail' | 'demo' | 'mailgun' };

/** Store one reply for a known outreach mailbox. Idempotent on Message-ID. */
export async function ingestOutreachReply(mailbox: { id: string; userId: string; forwardCopy: boolean }, input: OutreachInbound) {
  const { tag } = splitTag(input.to);
  const html = input.html || '';
  const text = (input.text || (html ? htmlToText(html) : '')).slice(0, 30000);
  const subject = (input.subject || '').slice(0, 500);
  const from = normalizeAddress(input.from);
  const { main } = splitQuoted(text);
  const intent = detectIntent({ subject, main, from, autoSubmitted: input.autoSubmitted });
  const match = await matchReply({ userId: mailbox.userId, tag, from, inReplyTo: input.inReplyTo, references: input.references });
  const trusted = match.method !== 'none';
  const source = input.source || 'cloudflare';
  const messageId = input.messageId?.slice(0, 500) || null;

  if (messageId) {
    const dup = await prisma.outreachReply.findUnique({ where: { messageId } });
    if (dup) return { reply: dup, duplicate: true as const };
  }
  let reply;
  try {
    reply = await prisma.outreachReply.create({
      data: {
        userId: mailbox.userId,
        mailboxId: mailbox.id,
        contactId: match.contactId,
        outreachEmailId: match.outreachEmailId,
        toAddress: normalizeAddress(input.to),
        fromEmail: from,
        fromName: input.fromName?.slice(0, 200) || null,
        subject,
        textBody: text,
        htmlBody: html ? sanitizeEmailHtml(html) : null,
        snippet: makeSnippet(main || text),
        messageId,
        inReplyTo: input.inReplyTo?.slice(0, 500) || null,
        matchMethod: match.method,
        trusted,
        intent,
        source,
        // Auto-replies (out of office, delivery notices) never count as unread.
        readAt: intent === 'auto_reply' ? new Date() : null,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' && messageId) {
      const dup = await prisma.outreachReply.findUnique({ where: { messageId } });
      if (dup) return { reply: dup, duplicate: true as const };
    }
    throw e;
  }

  // Pipeline: only real (non-demo, non-sandbox) replies from a matched sender that are not auto-replies.
  if (match.contactId && source !== 'demo' && !match.isTest && intent !== 'auto_reply') {
    try {
      await applyReplyToPipeline({ userId: mailbox.userId, replyId: reply.id, contactId: match.contactId, outreachEmailId: match.outreachEmailId, snippet: reply.snippet, intent, fromEmail: from });
    } catch (e) { console.error('[inbox] pipeline update failed', e); }
  }
  // An opt-out counts even when we cannot tell which contact wrote it.
  if (!match.contactId && from && intent === 'opt_out' && source !== 'demo' && !match.isTest) {
    await suppressAddress(mailbox.userId, from, 'reply_opt_out').catch((e) => console.error('[inbox] opt-out not saved', e));
  }
  if (source === 'cloudflare') await markInboundMailLive();
  if (mailbox.forwardCopy && trusted && intent !== 'auto_reply' && source !== 'demo') {
    await forwardReplyCopy(reply.id).catch((e) => console.error('[inbox] forward failed', e));
  }
  return { reply, duplicate: false as const };
}

/** Inbound router hook: returns null when the recipient is not an outreach mailbox (listings path handles it). */
export async function routeOutreachInbound(input: OutreachInbound) {
  const mailbox = await findOutreachMailbox(input.to);
  if (!mailbox) return null;
  return ingestOutreachReply(mailbox, input);
}

// ---------- forward copy / notification ----------

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function appOrigin() {
  return (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
}

export function inboxLink(replyId?: string) {
  return `${appOrigin()}/referrals?tab=pipeline&inbox=${replyId ? encodeURIComponent(replyId) : '1'}`;
}

/** Copy of the reply to the member's own address (Settings → "Send replies to my own email too"). Max 30/hour per member. */
export async function forwardReplyCopy(replyId: string): Promise<{ sent: boolean; reason?: string }> {
  const notif = process.env.NOTIF_ID_OUTREACH_REPLY_RECEIVED;
  if (!notif || !process.env.ABACUSAI_API_KEY || !process.env.WEB_APP_ID) return { sent: false, reason: 'not_configured' };
  const reply = await prisma.outreachReply.findUnique({
    where: { id: replyId },
    include: { user: { select: { email: true, firstName: true, outreachPreference: { select: { replyToEmail: true } } } }, contact: { select: { name: true, practiceName: true } }, outreachEmail: { select: { subject: true } } },
  });
  if (!reply || reply.forwardedAt) return { sent: false, reason: 'skip' };
  const hourAgo = new Date(Date.now() - 3_600_000);
  const recent = await prisma.outreachReply.count({ where: { userId: reply.userId, forwardedAt: { gte: hourAgo } } });
  if (recent >= 30) return { sent: false, reason: 'rate_limited' };
  const to = reply.user.outreachPreference?.replyToEmail || reply.user.email;
  if (!to || /\.local$/i.test(to)) return { sent: false, reason: 'no_address' };
  const who = reply.contact?.name || reply.fromName || reply.fromEmail;
  const { main } = splitQuoted(reply.textBody);
  const body = esc(main.slice(0, 4000)).replace(/\n/g, '<br/>');
  const origin = appOrigin();
  let senderEmail: string | undefined;
  try { const host = origin ? new URL(origin).hostname : ''; if (host && host.includes('.') && host !== 'localhost') senderEmail = `noreply@${host}`; } catch { senderEmail = undefined; }
  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#f6f3ee;padding:24px 12px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:26px 26px 22px;color:#1f2430;">
      <p style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#23864f;margin:0 0 6px;font-weight:700;">New reply</p>
      <h1 style="font-size:19px;margin:0 0 4px;">${esc(who)} replied${reply.contact?.practiceName ? ` · ${esc(reply.contact.practiceName)}` : ''}</h1>
      <p style="font-size:13px;color:#6b7280;margin:0 0 16px;">${esc(reply.subject || '(no subject)')} — from ${esc(reply.fromEmail)}</p>
      <div style="background:#f3faf6;border-left:4px solid #23864f;border-radius:8px;padding:14px 16px;line-height:1.6;font-size:14px;">${body || '<em>(empty message)</em>'}</div>
      <div style="text-align:center;margin:22px 0 8px;">
        <a href="${inboxLink(reply.id)}" style="display:inline-block;background:#23864f;color:#fff;padding:12px 26px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">Read &amp; reply in your Inbox →</a>
      </div>
      <p style="font-size:12px;color:#8a8f98;text-align:center;margin:14px 0 0;">Replying from the app keeps the conversation on ${esc(who)}’s card and stops follow-ups automatically. Hitting Reply here writes to ${esc(reply.fromEmail)} directly.</p>
    </div>
  </div>`;
  const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deployment_token: process.env.ABACUSAI_API_KEY,
      app_id: process.env.WEB_APP_ID,
      notification_id: notif,
      subject: `${who} replied: ${reply.subject.replace(/^(re|fw|fwd):\s*/i, '') || 'your email'}`.slice(0, 180),
      body: html,
      is_html: true,
      recipient_email: to,
      reply_to: reply.fromEmail,
      sender_email: senderEmail,
      sender_alias: 'NP Sprout',
    }),
  });
  const data = await res.json().catch(() => ({} as Record<string, unknown>));
  if (!res.ok || data?.success === false) {
    console.warn('[inbox] forward rejected', res.status, JSON.stringify(data).slice(0, 200));
    return { sent: false, reason: `http_${res.status}` };
  }
  await prisma.outreachReply.update({ where: { id: reply.id }, data: { forwardedAt: new Date() } });
  return { sent: true };
}

// ---------- demo ----------

const DEMO_SCRIPTS = [
  (first: string, office: string, sender: string) => ({
    intent: 'reply',
    body: `Hi ${first},\n\nThanks for reaching out. We've had several patients lately who needed psychiatric follow-up and the wait times have been long, so this is timely.\n\nCould you send over your referral sheet and let us know which insurance plans you take? If it's easier, Thursday afternoon works for a quick visit to meet the team.\n\nBest,\n${sender}\nOffice Manager, ${office}`,
  }),
  (first: string, office: string, sender: string) => ({
    intent: 'reply',
    body: `Hello ${first},\n\nDr. Reyes asked me to follow up. Do you see adolescents (13+), and roughly how soon can new patients get a first appointment? We'd also want to know how you send notes back after the first visit.\n\nThank you,\n${sender}\n${office}`,
  }),
  (_first: string, office: string, sender: string) => ({
    intent: 'opt_out',
    body: `Hi,\n\nWe already work with a behavioral health group, so we're not interested at this time. Please remove us from your list.\n\nThanks,\n${sender}\n${office}`,
  }),
] as const;

/**
 * A realistic doctor's-office reply to the member's latest outreach email, pushed through the real MIME
 * parser + ingest path. Demo replies never change the pipeline and are never forwarded.
 */
export async function createDemoReply(userId: string) {
  const box = await ensureOutreachMailbox(userId);
  const [user, email, demoCount] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { firstName: true, name: true } }),
    prisma.outreachEmail.findFirst({
      where: { userId, contactId: { not: null }, status: { in: ['sent', 'delivered', 'opened', 'clicked', 'replied', 'test'] } },
      orderBy: [{ isTest: 'asc' }, { sentAt: 'desc' }],
      select: { id: true, subject: true, bodyText: true, sentAt: true, recipientEmail: true, contact: { select: { name: true, practiceName: true, email: true } } },
    }),
    prisma.outreachReply.count({ where: { userId, source: 'demo' } }),
  ]);
  const first = (user?.firstName || user?.name || 'there').split(/\s+/)[0];
  const office = email?.contact?.practiceName || email?.contact?.name || 'Lakeview Family Medicine';
  const officeSlug = office.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'lakeviewfm';
  const senderName = ['Maria Lopez', 'Dana Whitfield', 'Priya Natarajan'][demoCount % 3];
  const fromEmail = (email?.contact?.email || email?.recipientEmail || `office@${officeSlug}.example`).toLowerCase();
  const script = DEMO_SCRIPTS[demoCount % DEMO_SCRIPTS.length](first, office, senderName);
  const subject = email ? `Re: ${email.subject.replace(/^\[(TEST|SANDBOX[^\]]*)\]\s*/i, '')}` : 'Re: Introduction';
  const quotedSource = (email?.bodyText || 'Hi there, I wanted to introduce my practice…').split('\n').slice(0, 8).map((l) => `> ${l}`).join('\n');
  const sentLabel = (email?.sentAt ?? new Date()).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
  const text = `${script.body}\n\nOn ${sentLabel}, ${user?.firstName || 'you'} wrote:\n${quotedSource}`;
  const token = crypto.randomBytes(9).toString('base64url');
  const to = email ? taggedAddress(box.address, email.id) : box.address;
  const raw = [
    `From: ${senderName} <${fromEmail}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `Message-ID: <demo-reply-${token}@inbox.demo>`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    text,
    '',
  ].join('\r\n');
  const parsed = await parseRaw(raw);
  return ingestOutreachReply(box, { ...parsed, to, source: 'demo' });
}
