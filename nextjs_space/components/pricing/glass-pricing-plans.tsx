'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Check, Search, Sparkles, ThumbsUp, Loader2, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MailCreditPackages } from './mail-credit-packages';
import {
  PRICING_TABLES,
  PRICING_FAQ,
  PRICING_HEADLINE,
  PRICING_SUBHEAD,
  MEMBER_TOGGLE_LABEL,
  MEMBER_NOTE,
  DIRECTORY_FEE_NOTE,
  OWNERSHIP_POINTS,
  COMING_SOON_FEATURES,
  COMING_SOON_NOTE,
  ComingSoonFeature,
} from '@/lib/pricing';
import { type CatalogPlan, formatCents, intervalShort } from '@/lib/billing-catalog';

const COMING_SOON_ICONS: Record<ComingSoonFeature['key'], typeof Check> = {
  'content-studio': Sparkles,
  reputation: ThumbsUp,
  'one-click-seo': Search,
};

interface GlassPricingPlansProps {
  showHeading?: boolean;
  defaultMember?: boolean;
  onSelectPlan?: (id: string) => void;
}

function Cell({ value }: { value: string }) {
  if (value === '✓') return <Check className="mx-auto h-4 w-4 text-[#23864f]" aria-label="Included" />;
  if (value === '—') return <span className="text-[#14362a]/25">—</span>;
  return <span className="text-[#14362a]/80">{value}</span>;
}

/**
 * Glass/purple-styled twin of `pricing-plans.tsx`, sharing the same real data and CTA
 * wiring from `@/lib/pricing`. Kept as a separate component (rather than restyling the
 * original in place) because the original is embedded inline in the three pre-redesign
 * landing variants, which must keep their existing look untouched.
 */
export function GlassPricingPlans({ showHeading = true, defaultMember = false, onSelectPlan }: GlassPricingPlansProps) {
  const [member, setMember] = useState(defaultMember);
  // Signed-in members: paid tiers go straight to Stripe Checkout (/checkout?plan=…);
  // the checkout page falls back to the team upgrade request if billing isn't configured.
  const { data: session } = useSession() || {};
  const signedIn = !!session?.user;

  // Plans are admin-managed; load the live catalog.
  const [plans, setPlans] = useState<CatalogPlan[] | null>(null);
  // Live, admin-managed signup promotions (open + codeless). Safe on empty.
  const [promos, setPromos] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    let active = true;
    fetch('/api/billing/plans')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setPlans(Array.isArray(d?.plans) ? d.plans : []);
        const list = Array.isArray(d?.campaigns) ? d.campaigns : [];
        setPromos(list.map((c: any) => ({ id: c.id, label: c.label })).filter((c: any) => c.id && c.label));
      })
      .catch(() => { if (active) setPlans([]); });
    return () => { active = false; };
  }, []);

  const anyMemberRate = (plans ?? []).some((p) => p.memberPriceCents != null && p.memberPriceCents !== p.priceCents);
  const gridCols = (plans?.length ?? 2) >= 3 ? 'md:grid-cols-2 lg:grid-cols-3' : 'lg:grid-cols-2';

  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-6">
      {promos.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
            <Tag className="h-3.5 w-3.5" /> Limited-time
          </span>
          <span className="text-sm text-emerald-800">{promos.map((p) => p.label).join(' · ')}</span>
        </div>
      )}
      {showHeading && (
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">Pricing</p>
          <h2 className="mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.02em] text-[#14362a] sm:text-4xl">
            {PRICING_HEADLINE}
          </h2>
          <p className="mt-3 text-[#14362a]/70">{PRICING_SUBHEAD}</p>
        </div>
      )}

      {/* Member toggle (shown only when a plan offers a member rate) */}
      {anyMemberRate && (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={member}
            onClick={() => setMember((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${member ? 'bg-[#23864f]' : 'bg-[#14362a]/20'}`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${member ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </button>
          <span className="text-sm font-medium text-[#14362a]">{MEMBER_TOGGLE_LABEL}</span>
          {member && (
            <span className="rounded-full bg-[#23864f]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#23864f]">
              Member rate · verification required
            </span>
          )}
        </div>
      )}

      {/* Cards */}
      {plans === null ? (
        <div className="mt-10 flex items-center justify-center gap-2 py-16 text-sm text-[#14362a]/60">
          <Loader2 className="h-5 w-5 animate-spin text-[#23864f]" /> Loading plans…
        </div>
      ) : plans.length === 0 ? (
        <div className="glass mt-10 rounded-2xl p-8 text-center text-sm text-[#14362a]/70">Plans are being updated. Please check back shortly.</div>
      ) : (
      <div className={`mt-8 grid gap-5 ${gridCols}`}>
        {plans.map((plan) => {
          const isFree = plan.isFree || plan.priceCents === 0;
          const hasMember = plan.memberPriceCents != null && plan.memberPriceCents !== plan.priceCents;
          const showMember = member && hasMember;
          const bigCents = showMember ? (plan.memberPriceCents as number) : plan.priceCents;
          return (
            <div
              key={plan.id}
              className={`flex h-full flex-col rounded-2xl p-6 sm:p-7 ${
                plan.featured
                  ? 'bg-forest text-white shadow-lift'
                  : 'glass'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className={`text-lg font-semibold ${plan.featured ? 'text-white' : 'text-[#14362a]'}`}>{plan.name}</div>
                  {plan.tagline && <div className={`text-sm font-medium ${plan.featured ? 'text-white/80' : 'text-[#23864f]'}`}>{plan.tagline}</div>}
                </div>
                {plan.badge && (
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${plan.featured ? 'bg-white/15 text-white' : 'bg-[#23864f]/10 text-[#23864f]'}`}>
                    {plan.badge}
                  </span>
                )}
              </div>

              {plan.description && <p className={`mt-2 text-sm ${plan.featured ? 'text-white/75' : 'text-[#14362a]/60'}`}>{plan.description}</p>}

              <div className="mt-5 flex items-baseline gap-2">
                <span className={`text-4xl font-bold tracking-tight ${plan.featured ? 'text-white' : 'text-[#14362a]'}`}>
                  {formatCents(bigCents)}
                </span>
                <span className={`text-sm ${plan.featured ? 'text-white/70' : 'text-[#14362a]/55'}`}>
                  {isFree ? 'forever' : intervalShort(plan.interval)}
                </span>
                {showMember && (
                  <span className={`text-sm line-through ${plan.featured ? 'text-white/75' : 'text-[#14362a]/55'}`}>
                    {formatCents(plan.priceCents)}
                  </span>
                )}
              </div>
              {showMember && (
                <div className={`mt-1 text-[11px] font-semibold uppercase tracking-wide ${plan.featured ? 'text-white/80' : 'text-[#23864f]'}`}>
                  NP Collaborator member rate
                </div>
              )}

              {onSelectPlan ? (
                <Button
                  onClick={() => onSelectPlan(plan.id)}
                  className={`mt-5 h-11 w-full rounded-md text-sm ${plan.featured ? 'bg-white text-[#23864f] hover:bg-white/90' : 'bg-[#23864f] text-white hover:bg-[#1c6d41]'}`}
                >
                  {plan.cta}
                </Button>
              ) : (
                <Link href={signedIn && !isFree ? `/checkout?plan=${plan.id}` : `/?getstarted=1&plan=${plan.id}`} className="mt-5">
                  <Button
                    className={`h-11 w-full rounded-md text-sm ${plan.featured ? 'bg-white text-[#23864f] hover:bg-white/90' : 'bg-[#23864f] text-white hover:bg-[#1c6d41]'}`}
                  >
                    {signedIn && !isFree ? `Upgrade to ${plan.name}` : plan.cta}
                  </Button>
                </Link>
              )}

              <ul className="mt-6 flex-1 space-y-2.5">
                {plan.features.map((it) => (
                  <li key={it} className={`flex items-start gap-2.5 text-sm leading-snug ${plan.featured ? 'text-white/85' : 'text-[#14362a]/80'}`}>
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.featured ? 'text-white' : 'text-[#23864f]'}`} />
                    {it}
                  </li>
                ))}
              </ul>

              {plan.note && <p className={`mt-5 text-xs ${plan.featured ? 'text-white/60' : 'text-[#14362a]/50'}`}>{plan.note}</p>}
            </div>
          );
        })}
      </div>
      )}

      {/* Member + directory-fee notes */}
      {anyMemberRate && <p className="mt-5 text-sm text-[#14362a]/65">{MEMBER_NOTE}</p>}
      <p className="mt-1.5 text-sm text-[#14362a]/65">{DIRECTORY_FEE_NOTE}</p>

      <MailCreditPackages signedIn={signedIn} />

      {/* Coming soon features */}
      <div className="mt-14">
        <h3 className="text-xs font-medium uppercase tracking-[0.18em] text-[#14362a]/55">Coming soon</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {COMING_SOON_FEATURES.map((f) => {
            const Icon = COMING_SOON_ICONS[f.key];
            return (
              <div key={f.key} className="glass flex flex-col rounded-2xl p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#23864f]/10 text-[#23864f]">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                    Soon
                  </span>
                </div>
                <div className="mt-4 text-base font-semibold text-[#14362a]">{f.title}</div>
                <p className="mt-1.5 text-sm leading-snug text-[#14362a]/70">{f.line}</p>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-[#14362a]/50">{COMING_SOON_NOTE}</p>
      </div>

      {/* By-plan tables */}
      <div className="mt-14 space-y-12">
        {PRICING_TABLES.map((table) => (
          <div key={table.title}>
            <h3 className="text-xs font-medium uppercase tracking-[0.18em] text-[#14362a]/55">{table.title}</h3>
            <div className="glass-soft mt-4 overflow-x-auto rounded-2xl p-2">
              <table className="w-full min-w-[34rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/40 text-left">
                    <th className="py-2.5 pr-4 font-medium text-[#14362a]/55"></th>
                    <th className="px-3 py-2.5 text-center font-semibold text-[#14362a]">Free</th>
                    <th className="px-3 py-2.5 text-center font-semibold text-[#14362a]">Pro</th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row) => (
                    <tr key={row.label} className="border-b border-white/25">
                      <td className="py-2.5 pr-4 text-[#14362a]/75">{row.label}</td>
                      <td className="px-3 py-2.5 text-center"><Cell value={row.free} /></td>
                      <td className="px-3 py-2.5 text-center"><Cell value={row.pro} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Ownership promise */}
      <div className="glass mt-14 rounded-2xl p-6 sm:p-8">
        <h3 className="text-lg font-semibold text-[#14362a]">It’s all in your name.</h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {OWNERSHIP_POINTS.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-sm text-[#14362a]/80">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" />
              {p}
            </li>
          ))}
        </ul>
      </div>

      {/* FAQ */}
      <div className="mt-14">
        <h3 className="text-xs font-medium uppercase tracking-[0.18em] text-[#14362a]/55">Pricing questions</h3>
        <div className="mt-4 divide-y divide-white/40 border-y border-white/40">
          {PRICING_FAQ.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-[#14362a]">
                {f.q}
                <span className="ml-4 text-[#23864f] transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-[#14362a]/70">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
