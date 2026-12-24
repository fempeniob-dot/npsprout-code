'use client';
import { ZipSelect, StateMultiSelect } from '@/components/address-cascade';

import { useCallback, useMemo, useState } from 'react';
import {
  Building, Check, Compass, Copy, Download, FileText, Lightbulb, MapPinned,
  Megaphone, Repeat, Rocket, ShieldCheck, Sparkles, Target, Users, Waves,
} from 'lucide-react';
import type { SmartZipPlan, SmartZipInsight, Tier } from '@/lib/gap-finder/smart-zip';
import { CARD, Eyebrow, PaPill } from './ui';

// ---------------------------------------------------------------- tier + insight styling
const TIER_META: Record<Tier, { label: string; cls: string }> = {
  core: { label: 'Core', cls: 'bg-[#23864f] text-white' },
  expansion: { label: 'Expansion', cls: 'bg-emerald-600 text-white' },
  telehealth: { label: 'Telehealth', cls: 'bg-sky-600 text-white' },
  maintain: { label: 'Maintain', cls: 'bg-gray-400 text-white' },
  deprioritize: { label: 'Deprioritize', cls: 'bg-amber-500 text-white' },
  license_needed: { label: 'License needed', cls: 'bg-rose-500 text-white' },
  out_of_scope: { label: 'Out of scope', cls: 'bg-gray-200 text-gray-700' },
};
const TAG_LABEL: Record<string, string> = {
  referral_hub: 'Referral-rich',
  low_pay: 'Many uninsured',
  crowded: 'Crowded',
  open_market: 'Open market (0 PMHNPs)',
};
const INSIGHT_META: Record<SmartZipInsight['kind'], { icon: typeof Waves; cls: string }> = {
  blue_ocean: { icon: Waves, cls: 'text-[#256abf] bg-[#256abf]/10' },
  referral: { icon: Users, cls: 'text-emerald-700 bg-emerald-100' },
  satellite: { icon: Building, cls: 'text-[#23864f] bg-[#23864f]/10' },
  telehealth: { icon: MapPinned, cls: 'text-sky-700 bg-sky-100' },
  license: { icon: FileText, cls: 'text-amber-700 bg-amber-100' },
  crowded: { icon: Target, cls: 'text-rose-700 bg-rose-100' },
};

const nf = (n: number) => n.toLocaleString('en-US');

// ---------------------------------------------------------------- form state
interface FormState {
  practiceName: string;
  zip: string;
  licensedStates: string;
  offersTelehealth: boolean;
  inPersonRadiusMi: number;
  acceptsInsurance: boolean;
  slidingScale: boolean;
  offersAddiction: boolean;
  monthlyAdBudgetUsd: number;
  maxAdZips: number;
}
const DEFAULT_FORM: FormState = {
  practiceName: '',
  zip: '',
  licensedStates: '',
  offersTelehealth: true,
  inPersonRadiusMi: 30,
  acceptsInsurance: true,
  slidingScale: false,
  offersAddiction: false,
  monthlyAdBudgetUsd: 1500,
  maxAdZips: 40,
};

const INPUT =
  'h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]/40';

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left shadow-sm transition-colors hover:border-gray-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]/40"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-gray-900">{label}</span>
        {hint && <span className="block text-[11px] text-gray-500">{hint}</span>}
      </span>
      <span className={`relative h-5 w-9 flex-shrink-0 rounded-full transition-colors ${checked ? 'bg-[#23864f]' : 'bg-gray-300'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

// ---------------------------------------------------------------- ad-ZIP copy/download
function googleAdsList(zips: { zip: string }[]): string {
  // Google Ads "Locations → Add by bulk" accepts one "ZIP, Country" per line.
  return zips.map((z) => `${z.zip}, United States`).join('\n');
}
function ZipActions({ name, zips }: { name: string; zips: { zip: string }[] }) {
  const [done, setDone] = useState(false);
  const text = useMemo(() => googleAdsList(zips), [zips]);
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      window.setTimeout(() => setDone(false), 1600);
    } catch { /* clipboard blocked — user can still download */ }
  }, [text]);
  const download = useCallback(() => {
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-ad-zips.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [text, name]);
  if (zips.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={copy} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-gray-900 px-3 text-xs font-medium text-white shadow-sm hover:bg-gray-700">
        {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
        {done ? 'Copied' : 'Copy for Google Ads'}
      </button>
      <button type="button" onClick={download} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-medium text-gray-900 shadow-sm ring-1 ring-gray-200 hover:bg-gray-50">
        <Download className="h-3.5 w-3.5" aria-hidden /> Download .txt
      </button>
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-gray-50 px-3 py-2.5 ring-1 ring-gray-200/70">
      <div className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-0.5 text-lg font-bold tabular-nums text-gray-900">{value}</div>
      {sub && <div className="text-[11px] text-gray-500">{sub}</div>}
    </div>
  );
}

function SectionTitle({ icon: Icon, children, note }: { icon: typeof Waves; children: React.ReactNode; note?: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-[#23864f]/10 text-[#23864f]"><Icon className="h-4 w-4" aria-hidden /></span>
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-gray-900">{children}</h3>
        {note && <p className="text-[12.5px] leading-snug text-gray-500">{note}</p>}
      </div>
    </div>
  );
}

function TierBadge({ tier }: { tier: Tier }) {
  const m = TIER_META[tier];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${m.cls}`}>{m.label}</span>;
}

// ---------------------------------------------------------------- the plan view
function PlanView({ plan }: { plan: SmartZipPlan }) {
  const hm = plan.homeMarket;
  return (
    <div className="space-y-6">
      {plan.warnings.length > 0 && (
        <div className="rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900 ring-1 ring-amber-200">
          {plan.warnings.map((w, i) => <p key={i}>{w}</p>)}
        </div>
      )}

      {/* Home market */}
      {hm && (
        <div className={`${CARD} p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionTitle icon={Target} note="Your real, staffed office and the market around it.">Home market · {hm.county}</SectionTitle>
            <PaPill pa={hm.practiceAuthority} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Opportunity" value={`${Math.round(hm.opportunityScore)}/100`} sub={`better than ~${Math.round(hm.opportunityScore)}% of counties`} />
            <Metric label="Referral score" value={`${Math.round(hm.referralScore)}/100`} sub="therapists vs prescribers" />
            <Metric label="Adults in need / prescriber" value={nf(Math.round(hm.distressedPerPrescriber))} sub={`${hm.vsUsAverage}× the U.S. average`} />
            <Metric label="PMHNPs in county" value={nf(hm.pmhnpsInCounty)} sub={hm.therapistsPerPrescriber != null ? `${Math.round(hm.therapistsPerPrescriber)} therapists / prescriber` : undefined} />
          </div>
        </div>
      )}

      {/* Insights */}
      {plan.insights.length > 0 && (
        <div className="space-y-3">
          <SectionTitle icon={Lightbulb} note="Plain-language reads on where your blue ocean is.">What the data says</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {plan.insights.map((ins, i) => {
              const m = INSIGHT_META[ins.kind];
              const Icon = m.icon;
              return (
                <div key={i} className={`${CARD} flex gap-3 p-4`}>
                  <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${m.cls}`}><Icon className="h-4 w-4" aria-hidden /></span>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-gray-900">{ins.headline}</div>
                    <p className="mt-0.5 text-[12.5px] leading-snug text-gray-600">{ins.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ad campaigns */}
      {plan.adCampaigns.some((c) => c.zips.length > 0) && (
        <div className="space-y-3">
          <SectionTitle icon={Megaphone} note="Ready-to-paste ZIP target lists with suggested budget split and bid adjustments.">Ad ZIP targeting</SectionTitle>
          <div className="grid gap-4 lg:grid-cols-2">
            {plan.adCampaigns.filter((c) => c.zips.length > 0).map((c) => (
              <div key={c.name} className={`${CARD} p-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-gray-900">{c.label}</div>
                  <div className="text-sm font-medium text-gray-700">${nf(Math.round(c.monthlyBudgetUsd))}/mo <span className="text-gray-400">· {Math.round(c.budgetShare * 100)}%</span></div>
                </div>
                <div className="mt-1 text-[12px] text-gray-500">{c.zips.length} ZIPs{c.towns.length > 0 ? ` · ${c.towns.slice(0, 4).join(', ')}${c.towns.length > 4 ? '…' : ''}` : ''}</div>
                <div className="mt-3"><ZipActions name={c.name} zips={c.zips} /></div>
                <div className="mt-3 max-h-56 overflow-auto rounded-lg ring-1 ring-gray-100">
                  <table className="w-full text-left text-[12.5px]">
                    <thead className="sticky top-0 bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                      <tr><th className="px-2.5 py-1.5 font-medium">ZIP</th><th className="px-2.5 py-1.5 font-medium">Town</th><th className="px-2.5 py-1.5 font-medium">Tier</th><th className="px-2.5 py-1.5 text-right font-medium">Bid</th></tr>
                    </thead>
                    <tbody>
                      {c.zips.map((z) => (
                        <tr key={z.zip} className="border-t border-gray-100">
                          <td className="px-2.5 py-1.5 font-medium tabular-nums text-gray-900">{z.zip}</td>
                          <td className="px-2.5 py-1.5 text-gray-600">{z.city}, {z.state}</td>
                          <td className="px-2.5 py-1.5"><TierBadge tier={z.tier} /></td>
                          <td className={`px-2.5 py-1.5 text-right tabular-nums font-medium ${z.bidAdjustmentPct > 0 ? 'text-emerald-700' : z.bidAdjustmentPct < 0 ? 'text-rose-600' : 'text-gray-400'}`}>{z.bidAdjustmentPct > 0 ? `+${z.bidAdjustmentPct}%` : z.bidAdjustmentPct < 0 ? `${z.bidAdjustmentPct}%` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rotation guidance */}
      <div className={`${CARD} p-5`}>
        <SectionTitle icon={Repeat} note="Each month, keep ad ZIPs that book patients and rotate out the ones that don't — this rotates ad targets only, never your office address.">Monthly test &amp; rotate</SectionTitle>
        <div className="mt-4 overflow-hidden rounded-xl ring-1 ring-gray-100">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
              <tr><th className="px-3 py-2 font-medium">If a ZIP is…</th><th className="px-3 py-2 font-medium">Do this</th></tr>
            </thead>
            <tbody>
              {plan.rotationGuidance.map((r, i) => (
                <tr key={i} className="border-t border-gray-100">
                  <td className="px-3 py-2 text-gray-700">{r.situation}</td>
                  <td className="px-3 py-2 font-medium text-gray-900">{r.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {plan.rotationBench.length > 0 && (
          <div className="mt-4">
            <Eyebrow>Bench · {plan.rotationBench.length} ZIPs on deck</Eyebrow>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-gray-600">{plan.rotationBench.slice(0, 40).join(', ')}{plan.rotationBench.length > 40 ? '…' : ''}</p>
          </div>
        )}
      </div>

      {/* Referral hubs */}
      {plan.referralHubs.length > 0 && (
        <div className={`${CARD} p-5`}>
          <SectionTitle icon={Users} note="Many therapists, few prescribers nearby — therapist outreach here is usually the fastest route to new patients.">Referral-rich ZIPs</SectionTitle>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {plan.referralHubs.map((h) => (
              <div key={h.zip} className="rounded-xl bg-gray-50 px-3 py-2.5 ring-1 ring-gray-200/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">{h.city}</span>
                  <span className="text-[11px] font-medium text-gray-500">{Number.isFinite(h.distanceMi) ? `${h.distanceMi} mi` : 'in state'}</span>
                </div>
                <div className="text-[12px] text-gray-500">{h.zip} · {h.county}</div>
                <div className="mt-1 text-[12px] text-gray-600">Referral score {Math.round(h.referral)} · {nf(h.countyPmhnp)} PMHNPs in county</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Satellite candidates */}
      {plan.satelliteCandidates.length > 0 && (
        <div className={`${CARD} p-5`}>
          <SectionTitle icon={Building} note="High-need counties 20–75 mi away where a real part-time office could unlock a market. Human approval required — never list an address you don't actually staff.">Satellite-office candidates</SectionTitle>
          <div className="mt-4 space-y-2.5">
            {plan.satelliteCandidates.map((s) => (
              <div key={s.fips} className="rounded-xl bg-gray-50 p-3 ring-1 ring-gray-200/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">{s.county}</span>
                  <span className="text-[12px] font-medium text-gray-600">{s.nearestDistanceMi} mi · opp {s.avgOpportunity} · {nf(s.countyPmhnps)} PMHNPs</span>
                </div>
                <div className="mt-1 text-[12px] text-gray-600">{nf(s.distressedAdults)} adults in need · {nf(Math.round(s.distressedPerPrescriber))} per prescriber</div>
                {s.towns.length > 0 && <div className="mt-1 text-[12px] text-gray-500">Towns: {s.towns.join(', ')}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Landing page targets */}
      {plan.landingPageTargets.length > 0 && (
        <div className={`${CARD} p-5`}>
          <SectionTitle icon={FileText} note="Towns worth a dedicated landing page with real local info (drive time, insurance, telehealth option).">Landing-page targets</SectionTitle>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {plan.landingPageTargets.map((t) => (
              <div key={t.town} className="flex items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2.5 ring-1 ring-gray-200/70">
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900">{t.town}</div>
                  <div className="text-[12px] text-gray-500">{t.county} · {t.zips.length} ZIP{t.zips.length === 1 ? '' : 's'} · {Number.isFinite(t.distanceMi) ? `${t.distanceMi} mi` : 'telehealth'}</div>
                </div>
                <div className="flex flex-col items-end gap-1"><TierBadge tier={t.tier} /><span className="text-[11px] font-medium text-gray-500">opp {Math.round(t.opportunity)}</span></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* License expansion */}
      {plan.licenseExpansion.length > 0 && (
        <div className={`${CARD} p-5`}>
          <SectionTitle icon={Rocket} note="Nearby states with high-opportunity ZIPs you can't target yet. Licensing there opens new blue ocean.">License-expansion opportunities</SectionTitle>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {plan.licenseExpansion.map((l) => (
              <div key={l.state} className="rounded-xl bg-gray-50 px-3 py-2.5 ring-1 ring-gray-200/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">{l.state}</span>
                  <PaPill pa={l.practiceAuthority} />
                </div>
                <div className="mt-1 text-[12px] text-gray-600">{nf(l.highOpportunityZips)} high-opportunity ZIPs · nearest {Number.isFinite(l.nearestMi) ? `${l.nearestMi} mi` : 'out of range'}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tiers + playbook */}
      <div className={`${CARD} p-5`}>
        <SectionTitle icon={Compass} note="Every reachable ZIP sorted into a growth tier, each with its own playbook.">Tiers &amp; playbook</SectionTitle>
        <div className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(plan.tierCounts) as Tier[]).filter((t) => plan.tierCounts[t] > 0).map((t) => (
            <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-gray-50 px-3 py-1 text-[12.5px] ring-1 ring-gray-200"><TierBadge tier={t} /><span className="font-semibold tabular-nums text-gray-900">{nf(plan.tierCounts[t])}</span></span>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {Object.entries(plan.playbook).map(([t, pb]) => (
            <div key={t} className="rounded-xl bg-gray-50 p-3.5 ring-1 ring-gray-200/70">
              <div className="flex items-center gap-2"><TierBadge tier={t as Tier} /></div>
              <p className="mt-2 text-[12.5px] font-medium text-gray-800">{pb.goal}</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[12px] text-gray-600">
                {pb.actions.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Compliance + data */}
      <div className={`${CARD} p-5`}>
        <SectionTitle icon={ShieldCheck} note="Guardrails and data provenance.">Compliance &amp; data</SectionTitle>
        <ul className="mt-3 list-disc space-y-1.5 pl-4 text-[12.5px] text-gray-700">
          {plan.complianceNotes.map((n, i) => <li key={i}>{n}</li>)}
        </ul>
        <div className="mt-4 border-t border-gray-100 pt-3 text-[12px] text-gray-500">
          <p><span className="font-medium text-gray-700">Data level:</span> county (ZIPs inherit their county&apos;s score). <span className="font-medium text-gray-700">Provider data:</span> {plan.data.providerData}. <span className="font-medium text-gray-700">Need data:</span> {plan.data.needData}.</p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
            {plan.data.caveats.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the panel (form + plan)
export function SmartZipPanel() {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [plan, setPlan] = useState<SmartZipPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [prefilling, setPrefilling] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const set = useCallback(<K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v })), []);

  const prefill = useCallback(async () => {
    setPrefilling(true);
    setErr(null);
    try {
      const res = await fetch('/api/practice-assets');
      if (!res.ok) throw new Error('Could not load your practice profile.');
      const a = await res.json();
      const modes: string[] = Array.isArray(a.deliveryModes) ? a.deliveryModes.map((m: string) => String(m).toLowerCase()) : [];
      const tele = modes.some((m) => m.includes('tele') || m.includes('virtual') || m.includes('online'));
      setForm((f) => ({
        ...f,
        practiceName: a.practiceName || f.practiceName,
        zip: a.zipCode || f.zip,
        licensedStates: a.licensedStates || f.licensedStates,
        offersTelehealth: modes.length ? tele : f.offersTelehealth,
        acceptsInsurance: typeof a.insurances === 'string' && a.insurances.trim().length > 0 ? true : f.acceptsInsurance,
      }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load your practice profile.');
    } finally {
      setPrefilling(false);
    }
  }, []);

  const generate = useCallback(async () => {
    const states = form.licensedStates.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    if (states.length === 0) { setErr('Add at least one licensed state (e.g. "AL, GA").'); return; }
    setLoading(true);
    setErr(null);
    const payload = {
      practiceName: form.practiceName,
      zip: form.zip.trim(),
      licensedStates: states,
      offersTelehealth: form.offersTelehealth,
      inPersonRadiusMi: form.inPersonRadiusMi,
      acceptsInsurance: form.acceptsInsurance,
      slidingScale: form.slidingScale,
      offersAddiction: form.offersAddiction,
      monthlyAdBudgetUsd: form.monthlyAdBudgetUsd,
      maxAdZips: form.maxAdZips,
    };
    try {
      let data: SmartZipPlan | null = null;
      for (let i = 0; i < 3; i++) {
        const res = await fetch('/api/admin/gap-finder/smart-zip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.status >= 500 && i < 2) { await new Promise((r) => setTimeout(r, 800 * (i + 1))); continue; }
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || `Could not build the plan (${res.status}).`);
        data = json as SmartZipPlan;
        break;
      }
      setPlan(data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not build the plan.');
    } finally {
      setLoading(false);
    }
  }, [form]);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#256abf]/10 text-[#256abf]"><Waves className="h-5 w-5" aria-hidden /></span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-gray-900">Smart ZIP plan</h2>
          <p className="mt-0.5 max-w-3xl text-[13px] leading-relaxed text-gray-600">
            Turn one practice profile into a ZIP-level blue-ocean growth plan: which ZIPs to advertise to, how to split budget and bids,
            where therapists send referrals, which nearby markets justify a satellite office or a new license, and how to rotate ad ZIPs
            each month. ZIPs drive ad targeting, content and outreach only &mdash; never a business address.
          </p>
        </div>
      </div>

      {/* Input form */}
      <div className={`${CARD} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Eyebrow>Practice profile</Eyebrow>
          <button type="button" onClick={prefill} disabled={prefilling} className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-white px-2.5 text-[12px] font-medium text-[#23864f] shadow-sm ring-1 ring-[#23864f]/30 hover:bg-[#23864f]/5 disabled:opacity-60">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> {prefilling ? 'Loading…' : 'Prefill from my profile'}
          </button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-gray-700">Practice name</span>
            <input className={INPUT} value={form.practiceName} onChange={(e) => set('practiceName', e.target.value)} placeholder="Your practice" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-gray-700">Primary office ZIP</span>
            <ZipSelect value={form.zip} onChange={v => set("zip", v)} placeholder="Office ZIP (optional)" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-gray-700">Licensed states</span>
            <StateMultiSelect value={form.licensedStates} onChange={v => set("licensedStates", v)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-gray-700">In-person radius (mi)</span>
            <input className={INPUT} type="number" min={5} max={150} value={form.inPersonRadiusMi} onChange={(e) => set('inPersonRadiusMi', Number(e.target.value) || 30)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-gray-700">Monthly ad budget ($)</span>
            <input className={INPUT} type="number" min={100} step={100} value={form.monthlyAdBudgetUsd} onChange={(e) => set('monthlyAdBudgetUsd', Number(e.target.value) || 1500)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-gray-700">Max ad ZIPs</span>
            <input className={INPUT} type="number" min={5} max={200} value={form.maxAdZips} onChange={(e) => set('maxAdZips', Number(e.target.value) || 40)} />
          </label>
        </div>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <Toggle label="Offers telehealth" checked={form.offersTelehealth} onChange={(v) => set('offersTelehealth', v)} />
          <Toggle label="Accepts insurance" checked={form.acceptsInsurance} onChange={(v) => set('acceptsInsurance', v)} />
          <Toggle label="Sliding scale" checked={form.slidingScale} onChange={(v) => set('slidingScale', v)} />
          <Toggle label="Addiction treatment" hint="needs LegitScript to advertise" checked={form.offersAddiction} onChange={(v) => set('offersAddiction', v)} />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={generate} disabled={loading} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#23864f] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1c6d41] disabled:opacity-60">
            <Rocket className="h-4 w-4" aria-hidden /> {loading ? 'Building plan…' : plan ? 'Rebuild plan' : 'Generate plan'}
          </button>
          {err && <span className="text-[13px] font-medium text-rose-600">{err}</span>}
        </div>
      </div>

      {loading && !plan && (
        <div className="space-y-4" aria-busy="true">
          <div className="h-28 animate-pulse rounded-2xl bg-gray-100" />
          <div className="grid gap-3 sm:grid-cols-2"><div className="h-24 animate-pulse rounded-2xl bg-gray-100" /><div className="h-24 animate-pulse rounded-2xl bg-gray-100" /></div>
        </div>
      )}

      {plan && <PlanView plan={plan} />}

      {/* Search Console note (deferred) */}
      <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50/60 p-4">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-gray-200 text-gray-600"><Target className="h-4 w-4" aria-hidden /></span>
          <div className="min-w-0 text-[12.5px] leading-relaxed text-gray-600">
            <span className="font-semibold text-gray-800">Coming next: Search Console queries.</span> Connecting Google Search Console would layer the real search terms
            people use in each target ZIP on top of this plan &mdash; so ad copy and landing pages match actual demand. It needs a one-time sign-in to the
            Search Console property for this site; ask to turn it on and it can be wired in.
          </div>
        </div>
      </div>
    </div>
  );
}
