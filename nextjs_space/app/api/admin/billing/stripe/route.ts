export const dynamic = 'force-dynamic';

/**
 * Admin Stripe credentials.
 *  GET  → masked status (never raw secrets).
 *  PUT  → validate + save (secret key / webhook secret / publishable key).
 *  POST { action: 'test' } → live connection check against the saved secret key.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import Stripe from 'stripe';
import {
  stripeConfigStatus,
  saveStripeConfig,
  ensureStripeConfig,
  getStripeConfig,
  validateSecretKey,
  validateWebhookSecret,
  validatePublishableKey,
  type SaveStripeInput,
} from '@/lib/stripe-config';

export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  return NextResponse.json({ status: await stripeConfigStatus() });
}

export async function PUT(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const input: SaveStripeInput = {};
  const touched: string[] = [];

  // A field is only changed when present. Empty string = clear (fall back to env).
  if (typeof body.secretKey === 'string') {
    const v = body.secretKey.trim();
    if (v) {
      const err = validateSecretKey(v);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
      input.secretKey = v;
      touched.push('secret key');
    } else if (body.clearSecretKey) {
      input.secretKey = null;
      touched.push('secret key (cleared)');
    }
  }
  if (typeof body.webhookSecret === 'string') {
    const v = body.webhookSecret.trim();
    if (v) {
      const err = validateWebhookSecret(v);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
      input.webhookSecret = v;
      touched.push('webhook secret');
    } else if (body.clearWebhookSecret) {
      input.webhookSecret = null;
      touched.push('webhook secret (cleared)');
    }
  }
  // Publishable key is optional and non-secret. A blank value is a valid save:
  // it simply clears the key (so leaving it blank still saves successfully).
  if (typeof body.publishableKey === 'string') {
    const v = body.publishableKey.trim();
    if (v) {
      const err = validatePublishableKey(v);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
      input.publishableKey = v;
      touched.push('publishable key');
    } else {
      input.publishableKey = null;
      touched.push('publishable key (cleared)');
    }
  }

  if (!touched.length) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
  }

  await saveStripeConfig(input);
  const status = await stripeConfigStatus();
  await logAdminAction(gate.admin, {
    action: 'billing.stripe.update',
    targetType: 'config',
    targetId: 'billing.stripe',
    summary: `Updated Stripe credentials: ${touched.join(', ')}`,
    meta: { touched, mode: status.mode },
  });
  return NextResponse.json({ status });
}

export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;

  const body = await req.json().catch(() => ({}));
  if (body?.action !== 'test') {
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }

  await ensureStripeConfig();
  const cfg = await getStripeConfig(true);
  if (!cfg.secretKey) {
    return NextResponse.json({ ok: false, error: 'No secret key is configured yet.' }, { status: 400 });
  }

  try {
    const stripe = new Stripe(cfg.secretKey, { typescript: true });
    const account = await stripe.accounts.retrieve();
    return NextResponse.json({
      ok: true,
      mode: cfg.mode,
      account: {
        id: account.id,
        name: account.settings?.dashboard?.display_name || account.business_profile?.name || null,
        country: account.country ?? null,
        chargesEnabled: account.charges_enabled ?? null,
      },
    });
  } catch (e: any) {
    const message =
      e?.type === 'StripeAuthenticationError'
        ? 'Stripe rejected this secret key.'
        : e?.message || 'Could not reach Stripe with this key.';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
