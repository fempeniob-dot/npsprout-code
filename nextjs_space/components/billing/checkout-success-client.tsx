'use client';

/** /checkout/success?session_id=… — confirms the subscription and welcomes the member. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Loader2, CheckCircle2, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CatalogPlan } from '@/lib/billing-catalog';

export function CheckoutSuccessClient() {
  const sp = useSearchParams();
  const sessionId = sp?.get('session_id');
  const [plan, setPlan] = useState<string | null>(null);
  const [planName, setPlanName] = useState<string | null>(null);
  const [pending, setPending] = useState(true);

  // Load the catalog once so we can show a friendly plan name.
  useEffect(() => {
    let abort = false;
    (async () => {
      try {
        const res = await fetch('/api/billing/plans');
        const data = await res.json().catch(() => ({}));
        if (abort) return;
        (window as unknown as { __npPlans?: CatalogPlan[] }).__npPlans = Array.isArray(data?.plans) ? data.plans : [];
      } catch { /* name falls back to the raw plan value */ }
    })();
    return () => { abort = true; };
  }, []);

  useEffect(() => {
    let tries = 0;
    let cancelled = false;
    const check = async () => {
      try {
        const res = await fetch(`/api/billing${sessionId && tries === 0 ? `?session_id=${encodeURIComponent(sessionId)}` : ''}`);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (data?.plan && data.plan !== 'free') {
          setPlan(data.plan);
          const catalog = (window as unknown as { __npPlans?: CatalogPlan[] }).__npPlans || [];
          // `data.subscription.plan` is the purchased catalog id; `data.plan` is the tier.
          const catalogId = data?.subscription?.plan as string | undefined;
          const match = catalog.find((p) => p.id === catalogId) || catalog.find((p) => p.id === data.plan);
          setPlanName(match?.name ?? null);
          setPending(false);
          return;
        }
      } catch { /* retry below */ }
      tries += 1;
      if (tries < 6 && !cancelled) setTimeout(check, 1500);
      else if (!cancelled) setPending(false);
    };
    void check();
    return () => { cancelled = true; };
  }, [sessionId]);

  const label = planName ?? plan;

  return (
    <main className="min-h-screen bg-[#f3faf6] flex items-center justify-center px-5">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl shadow-[#23864f]/10 text-center">
        {pending ? (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#23864f]" />
            <h1 className="mt-4 font-display text-2xl font-bold text-[#14362a]">Confirming your payment…</h1>
            <p className="mt-2 text-sm text-[#14362a]/65">This usually takes a few seconds.</p>
          </>
        ) : plan ? (
          <>
            <CheckCircle2 className="mx-auto h-10 w-10 text-green-500" />
            <h1 className="mt-4 font-display text-2xl font-bold text-[#14362a]">Welcome to {label}</h1>
            <p className="mt-2 text-sm text-[#14362a]/65">Your plan is active. Everything in {label} is unlocked now — your receipt is on its way by email.</p>
            <Button asChild className="mt-6 min-h-[44px] w-full bg-[#23864f] text-white hover:bg-[#1c6d41]">
              <Link href="/dashboard">Go to my dashboard <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
            </Button>
          </>
        ) : (
          <>
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#23864f]" />
            <h1 className="mt-4 font-display text-2xl font-bold text-[#14362a]">Payment received</h1>
            <p className="mt-2 text-sm text-[#14362a]/65">Your plan will switch over within a minute. If it hasn&apos;t after that, open Settings → Subscription and we&apos;ll sort it out.</p>
            <Button asChild className="mt-6 min-h-[44px] w-full bg-[#23864f] text-white hover:bg-[#1c6d41]">
              <Link href="/settings?tab=subscription">Open Settings <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
