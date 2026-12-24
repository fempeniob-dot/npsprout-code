/**
 * Automated tests for the Outreach V2 multi-domain mailbox system.
 *
 * SAFETY: the DB is shared with production. Every synthetic row is namespaced
 * with a unique per-run tag and removed in `cleanup()` (always runs). We NEVER
 * call `runBackfillBatch` with a running job, because that walks the REAL user
 * table and would provision live users against throwaway test domains. We test
 * its guards instead, plus the per-user provisioning path and `retryFailed`
 * (which only walks mailboxes — and the mailbox table is otherwise empty).
 *
 * Run: yarn tsx --require dotenv/config scripts/test-outreach-mailbox.ts
 */
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import {
  normalizeLocalPart,
  cleanLocal,
  validateLocalPart,
  buildAddress,
  BASE_RESERVED_LOCALS,
} from '@/lib/outreach-mailbox/normalize';
import {
  isValidDomainName,
  mailgunApiBaseUrl,
  deriveStatus,
  isProvisioningEligible,
  isSendingEligible,
  eligibleProvisioningDomains,
} from '@/lib/outreach-mailbox/domains';
import {
  shuffle,
  isOutreachEligible,
  provisionMailboxForUser,
  resolveSendingDomainForUser,
} from '@/lib/outreach-mailbox/provision';
import {
  candidateAddresses,
  routeInboundMessage,
  detectInboundTest,
} from '@/lib/outreach-mailbox/routing';
import {
  getActiveJob,
  startBackfill,
  pauseBackfill,
  resumeBackfill,
  runBackfillBatch,
  retryFailed,
} from '@/lib/outreach-mailbox/backfill';

const TAG = 'tst' + crypto.randomBytes(4).toString('hex'); // lowercase hex, unique per run
let passed = 0;
let failed = 0;
const failures: string[] = [];

function ok(cond: boolean, name: string) {
  if (cond) {
    passed++;
    console.log(`  \u2713 ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  \u2717 ${name}`);
  }
}
function eq(a: any, b: any, name: string) {
  const c = JSON.stringify(a) === JSON.stringify(b);
  if (!c) console.log(`      expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
  ok(c, name);
}

// ── synthetic data ids (filled during setup) ─────────────────────────────────
const domainIds: string[] = [];
const domainNames: string[] = [];
const userIds: string[] = [];
const inboundIds: string[] = [];
let jobId: string | null = null;

async function makeDomain(suffix: string, region = 'us', active = true) {
  const domainName = `${TAG}-${suffix}.invalid`;
  const d = await prisma.outreachDomain.create({
    data: {
      domainName,
      mailgunDomain: domainName,
      mailgunRegion: region,
      sendingVerified: active,
      receivingVerified: active,
      inboundRouteVerified: active,
      sendingEnabled: active,
      receivingEnabled: active,
      randomProvisioningEnabled: active,
      status: active ? 'active' : 'draft',
      createdBy: TAG,
    },
  });
  domainIds.push(d.id);
  domainNames.push(domainName);
  return d;
}

async function makeUser(localHint: string, emailDomain: string) {
  const u = await prisma.user.create({
    data: { email: `${localHint}@${emailDomain}`, name: localHint, role: 'user' },
  });
  userIds.push(u.id);
  return u;
}

async function run() {
  console.log(`\n== Outreach mailbox tests (tag ${TAG}) ==\n`);

  // ── 1. normalization ───────────────────────────────────────────────────────
  console.log('normalize');
  eq(normalizeLocalPart({ email: 'John.Doe+promo@Example.com' }), 'john.doe', 'local from email drops plus-tag + lowercases');
  eq(normalizeLocalPart({ email: null, firstName: 'Ada', lastName: 'Lovelace' }), 'ada.lovelace', 'local from first+last name');
  eq(cleanLocal('Álvaro  Núñez!!'), 'alvaro.nunez', 'cleanLocal strips accents and specials');
  eq(cleanLocal('--weird__name--'), 'weird_name', 'cleanLocal trims and collapses separators');
  ok((await validateLocalPart('admin')).ok === false, 'reserved local rejected');
  ok((await validateLocalPart('.bad')).ok === false, 'local starting with separator rejected');
  ok((await validateLocalPart('a'.repeat(65)).then((r) => r.ok)) === false, 'over-length local rejected');
  const v = await validateLocalPart('good.name-1');
  ok(v.ok === true, 'valid local accepted');
  eq(buildAddress('Jane', 'Example.COM'), 'jane@example.com', 'buildAddress lowercases both sides');
  ok(BASE_RESERVED_LOCALS.includes('postmaster'), 'reserved list includes postmaster');

  // ── 2. domain helpers ──────────────────────────────────────────────────────
  console.log('domains');
  ok(isValidDomainName('mail.lynkaro.com'), 'valid domain name accepted');
  ok(!isValidDomainName('not a domain'), 'invalid domain name rejected');
  ok(!isValidDomainName('http://x.com'), 'domain with scheme rejected');
  eq(mailgunApiBaseUrl('eu'), 'https://api.eu.mailgun.net', 'EU region base url');
  eq(mailgunApiBaseUrl('us'), 'https://api.mailgun.net', 'US region base url');
  eq(deriveStatus({ sendingVerified: true, receivingVerified: true, inboundRouteVerified: true, status: 'pending_verification' }), 'verified', 'all flags → verified');
  eq(deriveStatus({ sendingVerified: true, receivingVerified: false, inboundRouteVerified: false, status: 'draft' }), 'pending_verification', 'partial flags → pending_verification');
  eq(deriveStatus({ sendingVerified: false, receivingVerified: false, inboundRouteVerified: false, status: 'active' }), 'active', 'active status preserved');
  const draftDomain: any = { status: 'active', randomProvisioningEnabled: true, sendingVerified: true, receivingVerified: true, inboundRouteVerified: false, sendingEnabled: true };
  ok(!isProvisioningEligible(draftDomain), 'domain without inbound route not provisioning-eligible');
  ok(isSendingEligible({ status: 'active', sendingEnabled: true, sendingVerified: true } as any), 'active+sending domain is sending-eligible');

  // ── 3. shuffle (deterministic RNG) ─────────────────────────────────────────
  console.log('shuffle');
  eq(shuffle(['A', 'B', 'C'], () => 0), ['B', 'C', 'A'], 'Fisher-Yates with rng=0 gives deterministic order');
  eq(shuffle([1, 2, 3, 4, 5], () => 0).sort(), [1, 2, 3, 4, 5], 'shuffle preserves all elements');

  // ── 4. eligibility gate ────────────────────────────────────────────────────
  console.log('eligibility');
  ok(isOutreachEligible({ id: 'x', email: 'a@b.com' }), 'user with valid email is eligible');
  ok(!isOutreachEligible({ id: 'x', email: 'not-an-email' }), 'user with bad email not eligible');
  ok(!isOutreachEligible(null), 'null user not eligible');

  // ── 5. pending_domain when no eligible domain exists ───────────────────────
  console.log('provisioning: no eligible domain');
  eq((await eligibleProvisioningDomains()).length, 0, 'no eligible domains before activation');
  const u1 = await makeUser(`alice.${TAG}`, 'example.invalid');
  const pend = await provisionMailboxForUser(u1.id, { actor: 'system' });
  eq(pend.status, 'pending_domain', 'no eligible domain → pending_domain');

  // ── 6. activate domains, then provision ────────────────────────────────────
  console.log('provisioning: active domains');
  await makeDomain('a');
  const dB = await makeDomain('b');
  await makeDomain('c');
  eq((await eligibleProvisioningDomains()).length, 3, 'three eligible domains after activation');

  // retryFailed picks up the earlier pending mailbox (only walks mailbox table)
  const retry = await retryFailed(50);
  ok(retry.provisioned >= 1, 'retryFailed provisions the previously pending mailbox');
  const u1mb = await prisma.outreachProvisionedMailbox.findUnique({ where: { userId: u1.id } });
  eq(u1mb?.status, 'active', 'u1 mailbox active after retry');
  ok(!!u1mb?.emailAddress && u1mb.emailAddress.startsWith(`alice.${TAG}@${TAG}-`), 'u1 got a stable local part on a test domain');

  // ── 7. idempotency: never overwrite ────────────────────────────────────────
  console.log('idempotency');
  const firstAddr = u1mb!.emailAddress!;
  const again = await provisionMailboxForUser(u1.id, { actor: 'system', rng: () => 0 });
  eq(again.status, 'exists', 'provision on active mailbox returns exists');
  eq(again.status === 'exists' ? again.mailbox.emailAddress : null, firstAddr, 'address unchanged even with different RNG (no re-roll)');

  // ── 8. deterministic domain selection ──────────────────────────────────────
  console.log('random selection');
  const u2 = await makeUser(`bob.${TAG}`, 'example.invalid');
  const sel = await provisionMailboxForUser(u2.id, { actor: 'system', rng: () => 0 });
  // shuffle([a,b,c], rng=0) => [b,c,a] → first pick is domain B
  ok(sel.status === 'provisioned', 'u2 provisioned');
  ok(sel.status === 'provisioned' && sel.mailbox.emailAddress === buildAddress(`bob.${TAG}`, dB.domainName), 'rng=0 deterministically selects the expected domain (B)');

  // statistical sanity: several users should not all land on one domain
  const spread = new Set<string>();
  for (let i = 0; i < 8; i++) {
    const su = await makeUser(`spread${i}.${TAG}`, 'example.invalid');
    const r = await provisionMailboxForUser(su.id, { actor: 'system' });
    if (r.status === 'provisioned' && r.mailbox.domainId) spread.add(r.mailbox.domainId);
  }
  ok(spread.size >= 2, `crypto RNG spreads across domains (hit ${spread.size}/3)`);

  // ── 9. collision → next domain, then failed when all taken ────────────────
  console.log('collision handling');
  // Two users with the SAME normalized local part.
  const c1 = await makeUser(`dupe${TAG}`, 'x.invalid');
  const c2 = await makeUser(`dupe${TAG}`, 'y.invalid'); // same local 'dupe<TAG>', different email domain
  const r1 = await provisionMailboxForUser(c1.id, { actor: 'system' });
  const r2 = await provisionMailboxForUser(c2.id, { actor: 'system' });
  ok(r1.status === 'provisioned' && r2.status === 'provisioned', 'two users, same local part, both provisioned onto different domains');
  if (r1.status === 'provisioned' && r2.status === 'provisioned') {
    ok(r1.mailbox.domainId !== r2.mailbox.domainId, 'collision pushed second user to a different domain');
    ok(r1.mailbox.emailAddress!.split('@')[0] === r2.mailbox.emailAddress!.split('@')[0], 'both kept the same local part (no random suffixes)');
  }
  // A third identical local part exhausts all 3 domains → failed.
  const c3 = await makeUser(`dupe${TAG}`, 'z.invalid');
  const r3 = await provisionMailboxForUser(c3.id, { actor: 'system' });
  // only 3 domains, 'dupe<TAG>' already taken on 2; third fits the last one → provisioned.
  ok(r3.status === 'provisioned', 'third identical local part fits the last free domain');
  const c4 = await makeUser(`dupe${TAG}`, 'w.invalid');
  const r4 = await provisionMailboxForUser(c4.id, { actor: 'system' });
  eq(r4.status, 'failed', 'fourth identical local part → failed (all domains taken)');
  ok(r4.status === 'failed' && r4.reason === 'all_addresses_taken', 'failure reason is all_addresses_taken');

  // ── 10. dynamic sending-domain resolver ────────────────────────────────────
  console.log('sending resolver');
  const resolved = await resolveSendingDomainForUser(u1.id);
  ok(resolved.ok === true, 'resolver returns ok for a provisioned user');
  if (resolved.ok) {
    eq(resolved.fromAddress, firstAddr, 'resolver from-address = user mailbox address');
    ok(firstAddr.endsWith('@' + resolved.domainName), 'resolver domain = the mailbox domain (never hardcoded/recipient)');
    eq(resolved.apiBaseUrl, mailgunApiBaseUrl(resolved.region), 'resolver api base url matches region');
  }
  const noMb = await resolveSendingDomainForUser('nonexistent-user-id');
  eq(noMb.ok === false ? noMb.reason : 'ok', 'no_mailbox', 'resolver returns no_mailbox for unknown user');

  // ── 11. inbound routing ────────────────────────────────────────────────────
  console.log('inbound routing');
  eq(candidateAddresses('Jane <JANE+tag@Ex.com>').sort(), ['jane+tag@ex.com', 'jane@ex.com'], 'candidateAddresses extracts angle addr + plus-base, lowercased');
  // matched: inbound to u1's provisioned address
  const m1 = await prisma.mailgunInboundMessage.create({
    data: { correlationId: `${TAG}-c1`, recipientEmail: firstAddr, senderEmail: 'outsider@gmail.com', subject: 'hi' },
  });
  inboundIds.push(m1.id);
  const route1 = await routeInboundMessage(m1.id, m1.recipientEmail, m1.originalRecipient);
  eq(route1.routing, 'matched', 'inbound to a provisioned address is matched');
  const m1row = await prisma.mailgunInboundMessage.findUnique({ where: { id: m1.id } });
  eq(m1row?.outreachRouting, 'matched', 'message stamped matched');
  ok(!!m1row?.outreachMailboxId, 'message linked to a mailbox id');
  // idempotent re-route
  const route1b = await routeInboundMessage(m1.id, m1.recipientEmail, m1.originalRecipient);
  eq(route1b.routing, 'matched', 'routing is idempotent');
  // never by sender: recipient unknown, sender = a real mailbox addr → unmatched
  const m2 = await prisma.mailgunInboundMessage.create({
    data: { correlationId: `${TAG}-c2`, recipientEmail: `nobody@${TAG}-a.invalid`, senderEmail: firstAddr, subject: 'x' },
  });
  inboundIds.push(m2.id);
  const route2 = await routeInboundMessage(m2.id, m2.recipientEmail, m2.originalRecipient);
  eq(route2.routing, 'unmatched_recipient', 'unknown recipient is unmatched even if sender is a mailbox (never route by sender)');

  // ── 12. inbound delivery test detection ────────────────────────────────────
  console.log('inbound test detection');
  const token = `ibt-${crypto.randomBytes(5).toString('hex')}`;
  const dPending = await prisma.outreachDomain.create({
    data: { domainName: `${TAG}-pending.invalid`, mailgunDomain: `${TAG}-pending.invalid`, status: 'pending_verification', inboundTestToken: token, inboundTestRequestedAt: new Date(), createdBy: TAG },
  });
  domainIds.push(dPending.id);
  domainNames.push(dPending.domainName);
  const det = await detectInboundTest({ recipientEmail: `${token}@${TAG}-pending.invalid`, subject: 'verify' });
  ok(det?.matchedDomainId === dPending.id, 'detectInboundTest matches the pending domain by token');
  const dAfter = await prisma.outreachDomain.findUnique({ where: { id: dPending.id } });
  ok(dAfter?.inboundRouteVerified === true && !!dAfter?.inboundTestPassedAt, 'inbound test flips inboundRouteVerified + passedAt');

  // ── 13. backfill state machine + guards (no live-user walk) ────────────────
  console.log('backfill guards');
  eq(await getActiveJob(), null, 'no active backfill job initially');
  const job = await startBackfill(TAG);
  jobId = job.id;
  eq(job.status, 'running', 'startBackfill creates a running job');
  ok(job.totalEligible >= 1, 'job counts eligible users');
  const paused = await pauseBackfill();
  eq(paused?.status, 'paused', 'pauseBackfill → paused');
  // Safe to call: a paused job is a no-op, so no live users are touched.
  const noop = await runBackfillBatch(5);
  eq(noop.processed, 0, 'runBackfillBatch is a no-op while paused (does not walk live users)');
  const resumed = await resumeBackfill();
  eq(resumed?.status, 'running', 'resumeBackfill → running');
  // Re-pause so cleanup leaves no running job behind.
  await pauseBackfill();

  console.log(`\n== ${passed} passed, ${failed} failed ==`);
  if (failed) console.log('FAILURES:\n  - ' + failures.join('\n  - '));
}

async function cleanup() {
  console.log('\ncleanup...');
  try {
    // events first (no FK), then inbound msgs (SetNull), mailboxes, domains (Restrict), users, job.
    await prisma.outreachProvisioningEvent.deleteMany({ where: { OR: [{ userId: { in: userIds } }, { selectedDomainName: { startsWith: TAG } }] } });
    if (inboundIds.length) await prisma.mailgunInboundMessage.deleteMany({ where: { id: { in: inboundIds } } });
    await prisma.mailgunInboundMessage.deleteMany({ where: { correlationId: { startsWith: TAG } } });
    await prisma.outreachProvisionedMailbox.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.outreachDomain.deleteMany({ where: { domainName: { startsWith: TAG } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    if (jobId) await prisma.outreachBackfillJob.deleteMany({ where: { id: jobId } });
    await prisma.outreachBackfillJob.deleteMany({ where: { startedBy: TAG } });
    // sanity: confirm nothing with our tag survives
    const leftDomains = await prisma.outreachDomain.count({ where: { domainName: { startsWith: TAG } } });
    const leftUsers = await prisma.user.count({ where: { id: { in: userIds } } });
    console.log(`  removed synthetic rows (residual domains=${leftDomains}, users=${leftUsers})`);
  } catch (e) {
    console.error('  cleanup error:', e instanceof Error ? e.message : e);
  }
}

run()
  .catch((e) => {
    failed++;
    console.error('FATAL', e);
  })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
    process.exit(failed ? 1 : 0);
  });
