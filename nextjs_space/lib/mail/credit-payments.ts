import type Stripe from 'stripe';
import { prisma } from '@/lib/db';
import { getStripe, getOrCreateCustomerId } from '@/lib/stripe';
import { mailPackage } from './credit-catalog';
import { lockMailWallet, MailCreditError } from './credit-wallet';

export function mailCheckoutConfigured() {
  return /^sk_(test|live)_/.test(process.env.STRIPE_SECRET_KEY || '') && /^whsec_/.test(process.env.STRIPE_WEBHOOK_SECRET || '');
}
export async function createMailCheckout(userId: string, packageId: unknown, requestKey: unknown, origin: string) {
  const pkg = mailPackage(packageId);
  if (!pkg || typeof requestKey !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(requestKey)) throw new MailCreditError('Choose a valid mail package.', 400);
  if (!mailCheckoutConfigured()) throw new MailCreditError('Mail-credit payments are awaiting setup. No payment was taken and no credits were added.', 503);
  const purchase = await prisma.$transaction(async tx => {
    const user = await lockMailWallet(tx, userId);
    if (user.role === 'fulfillment_disabled') throw new MailCreditError('This account cannot purchase mail credits.', 403);
    const old = await tx.mailCreditPurchase.findUnique({ where: { userId_requestKey: { userId, requestKey } } });
    if (old) {
      if (old.packageId !== pkg.id || old.status !== 'pending') throw new MailCreditError('This checkout is already recorded. Refresh your wallet.');
      return old;
    }
    return tx.mailCreditPurchase.create({ data: { userId, requestKey, packageId: pkg.id, credits: pkg.credits, amountCents: pkg.priceCents } });
  });
  if (purchase.checkoutUrl) return { url: purchase.checkoutUrl };
  const customer = await getOrCreateCustomerId(userId);
  await prisma.mailCreditPurchase.update({ where: { id: purchase.id }, data: { stripeCustomerId: customer } });
  const metadata = { kind: 'mail_credits', purchaseId: purchase.id, userId };
  const cs = await getStripe().checkout.sessions.create({ mode: 'payment', customer, client_reference_id: userId,
    payment_method_types: ['card'], line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: purchase.amountCents,
      product_data: { name: pkg.name, description: 'Prepaid standard handwritten introductions. 1 credit = 1 piece; no expiry.' } } }],
    metadata, payment_intent_data: { metadata },
    success_url: `${origin}/mail-credits?purchase=${purchase.id}`,
    cancel_url: `${origin}/mail-credits?cancelled=1`,
  }, { idempotencyKey: `mail-credit-${purchase.id}` });
  if (!cs.url) throw new Error('Payment checkout did not return a URL');
  await prisma.mailCreditPurchase.update({ where: { id: purchase.id }, data: { stripeSessionId: cs.id, checkoutUrl: cs.url } });
  return { url: cs.url };
}
/** Only called after raw-body signature verification. Purchase ID + session ID are durable dedupe keys. */
export async function fulfillMailPurchase(cs: Stripe.Checkout.Session) {
  if (cs.mode !== 'payment' || cs.metadata?.kind !== 'mail_credits' || cs.payment_status !== 'paid') return { credited: false };
  const id = cs.metadata.purchaseId;
  const purchase = id ? await prisma.mailCreditPurchase.findUnique({ where: { id } }) : null;
  if (!purchase) throw new Error('Unknown mail-credit purchase');
  return prisma.$transaction(async tx => {
    await lockMailWallet(tx, purchase.userId);
    const current = await tx.mailCreditPurchase.findUniqueOrThrow({ where: { id: purchase.id } });
    const customer = typeof cs.customer === 'string' ? cs.customer : cs.customer?.id;
    if (cs.metadata?.userId !== current.userId || cs.client_reference_id !== current.userId || customer !== current.stripeCustomerId ||
      cs.currency !== current.currency || cs.amount_total !== current.amountCents || (current.stripeSessionId && current.stripeSessionId !== cs.id)) throw new Error('Mail-credit payment does not match the order');
    if (['paid', 'test_paid'].includes(current.status)) return { credited: false, duplicate: true };
    // Test payments can exercise checkout, but must never fund real physical mail.
    const status = cs.livemode ? 'paid' : 'test_paid';
    await tx.mailCreditPurchase.update({ where: { id: current.id }, data: { status, stripeSessionId: cs.id,
      paymentIntentId: typeof cs.payment_intent === 'string' ? cs.payment_intent : cs.payment_intent?.id, paidAt: new Date() } });
    if (!cs.livemode) return { credited: false, test: true };
    const user = await tx.user.update({ where: { id: current.userId }, data: { cardCredits: { increment: current.credits } } });
    await tx.creditTransaction.create({ data: { userId: user.id, amount: current.credits, type: 'purchase',
      description: `${current.credits} prepaid handwritten mail credits ($${(current.amountCents / 100).toFixed(2)} USD)`, balanceAfter: user.cardCredits, orderId: current.id } });
    return { credited: true };
  });
}
export async function markMailPurchaseClosed(cs: Stripe.Checkout.Session, status: 'expired' | 'failed') {
  if (cs.metadata?.kind !== 'mail_credits' || !cs.metadata.purchaseId) return;
  await prisma.mailCreditPurchase.updateMany({ where: { id: cs.metadata.purchaseId, userId: cs.metadata.userId, status: 'pending', stripeSessionId: cs.id }, data: { status } });
}
