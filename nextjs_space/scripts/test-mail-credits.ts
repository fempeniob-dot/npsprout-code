import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { prisma } from '../lib/db';
import { MAIL_CREDIT_PACKAGES, MAIL_CREDIT_PRICE_CENTS } from '../lib/mail/credit-catalog';
import { mailWalletSummary, reserveMailCredits, releaseMailCredits, confirmMailCredits } from '../lib/mail/credit-wallet';
import { deliverCreditMail } from '../lib/mail/credit-delivery';
import { createMailCheckout, fulfillMailPurchase } from '../lib/mail/credit-payments';
import { currentQuarter, quarterRange } from '../lib/mail/handwrite';
import { getStripe } from '../lib/stripe';
import { POST as stripeWebhook } from '../app/api/webhooks/stripe/route';

const users: string[] = [];
let assertions = 0;
const check = (v: unknown, label: string) => { assert.ok(v, label); assertions++; };
async function denied(fn: () => Promise<unknown>, label: string) { let fail = false; try { await fn(); } catch { fail = true; } check(fail, label); }
async function user(plan: string, credits = 0) {
  const u = await prisma.user.create({ data: { email: `mail-credit-qa-${randomUUID()}@example.invalid`, plan, cardCredits: credits, onboardingStage: 'completed' } });
  users.push(u.id); return u;
}
const campaigns = (n: number, content: string = randomUUID()) => Array.from({ length: n }, (_, i) => ({ provider: 'handwriteio', type: 'notecard', content, recipientName: `Test ${i}`, recipientAddress: 'Test address, not submitted to a provider' }));
const reserve = (userId: string, n: number, approvedCredits = n, when?: Date) => reserveMailCredits({ userId, requestKey: randomUUID(), fingerprint: randomUUID(), campaigns: campaigns(n), approvedCredits }, when);
const balance = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id } })).cardCredits;
async function main() {
  const savedKey = process.env.STRIPE_SECRET_KEY, savedHook = process.env.STRIPE_WEBHOOK_SECRET;
  try {
    check(MAIL_CREDIT_PRICE_CENTS === 372, '124 cents with 200% markup is 372 cents');
    check(JSON.stringify(MAIL_CREDIT_PACKAGES.map(p => p.priceCents)) === JSON.stringify([1860, 3720, 9300, 18600, 37200]), 'Every package total is exact');
    const f = await user('free', 10);
    let w = await mailWalletSummary(f.id);
    check(w.included === 1 && w.purchased === 10, 'Free welcome separate from preserved legacy balance');
    const free = await reserve(f.id, 2);
    check(free.included === 1 && free.purchased === 1 && await balance(f.id) === 9, 'Included first; one purchased credit per piece');
    w = await mailWalletSummary(f.id);
    check(w.pending === 2 && w.used === 0 && w.included === 0, 'Pending reservations visible and unavailable');
    await confirmMailCredits(free.campaignIds, ['qa-free'], 10);
    await confirmMailCredits(free.campaignIds, ['qa-free'], 10);
    w = await mailWalletSummary(f.id);
    check(w.pending === 0 && w.used === 2 && w.purchased === 9, 'Confirmation idempotent; never deduct twice');
    await Promise.all([releaseMailCredits(free.campaignIds, 'test cancellation'), releaseMailCredits(free.campaignIds, 'duplicate cancellation')]);
    w = await mailWalletSummary(f.id);
    check(w.purchased === 10 && w.included === 1 && w.used === 0, 'Concurrent refunds restore exactly once');
    await denied(() => reserve(f.id, 12), 'Insufficient funds reject entire reservation');
    check((await mailWalletSummary(f.id)).included === 1 && await balance(f.id) === 10, 'Failed reserve rolls back welcome and balance');
    await denied(() => reserve(f.id, 2, 0), 'Changed allowance cannot exceed customer-approved credit cost');
    const empty = await user('free');
    const race = await Promise.allSettled([reserve(empty.id, 1), reserve(empty.id, 1)]);
    check(race.filter(r => r.status === 'fulfilled').length === 1, 'Concurrent requests cannot double-use welcome');
    const p = await user('pro', 1);
    const pro = await reserve(p.id, 26);
    check(pro.included === 25 && pro.purchased === 1 && await balance(p.id) === 0, 'Pro 25-quarter allowance before top-ups');
    await denied(() => reserve(p.id, 1), 'Reserved Pro credits cannot be reused');
    const next = quarterRange(currentQuarter()).end;
    check((await mailWalletSummary(p.id, next)).included === 25, 'New UTC quarter resets without rollover');
    await releaseMailCredits(pro.campaignIds, 'old-quarter cancellation');
    check((await mailWalletSummary(p.id, next)).included === 25, 'Old-quarter refund does not add to new allowance');
    check(await balance(p.id) === 1, 'Purchased credits survive quarter boundaries');
    const legacy = await user('pro', 7);
    await prisma.mailCampaign.createMany({ data: campaigns(3).map(c => ({ ...c, userId: legacy.id, status: 'submitted', creditsUsed: 0 })) });
    check((await mailWalletSummary(legacy.id)).included === 22, 'Existing included sends imported once');
    check((await mailWalletSummary(legacy.id)).included === 22 && await balance(legacy.id) === 7, 'Summary never resets a purchased balance');
    const retry = await user('pro'); const request = { userId: retry.id, requestKey: randomUUID(), fingerprint: 'same-payload', campaigns: campaigns(1), approvedCredits: 0 };
    await reserveMailCredits(request);
    await denied(() => reserveMailCredits(request), 'Repeated idempotency key does not resubmit');
    await denied(() => reserveMailCredits({ ...request, fingerprint: 'changed' }), 'Reused key with changed payload rejected');

    const transport = await user('starter', 10);
    let calls = 0;
    const input = () => ({ userId: transport.id, apiKey: randomBytes(12).toString('hex'), sandbox: false, requestKey: randomUUID(), approvedCredits: 1, orders: [{}], campaigns: campaigns(1) });
    const success = async () => { calls++; return Response.json([{ _id: `qa-${randomUUID()}`, environment: 'live', status: 'processing' }]); };
    const sent = await deliverCreditMail(input(), success);
    check(sent.creditsNeeded === 1 && await balance(transport.id) === 9 && calls === 1, 'Real delivery service path reserves, submits, and confirms');
    await denied(() => deliverCreditMail(input(), async () => Response.json({ error: 'rejected' }, { status: 422 })), 'Confirmed provider rejection surfaces error');
    check(await balance(transport.id) === 9, 'Confirmed rejection restores purchased credit');
    await denied(() => deliverCreditMail(input(), async () => { throw new Error('timeout'); }), 'Timeout surfaces pending status');
    check(await balance(transport.id) === 8 && (await mailWalletSummary(transport.id)).pending === 1, 'Timeout retains reservation for reconciliation');
    await denied(() => deliverCreditMail(input(), async () => Response.json({}, { status: 500 })), 'Ambiguous provider 500 held');
    check((await mailWalletSummary(transport.id)).pending === 2, 'HTTP 500 cannot trigger refund and duplicate send');
    await denied(() => deliverCreditMail(input(), async () => Response.json([{}])), 'Missing provider IDs held');
    check((await mailWalletSummary(transport.id)).pending === 3, 'Malformed acceptance stays pending');
    const test = await deliverCreditMail({ ...input(), sandbox: true }, async () => Response.json([{ _id: 'qa-test', environment: 'test' }]));
    check(test.isTest && test.creditsNeeded === 0 && await balance(transport.id) === 6, 'Sandbox never spends credits');
    const unexpectedTest = await deliverCreditMail(input(), async () => Response.json([{ _id: 'qa-unexpected-test', environment: 'test' }]));
    check(unexpectedTest.isTest && await balance(transport.id) === 6, 'Provider test-mode confirmation restores reservation');
    const contact = await prisma.referralContact.create({ data: { userId: transport.id, name: 'QA contact' } });
    const same = { ...input(), campaigns: [{ ...campaigns(1, 'identical content')[0], contactId: contact.id }] };
    await denied(() => deliverCreditMail(same, async () => { throw new Error('timeout'); }), 'Identical fixture first attempt held');
    const callsBefore = calls;
    await denied(() => deliverCreditMail({ ...same, requestKey: randomUUID() }, success), 'Changed request key cannot resend same uncertain card');
    check(calls === callsBefore, 'Duplicate blocked before any provider call');

    delete process.env.STRIPE_SECRET_KEY; delete process.env.STRIPE_WEBHOOK_SECRET;
    await denied(() => createMailCheckout(f.id, 'mail_5', randomUUID(), 'https://example.invalid'), 'No credentials means no simulated credit purchase');
    check(await balance(f.id) === 10, 'Unconfigured checkout does not add credits');
    // In-memory synthetic credentials never leave this process. All Stripe transport methods below are mocked.
    process.env.STRIPE_SECRET_KEY = `sk_live_${randomBytes(20).toString('hex')}`;
    process.env.STRIPE_WEBHOOK_SECRET = `whsec_${randomBytes(20).toString('hex')}`;
    const stripe = getStripe(); let checkoutCalls = 0; let params: any;
    (stripe.customers.create as any) = async () => ({ id: 'cus_qa' });
    (stripe.checkout.sessions.create as any) = async (p: any, options: any) => { checkoutCalls++; params = p; check(p.mode === 'payment' && p.line_items[0].price_data.unit_amount === 1860, 'Server owns checkout amount and one-time mode'); check(!!options.idempotencyKey, 'Checkout session has stable idempotency key'); return { id: 'cs_qa_'+p.metadata.purchaseId, url: 'https://checkout.stripe.com/qa-not-real' }; };
    const key = randomUUID();
    await createMailCheckout(f.id, 'mail_5', key, 'https://example.invalid');
    await createMailCheckout(f.id, 'mail_5', key, 'https://example.invalid');
    check(checkoutCalls === 1 && await balance(f.id) === 10, 'Checkout creation/replay does not fulfill before payment');
    check(params.success_url.startsWith('https://example.invalid/mail-credits?purchase=') && !params.allow_promotion_codes, 'Return URL matches request origin; no accidental discount');
    const purchase = await prisma.mailCreditPurchase.findUniqueOrThrow({ where: { userId_requestKey: { userId: f.id, requestKey: key } } });
    const cs: any = { id: purchase.stripeSessionId, mode: 'payment', metadata: { kind: 'mail_credits', purchaseId: purchase.id, userId: f.id }, client_reference_id: f.id, customer: 'cus_qa', amount_total: 1860, currency: 'usd', payment_status: 'paid', payment_intent: 'pi_qa', livemode: true };
    await denied(() => fulfillMailPurchase({ ...cs, amount_total: 1 }), 'Payment amount mismatch rejected');
    await denied(() => fulfillMailPurchase({ ...cs, metadata: { ...cs.metadata, userId: p.id } }), 'Cross-account fulfillment rejected');
    await fulfillMailPurchase({ ...cs, payment_status: 'unpaid' });
    check(await balance(f.id) === 10, 'Unpaid completion never grants credit');
    const hook = async (object: any, signature = true, type = 'checkout.session.completed') => {
      const payload = JSON.stringify({ id: `evt_${randomUUID()}`, type, data: { object } });
      const header = stripe.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET! });
      return stripeWebhook(new Request('https://example.invalid/api/webhooks/stripe', { method: 'POST', body: payload, headers: { 'stripe-signature': signature ? header : 'invalid' } }));
    };
    check((await hook(cs, false)).status === 400, 'Webhook rejects invalid signatures');
    const hooks = await Promise.all([hook(cs), hook(cs), hook(cs, true, 'checkout.session.async_payment_succeeded')]);
    check(hooks.every(r => r.ok) && await balance(f.id) === 15, 'Signed concurrent/replayed webhook events grant exactly once');
    check(await prisma.creditTransaction.count({ where: { orderId: purchase.id, type: 'purchase' } }) === 1, 'Only one purchase ledger entry');
    const testPurchase = await prisma.mailCreditPurchase.create({ data: { userId: f.id, requestKey: randomUUID(), packageId: 'mail_5', credits: 5, amountCents: 1860, stripeCustomerId: 'cus_qa', stripeSessionId: 'cs_test_qa' } });
    await fulfillMailPurchase({ ...cs, id: 'cs_test_qa', livemode: false, metadata: { ...cs.metadata, purchaseId: testPurchase.id } });
    check(await balance(f.id) === 15 && (await prisma.mailCreditPurchase.findUniqueOrThrow({ where: { id: testPurchase.id } })).status === 'test_paid', 'Test payments never fund physical mail');
    console.log(`PASS ${assertions} mail-credit assertions. Real database and signed webhook handler; payment/provider transports mocked. No purchase or physical mail sent.`);
  } finally {
    if (savedKey === undefined) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = savedKey;
    if (savedHook === undefined) delete process.env.STRIPE_WEBHOOK_SECRET; else process.env.STRIPE_WEBHOOK_SECRET = savedHook;
    await prisma.user.deleteMany({ where: { id: { in: users }, email: { startsWith: 'mail-credit-qa-' } } });
    await prisma.$disconnect();
  }
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'Test failed'); process.exitCode = 1; });
