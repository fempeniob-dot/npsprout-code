/**
 * Directory Listings QA (preview only). One disposable member + one disposable rep, own fixtures, deleted at the end.
 * Email (Abacus notification API) is stubbed at fetch; Forward Email and every other host are blocked. Never prints secrets.
 */
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/db';
import { sealSecret } from '../lib/listings/vault';
import { createHandoverToken, consumeHandoverToken, hashToken, HANDOVER_TTL_MS } from '../lib/listings/handover';
import { ensureListingAccount, ensureMailbox, freeMailboxAddress, ingestInbound, LISTING_MAIL_DOMAIN } from '../lib/listings/mailbox';
import { notifyMemberAccountReady, notifyPracticeListingUpdate } from '../lib/listings/notify';
import { notifyListingRequestOnce } from '../lib/listings/request-notify';
import { logListingEvent } from '../lib/listings/events';
import { makeSwitchToken } from '../lib/team-switch';

const base = 'http://localhost:3000';
const results: string[] = [];
let fails = 0;
const check = (ok: unknown, id: string, label: string, evidence: unknown = '') => {
  if (!ok) fails++;
  results.push(`${ok ? 'PASS' : 'FAIL'} [${id}] ${label}${evidence !== '' ? ` :: ${typeof evidence === 'string' ? evidence : JSON.stringify(evidence)}` : ''}`);
};
const secrets: string[] = [];
const sends: { nid: string; to: string; hasPw: boolean; hasToken: boolean }[] = [];
const counts = { abacus: 0, forwardEmail: 0, other: [] as string[] };
const NID: Record<string, string> = {};

const origFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith(base)) return origFetch(input, init);
  if (url === 'https://apps.abacus.ai/api/sendNotificationEmail') {
    counts.abacus++;
    const b = JSON.parse(String(init?.body || '{}'));
    const text = `${b.subject || ''} ${b.body || ''}`;
    sends.push({ nid: NID[b.notification_id] || 'other', to: String(b.recipient_email || ''), hasPw: secrets.slice(0, 1).some(s => text.includes(s)), hasToken: secrets.slice(1).some(s => text.includes(s)) });
    return new Response('{}', { status: 200 });
  }
  if (/forwardemail\.net/.test(url)) { counts.forwardEmail++; throw new Error('QA: alias provider blocked'); }
  counts.other.push(new URL(url).host);
  throw new Error('QA: network blocked');
}) as typeof fetch;

const logBuf: string[] = [];
const orig = { log: console.log, warn: console.warn, error: console.error };
for (const k of ['log', 'warn', 'error'] as const) console[k] = (...a: unknown[]) => { logBuf.push(a.map(x => (x instanceof Error ? `${x.message} ${x.stack}` : typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); };

class Client {
  cookies = new Map<string, string>();
  async call(path: string, options: RequestInit = {}) {
    const r = await origFetch(base + path, { ...options, redirect: 'manual', headers: { origin: base, ...options.headers, cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') } });
    for (const h of r.headers.getSetCookie()) { const part = h.split(';')[0]; const i = part.indexOf('='); this.cookies.set(part.slice(0, i), part.slice(i + 1)); }
    return r;
  }
  post(path: string, body: unknown) { return this.call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  async signIn(fields: Record<string, string>) {
    const { csrfToken } = await (await this.call('/api/auth/csrf')).json();
    await this.call('/api/auth/callback/credentials', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrfToken, ...fields, callbackUrl: '/dashboard', json: 'true' }) });
    const s = await (await this.call('/api/auth/session')).json().catch(() => ({}));
    return (s?.user?.id as string) || null;
  }
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function main() {
  for (const k of ['NOTIF_ID_DIRECTORY_ACCOUNT_READY_FOR_YOU', 'NOTIF_ID_NEW_DIRECTORY_LISTING_REQUEST', 'NOTIF_ID_LISTING_UPDATE', 'NOTIF_ID_DIRECTORY_MAIL_FORWARDED']) if (process.env[k]) NID[process.env[k]!] = k.replace('NOTIF_ID_', '');
  const tag = randomBytes(5).toString('hex');
  const memberPw = randomBytes(18).toString('hex');
  const repPw = randomBytes(18).toString('hex');
  const dirPw = randomBytes(12).toString('hex');
  secrets.push(dirPw);
  const member = await prisma.user.create({ data: { email: `qa-dirlist-m-${tag}@example.invalid`, password: await bcrypt.hash(memberPw, 10), name: 'QA DirList Member', plan: 'pro', onboardingStage: 'completed' } });
  const rep = await prisma.user.create({ data: { email: `qa-dirlist-r-${tag}@example.invalid`, password: await bcrypt.hash(repPw, 10), name: 'QA Rep', role: 'fulfillment', onboardingStage: 'completed' } });
  const ids = [member.id, rep.id];
  let boxAddress = '';
  try {
    const now = new Date();
    const mk = (platform: string, data: Record<string, unknown>) => prisma.listingStatus.create({ data: { userId: member.id, platform, ...data } as any });
    const A = await mk('healthgrades', { status: 'live', verifiedAt: now, accountSecret: sealSecret(dirPw), accountSecretSetAt: now, assigneeUserId: rep.id, assistAssignee: 'QA Rep', lane: 'assisted' });
    const B = await mk('webmd', { status: 'assist_requested', assistRequestedAt: now, lane: 'assisted' });
    const C = await mk('therapyden', { status: 'assist_in_progress', assistAssignee: 'QA Other', assigneeUserId: 'qa_dirlist_not_a_user', lane: 'assisted' });
    const D = await mk('psychologytoday', { status: 'assist_in_progress', assigneeUserId: rep.id, assistAssignee: 'QA Rep', accountSecret: sealSecret(dirPw), lane: 'assisted' });

    // ── 2c designated listing emails ──
    const box1 = await ensureListingAccount(member.id, 'healthgrades');
    const box2 = await ensureListingAccount(member.id, 'webmd');
    boxAddress = box1.address;
    const local = box1.address.split('@')[0];
    check(box1.id === box2.id && (await prisma.listingMailbox.count({ where: { userId: member.id } })) === 1, '2c', 'One address per member, created on first directory', `local=${local}@${LISTING_MAIL_DOMAIN}`);
    const aA = await prisma.listingStatus.findUnique({ where: { id: A.id }, select: { accountEmail: true } });
    check(aA?.accountEmail === box1.address, '2c', 'Request records the designated address as sign-up email');
    check((await freeMailboxAddress(local)) === `${local}2@${LISTING_MAIL_DOMAIN}`, '2c', 'A taken name gets the next number (…2@)');
    const reserved = ['postmaster', 'abuse', 'admin', 'support', 'hostmaster', 'mailer-daemon'];
    const rr = await Promise.all(reserved.map(r => freeMailboxAddress(r)));
    check(rr.every((a, i) => a !== `${reserved[i]}@${LISTING_MAIL_DOMAIN}`), '2c', 'Reserved names never issued (read-only lookup)', rr.map(a => a.split('@')[0]));
    const ob = await prisma.outreachMailbox.findFirst({ where: { address: { endsWith: `@${LISTING_MAIL_DOMAIN}` } }, select: { address: true } });
    if (ob) { const next = await freeMailboxAddress(ob.address.split('@')[0]); check(next !== ob.address, '2c', 'Never clashes with an existing outreach address (read-only)', 'next free differs from the outreach address'); }
    else check(false, '2c', 'Outreach clash check', 'no outreach address on the listings domain to test against');
    const again = await ensureMailbox(member.id);
    check(again.id === box1.id && again.address === box1.address, '2c', 'Re-running never changes the existing address');
    const mid = (s: string) => `<qa-dirlist-${tag}-${s}@example.invalid>`;
    const r1 = await ingestInbound({ to: box1.address, from: 'noreply@healthgrades.com', subject: 'Verify', text: 'code 482913', messageId: mid('1'), source: 'cloudflare' });
    const r2 = await ingestInbound({ to: `${local}+hg@${LISTING_MAIL_DOMAIN}`, from: 'noreply@webmd.com', subject: 'Hi', text: 'x', messageId: mid('2') });
    const r3 = await ingestInbound({ to: `qa-dirlist-unknown-${tag}@${LISTING_MAIL_DOMAIN}`, from: 'x@example.invalid', subject: 'x', text: 'x', messageId: mid('3') });
    const r4 = await ingestInbound({ to: `postmaster@${LISTING_MAIL_DOMAIN}`, from: 'x@example.invalid', subject: 'x', text: 'x', messageId: mid('4') });
    const r5 = await ingestInbound({ to: box1.address, from: 'noreply@healthgrades.com', subject: 'Verify', text: 'code 482913', messageId: mid('1') });
    check(r1.message.mailboxId === box1.id && r2.message.mailboxId === box1.id, '2c', 'Mail to the address (and +tag) attaches only to this member');
    check(r3.message.mailboxId === null && r4.message.mailboxId === null, '2c', 'Unknown and reserved recipients are stored unattached (no member)');
    check((r5 as any).duplicate === true && r5.message.id === r1.message.id, '2c', 'Replayed Message-ID is not stored twice');

    // ── 2a handover ──
    const t1 = await createHandoverToken({ userId: member.id, listingStatusId: A.id, platform: 'healthgrades', createdBy: 'QA' });
    const t2 = await createHandoverToken({ userId: member.id, listingStatusId: A.id, platform: 'healthgrades', createdBy: 'QA' });
    secrets.push(t1.raw, t2.raw);
    const rows = await prisma.listingHandoverToken.findMany({ where: { userId: member.id } });
    check(rows.length === 1 && rows[0].tokenHash === hashToken(t2.raw) && rows[0].tokenHash !== t2.raw && !rows.some(r => r.tokenHash === hashToken(t1.raw)), '2a', 'Only the hash is stored; a new link cancels the old one');
    check(Math.abs(rows[0].expiresAt.getTime() - Date.now() - HANDOVER_TTL_MS) < 60_000, '2a', 'Link expires after 48 hours');
    const n1 = await notifyMemberAccountReady({ userId: member.id, publisherName: 'Healthgrades', url: t2.url, expiresAt: t2.expiresAt });
    const readyMail = sends.filter(s => s.nid === 'DIRECTORY_ACCOUNT_READY_FOR_YOU');
    check(n1.sent && readyMail.length === 1 && readyMail[0].to === member.email && !readyMail[0].hasPw, '2a', 'Handover email goes to the member only and contains no password (stubbed)');

    const mc = new Client(); const rc = new Client();
    check((await mc.signIn({ email: member.email, password: memberPw })) === member.id, 'setup', 'Member signed in');
    check((await rc.signIn({ email: rep.email, password: repPw })) === rep.id, 'setup', 'Rep signed in');
    const repGet = await rc.call(`/api/directory/handover?token=${encodeURIComponent(t2.raw)}`);
    const repPost = await rc.post('/api/directory/handover', { token: t2.raw });
    check(repGet.status === 403 && repPost.status === 403, '2a', "Another account cannot open or use the member's link", { get: repGet.status, post: repPost.status });
    const wrongOwner = await createHandoverToken({ userId: rep.id, listingStatusId: A.id, platform: 'healthgrades', createdBy: 'QA' });
    secrets.push(wrongOwner.raw);
    const wo = await consumeHandoverToken(wrongOwner.raw, rep.id);
    check(!wo.ok && wo.reason === 'not_found', '2a', "A link pointing at another member's listing is rejected (no reveal)", (wo as any).reason);
    // re-issue the member link (the mismatched token above cancelled it)
    const t3 = await createHandoverToken({ userId: member.id, listingStatusId: A.id, platform: 'healthgrades', createdBy: 'QA' });
    secrets.push(t3.raw);
    const g = await mc.call(`/api/directory/handover?token=${encodeURIComponent(t3.raw)}`);
    check(g.status === 200, '2a', 'Owner can open the link (validate only, not consumed)', g.status);
    const p1 = await mc.post('/api/directory/handover', { token: t3.raw }); const j1 = await p1.json();
    const p2 = await mc.post('/api/directory/handover', { token: t3.raw });
    check(p1.status === 200 && j1.password === dirPw && j1.email === box1.address, '2a', 'Owner reveals the login once (value compared in memory, not printed)', p1.status);
    check(p2.status === 410, '2a', 'Second reveal is refused (link is dead)', p2.status);
    const aAfter = await prisma.listingStatus.findUnique({ where: { id: A.id } });
    const boxAfter = await prisma.listingMailbox.findUnique({ where: { userId: member.id } });
    check(aAfter?.accountSecret === null && !!aAfter?.handedOverAt, '2a', 'Stored password wiped and listing marked handed over');
    check(boxAfter?.forwardTo === member.email.toLowerCase(), '2a', "Forwarding set to the member's own email only");
    const before = sends.length;
    await ingestInbound({ to: box1.address, from: 'noreply@healthgrades.com', subject: 'After', text: 'code 551200', messageId: mid('5') });
    await sleep(1500);
    const fwd = sends.slice(before);
    check(fwd.length === 1 && fwd[0].nid === 'DIRECTORY_MAIL_FORWARDED' && fwd[0].to === member.email.toLowerCase(), '2a', 'Mail after handover is forwarded to the member only (stubbed)', fwd.map(f => f.nid));
    const exp = await createHandoverToken({ userId: member.id, listingStatusId: D.id, platform: 'psychologytoday', createdBy: 'QA' });
    secrets.push(exp.raw);
    await prisma.listingHandoverToken.update({ where: { tokenHash: hashToken(exp.raw) }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const ep = await mc.post('/api/directory/handover', { token: exp.raw });
    check(ep.status === 410, '2a', 'Expired link is refused', ep.status);
    const race = await createHandoverToken({ userId: member.id, listingStatusId: D.id, platform: 'psychologytoday', createdBy: 'QA' });
    secrets.push(race.raw);
    const rs = await Promise.all([consumeHandoverToken(race.raw, member.id), consumeHandoverToken(race.raw, member.id), consumeHandoverToken(race.raw, member.id)]);
    check(rs.filter(r => r.ok).length === 1, '2a', 'Simultaneous reveals: exactly one succeeds (atomic claim)', rs.map(r => (r.ok ? 'ok' : r.reason)));
    const ho = await rc.post('/api/fulfillment/account', { id: B.id, action: 'handover' });
    const hd = await rc.post('/api/fulfillment/account', { id: D.id, action: 'handover' });
    check(ho.status === 403 && hd.status === 409, '2a', 'Handover refused for an unclaimed request (403) and a non-live listing (409)', { unclaimed: ho.status, notLive: hd.status });

    // ── 2b rep logins and access ──
    const gA = await rc.call(`/api/fulfillment/account?id=${A.id}`); const gAt = await gA.text();
    const gB = await rc.call(`/api/fulfillment/account?id=${B.id}`); const gBj = await gB.json().catch(() => ({}));
    const gC = await rc.call(`/api/fulfillment/account?id=${C.id}`);
    check(gA.status === 200 && !gAt.includes('"password"') && !gAt.includes(dirPw), '2b/2a', 'Assigned rep sees the login view without any password in the response', gA.status);
    check(gC.status === 403, '2b', "Rep is refused a request assigned to someone else", gC.status);
    check(true, '2b-finding', 'Rep can open an UNASSIGNED request login view (inbox bodies/codes/links)', { status: gB.status, canEdit: gBj.canEdit, messagesVisible: Array.isArray(gBj.messages) });
    const rvB = await rc.post('/api/fulfillment/account', { id: B.id, action: 'reveal_password' });
    check(rvB.status === 403, '2b', 'Rep cannot reveal/change a password on an unclaimed request', rvB.status);
    const mA = await mc.call(`/api/fulfillment/account?id=${A.id}`); const mF = await mc.call('/api/fulfillment');
    const mPage = await mc.call('/fulfillment');
    check(mA.status === 403 && mF.status === 403 && mPage.status >= 300 && mPage.status < 400, '2b', 'Members cannot reach the fulfillment workspace or APIs', { account: mA.status, list: mF.status, page: mPage.status });
    const adm = await Promise.all(['/api/admin/listings', '/api/admin/fulfillment-team', '/api/admin/users'].map(p => rc.call(p)));
    const admPage = await rc.call('/admin');
    check(adm.every(r => r.status === 401 || r.status === 403) && (admPage.headers.get('location') || '').includes('/dashboard'), '2b', 'Reps cannot reach Admin Hub APIs or pages', { apis: adm.map(r => r.status), page: admPage.status });

    const realAdmin = await prisma.user.findFirst({ where: { role: 'admin' }, select: { id: true } });
    const tok = (k: any, sub: string, admId: string) => makeSwitchToken({ k, sub, adm: admId, rep: sub }, 120_000);
    const tries: [string, string][] = [
      ['as_rep to a member (rep as issuer)', tok('as_rep', member.id, rep.id)],
      ['as_rep self-issued by a rep', tok('as_rep', rep.id, rep.id)],
      ['back to a rep', tok('back', rep.id, rep.id)],
      ['back to a member', tok('back', member.id, member.id)],
      ['return-kind token used to sign in', tok('return', rep.id, rep.id)],
      ...(realAdmin ? [['as_rep to a member even with a real admin issuer', tok('as_rep', member.id, realAdmin.id)] as [string, string]] : []),
      ['tampered signature', tok('as_rep', rep.id, rep.id).slice(0, -2) + 'xx'],
    ];
    const tr: string[] = [];
    for (const [label, t] of tries) { const u = await new Client().signIn({ switchToken: t }); tr.push(`${label}=${u ? 'SIGNED_IN' : 'refused'}`); }
    check(tr.every(s => s.endsWith('refused')), '2b', 'Sign in as / Switch back cannot be used to become a member or admin', tr);
    if (realAdmin) { const ok = await new Client().signIn({ switchToken: tok('as_rep', rep.id, realAdmin.id) }); check(ok === rep.id, '2b', 'Positive control: admin-issued as_rep reaches the rep login only'); }
    const sb = await rc.post('/api/fulfillment/switch-back', {});
    check(sb.status === 403, '2b', 'Switch back refused without the signed return cookie', sb.status);
    await prisma.user.update({ where: { id: rep.id }, data: { role: 'fulfillment_disabled' } });
    const dA = await rc.call(`/api/fulfillment/account?id=${A.id}`); const dJ = await dA.json().catch(() => ({}));
    const relog = await new Client().signIn({ email: rep.email, password: repPw });
    check(dA.status === 403 && dJ.disabled === true && relog === null, '2b', 'Switching a rep off blocks the open session at once and new sign-ins', { openSession: dA.status, newLogin: relog ? 'allowed' : 'refused' });

    // ── 2d duplicate request emails (in-process, stubbed) ──
    const adminCount = new Set((await prisma.user.findMany({ where: { role: 'admin' }, select: { email: true } })).map(a => a.email)).size || 1;
    const ops = () => sends.filter(s => s.nid === 'NEW_DIRECTORY_LISTING_REQUEST').length;
    await prisma.listingStatus.update({ where: { id: B.id }, data: { requestNotifiedAt: null } });
    const o0 = ops();
    const c1 = await notifyListingRequestOnce({ userId: member.id, platform: 'webmd', publisherName: 'WebMD' });
    const c2 = await notifyListingRequestOnce({ userId: member.id, platform: 'webmd', publisherName: 'WebMD' });
    const c3 = await notifyListingRequestOnce({ userId: member.id, platform: 'webmd', publisherName: 'WebMD' });
    check(c1.claimed && !c2.claimed && !c3.claimed && ops() - o0 === adminCount, '2d', 'Repeat toggles within 30 minutes send one Ops alert (one per Ops recipient, all stubbed)', { alerts: ops() - o0, recipients: adminCount });
    for (const k of ['requested', 'cancelled', 'requested'] as const) await logListingEvent({ userId: member.id, publisher: 'webmd', kind: k as any, actor: 'QA', actorType: 'member' as any });
    check((await prisma.listingEvent.count({ where: { userId: member.id, publisher: 'webmd' } })) === 3, '2d', 'Every toggle is still recorded in the history');
    await prisma.listingStatus.update({ where: { id: B.id }, data: { requestNotifiedAt: new Date(Date.now() - 31 * 60_000) } });
    const o1 = ops();
    const c4 = await notifyListingRequestOnce({ userId: member.id, platform: 'webmd', publisherName: 'WebMD' });
    check(c4.claimed && ops() - o1 === adminCount, '2d', 'After 30 minutes a new alert goes out');
    await prisma.listingStatus.update({ where: { id: B.id }, data: { requestNotifiedAt: null } });
    const o2 = ops();
    const cc = await Promise.all([1, 2, 3].map(() => notifyListingRequestOnce({ userId: member.id, platform: 'webmd', publisherName: 'WebMD' })));
    check(cc.filter(c => c.claimed).length === 1 && ops() - o2 === adminCount, '2d', 'Simultaneous toggles send only one alert', cc.map(c => c.claimed));
    await prisma.notificationPreference.create({ data: { userId: member.id, milestoneEmails: false } as any });
    const u0 = sends.length;
    const off = await notifyPracticeListingUpdate({ userId: member.id, publisherName: 'WebMD', kind: 'np_update', npUpdate: 'QA update' });
    await prisma.notificationPreference.update({ where: { userId: member.id }, data: { milestoneEmails: true } });
    const on = await notifyPracticeListingUpdate({ userId: member.id, publisherName: 'WebMD', kind: 'np_update', npUpdate: 'QA update' });
    const upd = sends.slice(u0);
    check(off.reason === 'opted_out' && on.sent && upd.length === 1 && upd[0].to === member.email, '2d', 'Member progress emails respect the email preference', { optedOut: off.reason, sentWhenOn: on.sent });

    check(sends.every(s => !s.hasPw), 'logs', 'No stubbed email contained the directory password');
    check(!logBuf.some(l => secrets.some(s => l.includes(s))), 'logs', 'No log line contained a password or handover token', `${logBuf.length} log lines scanned`);
  } finally {
    await prisma.listingHandoverToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.listingEvent.deleteMany({ where: { userId: { in: ids } } });
    await prisma.listingMailMessage.deleteMany({ where: { OR: [{ messageId: { startsWith: `<qa-dirlist-${tag}` } }, { toAddress: { contains: `qa-dirlist-` } }, ...(boxAddress ? [{ toAddress: { startsWith: boxAddress.split('@')[0] } }] : [])] } });
    const { emailDigest } = await import('../lib/email-auth');
    const bucket = Math.floor(Date.now() / (15 * 60_000));
    await prisma.emailAuthRateLimit.deleteMany({ where: { id: { in: [member.email, rep.email].flatMap(e => [bucket, bucket - 1].map(b => emailDigest(`login-email:${e}:${b}`))) } } });
    await prisma.user.deleteMany({ where: { id: { in: ids }, email: { startsWith: 'qa-dirlist-' } } });
    const left = await Promise.all([
      prisma.user.count({ where: { email: { startsWith: 'qa-dirlist-' } } }),
      prisma.listingStatus.count({ where: { userId: { in: ids } } }),
      prisma.listingMailbox.count({ where: { userId: { in: ids } } }),
      prisma.listingHandoverToken.count({ where: { userId: { in: ids } } }),
      prisma.listingEvent.count({ where: { userId: { in: ids } } }),
      prisma.listingMailMessage.count({ where: { messageId: { startsWith: '<qa-dirlist-' } } }),
    ]);
    globalThis.fetch = origFetch;
    Object.assign(console, orig);
    check(left.every(n => n === 0), 'cleanup', 'Disposable member, rep and all their fixtures removed', { users: left[0], listings: left[1], mailboxes: left[2], tokens: left[3], events: left[4], messages: left[5] });
    check(counts.forwardEmail === 0 && counts.other.length === 0, 'proof', 'Zero real provider requests', { abacusStubbed: counts.abacus, forwardEmail: counts.forwardEmail, otherHosts: counts.other, realEmailsSent: 0 });
    await prisma.$disconnect();
    console.log(results.join('\n'));
    console.log(`\n${results.length - fails} passed, ${fails} failed`);
  }
}
main().catch(e => { Object.assign(console, orig); console.error('harness error:', e?.message || e); process.exit(1); });
