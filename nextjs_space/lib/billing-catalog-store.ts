/**
 * Server-only read/write for the admin-managed billing catalog.
 * Stored as a single AdminConfig row (key `billing.catalog`), mirroring the
 * pattern used by support settings and other runtime config.
 */
import { prisma } from '@/lib/db';
import { includedLeadAllowance } from '@/lib/pricing';
import {
  BILLING_CATALOG_KEY,
  defaultCatalog,
  sanitizeCatalog,
  type BillingCatalog,
} from '@/lib/billing-catalog';

/** The current catalog, falling back to the default until an admin saves one. */
export async function getCatalog(): Promise<BillingCatalog> {
  try {
    const row = await prisma.adminConfig.findUnique({ where: { key: BILLING_CATALOG_KEY }, select: { value: true } });
    if (!row?.value) return defaultCatalog();
    const cat = sanitizeCatalog(row.value);
    if (!cat.plans.length) return defaultCatalog();
    // Usage allowances are product policy, not an editable subscription price. Preserve other catalog copy.
    return { ...cat, plans: cat.plans.map(plan => ({ ...plan, features: [
      ...plan.features.filter(line => !/handwritten|hand-written|mail.credit/i.test(line)).flatMap(line => {
        if (!/lead enrichments?/i.test(line)) return [line];
        // Older catalogs combine the lead allowance and sequence enrollment in one bullet.
        const sequence = line.match(/\band\s+(\d+ active sequence enrollments.*)$/i)?.[1];
        return sequence ? [sequence] : [];
      }),
      includedLeadAllowance(plan.entitlementTier),
      plan.entitlementTier === 'pro' ? '25 included handwritten-mail credits per calendar quarter; no rollover' : '1 welcome handwritten-mail credit, once per account',
      'Optional prepaid handwritten-mail packages at $3.72 per credit*',
    ] })) };
  } catch (e) {
    console.error('[billing-catalog] read failed, using default', e instanceof Error ? e.message : e);
    return defaultCatalog();
  }
}

/** Persist a sanitized catalog. Caller validates first. */
export async function saveCatalog(cat: BillingCatalog): Promise<BillingCatalog> {
  const clean = sanitizeCatalog({ ...cat, updatedAt: new Date().toISOString() });
  await prisma.adminConfig.upsert({
    where: { key: BILLING_CATALOG_KEY },
    create: { key: BILLING_CATALOG_KEY, value: clean as unknown as object, category: 'billing', label: 'Subscription plan catalog' },
    update: { value: clean as unknown as object },
  });
  return clean;
}
