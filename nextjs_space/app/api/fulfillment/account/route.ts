export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireTeam, type TeamMe } from '@/lib/listings/require-team';
import { logListingEvent } from '@/lib/listings/events';
import { generatePassword, openSecret, sealSecret } from '@/lib/listings/vault';
import { ensureMailbox, normalizeAddress, sendDemoEmail, senderMatchesPlatform } from '@/lib/listings/mailbox';
import { inboundMailLive } from '@/lib/outreach/reply-address';
import { accountModelFor, getPublisher } from '@/lib/listings/registry';
import { createHandoverToken } from '@/lib/listings/handover';
import { notifyMemberAccountReady } from '@/lib/listings/notify';

/**
 * Directory login for one request: the member's designated sign-up address, the encrypted directory
 * password, and the inbox for that address (verification codes + links). Reps and admins only.
 */
type Row = { id: string; userId: string; platform: string; status: string; verifiedAt: Date | null; handoverReadyAt: Date | null; handedOverAt: Date | null; assistAssignee: string | null; assigneeUserId: string | null; accountEmail: string | null; accountSecret: string | null; accountSecretSetAt: Date | null };

const ROW_SELECT = { id: true, userId: true, platform: true, status: true, verifiedAt: true, handoverReadyAt: true, handedOverAt: true, assistAssignee: true, assigneeUserId: true, accountEmail: true, accountSecret: true, accountSecretSetAt: true } as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const canView = (me: TeamMe, r: Row) => me.isAdmin || r.assigneeUserId === me.id || (!r.assistAssignee && !r.assigneeUserId);
const canEdit = (me: TeamMe, r: Row) => me.isAdmin || r.assigneeUserId === me.id;

async function load(me: TeamMe, id: string) {
  const row = await prisma.listingStatus.findUnique({ where: { id }, select: ROW_SELECT });
  if (!row) return { error: NextResponse.json({ error: 'Request not found' }, { status: 404 }) };
  if (!canView(me, row)) return { error: NextResponse.json({ error: 'This request is assigned to someone else' }, { status: 403 }) };
  return { row };
}

async function view(me: TeamMe, row: Row) {
  const box = await ensureMailbox(row.userId);
  let accountEmail = row.accountEmail;
  if (!accountEmail) {
    accountEmail = box.address;
    await prisma.listingStatus.update({ where: { id: row.id }, data: { accountEmail } });
  }
  const editable = canEdit(me, row);
  const accountModel = accountModelFor(row.platform);
  // Eligible to hand over when the listing is live + verified and we still hold a readable password.
  const handoverEligible = accountModel === 'email' && !row.handedOverAt && row.status === 'live' && !!row.verifiedAt && !!row.accountSecret && !!openSecret(row.accountSecret);
  const [messages, inboundLive] = await Promise.all([
    prisma.listingMailMessage.findMany({ where: { mailboxId: box.id }, orderBy: { receivedAt: 'desc' }, take: 20 }),
    inboundMailLive(),
  ]);
  return {
    userId: row.userId,
    address: box.address,
    // false until the first real message arrives through Cloudflare: the address can't receive mail yet.
    inboundLive,
    accountEmail,
    usingDesignated: normalizeAddress(accountEmail) === box.address,
    canEdit: editable,
    accountModel,
    handoverEligible,
    handoverReadyAt: row.handoverReadyAt,
    handedOverAt: row.handedOverAt,
    passwordSet: !!row.accountSecret,
    // The password never rides along with the inbox poll: it is only returned by reveal_password /
    // generate_password / set_password, each of which is logged on the timeline.
    passwordUnreadable: !!row.accountSecret && !openSecret(row.accountSecret),
    passwordSetAt: row.accountSecretSetAt,
    messages: messages.map((m) => ({
      id: m.id, from: m.fromAddress, fromName: m.fromName, subject: m.subject, snippet: m.textBody.replace(/\s+/g, ' ').slice(0, 220),
      body: m.textBody.slice(0, 4000), codes: m.codes, links: (Array.isArray(m.links) ? m.links : []) as { label: string; url: string }[],
      receivedAt: m.receivedAt, readAt: m.readAt, source: m.source, forThis: senderMatchesPlatform(m.fromAddress, row.platform, m.publisher),
      // A catch-all address receives spam too: only mail from a directory we know gets clickable links.
      trusted: !!m.publisher || m.source === 'demo',
    })),
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireTeam();
  if (auth.response) return auth.response;
  try {
    const { row, error } = await load(auth.me, String(req.nextUrl.searchParams.get('id') || ''));
    if (error) return error;
    return NextResponse.json(await view(auth.me, row));
  } catch (e: any) {
    console.error('[fulfillment/account GET]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}

/** generate_password | set_password | reveal_password | set_email | mark_read | demo_email */
export async function POST(req: NextRequest) {
  const auth = await requireTeam();
  if (auth.response) return auth.response;
  const { me } = auth;
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');
    const { row, error } = await load(me, String(body?.id || ''));
    if (error) return error;
    if (!canEdit(me, row)) return NextResponse.json({ error: 'Claim this request first' }, { status: 403 });
    const ev = { userId: row.userId, publisher: row.platform, kind: 'account' as const, actor: me.name, actorType: me.isAdmin ? 'admin' as const : 'rep' as const };

    let password: string | null = null; // only set by the password actions below
    if (action === 'generate_password' || action === 'set_password') {
      password = action === 'generate_password' ? generatePassword(16) : String(body?.password || '');
      if (password.length < 6 || password.length > 128) return NextResponse.json({ error: 'Passwords need 6–128 characters' }, { status: 400 });
      await prisma.listingStatus.update({ where: { id: row.id }, data: { accountSecret: sealSecret(password), accountSecretSetAt: new Date() } });
      await logListingEvent({ ...ev, note: action === 'generate_password' ? (row.accountSecret ? 'Generated a new directory password (replaced the old one)' : 'Generated the directory password') : 'Saved the directory password' });
    } else if (action === 'reveal_password') {
      password = openSecret(row.accountSecret);
      if (!password) return NextResponse.json({ error: row.accountSecret ? 'This password can no longer be read — generate a new one' : 'No password saved yet' }, { status: 409 });
      await logListingEvent({ ...ev, note: 'Viewed the directory password' });
    } else if (action === 'set_email') {
      const email = normalizeAddress(body?.email);
      if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
      const box = await ensureMailbox(row.userId);
      await prisma.listingStatus.update({ where: { id: row.id }, data: { accountEmail: email } });
      await logListingEvent({ ...ev, note: email === box.address ? 'Sign-in email set back to the designated listings address' : `Sign-in email handed over to ${email}` });
    } else if (action === 'handover') {
      // Securely hand the directory account to the member: live + verified required, password must be readable.
      if (accountModelFor(row.platform) !== 'email') return NextResponse.json({ error: 'This directory is claimed through a partner/agency transfer — move ownership inside the platform, not with a password.' }, { status: 409 });
      if (row.handedOverAt) return NextResponse.json({ error: 'This account has already been handed over.' }, { status: 409 });
      if (row.status !== 'live' || !row.verifiedAt) return NextResponse.json({ error: 'Mark the listing live and verified before handing the account over.' }, { status: 409 });
      if (!row.accountSecret || !openSecret(row.accountSecret)) return NextResponse.json({ error: 'No readable password is saved — generate one first.' }, { status: 409 });
      const member = await prisma.user.findUnique({ where: { id: row.userId }, select: { email: true } });
      if (!member?.email) return NextResponse.json({ error: 'The member has no email on file.' }, { status: 409 });
      const { url, expiresAt } = await createHandoverToken({ userId: row.userId, listingStatusId: row.id, platform: row.platform, createdBy: me.name });
      await prisma.listingStatus.update({ where: { id: row.id }, data: { handoverReadyAt: row.handoverReadyAt ?? new Date() } });
      const pubName = getPublisher(row.platform)?.name || row.platform;
      const sent = await notifyMemberAccountReady({ userId: row.userId, publisherName: pubName, url, expiresAt });
      await logListingEvent({ ...ev, note: `Sent the account handover link to the member${sent.sent ? '' : ' (email could not be delivered — share the link manually)'}` });
      const fresh2 = await prisma.listingStatus.findUnique({ where: { id: row.id }, select: ROW_SELECT });
      return NextResponse.json({ ...(await view(me, fresh2!)), handoverSent: sent.sent, handoverUrl: url, handoverExpiresAt: expiresAt });
    } else if (action === 'mark_read') {
      const box = await ensureMailbox(row.userId);
      const ids = Array.isArray(body?.messageIds) ? body.messageIds.map(String).slice(0, 50) : [];
      await prisma.listingMailMessage.updateMany({ where: { mailboxId: box.id, readAt: null, ...(ids.length ? { id: { in: ids } } : {}) }, data: { readAt: new Date() } });
    } else if (action === 'demo_email') {
      if (await inboundMailLive()) return NextResponse.json({ error: 'Real mail is arriving now, so test emails are turned off' }, { status: 409 });
      const box = await ensureMailbox(row.userId);
      await sendDemoEmail(box.address, row.platform);
    } else {
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }

    const fresh = await prisma.listingStatus.findUnique({ where: { id: row.id }, select: ROW_SELECT });
    return NextResponse.json({ ...(await view(me, fresh!)), ...(password ? { password } : {}) });
  } catch (e: any) {
    console.error('[fulfillment/account POST]', e);
    return NextResponse.json({ error: e?.message || 'Failed' }, { status: 500 });
  }
}
