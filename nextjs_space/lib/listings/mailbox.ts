import crypto from 'crypto';
import PostalMime from 'postal-mime';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { PUBLISHERS } from '@/lib/listings/registry';
import { DIRECTORY_CHANNELS } from '@/lib/listings/directory-channels';
import { resolvePublisher } from '@/lib/listings/fulfillment';
import { tryEnsureAlias } from '@/lib/mail/forward-email';

/**
 * Designated listings mailboxes. Each member gets ONE address on the listings domain the first time a
 * directory is turned on: the name part of their login email on our domain (jane.smith@gmail.com ->
 * jane.smith@npcollaborator.io; jane.smith2@… if taken). The team signs every directory up with it,
 * so verification mail lands on the rep's task instead of the member's own inbox.
 * Inbound paths: Forward Email catch-all + named alias -> POST /api/listing-mail/forwardemail, or
 * Cloudflare catch-all -> Email Worker -> POST /api/listing-mail/inbound. Both end in ingestInbound().
 */
export const LISTING_MAIL_DOMAIN = (process.env.LISTING_MAIL_DOMAIN || 'npcollaborator.io').trim().toLowerCase();

const SUFFIX_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';

function slugPart(s: string | null | undefined) {
  return (s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').replace(/\.{2,}/g, '.');
}

function randomSuffix(n = 3) {
  let out = '';
  for (let i = 0; i < n; i++) out += SUFFIX_CHARS[crypto.randomInt(SUFFIX_CHARS.length)];
  return out;
}

// Mail-system and abuse-desk names that are never handed to a member.
const RESERVED_LOCALS = new Set(['postmaster', 'abuse', 'hostmaster', 'webmaster', 'admin', 'administrator', 'root', 'noreply', 'no-reply', 'mailer-daemon', 'security', 'support']);

/** The part of the member's login email before the @ (any +tag dropped): jane.smith+x@gmail.com -> jane.smith. */
export function emailLocalBase(email: string | null | undefined, fallbackName?: string | null): string {
  const local = String(email || '').trim().toLowerCase().split('@')[0].split('+')[0];
  const cleaned = local.normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9._-]+/g, '.').replace(/([._-])[._-]+/g, '$1').replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 40).replace(/[._-]+$/, '');
  return cleaned || slugPart(fallbackName).slice(0, 40).replace(/\.+$/, '') || 'member';
}

/** First free `<base><suffix>@domain`, then `…2@`, `…3@` — checked against listings AND outreach addresses. */
export async function freeMailboxAddress(base: string, suffix = ''): Promise<string> {
  for (let n = 1; n <= 50; n++) {
    const local = `${base}${suffix}${n === 1 ? '' : n}`;
    if (RESERVED_LOCALS.has(local)) continue;
    const address = `${local}@${LISTING_MAIL_DOMAIN}`;
    const [listing, outreach] = await Promise.all([
      prisma.listingMailbox.findUnique({ where: { address }, select: { id: true } }),
      prisma.outreachMailbox.findUnique({ where: { address }, select: { id: true } }),
    ]);
    if (!listing && !outreach) return address;
  }
  return `${base}${suffix}.${randomSuffix(5)}@${LISTING_MAIL_DOMAIN}`;
}

export function normalizeAddress(raw: string | null | undefined): string {
  const s = String(raw || '').trim();
  const angle = s.match(/<([^>]+)>/);
  return (angle ? angle[1] : s).trim().toLowerCase();
}

/** The member's designated listings mailbox, created on first use. Safe to call repeatedly. */
export async function ensureMailbox(userId: string) {
  const existing = await prisma.listingMailbox.findUnique({ where: { userId } });
  if (existing) return existing;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, firstName: true, lastName: true, name: true } });
  if (!user) throw new Error('Member not found');
  const base = emailLocalBase(user.email, [user.firstName, user.lastName].filter(Boolean).join(' ') || user.name);
  for (let attempt = 0; attempt < 5; attempt++) {
    const address = await freeMailboxAddress(base);
    try {
      const box = await prisma.listingMailbox.create({ data: { userId, address } });
      // Register the address as a real Forward Email alias (best effort; the catch-all already delivers).
      const aliasId = await tryEnsureAlias(box.address, 'listings');
      if (!aliasId) return box;
      return prisma.listingMailbox.update({ where: { id: box.id }, data: { forwardEmailAliasId: aliasId } }).catch(() => box);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const raced = await prisma.listingMailbox.findUnique({ where: { userId } });
        if (raced) return raced;
        continue; // someone took the address a moment ago: pick the next free one
      }
      throw e;
    }
  }
  throw new Error('Could not create a listings address');
}

/** Directory turned on: make sure the member has an address and the request records it as the sign-up email. */
export async function ensureListingAccount(userId: string, platform: string) {
  const box = await ensureMailbox(userId);
  await prisma.listingStatus.updateMany({ where: { userId, platform, accountEmail: null }, data: { accountEmail: box.address } });
  return box;
}

// ---------- parsing ----------

export function htmlToText(html: string) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>(?!\n)/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6]|table)>/gi, '\n')
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&#39;|&apos;/gi, "'").replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

const CODE_HINT = /\b(code|verification|verify|otp|one[- ]time|passcode|pin|security|confirm(ation)?)\b/i;
const URL_RE = /https?:\/\/[^\s<>"')\]]+/gi;

/** Verification codes: 4–8 character digit or digit+letter tokens on (or right after) a line that talks about a code. */
export function extractCodes(subject: string, text: string): string[] {
  const lines = [subject, ...text.split(/\r?\n/)].map((l) => l
    .replace(URL_RE, ' ')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, ' ')
    .replace(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g, ' ')); // phone numbers are not codes
  const found: string[] = [];
  let prevHint = false; // the last non-blank line mentioned a code (codes often sit alone on the next line)
  for (const line of lines) {
    const hint = CODE_HINT.test(line);
    const near = hint || prevHint;
    if (line.trim()) prevHint = hint;
    if (!near) continue;
    const split = line.match(/(?<![\d-])\d{3}[- ]\d{3}(?![\d-])/g) || [];
    for (const s of split) found.push(s.replace(/[- ]/g, ''));
    const tokens = line.match(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{4,8}\b/g) || [];
    for (const t of tokens) {
      if (/^(19|20)\d{2}$/.test(t)) continue; // a year, not a code
      found.push(t);
    }
  }
  return [...new Set(found)].slice(0, 3);
}

const LINK_HINT = /verif|confirm|activat|validat|token|sign-?up|signup|register|magic|auth|reset|password|claim|login|sign-?in/i;

function linkLabel(url: string) {
  if (/reset|password/i.test(url)) return 'Reset password';
  if (/confirm/i.test(url)) return 'Confirm email';
  if (/activat/i.test(url)) return 'Activate account';
  if (/claim/i.test(url)) return 'Claim listing';
  if (/magic|login|sign-?in/i.test(url)) return 'Sign-in link';
  return 'Verify email';
}

export function extractLinks(html: string, text: string): { label: string; url: string }[] {
  const urls = [...(html.match(/href="(https?:[^"]+)"/gi) || []).map((h) => h.slice(6, -1)), ...(text.match(URL_RE) || [])]
    .map((u) => u.replace(/&amp;/g, '&').replace(/[.,;:!?]+$/, ''))
    .filter((u) => LINK_HINT.test(u) && !/unsubscribe|privacy|terms|help|support/i.test(u));
  return [...new Set(urls)].slice(0, 4).map((url) => ({ label: linkLabel(url), url }));
}

function hostOf(d: string) {
  return d.toLowerCase().replace(/^https?:\/\//, '').split('/')[0].replace(/^www\./, '');
}

/** Directory slug for a sender, from the registry + channel domains. Channel slugs win (that is what the toggle uses). */
export function guessPublisher(fromAddress: string): string | null {
  const domain = normalizeAddress(fromAddress).split('@')[1];
  if (!domain) return null;
  const match = (d: string) => domain === d || domain.endsWith(`.${d}`);
  const ch = DIRECTORY_CHANNELS.find((c) => c.domain && match(hostOf(c.domain)));
  if (ch) return ch.slug;
  const pub = PUBLISHERS.find((p) => p.domains.some((d) => match(hostOf(d))));
  return pub?.slug || null;
}

/** True when the sender belongs to this request's directory. */
export function senderMatchesPlatform(fromAddress: string, platform: string, guessed: string | null) {
  if (guessed === platform) return true;
  const domain = normalizeAddress(fromAddress).split('@')[1];
  const pub = resolvePublisher(platform);
  if (!domain || !pub) return false;
  return pub.domains.map(hostOf).some((d) => d && (domain === d || domain.endsWith(`.${d}`)));
}

export type ParsedMail = {
  from: string; fromName: string | null; to: string | null; subject: string; text: string; html: string; messageId: string | null;
  /** Threading + auto-responder signals (used by the outreach inbox). */
  inReplyTo?: string | null; references?: string | null; autoSubmitted?: boolean;
};

export async function parseRaw(raw: string | ArrayBuffer | Uint8Array): Promise<ParsedMail> {
  const email = await PostalMime.parse(raw as any);
  const html = email.html || '';
  const header = (k: string) => (email.headers || []).find((h) => h.key === k)?.value || '';
  const autoSubmitted = (!!header('auto-submitted') && !/^no$/i.test(header('auto-submitted').trim()))
    || !!header('x-autoreply') || !!header('x-autorespond') || /auto_reply/i.test(header('precedence'));
  return {
    inReplyTo: email.inReplyTo || null,
    references: email.references || null,
    autoSubmitted,
    from: email.from?.address || '',
    fromName: email.from?.name || null,
    to: email.to?.[0]?.address || null,
    subject: email.subject || '',
    text: email.text || (html ? htmlToText(html) : ''),
    html,
    messageId: email.messageId || null,
  };
}

export type InboundInput = { to: string; from: string; fromName?: string | null; subject?: string; text?: string; html?: string; messageId?: string | null; source?: 'cloudflare' | 'forwardemail' | 'demo' };

/** Store one inbound email. Unknown recipients are kept with mailboxId null so nothing is silently lost. Idempotent on Message-ID. */
export async function ingestInbound(input: InboundInput) {
  const to = normalizeAddress(input.to);
  let mailbox = to ? await prisma.listingMailbox.findUnique({ where: { address: to } }) : null;
  if (!mailbox && to.includes('+')) {
    const [local, domain] = to.split('@');
    mailbox = await prisma.listingMailbox.findUnique({ where: { address: `${local.split('+')[0]}@${domain}` } });
  }
  const html = input.html || '';
  const text = (input.text || (html ? htmlToText(html) : '')).slice(0, 20000);
  const subject = (input.subject || '').slice(0, 500);
  const from = normalizeAddress(input.from);
  const data = {
    mailboxId: mailbox?.id ?? null,
    toAddress: to,
    fromAddress: from,
    fromName: input.fromName?.slice(0, 200) || null,
    subject,
    textBody: text,
    codes: extractCodes(subject, text),
    links: extractLinks(html, text) as unknown as Prisma.InputJsonValue,
    publisher: guessPublisher(from),
    source: input.source || 'cloudflare',
    messageId: input.messageId?.slice(0, 500) || null,
  };
  try {
    const msg = await prisma.listingMailMessage.create({ data });
    // After handover, the designated address forwards to the member's own inbox so
    // nothing is missed once the account is theirs (best-effort; never blocks ingest).
    if (mailbox?.forwardTo) {
      void (async () => {
        try {
          const { forwardListingMail } = await import('@/lib/listings/notify');
          await forwardListingMail({ to: mailbox!.forwardTo!, fromName: data.fromName, fromAddress: data.fromAddress, subject: data.subject, text: data.textBody, codes: data.codes });
        } catch (e) { console.error('[listings] forward after handover failed', e); }
      })();
    }
    return { message: msg, matched: !!mailbox };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' && data.messageId) {
      const msg = await prisma.listingMailMessage.findUnique({ where: { messageId: data.messageId } });
      if (msg) return { message: msg, matched: !!msg.mailboxId, duplicate: true };
    }
    throw e;
  }
}

/** A realistic verification email from the directory, pushed through the same parser + ingest path as real mail. */
export async function sendDemoEmail(address: string, platform: string) {
  const pub = resolvePublisher(platform);
  const name = pub?.name || 'Directory';
  const domain = pub?.domains.map(hostOf).find((d) => d.includes('.')) || 'example-directory.com';
  const code = String(crypto.randomInt(100000, 1000000));
  const token = crypto.randomBytes(9).toString('base64url');
  const link = `https://${domain}/verify-email?token=demo-${token}`;
  const messageId = `<demo-${token}@${LISTING_MAIL_DOMAIN}>`;
  const text = `Hi there,\n\nThanks for creating your ${name} account.\n\nYour verification code is: ${code}\nIt expires in 15 minutes.\n\nOr confirm your email with this link:\n${link}\n\nThe ${name} team`;
  const html = `<p>Hi there,</p><p>Thanks for creating your ${name} account.</p><p>Your verification code is: <strong>${code}</strong><br>It expires in 15 minutes.</p><p><a href="${link}">Confirm your email</a></p><p>The ${name} team</p>`;
  const boundary = `b_${token}`;
  const raw = [
    `From: ${name} <no-reply@${domain}>`,
    `To: ${address}`,
    `Subject: Verify your email for ${name}`,
    `Message-ID: ${messageId}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`, 'Content-Type: text/plain; charset=utf-8', '', text,
    `--${boundary}`, 'Content-Type: text/html; charset=utf-8', '', html,
    `--${boundary}--`, '',
  ].join('\r\n');
  const parsed = await parseRaw(raw);
  return ingestInbound({ to: address, from: parsed.from, fromName: parsed.fromName, subject: parsed.subject, text: parsed.text, html: parsed.html, messageId: parsed.messageId, source: 'demo' });
}
