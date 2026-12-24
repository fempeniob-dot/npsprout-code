'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight, CheckCircle2, ChevronDown, Search, Link2, ShieldCheck, ClipboardCheck, Sparkles, Lock, XCircle, MapPin, Video, Map, EyeOff, Ban,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { ListingsTrackerMock } from '@/components/landing-v2/listings-tracker-mock';
import { PUBLISHERS, PLAN_RANK } from '@/lib/listings/registry';
import { US_STATES } from '@/lib/listings/audit';

function FadeIn({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const CREDENTIALS = ['PMHNP-BC', 'PMHNP', 'DNP, PMHNP-BC', 'FNP-BC', 'APRN', 'NP', 'Other'];

const STEPS = [
  {
    icon: Search,
    title: 'Tell us about your practice once',
    desc: 'One five-minute form: your name, credential, states, specialties, insurance, fees and a short bio. That is the last form you fill out — and a free audit shows where Google already lists you.',
  },
  {
    icon: Sparkles,
    title: 'We write, claim and publish',
    desc: 'Our system turns your form into size-perfect copy for every directory in your plan and works through the claims. Where a directory needs a human — Google’s telehealth video verification, license checks — our team steps in. Every account is created in your name.',
  },
  {
    icon: Link2,
    title: 'Watch which directory sends patients',
    desc: 'Every listing carries a tracked booking link. Your dashboard shows what is live, what we are still working on, and which directory actually brings patients — so you know what is worth paying for.',
  },
];

const FORM_FIELDS = ['Name & credential', 'NPI', 'Practice name', 'Phone', 'Website', 'City & states licensed', 'Specialties', 'Insurance / fee model', 'Years in practice', 'One-line tagline', 'Short bio', 'Headshot', 'A note for our team'];

const TELEHEALTH = [
  {
    icon: Video,
    title: 'Google video verification, handled',
    desc: 'Google makes practices without a public address verify by video — home-office tour, documents and all. It is the step most telehealth NPs abandon. On Pro we set up the service-area profile with a hidden address and complete the verification with you.',
  },
  {
    icon: Map,
    title: 'Every state you hold a license in',
    desc: 'Licensed in three states? Each directory handles that differently — service areas on Google, state filters on Psychology Today, separate location fields elsewhere. We map your states to each one so patients in every state can find you.',
  },
  {
    icon: EyeOff,
    title: 'Consistent, private, prescriber-appropriate',
    desc: 'Hidden home address everywhere, the same phone and booking link on every listing, credentials formatted the way your board expects, and copy written for a prescriber rather than a talk-therapy practice.',
  },
];

const WONT_DO = [
  { t: 'No padded directory counts', d: 'We list where psychiatric patients search. We will not inflate a number with general local sites that never send a patient.' },
  { t: 'No markup on directory fees', d: 'Psychology Today, Zocdoc and GoodTherapy bill you directly at their own price. We earn nothing on it.' },
  { t: 'No invented results', d: 'You will not see a made-up "average increase" here. Your audit and your tracker show your own numbers, and only those.' },
  { t: 'No logins we keep', d: 'Every account is created in your name with your email. Where we need access to help, you grant it and can revoke it.' },
];

const COMPARISON = [
  { label: 'Who writes your profile copy', them: 'Their team, generic to psychiatry, edited a few times a year', us: 'Generated from your own profile in your voice; edit any time, unlimited updates' },
  { label: 'Who owns the accounts', them: 'Often managed through the vendor’s account — cancel and the listings can go with them', us: 'Every account is created in your name. Leave any time and keep everything' },
  { label: 'Update limits', them: 'Typically 1–3 updates per month depending on plan', us: 'None. Change your hours, insurance or bio whenever you like' },
  { label: 'Attribution', them: 'You rarely learn which directory sent a patient', us: 'Tracked booking links per directory, shown on your dashboard' },
  { label: 'Google verification for telehealth', them: 'Usually left to you', us: 'Done for you on Pro, including the video-verification step telehealth practices get stuck on' },
  { label: 'Directory count', them: '“40+” is common — much of it general local sites and syndicated copies of one claim', us: `${PUBLISHERS.length} directories chosen for psychiatric patients; we add one only when it sends real patients` },
  { label: 'What else is included', them: 'Listings only; website, social and ads are paid add-ons', us: 'Your practice website, referral tools and the Academy are part of the same plan' },
];

const FAQS = [
  {
    q: 'Is the free audit really free?',
    a: 'Yes. It runs a handful of Google searches for your name, credential and state and reports what Google shows today. No account is needed, and we don’t contact any directory on your behalf.',
  },
  {
    q: 'Why is Google Business Profile only on Pro?',
    a: 'Google requires telehealth practices without a storefront to verify by video, and hidden-address setups get rejected often. It is the single most valuable listing and the hardest to get right, so our team completes the verification for you rather than hand you a checklist.',
  },
  {
    q: 'Do you charge for Psychology Today?',
    a: 'No. Psychology Today charges its own monthly membership directly to you. We write your profile copy and set the listing up for you from your one form — but the membership, the login and the bill are yours.',
  },
  {
    q: 'What happens if I cancel?',
    a: 'Nothing changes on the directories. Every profile was created under your own login, so your listings stay live. You only lose the updates service, status tracker and tracked-link reporting.',
  },
  {
    q: 'What will I actually have to do?',
    a: 'Fill in the form once and grant access if a directory needs it. After that, only the items marked "Needs you" on your tracker — typically a text code Google sends to your phone or an identity check a directory insists on doing with you. We tell you exactly what to do in one line.',
  },
  {
    q: 'How long does it take?',
    a: 'It depends on the directory, not on us. Some publish within a day of the claim; Google’s telehealth video verification and a few license-check directories take longer and are on their own schedule. Your tracker shows where each one stands, and we chase them so you do not have to.',
  },
  {
    q: 'Which directories are included?',
    a: `${PUBLISHERS.length} today, chosen for where psychiatric patients actually search: ${PUBLISHERS.map((p) => p.name).join(', ')}. We add more only when they send real patients.`,
  },
];


type AuditResult = {
  id: string; score: number;
  hits: { publisher: string; found: boolean; checked?: boolean; url?: string }[];
  ownSiteFound: boolean; otherMentions: { title: string; link: string }[]; queries: number;
  method?: 'serper' | 'direct'; checkedCount?: number;
  npi?: { found: boolean; name?: string; city?: string; state?: string };
};

function AuditForm() {
  const [form, setForm] = useState({ name: '', credential: 'PMHNP-BC', city: '', state: '', email: '', practiceName: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setLoading(true);
    try {
      const res = await fetch('/api/listings/public-audit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'The audit could not finish.');
      setResult(json);
    } catch (err: any) {
      console.error('[public audit]', err);
      setError(err?.message || 'The audit could not finish. Please try again.');
    } finally { setLoading(false); }
  };

  if (result) {
    const found = result.hits.filter((h) => h.found);
    const missing = result.hits.filter((h) => !h.found && h.checked !== false);
    const unchecked = result.hits.filter((h) => !h.found && h.checked === false);
    const direct = result.method === 'direct';
    const nameOf = (slug: string) => PUBLISHERS.find((p) => p.slug === slug)?.name || slug;
    return (
      <div className="rounded-2xl bg-white p-6 shadow-xl shadow-black/10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-[#181e25]/55">{direct ? 'What the directories show today' : 'What Google shows today'}</div>
            <div className="mt-1 text-lg font-semibold text-[#181e25]">{form.name}</div>
            <div className="text-sm text-[#181e25]/60">{[form.city, form.state].filter(Boolean).join(', ')}</div>
          </div>
          <div className="text-right">
            <div className="text-4xl font-semibold tracking-tight text-[#23864f]">{result.score}</div>
            <div className="text-xs text-[#181e25]/55">visibility score / 100</div>
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium text-[#181e25]/60">Showing up ({found.length})</div>
            <ul className="mt-2 space-y-1.5">
              {found.length === 0 && <li className="text-sm text-[#181e25]/55">No directory profiles found for this name and state.</li>}
              {found.map((h) => (
                <li key={h.publisher} className="flex items-center gap-2 text-sm text-[#181e25]"><CheckCircle2 className="h-4 w-4 shrink-0 text-[#23864f]" />{h.url ? <a href={h.url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">{nameOf(h.publisher)}</a> : nameOf(h.publisher)}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-xs font-medium text-[#181e25]/60">Not found ({missing.length})</div>
            <ul className="mt-2 space-y-1.5">
              {missing.length === 0 && <li className="text-sm text-[#181e25]/55">Every directory we could check has you listed.</li>}
              {missing.map((h) => (
                <li key={h.publisher} className="flex items-center gap-2 text-sm text-[#181e25]/70"><XCircle className="h-4 w-4 shrink-0 text-[#181e25]/30" />{nameOf(h.publisher)}</li>
              ))}
            </ul>
            {unchecked.length > 0 && (
              <p className="mt-3 text-xs text-[#181e25]/55">Couldn’t check automatically ({unchecked.length}): {unchecked.map((h) => nameOf(h.publisher)).join(', ')}. These directories block automated lookups — we verify them by hand once you join.</p>
            )}
          </div>
        </div>
        <div className="mt-4 rounded-lg bg-[#f6f3ee] px-3 py-2 text-xs text-[#181e25]/70">
          {direct ? (
            <>
              {result.npi?.found ? `NPI registry: ${result.npi.name || form.name}${result.npi.city ? ` · ${result.npi.city}, ${result.npi.state || ''}` : ''}. ` : 'No matching NPI record was found for this name and state. '}
              We read each directory’s public search page just now ({result.checkedCount ?? 0} of {result.hits.length} directories checked). Results reflect what those pages show today.
            </>
          ) : (
            <>{result.ownSiteFound ? 'Your own website appears in these results.' : 'Your own website did not appear in these searches.'} Based on {result.queries} Google searches run just now; results reflect what Google shows today, not every directory’s internal database.</>
          )}
        </div>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Link href={`/?getstarted=1&intent=listings&email=${encodeURIComponent(form.email)}`} className="flex-1">
            <Button className="w-full bg-[#23864f] hover:bg-[#063a5a] text-white">Create a free account to fix the gaps <ArrowRight className="ml-1.5 h-4 w-4" /></Button>
          </Link>
          <Button type="button" variant="outline" onClick={() => setResult(null)} className="border-[#181e25]/15">Run another</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl bg-white p-6 shadow-xl shadow-black/10">
      <div className="flex items-center gap-2 text-sm font-semibold text-[#181e25]"><Search className="h-4 w-4 text-[#23864f]" /> Free visibility audit</div>
      <p className="mt-1 text-sm text-[#181e25]/60">Which directories already show you on Google? Takes about 20 seconds.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-[#181e25]/70 sm:col-span-2">Full name (as licensed)
          <Input required value={form.name} onChange={set('name')} placeholder="Maya Chen" className="mt-1" />
        </label>
        <label className="text-xs font-medium text-[#181e25]/70">Credential
          <select value={form.credential} onChange={set('credential')} className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-[#181e25]">
            {CREDENTIALS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-[#181e25]/70">State
          <select required value={form.state} onChange={set('state')} className="mt-1 h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-[#181e25]">
            <option value="">Select…</option>
            {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-[#181e25]/70">City (optional)
          <Input value={form.city} onChange={set('city')} placeholder="Austin" className="mt-1" />
        </label>
        <label className="text-xs font-medium text-[#181e25]/70">Practice name (optional)
          <Input value={form.practiceName} onChange={set('practiceName')} placeholder="Clear Mind Psychiatry" className="mt-1" />
        </label>
        <label className="text-xs font-medium text-[#181e25]/70 sm:col-span-2">Email — where we send the full report
          <Input required type="email" value={form.email} onChange={set('email')} placeholder="you@practice.com" className="mt-1" />
        </label>
      </div>
      {error && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>}
      <Button type="submit" disabled={loading} className="mt-4 w-full bg-[#23864f] hover:bg-[#063a5a] text-white">
        {loading ? 'Searching Google…' : 'Run my free audit'} {!loading && <ArrowRight className="ml-1.5 h-4 w-4" />}
      </Button>
      <p className="mt-2 text-center text-[11px] text-[#181e25]/50">No account needed. We search Google publicly; we never log in to a directory as you.</p>
    </form>
  );
}

export function DirectoryListingsLanding() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const selfServe = PUBLISHERS.filter((p) => p.lane !== 'assisted');
  const assisted = PUBLISHERS.filter((p) => p.lane === 'assisted');
  const totalMinutes = PUBLISHERS.reduce((n, p) => n + p.estMinutes, 0);
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-[#181e25]">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-black/5 bg-[#fcfcfc]/85 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex items-center">
            <BrandLogo animated className="h-7 sm:h-8 w-auto" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden sm:inline-flex text-sm text-[#23864f] font-medium">Listings</span>
            <Link href="/practice-websites" className="hidden sm:inline-flex text-sm text-gray-600 hover:text-[#23864f] font-medium transition-colors">Websites</Link>
            <Link href="/referral-network" className="hidden sm:inline-flex text-sm text-gray-600 hover:text-[#23864f] font-medium transition-colors">Referrals</Link>
            <Link href="/compare/listing-services" className="hidden md:inline-flex text-sm text-gray-600 hover:text-[#23864f] font-medium transition-colors">Compare</Link>
            <Link href="/?getstarted=1&intent=listings">
              <Button className="bg-[#23864f] hover:bg-[#063a5a] text-white text-xs sm:text-sm rounded-lg px-4">Start free</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[#23864f]" />
        <div className="absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-white/[0.04]" />
        <div className="absolute -bottom-52 left-1/3 h-[28rem] w-[28rem] rounded-full bg-white/[0.03]" />
        <div className="relative max-w-6xl mx-auto px-4 py-16 sm:py-20 lg:py-24">
          <div className="grid lg:grid-cols-[1fr_0.95fr] gap-10 lg:gap-14 items-center">
            <FadeIn className="text-white text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/20"><MapPin className="h-3.5 w-3.5" /> Directory listings for telehealth psychiatric NPs</div>
              <h1 className="mt-5 text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.05] tracking-tight">
                One form. Listed everywhere patients search. <span className="text-white/70">We do the rest — in your name.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base sm:text-lg text-white/80 mx-auto lg:mx-0">
                Psychology Today, Google, Healthgrades, Zocdoc and more. Tell us about your practice once; our system writes every profile, works through every claim, and our team steps in wherever a directory needs a human. You get live listings you own — and a tracker that shows which directory actually sends patients.
              </p>
              <ul className="mt-6 space-y-2 text-sm text-white/85 max-w-md mx-auto lg:mx-0 text-left">
                {['Fill in one five-minute form — that is your whole job', 'We write and publish every listing in your plan, then keep them updated for as long as you like', 'Google Business Profile verified for you on Pro — yes, for telehealth'].map((t) => (
                  <li key={t} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-white" />{t}</li>
                ))}
              </ul>
              <div className="mt-7 flex flex-col sm:flex-row items-center gap-3 justify-center lg:justify-start">
                <Link href="/?getstarted=1&intent=listings"><Button size="lg" className="bg-white text-[#23864f] hover:bg-white/90">Get me listed <ArrowRight className="ml-1.5 h-4 w-4" /></Button></Link>
                <a href="#directories" className="text-sm text-white/80 hover:text-white underline-offset-4 hover:underline">See the {PUBLISHERS.length} directories</a>
              </div>
            </FadeIn>
            <FadeIn delay={0.1}><AuditForm /></FadeIn>
          </div>
        </div>
      </section>

      {/* Fact strip */}
      <section className="border-b border-[#181e25]/10 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            { n: '1', l: 'form to fill out' },
            { n: String(PUBLISHERS.length), l: 'directories where psychiatric patients search' },
            { n: `~${totalHours}h`, l: 'of hands-on work we take off your plate*' },
            { n: '$0', l: 'marked up on any directory fee' },
          ].map((s) => (
            <div key={s.l}>
              <div className="text-3xl font-semibold tracking-tight text-[#23864f]">{s.n}</div>
              <div className="mt-1 text-xs text-[#181e25]/60">{s.l}</div>
            </div>
          ))}
        </div>
        <div className="max-w-6xl mx-auto px-4 pb-4 -mt-2 text-center text-[11px] text-[#181e25]/45">*Our estimate of the time it takes to claim and complete all {PUBLISHERS.length} profiles by hand, from our own setup notes — not a guarantee.</div>
      </section>

      {/* Tracker — what you see instead of a checklist */}
      <section className="max-w-6xl mx-auto px-4 py-16 sm:py-20">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <FadeIn>
            <div className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">What you see</div>
            <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight">You never see a checklist. You see progress.</h2>
            <p className="mt-4 text-[#181e25]/65 leading-relaxed">
              After your form, your dashboard turns into a tracker: what is live, what we are still working on, and the rare item that genuinely needs you — like typing in the verification code Google texts to your phone. Everything else is invisible to you.
            </p>
            <dl className="mt-6 space-y-3">
              {[
                { t: 'Live', d: 'The listing is published under your own login, with your tracked booking link in place.' },
                { t: 'Being set up', d: 'Our system or our team is working the claim. Some directories take days to approve; we chase them, not you.' },
                { t: 'Needs you', d: 'A directory insists on you personally — an identity check, a text code. One line tells you exactly what to do.' },
              ].map((x) => (
                <div key={x.t} className="flex gap-3">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#23864f]" />
                  <div><dt className="text-sm font-semibold">{x.t}</dt><dd className="text-sm text-[#181e25]/65">{x.d}</dd></div>
                </div>
              ))}
            </dl>
          </FadeIn>
          <FadeIn delay={0.1}>
            <div className="relative">
              <div className="absolute -left-3 -top-3 hidden h-full w-full rounded-2xl border border-[#23864f]/15 lg:block" />
              <div className="relative"><ListingsTrackerMock /></div>
            </div>
            <p className="mt-3 text-right text-[11px] text-[#181e25]/45">Illustration of the tracker · fictional practice</p>
          </FadeIn>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-[#f6f3ee]">
        <div className="max-w-6xl mx-auto px-4 py-16 sm:py-20">
          <FadeIn className="text-center max-w-2xl mx-auto">
            <div className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">How it works</div>
            <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight">Five minutes of your time, not a marketing project.</h2>
            <p className="mt-3 text-[#181e25]/65">You fill in one form. Our system does the writing and the claiming; our team steps in wherever a directory needs a human. You see it all happen on one tracker.</p>
          </FadeIn>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <FadeIn key={s.title} delay={i * 0.08}>
                <div className="h-full rounded-2xl border border-[#181e25]/10 bg-white p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#23864f] text-white"><s.icon className="h-5 w-5" /></div>
                  <div className="mt-4 text-xs font-medium text-[#181e25]/45">Step {i + 1}</div>
                  <h3 className="mt-1 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-[#181e25]/65 leading-relaxed">{s.desc}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* The one form */}
      <section className="max-w-6xl mx-auto px-4 py-16 sm:py-20">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <FadeIn>
            <div className="grid grid-cols-2 gap-4">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#e9e4dc]">
                <Image src="/images/providers/np-laptop-home-office.png" alt="Nurse practitioner working on her laptop from a home office" fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" />
              </div>
              <div className="relative mt-8 aspect-[4/5] overflow-hidden rounded-2xl bg-[#e9e4dc]">
                <Image src="/images/providers/provider-coffee-phone.png" alt="Provider checking her phone over coffee" fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" />
              </div>
            </div>
          </FadeIn>
          <FadeIn delay={0.1}>
            <div className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">The one form</div>
            <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight">Everything a directory could ask you, asked once.</h2>
            <p className="mt-4 text-[#181e25]/65 leading-relaxed">Directories all want the same dozen facts in slightly different shapes — a 750-character description here, a 160-character tagline there, a specialty list with different names on each site. You give us the facts once. We do the reshaping, in your voice, in plain patient language.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {FORM_FIELDS.map((f) => <span key={f} className="rounded-full border border-[#181e25]/10 bg-white px-3 py-1 text-sm text-[#181e25]/80">{f}</span>)}
            </div>
            <p className="mt-5 text-sm text-[#181e25]/60">Change anything later — new hours, a new insurance panel, a new state — and every listing updates. No monthly cap on updates, ever.</p>
          </FadeIn>
        </div>
      </section>

      {/* Directory grid */}
      <section id="directories" className="bg-[#f6f3ee]">
        <div className="max-w-6xl mx-auto px-4 py-16 sm:py-20">
          <FadeIn className="max-w-2xl">
            <div className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">Where patients actually look</div>
            <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight">The {PUBLISHERS.length} directories that matter for psychiatry — not a hundred you've never heard of.</h2>
            <p className="mt-4 text-[#181e25]/65">Big directory counts are usually padded with general local listings nobody searches for a prescriber on. We picked these because patients looking for a psychiatric NP use them, and we add one only when it sends real patients.</p>
          </FadeIn>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...assisted, ...selfServe].map((p, i) => {
              const weDoIt = p.lane === 'assisted';
              return (
                <FadeIn key={p.slug} delay={Math.min(i, 5) * 0.05}>
                  <div className="flex h-full flex-col rounded-2xl border border-[#181e25]/10 bg-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold leading-snug">{p.name}</h3>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${weDoIt ? 'bg-[#23864f] text-white' : 'bg-[#f6f3ee] text-[#181e25]/70'}`}>{weDoIt ? 'We verify for you' : 'We set it up'}</span>
                    </div>
                    <p className="mt-2 flex-1 text-sm text-[#181e25]/65 leading-relaxed">{p.why}</p>
                    <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-[#181e25]/10 pt-3 text-xs">
                      <dt className="text-[#181e25]/50">Included on</dt><dd className="text-right font-medium capitalize">{p.minPlan === 'free' ? 'Free assistance' : 'Pro managed service'}</dd>
                      <dt className="text-[#181e25]/50">Directory fee</dt><dd className="text-right font-medium">{p.cost}</dd>
                      <dt className="text-[#181e25]/50">Hands-on time we save</dt><dd className="text-right font-medium">~{p.estMinutes} min</dd>
                    </dl>
                  </div>
                </FadeIn>
              );
            })}
          </div>
          <p className="mt-6 text-xs text-[#181e25]/50">Directory fees are set by and paid to each directory; we never add a margin. Time estimates come from our own setup notes.</p>
        </div>
      </section>

      {/* Telehealth — the hard case */}
      <section className="max-w-6xl mx-auto px-4 py-16 sm:py-20">
        <FadeIn className="text-center max-w-2xl mx-auto">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">Built for telehealth</div>
          <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight">No storefront, several states, no receptionist. We built for exactly that.</h2>
          <p className="mt-3 text-[#181e25]/65">Generic listing services assume a clinic with a front door. A telehealth PMHNP is the case that breaks them — and the one we designed around.</p>
        </FadeIn>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {TELEHEALTH.map((t, i) => (
            <FadeIn key={t.title} delay={i * 0.08}>
              <div className="h-full rounded-2xl border border-[#181e25]/10 bg-white p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f6f3ee] text-[#23864f]"><t.icon className="h-5 w-5" /></div>
                <h3 className="mt-4 text-lg font-semibold">{t.title}</h3>
                <p className="mt-2 text-sm text-[#181e25]/65 leading-relaxed">{t.desc}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* Plans */}
      <section id="plans" className="bg-[#f6f3ee]">
        <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20 text-center">
          <FadeIn>
            <div className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">Plans</div>
            <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight">Pick how far you want us to take it.</h2>
            <p className="mt-3 text-[#181e25]/65">Every plan includes the whole hub — your practice website, referral tools and the Academy — not just listings. Free lets you explore the listing tools with small allowances. Pro adds managed setup and ongoing assistance. Directories with their own fees bill you directly — we never mark them up.</p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/pricing"><Button size="lg" className="bg-[#23864f] hover:bg-[#063a5a] text-white">See plans and pricing <ArrowRight className="ml-1.5 h-4 w-4" /></Button></Link>
              <Link href="/?getstarted=1&intent=listings" className="text-sm text-[#181e25]/70 hover:text-[#23864f] underline-offset-4 hover:underline">Or start free now</Link>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Comparison */}
      <section className="max-w-6xl mx-auto px-4 py-16 sm:py-20">
        <FadeIn className="text-center max-w-2xl mx-auto">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-[#23864f]">An honest comparison</div>
          <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight">Done-for-you listing services work. Here's what's different.</h2>
          <p className="mt-3 text-[#181e25]/65">Those services are a real option and many practices are happy with them. We built for the solo telehealth NP who wants the work done <em>and</em> wants to own the result.</p>
        </FadeIn>
        <FadeIn className="mt-10 overflow-hidden rounded-2xl border border-[#181e25]/10 bg-white">
          <div className="grid grid-cols-[1.1fr_1fr_1fr] bg-[#fcfcfc] text-xs font-medium uppercase tracking-wide text-[#181e25]/55">
            <div className="px-4 py-3"></div><div className="px-4 py-3">Typical listing services</div><div className="px-4 py-3 text-[#23864f]">NP Sprout</div>
          </div>
          {COMPARISON.map((r) => (
            <div key={r.label} className="grid grid-cols-[1.1fr_1fr_1fr] border-t border-[#181e25]/10 text-sm">
              <div className="px-4 py-4 font-medium">{r.label}</div>
              <div className="px-4 py-4 text-[#181e25]/65">{r.them}</div>
              <div className="px-4 py-4 text-[#181e25]">{r.us}</div>
            </div>
          ))}
        </FadeIn>
        <div className="mt-4 text-center text-xs text-[#181e25]/50">General descriptions of how managed listing services commonly work; specific vendors vary. <Link href="/compare/listing-services" className="underline underline-offset-2 hover:text-[#23864f]">Full comparison</Link></div>
      </section>

      {/* Ownership promise + what we won't do */}
      <section className="max-w-6xl mx-auto px-4 pb-16 sm:pb-20">
        <FadeIn className="rounded-3xl bg-[#23864f] px-6 py-12 sm:px-12 text-white grid lg:grid-cols-[1fr_auto] gap-8 items-center">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-white/70"><Lock className="h-3.5 w-3.5" /> Ownership promise</div>
            <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight">Every listing is yours. Not ours.</h2>
            <p className="mt-4 max-w-2xl text-white/80">When we set something up for you, it is created under your own email and login. You get the credentials. If you cancel tomorrow, nothing disappears from the directories — you just stop getting the tooling around them. No "Managed by" banner, no hostage listings.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {[{ icon: ShieldCheck, t: 'Your logins' }, { icon: ClipboardCheck, t: 'Your copy' }, { icon: Link2, t: 'Your booking links' }].map((b) => (
              <div key={b.t} className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm ring-1 ring-white/15"><b.icon className="h-4 w-4" />{b.t}</div>
            ))}
          </div>
        </FadeIn>
        <FadeIn delay={0.08} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WONT_DO.map((w) => (
            <div key={w.t} className="rounded-2xl border border-[#181e25]/10 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold"><Ban className="h-4 w-4 text-[#23864f]" />{w.t}</div>
              <p className="mt-2 text-sm text-[#181e25]/65 leading-relaxed">{w.d}</p>
            </div>
          ))}
        </FadeIn>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 pb-16 sm:pb-20">
        <FadeIn className="text-center">
          <h2 className="text-3xl font-semibold tracking-tight">Questions, answered plainly.</h2>
        </FadeIn>
        <div className="mt-8 divide-y divide-[#181e25]/10 rounded-2xl border border-[#181e25]/10 bg-white">
          {FAQS.map((f, i) => (
            <div key={f.q}>
              <button type="button" onClick={() => setOpenFaq(openFaq === i ? null : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-medium" aria-expanded={openFaq === i}>
                {f.q}<ChevronDown className={`h-4 w-4 shrink-0 text-[#181e25]/50 transition ${openFaq === i ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === i && <div className="px-5 pb-5 text-sm text-[#181e25]/70 leading-relaxed">{f.a}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-[#f6f3ee]">
        <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20 text-center">
          <FadeIn>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight">Five minutes now. Listed everywhere after.</h2>
            <p className="mt-3 text-[#181e25]/65">Start free: run the audit, fill in the one form, and we set up your first two directories. Upgrade whenever you want the rest handled too.</p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/?getstarted=1&intent=listings"><Button size="lg" className="bg-[#23864f] hover:bg-[#063a5a] text-white">Get me listed <ArrowRight className="ml-1.5 h-4 w-4" /></Button></Link>
              <Link href="/pricing" className="text-sm text-[#181e25]/70 hover:text-[#23864f] underline-offset-4 hover:underline">See plans and pricing</Link>
            </div>
            <div className="mt-3 text-xs text-[#181e25]/50">No card needed for Free. Directory fees, where they exist, go to the directory.</div>
          </FadeIn>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-black/5 bg-[#fcfcfc]">
        <div className="max-w-6xl mx-auto px-4 py-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link href="/" aria-label="NP Sprout home" className="flex items-center">
            <BrandLogo className="h-7 w-auto" />
          </Link>
          <div className="flex items-center gap-5 text-sm text-gray-500">
            <Link href="/practice-websites" className="hover:text-[#23864f]">Websites</Link>
            <Link href="/referral-network" className="hover:text-[#23864f]">Referrals</Link>
            <Link href="/compare/listing-services" className="hover:text-[#23864f]">Compare</Link>
            <Link href="/?getstarted=1&intent=listings" className="hover:text-[#23864f]">Start free</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
