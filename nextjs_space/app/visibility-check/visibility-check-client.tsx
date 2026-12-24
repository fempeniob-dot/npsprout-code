'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, CircleHelp, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/brand-logo';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { VisibilityCheckItem, VisibilityCheckResult } from '@/app/api/visibility-check/route';

const STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

const STATUS_META = {
  verified: { label: 'Verified', icon: CheckCircle2, cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  not_found: { label: 'Not found', icon: XCircle, cls: 'text-rose-700 bg-rose-50 border-rose-200' },
  unchecked: { label: "Couldn't check", icon: CircleHelp, cls: 'text-slate-600 bg-slate-50 border-slate-200' },
} as const;

function ItemRow({ item }: { item: VisibilityCheckItem }) {
  const m = STATUS_META[item.status];
  const Icon = m.icon;
  const external = item.fix?.href.startsWith('http');
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${m.cls}`}>
            <Icon className="h-3.5 w-3.5" /> {m.label}
          </span>
          <p className="font-semibold text-slate-900">{item.label}</p>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.detail}</p>
      </div>
      {item.fix && (
        external ? (
          <a href={item.fix.href} target="_blank" rel="noopener noreferrer" className="shrink-0 text-sm font-semibold text-[#23864f] hover:underline">
            {item.fix.label} ↗
          </a>
        ) : (
          <Link href={item.fix.href} className="shrink-0 text-sm font-semibold text-[#23864f] hover:underline">
            {item.fix.label} →
          </Link>
        )
      )}
    </li>
  );
}

export function VisibilityCheckClient() {
  const [form, setForm] = useState({ firstName: '', lastName: '', city: '', state: '', zip: '', npi: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VisibilityCheckResult | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const runCheck = async (payload: typeof form) => {
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/visibility-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Something went wrong.');
      setResult(data);
      setTimeout(() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err: any) {
      console.error('Visibility check failed', err);
      setError(err?.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    runCheck(form);
  };

  // Landing-page lead magnet hands us ?firstName=&lastName=&state=&zip=&run=1:
  // prefill the form and run the check immediately so the visitor lands on results.
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const prefill = {
        firstName: q.get('firstName')?.trim() ?? '',
        lastName: q.get('lastName')?.trim() ?? '',
        state: (q.get('state') ?? '').toUpperCase().slice(0, 2),
        zip: (q.get('zip') ?? '').replace(/\D/g, '').slice(0, 5),
        city: q.get('city')?.trim() ?? '',
        npi: '',
      };
      if (!prefill.firstName && !prefill.lastName && !prefill.state && !prefill.zip) return;
      setForm(prefill);
      const complete =
        prefill.firstName && prefill.lastName && prefill.state.length === 2 && prefill.zip.length === 5;
      if (q.get('run') === '1' && complete) runCheck(prefill);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verified = result?.items.filter((i) => i.status === 'verified').length ?? 0;
  const missing = result?.items.filter((i) => i.status === 'not_found').length ?? 0;
  const unchecked = result?.items.filter((i) => i.status === 'unchecked').length ?? 0;

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-[#181e25]">
      <header className="border-b border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex min-h-11 items-center"><BrandLogo animated className="h-7 w-auto" /></Link>
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#23864f]">Free · instant · no email required</p>
        <h1 className="font-display mt-3 text-3xl font-bold leading-tight sm:text-4xl">How findable are you right now?</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
          We check the public records we can actually verify: your NPI registry entry, whether the address on it matches
          where you practice, whether you own a practice website here, and how many referral sources sit in your ZIP area.
          Anything we can&apos;t verify is marked &ldquo;Couldn&apos;t check&rdquo; instead of guessed.
        </p>

        <form onSubmit={submit} className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6">
          <div>
            <Label htmlFor="vc-first">First name</Label>
            <Input id="vc-first" required value={form.firstName} onChange={set('firstName')} autoComplete="given-name" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="vc-last">Last name</Label>
            <Input id="vc-last" required value={form.lastName} onChange={set('lastName')} autoComplete="family-name" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="vc-city">City <span className="text-slate-400">(optional)</span></Label>
            <Input id="vc-city" value={form.city} onChange={set('city')} autoComplete="address-level2" className="mt-1.5" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="vc-state">State</Label>
              <select
                id="vc-state"
                required
                value={form.state}
                onChange={set('state')}
                className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">—</option>
                {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="vc-zip">ZIP</Label>
              <Input id="vc-zip" required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} value={form.zip} onChange={set('zip')} autoComplete="postal-code" className="mt-1.5" />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="vc-npi">NPI <span className="text-slate-400">(optional, makes the match exact)</span></Label>
            <Input id="vc-npi" inputMode="numeric" maxLength={10} value={form.npi} onChange={set('npi')} className="mt-1.5" placeholder="10 digits" />
          </div>
          {error && <p className="text-sm text-rose-700 sm:col-span-2">{error}</p>}
          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">Nothing is stored except an anonymous count of checks by ZIP area.</p>
            <Button type="submit" disabled={loading} className="rounded-full bg-[#23864f] px-6 text-white hover:bg-[#1c6d41]">
              {loading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Checking public records…</>) : 'Run my check'}
            </Button>
          </div>
        </form>

        {result && (
          <section id="results" className="mt-12 scroll-mt-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold">Results for {result.input.name}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {verified} verified · {missing} missing · {unchecked} we couldn&apos;t check. Checked against the NPI registry and NP Sprout only.
                </p>
              </div>
            </div>

            {result.fixes.length > 0 && (
              <div className="mt-6 rounded-2xl border border-[#23864f]/20 bg-[#23864f]/5 p-5">
                <p className="font-semibold text-[#23864f]">Fix these first</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
                  {result.fixes.map((f) => (
                    <li key={f.id}>
                      {f.label}
                      {f.fix && (
                        f.fix.href.startsWith('http')
                          ? <a href={f.fix.href} target="_blank" rel="noopener noreferrer" className="ml-2 font-semibold text-[#23864f] hover:underline">{f.fix.label} ↗</a>
                          : <Link href={f.fix.href} className="ml-2 font-semibold text-[#23864f] hover:underline">{f.fix.label} →</Link>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <ul className="mt-6 space-y-3">
              {result.items.map((item) => <ItemRow key={item.id} item={item} />)}
            </ul>

            <div className="mt-10 flex flex-col gap-3 rounded-2xl bg-[#23864f] p-6 text-white sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-lg font-bold">Turn the missing pieces into things you own.</p>
                <p className="mt-1 text-sm text-white/80">Free account. Practice website live in minutes. Referral outreach drafted today.</p>
              </div>
              <Link href="/?getstarted=1" className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#23864f] hover:bg-slate-100">
                Start free <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
