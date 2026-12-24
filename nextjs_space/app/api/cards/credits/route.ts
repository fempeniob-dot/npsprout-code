export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getStripe } from '@/lib/stripe';
import { MAIL_CREDIT_PACKAGES } from '@/lib/mail/credit-catalog';
import { mailWalletSummary, MailCreditError } from '@/lib/mail/credit-wallet';
import { createMailCheckout, mailCheckoutConfigured } from '@/lib/mail/credit-payments';
import { ensureStripeConfig } from '@/lib/stripe-config';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await ensureStripeConfig();
    const userId = session.user.id;
    const purchaseId = req.nextUrl.searchParams.get('purchase');
    const [wallet, transactions, purchases] = await Promise.all([
      mailWalletSummary(userId),
      prisma.creditTransaction.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30 }),
      prisma.mailCreditPurchase.findMany({ where: { userId, ...(purchaseId ? { id: purchaseId } : {}) }, orderBy: { createdAt: 'desc' }, take: 10,
        select: { id: true, credits: true, amountCents: true, status: true, createdAt: true } }),
    ]);
    // Read-only return confirmation. Only signed webhooks may grant credits.
    let paymentStatus: string | null = null;
    if (purchaseId && mailCheckoutConfigured()) {
      const owned = await prisma.mailCreditPurchase.findFirst({ where: { id: purchaseId, userId }, select: { stripeSessionId: true } });
      if (owned?.stripeSessionId) {
        try { paymentStatus = (await getStripe().checkout.sessions.retrieve(owned.stripeSessionId)).payment_status; }
        catch { console.error('[Mail credits] Payment confirmation lookup unavailable'); }
      }
    }
    return NextResponse.json({ credits: wallet.purchased, wallet, transactions, purchases, paymentStatus, packages: MAIL_CREDIT_PACKAGES,
      checkoutReady: mailCheckoutConfigured(), checkoutTest: process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ?? false }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[Mail credits] Balance load failed', error instanceof Error ? error.name : 'Error');
    return NextResponse.json({ error: 'Unable to load mail credits.' }, { status: 500 });
  }
}
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  try {
    if (!origin || new URL(origin).host !== host || req.headers.get('sec-fetch-site') === 'cross-site') return NextResponse.json({ error: 'Please start checkout from this app.' }, { status: 403 });
    await ensureStripeConfig();
    const body = await req.json();
    const result = await createMailCheckout(session.user.id, body.packageId, body.requestKey, origin);
    return NextResponse.json(result);
  } catch (error) {
    console.error('[Mail credits] Checkout not completed', error instanceof Error ? error.name : 'Error');
    return NextResponse.json({ error: error instanceof MailCreditError ? error.message : 'Could not start payment. No credits were added.' }, { status: error instanceof MailCreditError ? error.status : 500 });
  }
}
