export const dynamic = 'force-dynamic';

/**
 * Admin plan catalog.
 *  GET  → full catalog (incl. inactive plans) + Stripe status.
 *  PUT  → validate + save the catalog. Body: { catalog: BillingCatalog }.
 */
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { logAdminAction } from '@/lib/admin/audit';
import { getCatalog, saveCatalog } from '@/lib/billing-catalog-store';
import { sanitizeCatalog, validateCatalog } from '@/lib/billing-catalog';
import { redemptionCounts } from '@/lib/billing-campaigns';
import { stripeConfigured } from '@/lib/stripe';
import { ensureStripeConfig } from '@/lib/stripe-config';

export async function GET() {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  await ensureStripeConfig();
  const catalog = await getCatalog();
  const campaignStats = await redemptionCounts((catalog.campaigns ?? []).map((c) => c.id)).catch(() => ({}));
  return NextResponse.json({ catalog, campaignStats, stripeConfigured: stripeConfigured() });
}

export async function PUT(req: NextRequest) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const body = await req.json().catch(() => null);
    const catalog = sanitizeCatalog(body?.catalog ?? body);
    const errors = validateCatalog(catalog);
    if (errors.length) return NextResponse.json({ error: errors[0], errors }, { status: 400 });
    const saved = await saveCatalog(catalog);
    await logAdminAction(gate.admin, {
      action: 'billing.catalog.update',
      targetType: 'billing',
      targetId: 'catalog',
      summary: `Updated subscription plan catalog (${saved.plans.length} plan${saved.plans.length === 1 ? '' : 's'}, ${(saved.campaigns ?? []).length} campaign${(saved.campaigns ?? []).length === 1 ? '' : 's'})`,
    });
    return NextResponse.json({ ok: true, catalog: saved });
  } catch (e) {
    console.error('[admin/billing/catalog] PUT failed', e);
    return NextResponse.json({ error: 'Could not save plans. Please try again.' }, { status: 500 });
  }
}
