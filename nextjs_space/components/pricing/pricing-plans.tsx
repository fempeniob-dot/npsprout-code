'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Check, Tag } from 'lucide-react';
import { MailCreditPackages } from './mail-credit-packages';
import { Button } from '@/components/ui/button';
import {
  PlanId,
  PRICING_PLANS,
  PRICING_TABLES,
  PRICING_FAQ,
  PRICING_HEADLINE,
  PRICING_SUBHEAD,
  MEMBER_TOGGLE_LABEL,
  MEMBER_NOTE,
  DIRECTORY_FEE_NOTE,
  OWNERSHIP_POINTS,
} from '@/lib/pricing';

interface PricingPlansProps {
  /** Show the section heading + subhead. Off when a page supplies its own. */
  showHeading?: boolean;
  /** Toggle default. We advertise to existing NP Collaborator clients, so member-on by default. */
  defaultMember?: boolean;
  /** When provided (homepages), the CTA opens the in-page auth modal for that tier.
   *  When omitted (standalone /pricing, /directory-listings), the CTA links to sign-up. */
  onSelectPlan?: (id: PlanId) => void;
}

function Cell({ value }: { value: string }) {
  if (value === '✓') return <Check className="mx-auto h-4 w-4 text-[#23864f]" aria-label="Included" />;
  if (value === '—') return <span className="text-[#181e25]/25">—</span>;
  return <span className="text-[#181e25]/80">{value}</span>;
}

export function PricingPlans({ showHeading = true, defaultMember = false, onSelectPlan }: PricingPlansProps) {
  const [member, setMember] = useState(defaultMember);
  // Signed-in members: paid tiers go to Settings → Plan, where one tap sends an
  // upgrade request to the team (billing is not self-serve yet).
  const { data: session } = useSession() || {};
  const signedIn = !!session?.user;

  // Live, admin-managed signup promotions (open + codeless). Safe on empty.
  const [promos, setPromos] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    let abort = false;
    (async () => {
      try {
        const res = await fetch('/api/billing/plans');
        const data = await res.json().catch(() => ({}));
        if (abort) return;
        const list = Array.isArray(data?.campaigns) ? data.campaigns : [];
        setPromos(list.map((c: any) => ({ id: c.id, label: c.label })).filter((c: any) => c.id && c.label));
      } catch {
        /* banner is non-essential */
      }
    })();
    return () => { abort = true; };
  }, []);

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
          <h2 className="mt-4 text-3xl font-bold leading-[1.05] tracking-[-0.02em] text-[#181e25] sm:text-4xl">
            {PRICING_HEADLINE}
          </h2>
          <p className="mt-3 text-[#181e25]/65">{PRICING_SUBHEAD}</p>
        </div>
      )}

      {/* Member toggle */}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={member}
          onClick={() => setMember((v) => !v)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${member ? 'bg-[#23864f]' : 'bg-[#181e25]/20'}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${member ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </button>
        <span className="text-sm font-medium text-[#181e25]">{MEMBER_TOGGLE_LABEL}</span>
        {member && (
          <span className="rounded-full bg-[#23864f]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#23864f]">
            Member rate · verification required
          </span>
        )}
      </div>

      {/* Cards */}
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        {PRICING_PLANS.map((plan) => {
          const isFree = plan.publicPrice === 0;
          const showMember = member && plan.memberPrice !== plan.publicPrice;
          const bigPrice = showMember ? plan.memberPrice : plan.publicPrice;
          return (
            <div
              key={plan.id}
              className={`flex h-full flex-col rounded-2xl p-6 sm:p-7 ${plan.featured ? 'bg-[#23864f] text-white shadow-xl shadow-[#23864f]/20' : 'border border-[#181e25]/10 bg-white'}`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className={`text-lg font-semibold ${plan.featured ? 'text-white' : 'text-[#181e25]'}`}>{plan.name}</div>
                  <div className={`text-sm font-medium ${plan.featured ? 'text-white/80' : 'text-[#23864f]'}`}>{plan.tagline}</div>
                </div>
                {plan.badge && (
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${plan.featured ? 'bg-white/15 text-white' : 'bg-[#23864f]/10 text-[#23864f]'}`}>
                    {plan.badge}
                  </span>
                )}
              </div>

              <p className={`mt-2 text-sm ${plan.featured ? 'text-white/75' : 'text-[#181e25]/60'}`}>{plan.blurb}</p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className={`text-4xl font-bold tracking-tight ${plan.featured ? 'text-white' : 'text-[#181e25]'}`}>
                  ${bigPrice}
                </span>
                <span className={`text-sm ${plan.featured ? 'text-white/70' : 'text-[#181e25]/55'}`}>
                  {isFree ? plan.period : `/${plan.period === 'per month' ? 'mo' : plan.period}`}
                </span>
                {showMember && (
                  <span className={`text-sm line-through ${plan.featured ? 'text-white/50' : 'text-[#181e25]/40'}`}>
                    ${plan.publicPrice}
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
                  className={`mt-5 h-11 w-full rounded-md text-sm ${plan.featured ? 'bg-white text-[#23864f] hover:bg-white/90' : 'bg-[#23864f] text-white hover:bg-[#063a5a]'}`}
                >
                  {plan.cta}
                </Button>
              ) : (
                <Link href={signedIn && !isFree ? `/checkout?plan=${plan.id}` : `/?getstarted=1&plan=${plan.id}`} className="mt-5">
                  <Button
                    className={`h-11 w-full rounded-md text-sm ${plan.featured ? 'bg-white text-[#23864f] hover:bg-white/90' : 'bg-[#23864f] text-white hover:bg-[#063a5a]'}`}
                  >
                    {signedIn && !isFree ? `Upgrade to ${plan.name}` : plan.cta}
                  </Button>
                </Link>
              )}

              <ul className="mt-6 flex-1 space-y-2.5">
                {plan.items.map((it) => (
                  <li key={it} className={`flex items-start gap-2.5 text-sm leading-snug ${plan.featured ? 'text-white/85' : 'text-[#181e25]/80'}`}>
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.featured ? 'text-white' : 'text-[#23864f]'}`} />
                    {it}
                  </li>
                ))}
              </ul>

              <p className={`mt-5 text-xs ${plan.featured ? 'text-white/60' : 'text-[#181e25]/50'}`}>{plan.note}</p>
            </div>
          );
        })}
      </div>

      {/* Member + directory-fee notes */}
      <p className="mt-5 text-sm text-[#181e25]/65">{MEMBER_NOTE}</p>
      <p className="mt-1.5 text-sm text-[#181e25]/65">{DIRECTORY_FEE_NOTE}</p>

      <MailCreditPackages signedIn={signedIn} />

      {/* By-plan tables */}
      <div className="mt-14 space-y-12">
        {PRICING_TABLES.map((table) => (
          <div key={table.title}>
            <h3 className="text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">{table.title}</h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#181e25]/10 text-left">
                    <th className="py-2.5 pr-4 font-medium text-[#181e25]/55"></th>
                    <th className="px-3 py-2.5 text-center font-semibold text-[#181e25]">Free</th>
                    <th className="px-3 py-2.5 text-center font-semibold text-[#181e25]">Pro</th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row) => (
                    <tr key={row.label} className="border-b border-[#181e25]/[0.06]">
                      <td className="py-2.5 pr-4 text-[#181e25]/75">{row.label}</td>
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
      <div className="mt-14 rounded-2xl border border-[#181e25]/10 bg-[#f6f3ee] p-6 sm:p-8">
        <h3 className="text-lg font-semibold text-[#181e25]">It’s all in your name.</h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {OWNERSHIP_POINTS.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-sm text-[#181e25]/80">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" />
              {p}
            </li>
          ))}
        </ul>
      </div>

      {/* FAQ */}
      <div className="mt-14">
        <h3 className="text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">Pricing questions</h3>
        <div className="mt-4 divide-y divide-[#181e25]/10 border-y border-[#181e25]/10">
          {PRICING_FAQ.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-[#181e25]">
                {f.q}
                <span className="ml-4 text-[#23864f] transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-[#181e25]/70">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
