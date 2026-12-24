/** Browser-side helpers for Stripe checkout / billing portal. */

export type CheckoutOutcome =
  | { ok: true }
  | { ok: false; notConfigured?: boolean; usePortal?: boolean; alreadyOn?: boolean; invalidPromo?: boolean; error: string };

/** Starts Stripe Checkout for an admin-catalog plan id; on success the browser is redirected to Stripe. */
export async function startCheckout(plan: string, promoCode?: string): Promise<CheckoutOutcome> {
  try {
    const res = await fetch('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan, ...(promoCode ? { promoCode } : {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.url) {
      window.location.assign(data.url);
      return { ok: true };
    }
    return {
      ok: false,
      notConfigured: !!data?.notConfigured,
      usePortal: !!data?.usePortal,
      alreadyOn: !!data?.alreadyOn,
      invalidPromo: data?.code === 'VALIDATION_ERROR',
      error: data?.error || 'Could not start checkout. Please try again.',
    };
  } catch {
    return { ok: false, error: 'Could not reach billing. Please try again.' };
  }
}

/** Opens the Stripe billing portal (plan changes, cards, invoices, cancel). */
export async function openBillingPortal(): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/billing/portal', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.url) {
      window.location.assign(data.url);
      return { ok: true };
    }
    return { ok: false, error: data?.error || 'Could not open billing.' };
  } catch {
    return { ok: false, error: 'Could not reach billing. Please try again.' };
  }
}
