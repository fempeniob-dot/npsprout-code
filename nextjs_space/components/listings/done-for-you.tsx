'use client';
import { AddressCascade, StateMultiSelect, replacePrimaryLocation } from '@/components/address-cascade';
import { SavedInsuranceAnswer } from '@/components/insurance-choices';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { refreshJourney } from '@/hooks/use-feature-access';
import { Check, ChevronRight, Loader2, Lock, Pencil, ShieldCheck, Sparkles, UserCheck, AlertTriangle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { PLAN_LABELS, type Plan } from '@/lib/listings/registry';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface IntakeDefaults {
  practiceName: string; npi?: string | null; phone: string; website: string; bookingLink?: string | null;
  states: string[]; city?: string | null; specialties: string[]; insurancePanels: string[]; feeModels?: string[];
  yearsExperience?: number | null; bio?: string | null; tagline?: string | null; intakeNote?: string | null;
  displayName: string; credential: string;
}

interface TrackerPub { slug: string; name: string; status: string; canSelfServe: boolean; canRequestAssist: boolean; minPlan: Plan; assistNotes: string | null; lane: string; estMinutes: number }

const STATUS_LABEL: Record<string, { label: string; tone: string }> = {
  not_started: { label: 'Queued', tone: 'bg-[#f6f3ee] text-[#181e25]/70' },
  in_progress: { label: 'In progress', tone: 'bg-[#23864f]/8 text-[#23864f]' },
  assist_requested: { label: 'In our queue', tone: 'bg-[#23864f]/8 text-[#23864f]' },
  assist_in_progress: { label: 'Being set up', tone: 'bg-[#23864f]/12 text-[#23864f]' },
  submitted: { label: 'Submitted — awaiting directory', tone: 'bg-amber-50 text-amber-800' },
  needs_np_action: { label: 'Needs you', tone: 'bg-amber-50 text-amber-800' },
  live: { label: 'Live', tone: 'bg-[#23864f] text-white' },
  paused: { label: 'Paused', tone: 'bg-[#f6f3ee] text-[#181e25]/60' },
};

function fmtDate(d?: string | null) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="text-xs font-medium text-[#181e25]/80">{label}</span>
      {hint && <span className="ml-1.5 text-[11px] text-[#181e25]/45">{hint}</span>}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

// ---------------------------------------------------------------------------
// One-form intake
// ---------------------------------------------------------------------------
export function IntakeForm({ defaults, plan, includedCount, totalCount, onDone, editing }: {
  defaults: IntakeDefaults; plan: Plan; includedCount: number; totalCount: number; onDone: () => Promise<void> | void; editing?: boolean;
}) {
  const [f, setF] = useState({
    practiceName: defaults.practiceName || '',
    npi: defaults.npi || '',
    phone: defaults.phone || '',
    website: defaults.website || '',
    bookingLink: defaults.bookingLink || '',
    states: (defaults.states || []).join(', '),
    city: defaults.city || '',
    specialties: (defaults.specialties || []).join(', '),
    feeModels: (defaults.feeModels || []).join(', '),
    yearsExperience: defaults.yearsExperience == null ? '' : String(defaults.yearsExperience),
    bio: defaults.bio || '',
    tagline: defaults.tagline || '',
    note: defaults.intakeNote || '',
    consent: !!editing,
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await fetch('/api/listings/intake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Could not save your details');
      toast.success(editing
        ? 'Details updated — we’ll carry the changes across your listings.'
        : `You’re all set. ${j.enrolled} director${j.enrolled === 1 ? 'y is' : 'ies are'} now in our queue.`);
      await onDone();
      void refreshJourney(0, 'listing'); // setup ladder: listing request completes stage 3
    } catch (err: any) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="rounded-3xl border border-[#181e25]/10 bg-white p-5 sm:p-8">
      {!editing && (
        <div className="mb-6">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#23864f]"><UserCheck className="h-3.5 w-3.5" /> One form. That’s it.</div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#181e25] sm:text-3xl">Tell us about your practice once — we’ll get you listed.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#181e25]/65">
            Takes about five minutes. We write every directory bio from what you enter, then our team creates and verifies each listing in your name.
            On your {PLAN_LABELS[plan]} plan that’s <strong className="text-[#181e25]">{includedCount} of {totalCount}</strong> directories
            {includedCount < totalCount ? ' — the rest unlock on a higher plan.' : '.'}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Practice or provider name" hint="as it should appear" className="sm:col-span-2">
          <Input value={f.practiceName} onChange={set('practiceName')} placeholder={`${defaults.displayName}, ${defaults.credential}`} required />
        </Field>
        <Field label="Phone" hint="required by every directory"><Input value={f.phone} onChange={set('phone')} placeholder="(555) 555-0123" required inputMode="tel" /></Field>
        <Field label="NPI" hint="10 digits, optional but speeds up claims"><Input value={f.npi} onChange={set('npi')} placeholder="1234567890" inputMode="numeric" /></Field>
        <Field label="Website"><Input value={f.website} onChange={set('website')} placeholder="yourpractice.com" /></Field>
        <Field label="Booking link" hint="where patients schedule"><Input value={f.bookingLink} onChange={set('bookingLink')} placeholder="https://…" /></Field>
        <Field label="Licensed states"><StateMultiSelect value={f.states} onChange={states => setF(prev => ({ ...prev, states }))} /></Field>
        <div className="sm:col-span-2"><AddressCascade fields={["state", "city"]} value={{ state: f.states.split(",")[0]?.trim(), city: f.city }} onChange={p => setF(prev => ({ ...prev, states: p.state !== undefined ? replacePrimaryLocation(prev.states, p.state) : prev.states, city: p.city ?? prev.city }))} /></div>
        <Field label="Specialties" hint="comma separated" className="sm:col-span-2"><Input value={f.specialties} onChange={set('specialties')} placeholder="Anxiety, ADHD, Depression, Medication management" required /></Field>
        <div className="sm:col-span-2"><p className="text-xs font-medium mb-1.5">Saved insurance & payment options</p><SavedInsuranceAnswer /></div>
        <Field label="Fees" hint="e.g. Private pay, Sliding scale"><Input value={f.feeModels} onChange={set('feeModels')} placeholder="Private pay, Insurance" /></Field>
        <Field label="Years in practice"><Input value={f.yearsExperience} onChange={set('yearsExperience')} placeholder="8" inputMode="numeric" /></Field>
        <Field label="One-line headline" hint="optional — we’ll write one if blank"><Input value={f.tagline} onChange={set('tagline')} placeholder="Telehealth psychiatry for adults with anxiety and ADHD" /></Field>
        <Field label="About your practice" hint="a few sentences in your own words — who you help and how" className="sm:col-span-2">
          <Textarea value={f.bio} onChange={set('bio')} rows={5} required placeholder="I’m a board-certified psychiatric nurse practitioner offering telehealth care for adults across Texas…" />
        </Field>
        <Field label="Anything our team should know?" hint="optional" className="sm:col-span-2">
          <Textarea value={f.note} onChange={set('note')} rows={2} placeholder="Existing logins, a directory you already have, preferred contact hours…" />
        </Field>
      </div>

      <label className="mt-5 flex items-start gap-3 rounded-2xl bg-[#f6f3ee] p-4 text-sm text-[#181e25]/80">
        <input type="checkbox" checked={f.consent} onChange={(e) => setF((s) => ({ ...s, consent: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[#23864f]" />
        <span>I authorize NP Sprout to create, verify and manage directory listings for my practice using these details. Every account is created in my name and stays mine.</span>
      </label>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving} className="gap-2 bg-[#23864f] text-white hover:bg-[#063a5a]">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {saving ? 'Saving…' : editing ? 'Save changes' : 'Get me listed'}
        </Button>
        {!editing && <span className="text-xs text-[#181e25]/55">No directory fees are charged by us; a few directories bill you directly and we’ll say which before touching them.</span>}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// “We’re handling it” tracker
// ---------------------------------------------------------------------------
export function HandledTracker({ pubs, plan, intakeAt, hasPack, onOpen, onEdit }: {
  pubs: TrackerPub[]; plan: Plan; intakeAt: string | null; hasPack: boolean; onOpen: (slug: string) => void; onEdit: () => void;
}) {
  const included = pubs.filter((p) => p.canSelfServe || p.canRequestAssist);
  const locked = pubs.filter((p) => !(p.canSelfServe || p.canRequestAssist));
  const live = included.filter((p) => p.status === 'live');
  const needsYou = included.filter((p) => p.status === 'needs_np_action');
  const working = included.filter((p) => ['assist_requested', 'assist_in_progress', 'submitted', 'in_progress'].includes(p.status));
  const pct = included.length ? Math.round((live.length / included.length) * 100) : 0;
  const nextPlan: Plan | null = plan === 'free' ? 'starter' : plan === 'starter' ? 'pro' : null;

  return (
    <section className="space-y-4">
      <div className="rounded-3xl border border-[#181e25]/10 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#23864f]"><ShieldCheck className="h-3.5 w-3.5" /> We’re handling it</div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#181e25]">
              {live.length === included.length && included.length > 0 ? 'You’re listed everywhere your plan covers.' : 'Your listings are being set up.'}
            </h2>
            <p className="mt-1 max-w-xl text-sm text-[#181e25]/65">
              Details submitted {fmtDate(intakeAt)}. Our team creates and verifies each directory in your name; anything we need from you shows up here first.
            </p>
          </div>
          <Button variant="outline" onClick={onEdit} className="gap-2 border-[#181e25]/15"><Pencil className="h-4 w-4" /> Update my details</Button>
        </div>

        <div className="mt-6 flex items-end gap-4">
          <div className="text-4xl font-semibold tracking-tight text-[#23864f]">{live.length}<span className="text-xl text-[#181e25]/40"> / {included.length}</span></div>
          <div className="pb-1 text-sm text-[#181e25]/65">directories live</div>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#f6f3ee]"><div className="h-full rounded-full bg-[#23864f] transition-all" style={{ width: `${pct}%` }} /></div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Mini label="Being set up" value={working.length} sub="In our queue or in progress" />
          <Mini label="Needs you" value={needsYou.length} sub={needsYou.length ? 'A quick step only you can do' : 'Nothing right now'} tone={needsYou.length ? 'amber' : undefined} />
          <Mini label="Your copy" value={hasPack ? 'Written' : 'Writing…'} sub="One profile, sized for every directory" />
        </div>

        {needsYou.length > 0 && (
          <div className="mt-5 space-y-2">
            {needsYou.map((p) => (
              <button key={p.slug} onClick={() => onOpen(p.slug)} className="flex w-full items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left transition hover:bg-amber-100/70">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-amber-900">{p.name} needs something from you</div>
                  <div className="mt-0.5 line-clamp-2 text-sm text-amber-800/90">{p.assistNotes || 'Open to see what we need.'}</div>
                </div>
                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              </button>
            ))}
          </div>
        )}

        <ul className="mt-6 divide-y divide-[#181e25]/8 rounded-2xl border border-[#181e25]/8">
          {included.map((p) => {
            const s = STATUS_LABEL[p.status] || STATUS_LABEL.not_started;
            return (
              <li key={p.slug}>
                <button onClick={() => onOpen(p.slug)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm transition hover:bg-[#fcfcfc]">
                  <span className="flex items-center gap-2.5 text-[#181e25]">
                    <span className={cn('flex h-5 w-5 items-center justify-center rounded-full', p.status === 'live' ? 'bg-[#23864f] text-white' : 'bg-[#181e25]/8 text-[#181e25]/40')}>
                      {p.status === 'live' ? <Check className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                    </span>
                    {p.name}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-medium', s.tone)}>{s.label}</span>
                    <ChevronRight className="h-4 w-4 text-[#181e25]/35" />
                  </span>
                </button>
              </li>
            );
          })}
          {locked.length > 0 && nextPlan && (
            <li className="flex flex-wrap items-center justify-between gap-3 bg-[#f6f3ee]/60 px-4 py-3 text-sm">
              <span className="flex items-center gap-2 text-[#181e25]/70"><Lock className="h-3.5 w-3.5" /> {locked.length} more director{locked.length === 1 ? 'y' : 'ies'} — {locked.map((p) => p.name).join(', ')}</span>
              <Link href="/settings?tab=subscription" className="inline-flex items-center gap-1 font-medium text-[#23864f] underline-offset-2 hover:underline">
                Included on {PLAN_LABELS[locked.every((p) => p.minPlan === 'starter') ? 'starter' : 'pro']} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </li>
          )}
        </ul>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Step n={1} title="We write your copy" done={hasPack} body="Bios, headline and specialties drafted from your form and trimmed to each directory’s limits. Edit any time from the workbench." />
        <Step n={2} title="We claim and verify" done={live.length > 0} body="Each directory is created in your name. Free directories are the fastest; Google’s telehealth video verification is the slowest and can take a few weeks." />
        <Step n={3} title="You watch patients arrive" done={false} body="Every listing carries a tracked booking link, so the dashboard shows which directory actually sends patients." />
      </div>
    </section>
  );
}

function Mini({ label, value, sub, tone }: { label: string; value: string | number; sub: string; tone?: 'amber' }) {
  return (
    <div className={cn('rounded-2xl p-4', tone === 'amber' ? 'bg-amber-50' : 'bg-[#f6f3ee]')}>
      <div className={cn('text-[11px] uppercase tracking-[0.14em]', tone === 'amber' ? 'text-amber-800' : 'text-[#181e25]/55')}>{label}</div>
      <div className={cn('mt-1 text-xl font-semibold tracking-tight', tone === 'amber' ? 'text-amber-900' : 'text-[#181e25]')}>{value}</div>
      <div className={cn('mt-0.5 text-xs', tone === 'amber' ? 'text-amber-800/80' : 'text-[#181e25]/55')}>{sub}</div>
    </div>
  );
}

function Step({ n, title, body, done }: { n: number; title: string; body: string; done: boolean }) {
  return (
    <div className="rounded-2xl border border-[#181e25]/10 bg-white p-4">
      <div className="flex items-center gap-2">
        <span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold', done ? 'bg-[#23864f] text-white' : 'bg-[#f6f3ee] text-[#181e25]/70')}>{done ? <Check className="h-3.5 w-3.5" /> : n}</span>
        <span className="text-sm font-semibold text-[#181e25]">{title}</span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[#181e25]/65">{body}</p>
    </div>
  );
}
