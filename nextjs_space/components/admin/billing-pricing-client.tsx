'use client';

/**
 * Admin editor for the subscription plan catalog.
 * Admins create, edit, reorder, activate/deactivate and delete plans. Price,
 * name, description and features are all editable here — no code change, no
 * Stripe dashboard setup. Each plan maps to a capability tier (Free / Pro) so
 * every quota and feature gate keeps working when plans change.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  Plus, Trash2, Save, RefreshCw, GripVertical, ArrowUp, ArrowDown, Star, Tag,
  CheckCircle2, AlertTriangle, X, Loader2, Sparkles, Megaphone, Ticket,
} from 'lucide-react';
import {
  type BillingCatalog, type CatalogPlan, type Campaign, type EntitlementTier,
  sanitizeCatalog, validateCatalog, formatCents,
  campaignLabel, campaignOpen, discountedPriceCents, slugify, DEFAULT_CAMPAIGN_TZ,
} from '@/lib/billing-catalog';

const TIERS: { value: EntitlementTier; label: string; hint: string }[] = [
  { value: 'free', label: 'Free tier', hint: 'Base access — no paid features unlocked' },
  { value: 'pro', label: 'Pro tier', hint: 'Unlocks all Pro quotas and features' },
];

const blankPlan = (order: number): CatalogPlan => ({
  id: `plan-${order + 1}`,
  name: 'New plan',
  tagline: '',
  description: '',
  priceCents: 4900,
  memberPriceCents: null,
  interval: 'month',
  entitlementTier: 'pro',
  features: [],
  cta: 'Choose plan',
  note: '',
  badge: null,
  featured: false,
  isFree: false,
  active: true,
  order,
});

function centsToInput(c: number): string {
  return (c / 100).toString();
}
function inputToCents(v: string): number {
  const n = Math.round(Number(v) * 100);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}
function plusDaysStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
const blankCampaign = (n: number): Campaign => ({
  id: `campaign-${n + 1}`,
  name: 'New campaign',
  active: true,
  startsOn: todayStr(),
  endsOn: plusDaysStr(30),
  timeZone: DEFAULT_CAMPAIGN_TZ,
  percentOff: 20,
  amountOffCents: null,
  durationMonths: 3,
  plans: [],
  code: null,
  maxRedemptions: null,
});

export default function BillingPricingClient() {
  const [plans, setPlans] = useState<CatalogPlan[] | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignStats, setCampaignStats] = useState<Record<string, number>>({});
  const [stripeConnected, setStripeConnected] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/billing/catalog');
      if (!res.ok) throw new Error('load failed');
      const data = await res.json();
      const cat: BillingCatalog = data?.catalog ?? { plans: [] };
      setPlans(cat.plans.sort((a, b) => a.order - b.order));
      setCampaigns(cat.campaigns ?? []);
      setCampaignStats(data?.campaignStats ?? {});
      setStripeConnected(!!data?.stripeConfigured);
      setDirty(false);
    } catch {
      toast.error('Could not load plans.');
      setPlans([]);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const errors = useMemo(
    () => (plans ? validateCatalog(sanitizeCatalog({ plans, campaigns })) : []),
    [plans, campaigns],
  );

  const paidPlans = useMemo(() => (plans ?? []).filter((p) => !p.isFree && p.priceCents > 0), [plans]);

  const updateCampaign = (idx: number, patch: Partial<Campaign>) => {
    setCampaigns((prev) => {
      const next = prev.slice();
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
    setDirty(true);
  };
  const addCampaign = () => {
    setCampaigns((prev) => [...prev, blankCampaign(prev.length)]);
    setDirty(true);
  };
  const removeCampaign = (idx: number) => {
    setCampaigns((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
  };

  const update = (idx: number, patch: Partial<CatalogPlan>) => {
    setPlans((prev) => {
      if (!prev) return prev;
      const next = prev.slice();
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
    setDirty(true);
  };

  const move = (idx: number, dir: -1 | 1) => {
    setPlans((prev) => {
      if (!prev) return prev;
      const j = idx + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = prev.slice();
      [next[idx], next[j]] = [next[j], next[idx]];
      return next.map((p, i) => ({ ...p, order: i }));
    });
    setDirty(true);
  };

  const addPlan = () => {
    setPlans((prev) => {
      const list = prev ?? [];
      return [...list, blankPlan(list.length)];
    });
    setDirty(true);
  };

  const removePlan = (idx: number) => {
    setPlans((prev) => (prev ? prev.filter((_, i) => i !== idx).map((p, i) => ({ ...p, order: i })) : prev));
    setDirty(true);
  };

  const save = async () => {
    if (!plans) return;
    const catalog = sanitizeCatalog({ plans, campaigns });
    const errs = validateCatalog(catalog);
    if (errs.length) { toast.error(errs[0]); return; }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/billing/catalog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ catalog }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(data?.error || 'Could not save plans.'); return; }
      setPlans((data.catalog?.plans ?? catalog.plans).sort((a: CatalogPlan, b: CatalogPlan) => a.order - b.order));
      setCampaigns(data.catalog?.campaigns ?? catalog.campaigns ?? []);
      setDirty(false);
      toast.success('Plans saved. Changes are live on your pricing page.');
    } catch {
      toast.error('Could not save plans. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (plans === null) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-[#14362a]"><Tag className="h-6 w-6 text-[#23864f]" /> Plans &amp; Pricing</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#14362a]/65">Create and update the subscription plans shown on your pricing page. Price, name and features are all editable here — changes go live immediately, and existing subscribers keep the price they signed up at.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void load()} className="min-h-[40px]"><RefreshCw className="mr-1.5 h-4 w-4" /> Reload</Button>
          <Button onClick={() => void save()} disabled={saving || !dirty || errors.length > 0} className="min-h-[40px] bg-[#23864f] text-white hover:bg-[#1c6d41]">
            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />} Save changes
          </Button>
        </div>
      </div>

      <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${stripeConnected ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
        {stripeConnected ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        {stripeConnected ? 'Online payments are connected — members can check out instantly.' : 'Online payments are not connected yet. You can still manage plans; checkout will fall back to a team request until Stripe is configured.'}
      </div>

      {errors.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4" /> Fix before saving:</p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}

      <div className="space-y-4">
        {plans.map((p, idx) => (
          <PlanCard
            key={idx}
            plan={p}
            index={idx}
            total={plans.length}
            onChange={(patch) => update(idx, patch)}
            onMove={(dir) => move(idx, dir)}
            onRemove={() => removePlan(idx)}
          />
        ))}
      </div>

      <Button variant="outline" onClick={addPlan} className="min-h-[44px] w-full border-dashed border-[#23864f]/40 text-[#23864f] hover:bg-[#23864f]/5">
        <Plus className="mr-1.5 h-4 w-4" /> Add a plan
      </Button>

      {/* Campaigns */}
      <div className="mt-10 border-t border-[#14362a]/10 pt-8">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#14362a]"><Megaphone className="h-5 w-5 text-[#23864f]" /> Signup campaigns</h2>
        </div>
        <p className="mb-4 max-w-2xl text-sm text-[#14362a]/65">Time-boxed discounts on your paid plans — a percent or fixed amount off for the first few months. Codeless campaigns apply automatically and show on your pricing page; add a code to make an offer private. Members keep their discount for its full duration.</p>

        <div className="space-y-4">
          {campaigns.map((c, idx) => (
            <CampaignCard
              key={idx}
              campaign={c}
              paidPlans={paidPlans}
              redemptions={campaignStats[c.id] ?? 0}
              onChange={(patch) => updateCampaign(idx, patch)}
              onRemove={() => removeCampaign(idx)}
            />
          ))}
          {campaigns.length === 0 && (
            <p className="rounded-xl border border-dashed border-[#14362a]/15 bg-[#f7f8fe] px-4 py-6 text-center text-sm text-[#14362a]/55">No campaigns yet. Add one to run a limited-time offer.</p>
          )}
        </div>

        <Button variant="outline" onClick={addCampaign} className="mt-4 min-h-[44px] w-full border-dashed border-[#23864f]/40 text-[#23864f] hover:bg-[#23864f]/5">
          <Plus className="mr-1.5 h-4 w-4" /> Add a campaign
        </Button>
      </div>
    </div>
  );
}

function CampaignCard({
  campaign: c, paidPlans, redemptions, onChange, onRemove,
}: {
  campaign: Campaign;
  paidPlans: CatalogPlan[];
  redemptions: number;
  onChange: (patch: Partial<Campaign>) => void;
  onRemove: () => void;
}) {
  const kind: 'percent' | 'amount' = c.amountOffCents != null ? 'amount' : 'percent';
  const open = campaignOpen(c);
  const example = paidPlans.find((p) => c.plans.length === 0 || c.plans.includes(p.id));
  const togglePlan = (id: string, on: boolean) => {
    const set = new Set(c.plans);
    if (on) set.add(id); else set.delete(id);
    onChange({ plans: Array.from(set) });
  };
  return (
    <div className="rounded-2xl border border-[#14362a]/10 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-[#14362a]/50">
          <Ticket className="h-4 w-4" />
          <span className="text-xs font-medium uppercase tracking-wide">Campaign</span>
          {c.active
            ? open
              ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">Live now</span>
              : <span className="rounded-full bg-[#14362a]/5 px-2 py-0.5 text-[11px] font-medium text-[#14362a]/60">Scheduled / ended</span>
            : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">Paused</span>}
          {c.code && <span className="rounded-full bg-[#23864f]/10 px-2 py-0.5 text-[11px] font-medium text-[#23864f]">Code: {c.code}</span>}
          <span className="text-[11px] text-[#14362a]/45">{redemptions} redeemed</span>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Campaign name">
          <Input value={c.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Spring launch" />
        </Field>
        <Field label="Campaign id (slug)" hint="Auto-filled from the name; used to track redemptions.">
          <Input value={c.id} onChange={(e) => onChange({ id: slugify(e.target.value) })} placeholder="spring-launch" />
        </Field>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Field label="Discount type">
          <Select value={kind} onValueChange={(v) => onChange(v === 'percent' ? { percentOff: 20, amountOffCents: null } : { percentOff: null, amountOffCents: 2000 })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="percent">Percent off</SelectItem>
              <SelectItem value="amount">Amount off</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        {kind === 'percent' ? (
          <Field label="Percent off" hint="1–100">
            <div className="flex items-center gap-1.5">
              <Input type="number" min={1} max={100} step="1" value={c.percentOff ?? ''} onChange={(e) => onChange({ percentOff: e.target.value === '' ? null : Math.round(Number(e.target.value)), amountOffCents: null })} />
              <span className="text-[#14362a]/50">%</span>
            </div>
          </Field>
        ) : (
          <Field label="Amount off (USD)">
            <div className="flex items-center gap-1.5">
              <span className="text-[#14362a]/50">$</span>
              <Input type="number" min={0} step="1" value={c.amountOffCents == null ? '' : centsToInput(c.amountOffCents)} onChange={(e) => onChange({ amountOffCents: e.target.value === '' ? null : inputToCents(e.target.value), percentOff: null })} />
            </div>
          </Field>
        )}
        <Field label="Duration (months)" hint="How many monthly invoices are discounted.">
          <Input type="number" min={1} max={36} step="1" value={c.durationMonths} onChange={(e) => onChange({ durationMonths: Math.round(Number(e.target.value)) || 1 })} />
        </Field>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Field label="Starts on">
          <Input type="date" value={c.startsOn} onChange={(e) => onChange({ startsOn: e.target.value })} />
        </Field>
        <Field label="Ends on" hint="Last day members can sign up at this price.">
          <Input type="date" value={c.endsOn} onChange={(e) => onChange({ endsOn: e.target.value })} />
        </Field>
        <Field label="Time zone" hint="IANA name, e.g. America/New_York.">
          <Input value={c.timeZone} onChange={(e) => onChange({ timeZone: e.target.value })} placeholder={DEFAULT_CAMPAIGN_TZ} />
        </Field>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Promo code" hint="Optional. Leave blank to apply automatically and show publicly.">
          <Input value={c.code ?? ''} onChange={(e) => onChange({ code: e.target.value ? e.target.value.toUpperCase() : null })} placeholder="No code (public)" />
        </Field>
        <Field label="Max redemptions" hint="Optional cap on how many members can claim it.">
          <Input type="number" min={1} step="1" value={c.maxRedemptions ?? ''} onChange={(e) => onChange({ maxRedemptions: e.target.value === '' ? null : Math.max(1, Math.round(Number(e.target.value))) })} placeholder="Unlimited" />
        </Field>
      </div>

      <Field label="Eligible plans" hint="None selected = every paid plan." className="mt-4">
        <div className="flex flex-wrap gap-2">
          {paidPlans.length === 0 && <span className="text-sm text-[#14362a]/45">Add a paid plan first.</span>}
          {paidPlans.map((p) => {
            const on = c.plans.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => togglePlan(p.id, !on)}
                className={`rounded-full border px-3 py-1 text-sm transition-colors ${on ? 'border-[#23864f] bg-[#23864f]/10 text-[#23864f]' : 'border-[#14362a]/15 text-[#14362a]/60 hover:border-[#23864f]/40'}`}
              >
                {p.name}
              </button>
            );
          })}
        </div>
      </Field>

      <div className="mt-4 flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-2 text-sm text-[#14362a]/80">
          <Switch checked={c.active} onCheckedChange={(v) => onChange({ active: v })} /> Active
        </label>
      </div>

      <p className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-[#14362a]/50">
        <Sparkles className="h-3.5 w-3.5" /> Preview: <strong className="text-[#14362a]/70">{campaignLabel(c)}</strong>
        {example && (
          <span>— {example.name}: <span className="line-through">{formatCents(example.priceCents)}</span> {formatCents(discountedPriceCents(example.priceCents, c))}/mo for the first {c.durationMonths} month{c.durationMonths === 1 ? '' : 's'}</span>
        )}
      </p>
    </div>
  );
}

function PlanCard({
  plan, index, total, onChange, onMove, onRemove,
}: {
  plan: CatalogPlan;
  index: number;
  total: number;
  onChange: (patch: Partial<CatalogPlan>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const featuresText = plan.features.join('\n');
  return (
    <div className="rounded-2xl border border-[#14362a]/10 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[#14362a]/50">
          <GripVertical className="h-4 w-4" />
          <span className="text-xs font-medium uppercase tracking-wide">Plan {index + 1}</span>
          {plan.isFree && <span className="rounded-full bg-[#14362a]/5 px-2 py-0.5 text-[11px] font-medium text-[#14362a]/60">Free</span>}
          {plan.featured && <span className="inline-flex items-center gap-1 rounded-full bg-[#23864f]/10 px-2 py-0.5 text-[11px] font-medium text-[#23864f]"><Star className="h-3 w-3" /> Featured</span>}
          {!plan.active && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">Hidden</span>}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={index === total - 1} onClick={() => onMove(1)}><ArrowDown className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onRemove}><Trash2 className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Plan name">
          <Input value={plan.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="Pro" />
        </Field>
        <Field label="Plan id (slug)" hint="Lowercase letters, numbers, dashes. Used in checkout — avoid changing after launch.">
          <Input value={plan.id} onChange={(e) => onChange({ id: e.target.value.toLowerCase() })} placeholder="pro" />
        </Field>
        <Field label="Tagline" hint="One short line under the name.">
          <Input value={plan.tagline} onChange={(e) => onChange({ tagline: e.target.value })} placeholder="Everything to grow your practice" />
        </Field>
        <Field label="Call-to-action label">
          <Input value={plan.cta} onChange={(e) => onChange({ cta: e.target.value })} placeholder="Choose Pro" />
        </Field>
      </div>

      <Field label="Description" className="mt-4">
        <Textarea value={plan.description} onChange={(e) => onChange({ description: e.target.value })} rows={2} placeholder="A short paragraph describing who this plan is for." />
      </Field>

      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        <Field label="Price (USD)" hint={plan.isFree ? 'Free plan' : undefined}>
          <div className="flex items-center gap-1.5">
            <span className="text-[#14362a]/50">$</span>
            <Input type="number" min={0} step="1" value={centsToInput(plan.priceCents)} onChange={(e) => onChange({ priceCents: inputToCents(e.target.value), isFree: inputToCents(e.target.value) === 0 })} />
          </div>
        </Field>
        <Field label="Member price" hint="Optional lower rate for verified members.">
          <div className="flex items-center gap-1.5">
            <span className="text-[#14362a]/50">$</span>
            <Input type="number" min={0} step="1" value={plan.memberPriceCents == null ? '' : centsToInput(plan.memberPriceCents)} onChange={(e) => onChange({ memberPriceCents: e.target.value === '' ? null : inputToCents(e.target.value) })} placeholder="—" />
          </div>
        </Field>
        <Field label="Billing interval">
          <Select value={plan.interval} onValueChange={(v) => onChange({ interval: v as CatalogPlan['interval'] })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="month">Monthly</SelectItem>
              <SelectItem value="year">Yearly</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Capability tier" hint="Which features this plan unlocks.">
          <Select value={plan.entitlementTier} onValueChange={(v) => onChange({ entitlementTier: v as EntitlementTier })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {TIERS.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <Field label="Features" hint="One per line — shown as the plan's bullet list." className="mt-4">
        <Textarea value={featuresText} onChange={(e) => onChange({ features: e.target.value.split('\n') })} rows={5} placeholder={'Unlimited website edits\nPriority directory placement\nMonthly performance report'} />
      </Field>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Badge" hint="Optional ribbon, e.g. ‘Most popular’.">
          <Input value={plan.badge ?? ''} onChange={(e) => onChange({ badge: e.target.value || null })} placeholder="Most popular" />
        </Field>
        <Field label="Footnote" hint="Small print under the CTA.">
          <Input value={plan.note} onChange={(e) => onChange({ note: e.target.value })} placeholder="Cancel anytime" />
        </Field>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-2 text-sm text-[#14362a]/80">
          <Switch checked={plan.active} onCheckedChange={(v) => onChange({ active: v })} /> Visible on pricing page
        </label>
        <label className="flex items-center gap-2 text-sm text-[#14362a]/80">
          <Switch checked={!!plan.featured} onCheckedChange={(v) => onChange({ featured: v })} /> Highlight as featured
        </label>
        <label className="flex items-center gap-2 text-sm text-[#14362a]/80">
          <Switch checked={!!plan.isFree} onCheckedChange={(v) => onChange({ isFree: v, priceCents: v ? 0 : plan.priceCents })} /> Free plan (no checkout)
        </label>
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-xs text-[#14362a]/50">
        <Sparkles className="h-3.5 w-3.5" /> Preview: <strong className="text-[#14362a]/70">{plan.name}</strong> — {plan.isFree ? 'Free' : `${formatCents(plan.memberPriceCents ?? plan.priceCents)}${plan.interval === 'year' ? '/yr' : '/mo'}`}
      </p>
    </div>
  );
}

function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#14362a]/55">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-[#14362a]/45">{hint}</p>}
    </div>
  );
}
