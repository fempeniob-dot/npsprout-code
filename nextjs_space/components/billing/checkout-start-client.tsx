'use client';

/**
 * /checkout?plan=<catalog-plan-id> — the hand-off page between the pricing page
 * and Stripe. Shows the chosen plan, any auto-applied signup campaign and an
 * optional promo-code field, then sends the member to Stripe Checkout. If online
 * billing is not configured yet it falls back to the team request. The plan and
 * campaigns are resolved from the admin-managed catalog, so nothing is hardcoded.
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, ArrowLeft, ShieldCheck, Tag, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type CatalogPlan, formatCents, intervalShort } from '@/lib/billing-catalog';
import { startCheckout } from '@/lib/billing-client';

type CampaignPreview = {
  id: string;
  label: string;
  durationMonths: number;
  prices: { planId: string; regularCents: number; discountedCents: number }[];
};
type PromoPreview =
  | { valid: true; label: string; planId: string; regularCents: number; discountedCents: number }
  | { valid: false; error: string };

export function CheckoutStartClient() {
  const sp = useSearchParams();
  const router = useRouter();
  const planParam = sp?.get('plan') || null;
  const cancelled = sp?.get('cancelled') === '1';

  const [plans, setPlans] = useState<CatalogPlan[] | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignPreview[]>([]);
  const [state, setState] = useState<'loading' | 'review' | 'starting' | 'notConfigured' | 'error' | 'retired'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [promo, setPromo] = useState<PromoPreview | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const started = useRef(false);

  const plan = plans?.find((p) => p.id === planParam && p.active && !p.isFree) ?? null;
  const autoCampaign = plan ? campaigns.find((c) => c.prices.some((pr) => pr.planId === plan.id)) ?? null : null;
  const autoPrice = autoCampaign?.prices.find((pr) => pr.planId === plan?.id) ?? null;

  const go = async (id: string, code?: string | null) => {
    setState('starting');
    setError(null);
    const out = await startCheckout(id, code || undefined);
    if (out.ok) return; // redirecting to Stripe
    if (out.notConfigured) { setState('notConfigured'); return; }
    if (out.usePortal || out.alreadyOn) { router.replace('/settings?tab=subscription'); return; }
    if (out.invalidPromo) { setPromo({ valid: false, error: out.error }); setAppliedCode(null); setState('review'); return; }
    setError(out.error);
    setState('error');
  };

  const applyPromo = async () => {
    const code = promoInput.trim();
    if (!code || !plan) return;
    setCheckingPromo(true);
    setPromo(null);
    try {
      const res = await fetch(`/api/billing/plans?plan=${encodeURIComponent(plan.id)}&promoCode=${encodeURIComponent(code)}`);
      const data = await res.json().catch(() => ({}));
      const p: PromoPreview | undefined = data?.promo;
      if (p?.valid) { setPromo(p); setAppliedCode(code); }
      else { setPromo(p ?? { valid: false, error: 'That promo code is not valid or has expired' }); setAppliedCode(null); }
    } catch {
      setPromo({ valid: false, error: 'Could not check that code. Please try again.' });
      setAppliedCode(null);
    } finally {
      setCheckingPromo(false);
    }
  };

  useEffect(() => {
    let abort = false;
    (async () => {
      try {
        const res = await fetch('/api/billing/plans');
        const data = await res.json().catch(() => ({}));
        if (abort) return;
        const list: CatalogPlan[] = Array.isArray(data?.plans) ? data.plans : [];
        setPlans(list);
        setCampaigns(Array.isArray(data?.campaigns) ? data.campaigns : []);
        const found = list.find((p) => p.id === planParam && p.active && !p.isFree);
        if (!found) { setState('retired'); return; }
        setState('review');
      } catch {
        if (!abort) { setPlans([]); setState('error'); setError('Could not reach billing. Please try again.'); }
      }
    })();
    return () => { abort = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const priceLabel = plan ? `${formatCents(plan.priceCents)}${intervalShort(plan.interval)}` : '';

  return (
    <main className="min-h-screen bg-[#f3faf6] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl shadow-[#23864f]/10 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">Checkout</p>
        <h1 className="mt-3 font-display text-2xl font-bold text-[#14362a]">
          {plan ? `${plan.name} — ${priceLabel}` : 'Choose your plan'}
        </h1>
        {plan?.tagline && <p className="mt-2 text-sm text-[#14362a]/65">{plan.tagline}. Cancel anytime.</p>}
        {cancelled && state === 'review' && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">Checkout was cancelled — nothing was charged.</p>
        )}

        {(state === 'loading' || state === 'starting') && (
          <div className="mt-8 flex flex-col items-center gap-3 text-sm text-[#14362a]/70">
            <Loader2 className="h-6 w-6 animate-spin text-[#23864f]" />
            {state === 'loading' ? 'Loading your plan...' : 'Taking you to secure checkout...'}
          </div>
        )}

        {state === 'review' && plan && (
          <div className="mt-6 space-y-4 text-left">
            {/* Auto-applied campaign */}
            {autoCampaign && autoPrice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  <Tag className="h-3.5 w-3.5" /> Limited-time offer applied
                </div>
                <p className="mt-1 text-sm text-emerald-800">
                  {autoCampaign.label} — <span className="line-through opacity-60">{formatCents(autoPrice.regularCents)}</span>{' '}
                  <span className="font-semibold">{formatCents(autoPrice.discountedCents)}{intervalShort(plan.interval)}</span>
                </p>
              </div>
            )}

            {/* Promo code */}
            <div>
              <label className="text-xs font-medium text-[#14362a]/70" htmlFor="promo">Have a promo code?</label>
              <div className="mt-1 flex gap-2">
                <Input
                  id="promo"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="Enter code"
                  className="h-11 uppercase"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void applyPromo(); } }}
                />
                <Button type="button" variant="outline" className="h-11 shrink-0" onClick={() => void applyPromo()} disabled={checkingPromo || !promoInput.trim()}>
                  {checkingPromo ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Apply'}
                </Button>
              </div>
              {promo?.valid && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-emerald-700">
                  <Check className="h-3.5 w-3.5" /> {promo.label} — {formatCents(promo.discountedCents)}{intervalShort(plan.interval)} applied.
                </p>
              )}
              {promo && !promo.valid && <p className="mt-1.5 text-xs text-red-600">{promo.error}</p>}
            </div>

            <Button
              onClick={() => go(plan.id, appliedCode)}
              className="min-h-[48px] w-full bg-[#23864f] text-white hover:bg-[#1c6d41]"
            >
              Continue to secure checkout
            </Button>
          </div>
        )}

        {state === 'retired' && (
          <div className="mt-8 space-y-3">
            <p className="text-sm text-[#14362a]/70">That plan is no longer available. Your existing subscription has not been changed — browse the current plans to choose one.</p>
            <Button asChild className="min-h-[44px] w-full bg-[#23864f] text-white hover:bg-[#1c6d41]"><Link href="/pricing">See current plans</Link></Button>
          </div>
        )}

        {state === 'error' && (
          <div className="mt-8 space-y-3">
            <p className="text-sm text-red-600">{error}</p>
            {plan && <Button onClick={() => go(plan.id, appliedCode)} className="min-h-[44px] w-full bg-[#23864f] text-white hover:bg-[#1c6d41]">Try again</Button>}
          </div>
        )}

        {state === 'notConfigured' && (
          <div className="mt-8 space-y-3">
            <p className="text-sm text-[#14362a]/70">Online payments open soon. Send a one-tap request and the team will set you up{plan ? ` on ${plan.name}` : ''}.</p>
            <Button asChild className="min-h-[44px] w-full bg-[#23864f] text-white hover:bg-[#1c6d41]">
              <Link href={`/settings?upgrade=${plan?.id ?? ''}`}>Request{plan ? ` ${plan.name}` : ' access'}</Link>
            </Button>
          </div>
        )}

        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-[#14362a]/55">
          <ShieldCheck className="h-3.5 w-3.5" /> Payments are handled securely by Stripe.
        </div>
        <Button asChild variant="ghost" className="mt-4 min-h-[44px] text-[#23864f]">
          <Link href="/pricing"><ArrowLeft className="mr-1.5 h-4 w-4" /> Back to plans</Link>
        </Button>
      </div>
    </main>
  );
}
