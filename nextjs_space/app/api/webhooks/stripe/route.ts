export const dynamic = 'force-dynamic';

/**
 * POST /api/webhooks/stripe — Stripe event receiver.
 * Reads the RAW body for signature verification, dedupes on event.id, and
 * keeps User.plan in sync with the subscription. Always verified; never skipped.
 */
import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { prisma } from '@/lib/db';
import { getStripe, stripeConfigured, syncSubscriptionToUser } from '@/lib/stripe';
import { fulfillMailPurchase, markMailPurchaseClosed } from '@/lib/mail/credit-payments';
import { ensureStripeConfig } from '@/lib/stripe-config';

export async function POST(req: Request) {
  await ensureStripeConfig();
  if (!stripeConfigured()) return NextResponse.json({ error: 'Stripe not configured' }, { status: 503 });
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[stripe] STRIPE_WEBHOOK_SECRET is not set — rejecting webhook');
    return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 503 });
  }

  const signature = req.headers.get('stripe-signature');
  const rawBody = await req.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature ?? '', secret);
  } catch (err) {
    console.error('[stripe] webhook signature failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  // Mail purchases dedupe and grant in ONE transaction, not a pre-processing event claim.
  if (event.type.startsWith('checkout.session.') && (event.data.object as Stripe.Checkout.Session).metadata?.kind === 'mail_credits') {
    try {
      const cs = event.data.object as Stripe.Checkout.Session;
      if (cs.livemode !== process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_')) return NextResponse.json({ error: 'Payment environment mismatch' }, { status: 400 });
      if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) await fulfillMailPurchase(cs);
      else if (event.type === 'checkout.session.expired') await markMailPurchaseClosed(cs, 'expired');
      else if (event.type === 'checkout.session.async_payment_failed') await markMailPurchaseClosed(cs, 'failed');
      return NextResponse.json({ received: true });
    } catch {
      console.error('[stripe] Mail-credit fulfillment failed; retry required');
      return NextResponse.json({ error: 'Mail-credit fulfillment pending' }, { status: 500 });
    }
  }

  // Idempotency: Stripe retries deliveries.
  try {
    await prisma.stripeWebhookEvent.create({ data: { id: event.id, type: event.type } });
  } catch {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const cs = event.data.object;
        if (cs.mode === 'subscription' && cs.subscription) {
          const subId = typeof cs.subscription === 'string' ? cs.subscription : cs.subscription.id;
          const sub = await getStripe().subscriptions.retrieve(subId);
          await syncSubscriptionToUser(sub);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
      case 'customer.subscription.paused':
      case 'customer.subscription.resumed': {
        await syncSubscriptionToUser(event.data.object);
        break;
      }
      case 'invoice.payment_failed':
      case 'invoice.paid': {
        const inv = event.data.object;
        const subRef = inv.parent?.subscription_details?.subscription;
        const subId = typeof subRef === 'string' ? subRef : subRef?.id;
        if (subId) {
          const sub = await getStripe().subscriptions.retrieve(subId);
          await syncSubscriptionToUser(sub);
        }
        break;
      }
      default:
        break;
    }
  } catch (err) {
    // Let Stripe retry: drop our dedupe row so the retry is processed.
    console.error('[stripe] webhook handler failed', event.type, err instanceof Error ? err.message : err);
    await prisma.stripeWebhookEvent.delete({ where: { id: event.id } }).catch(() => {});
    return NextResponse.json({ error: 'Handler failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
