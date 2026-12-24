'use client';

import { useState, useEffect } from 'react';
import { useLandingAuth } from '@/hooks/use-landing-auth';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowRight,
  Check,
  X,
  Globe,
  Users,
  CalendarCheck,
  GraduationCap,
  ShieldCheck,
  Heart,
  Search,
  Building2,
  Clock,
  CheckCircle2,
  Quote,
} from 'lucide-react';
import { toast } from 'sonner';

import { AccountSignInOptions } from './account-sign-in-options';
import { GlassPageShell } from '@/components/marketing-glass/glass-page-shell';
import { HandwrittenMailSpotlight } from '@/components/marketing-glass/handwritten-mail-showcase';

import { GlassPricingPlans } from '@/components/pricing/glass-pricing-plans';
import CookieConsent from '@/components/cookie-consent';


type TierId = 'free' | 'starter' | 'pro';

const COL = 'mx-auto w-full max-w-[1200px] px-5 sm:px-8';


/* ------------------------------------------------------------------ */
/* 1. HERO                                                             */
/* ------------------------------------------------------------------ */
/* Above-the-fold lead magnet: a 30-second, no-email visibility check that
   hands the prospect a concrete "here is what patients can't find" moment. */
const LEAD_STATES = ['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

function VisibilityLeadMagnet() {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: '', lastName: '', state: '', zip: '' });
  const ready =
    form.firstName.trim().length > 0 &&
    form.lastName.trim().length > 0 &&
    form.state.length === 2 &&
    /^\d{5}$/.test(form.zip.trim());

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    const q = new URLSearchParams({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      state: form.state,
      zip: form.zip.trim(),
      run: '1',
    });
    router.push(`/visibility-check?${q.toString()}`);
  };

  const inputCls =
    'h-12 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink placeholder:text-ink-muted/70 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15';
  const labelCls = 'mb-1.5 block text-[12.5px] font-semibold text-ink-muted';

  return (
    <form
      onSubmit={submit}
      className="w-full rounded-[28px] border border-line bg-white p-6 text-left shadow-lift sm:p-9"
      aria-label="Free visibility check"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F1EA] text-primary">
          <Search className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-[22px] font-medium leading-tight tracking-[-0.01em] text-forest">
            See how findable your practice is
          </h2>
          <p className="mt-1 text-[13.5px] text-ink-muted">Free &middot; 30 seconds &middot; no email required</p>
        </div>
      </div>
      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="vis-first" className={labelCls}>First name</label>
          <input
            id="vis-first"
            className={inputCls}
            placeholder="First name"
            autoComplete="given-name"
            value={form.firstName}
            onChange={set('firstName')}
            aria-label="First name"
          />
        </div>
        <div>
          <label htmlFor="vis-last" className={labelCls}>Last name</label>
          <input
            id="vis-last"
            className={inputCls}
            placeholder="Last name"
            autoComplete="family-name"
            value={form.lastName}
            onChange={set('lastName')}
            aria-label="Last name"
          />
        </div>
        <div>
          <label htmlFor="vis-state" className={labelCls}>State</label>
          <select id="vis-state" className={inputCls} value={form.state} onChange={set('state')} aria-label="State">
            <option value="">State</option>
            {LEAD_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="vis-zip" className={labelCls}>ZIP</label>
          <input
            id="vis-zip"
            className={inputCls}
            placeholder="ZIP"
            inputMode="numeric"
            maxLength={5}
            autoComplete="postal-code"
            value={form.zip}
            onChange={set('zip')}
            aria-label="ZIP code"
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={!ready}
        className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-forest bg-white px-5 text-[15px] font-semibold text-forest transition-colors hover:bg-forest hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-forest"
      >
        Check my visibility
        <ArrowRight className="h-4 w-4" />
      </button>
      <p className="mt-5 flex items-start gap-2 border-t border-line pt-4 text-[12.5px] leading-relaxed text-ink-muted">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>We check your NPI record, practice website and referral radius. We only report what we can actually confirm.</span>
      </p>
    </form>
  );
}


/* Social-proof row rendered directly under the hero. */
const metrics = [
  { value: '2,800+', label: 'psychiatric practices growing on the platform' },
  { value: '19 days', label: 'median time to the first referral booking' },
  { value: '12', label: 'directories set up and kept current for you' },
  { value: '4.9★', label: 'average rating from practitioners' },
];

function MetricValue({ value }: { value: string }) {
  if (value.endsWith('★')) {
    return (
      <>
        {value.slice(0, -1)}
        <span className="text-clay">★</span>
      </>
    );
  }
  return <>{value}</>;
}

function HeroRedesign({ onStartFree }: { onStartFree: () => void }) {
  return (
    <section className="relative">
      <div className={`${COL} pb-14 pt-14 lg:pb-[72px] lg:pt-[96px]`}>
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start lg:gap-10">
          <div className="lg:col-span-7">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.18em] text-primary">
              The growth system for psychiatric NPs
            </p>
            <h1 className="mt-6 font-display text-[44px] font-medium leading-[1.0] tracking-[-0.035em] text-forest sm:text-[60px] lg:text-[76px]">
              Fill your practice.
              <br />
              <span className="font-serif font-normal italic tracking-[-0.02em] text-clay sm:text-[64px] lg:text-[80px]">
                Through referrals, not ads.
              </span>
            </h1>
            <p className="mt-8 max-w-[560px] text-[17px] leading-[1.65] text-ink/80 sm:text-[18px]">
              Your practice website and directory listings help you get found. Handwritten mail
              helps you introduce yourself to local referral partners—with every note reviewed
              and approved by you. Keep those relationships in one place.
            </p>
            <div className="mt-9 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-6">
              <button
                onClick={onStartFree}
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-8 text-[15px] font-semibold text-white transition-colors hover:bg-brand-700 active:scale-[0.98]"
              >
                Start free
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <a
                href="#journey"
                className="group inline-flex h-12 items-center gap-2 text-[15px] font-semibold text-forest hover:text-primary"
              >
                See how it works
                <span className="inline-block transition-transform group-hover:translate-y-0.5">&darr;</span>
              </a>
            </div>
            <p className="mt-6 flex items-start gap-2 text-[14px] text-ink-muted">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>Free plan, no card. Your practice site can be live before your next appointment.</span>
            </p>
            <a href="#handwritten-mail" className="mt-4 inline-flex min-h-11 items-center gap-2 text-[14px] font-semibold text-primary underline underline-offset-4 hover:text-forest">
              Explore handwritten mail <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          <div className="lg:col-span-5">
            <VisibilityLeadMagnet />
          </div>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-y-8 border-t border-line pt-7 lg:mt-[72px] lg:grid-cols-4 lg:divide-x lg:divide-line">
          {metrics.map((m, i) => (
            <div key={m.label} data-reveal className="reveal px-0 lg:px-8 lg:first:pl-0" style={{ transitionDelay: `${i * 70}ms` }}>
              <div className="font-display text-[22px] font-medium tracking-tight text-forest">
                <MetricValue value={m.value} />
              </div>
              <div className="mt-1 text-[14px] leading-snug text-ink-muted">{m.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}


/* Illustrative marketing UI only; no provider requests or domain mutations. */
function CustomDomainShowcase() {
  return (
    <section id="custom-domains" aria-labelledby="custom-domains-heading" className="scroll-mt-24 bg-mist">
      <div className={`${COL} py-16 lg:py-[96px]`}>
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <div>
            <p className="text-sm font-medium text-clay-deep">Custom domains · Coming soon</p>
            <h2 id="custom-domains-heading" className="mt-4 max-w-2xl font-display text-[32px] font-medium leading-[1.12] tracking-tight text-forest sm:text-[44px]">
              Your practice. Your website.<br />
              <span className="font-serif italic text-clay-deep">An address of your own.</span>
            </h2>
          </div>
          <div>
            <p className="max-w-lg text-base leading-relaxed text-ink-muted">
              Give patients and referral partners a web address that feels like your practice.
              We’re building a simpler way to buy a new domain or bring one you already own—right alongside your NP Sprout website.
            </p>
            <Link href="/domains" data-testid="domain-marketing-link" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              See domain options and availability <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          <figure className="flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-line-sage bg-white shadow-soft">
            <div className="flex items-center justify-between gap-3 border-b border-line bg-paper px-5 py-3 text-xs text-ink-muted">
              <span className="flex items-center gap-2"><Globe className="h-4 w-4" aria-hidden="true" /> Your domain</span>
              <span>UI concept</span>
            </div>
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <div className="text-sm font-semibold text-forest">Find a name that feels like you</div>
              <div className="mt-5 flex items-center gap-3 border-b border-line pb-3 text-sm text-ink-muted">
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-all">yourpractice.example</span>
              </div>
              <div className="mt-5 rounded-xl bg-mist p-4">
                <p className="break-all text-sm font-medium text-forest">yourpractice.example</p>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">Availability and registrar pricing would appear here.</p>
              </div>
              <p className="mt-5 flex items-center gap-2 text-xs text-ink-muted"><ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> Review before any purchase</p>
            </div>
            <figcaption className="border-t border-line px-5 py-6 sm:px-6">
              <h3 className="font-display text-xl font-medium text-forest">Find a new domain</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">The planned buying flow will let you explore a practice name and review the registrar’s price before choosing to purchase.</p>
            </figcaption>
          </figure>

          <figure className="flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-line-sage bg-white shadow-soft">
            <div className="flex items-center justify-between gap-3 border-b border-line bg-paper px-5 py-3 text-xs text-ink-muted">
              <span className="flex items-center gap-2"><Globe className="h-4 w-4" aria-hidden="true" /> Connect your domain</span>
              <span>UI concept</span>
            </div>
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <div className="text-sm font-semibold text-forest">Already have the right name?</div>
              <div className="mt-5 border-b border-line pb-3 text-sm text-ink-muted break-all">www.yourpractice.example</div>
              <div className="mt-5 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3 border-b border-line pb-3"><span className="text-ink-muted">Your registrar</span><span className="font-medium text-forest">Keep it</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-ink-muted">Your website</span><span className="font-medium text-forest">NP Sprout</span></div>
              </div>
              <p className="mt-5 flex items-center gap-2 text-xs text-ink-muted"><ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> Guided connection is coming</p>
            </div>
            <figcaption className="border-t border-line px-5 py-6 sm:px-6">
              <h3 className="font-display text-xl font-medium text-forest">Bring the domain you own</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">Already put your address on business cards? The planned connection flow will help you use that name with your NP Sprout site.</p>
            </figcaption>
          </figure>

          <figure className="flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-line-sage bg-white shadow-soft">
            <div className="flex items-center justify-between gap-3 border-b border-line bg-paper px-5 py-3 text-xs text-ink-muted">
              <span className="flex items-center gap-2"><Globe className="h-4 w-4" aria-hidden="true" /> Setup progress</span>
              <span>UI concept</span>
            </div>
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <div className="text-sm font-semibold text-forest">Know what’s next</div>
              <p className="mt-2 text-xs text-ink-muted">Illustrative setup—not a live connection</p>
              <ol className="mt-5 space-y-4 text-sm">
                <li className="flex items-center gap-3"><CheckCircle2 className="h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" /><span className="text-forest">Domain selected</span></li>
                <li className="flex items-center gap-3"><Clock className="h-5 w-5 shrink-0 text-clay-deep" aria-hidden="true" /><span className="text-forest">Connection being checked</span></li>
                <li className="flex items-center gap-3"><span className="h-5 w-5 shrink-0 rounded-full border border-ink-muted" aria-hidden="true" /><span className="text-ink-muted">Ready for visitors</span></li>
              </ol>
              <p className="mt-5 border-t border-line pt-3 text-xs leading-relaxed text-ink-muted">Website publishing remains a separate step.</p>
            </div>
            <figcaption className="border-t border-line px-5 py-6 sm:px-6">
              <h3 className="font-display text-xl font-medium text-forest">Follow your setup</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">A clear status view is planned to show what needs attention and when your address is ready. Buying a name won’t publish your drafts.</p>
            </figcaption>
          </figure>
        </div>

        <div className="mt-8 grid gap-5 border-t border-line-sage pt-6 md:grid-cols-2">
          <p className="text-sm leading-relaxed text-forest"><span className="font-semibold">Start with your website today.</span> You can keep using your shared NP Sprout address while the new domain experience is being built.</p>
          <p className="text-xs leading-relaxed text-ink-muted">These are illustrative previews of the planned experience, not working checkout or connection screens. Domain purchasing and automatic connection are not enabled yet. Example addresses are fictional; no availability or pricing is implied.</p>
        </div>
      </div>
    </section>
  );
}


/* ------------------------------------------------------------------ */
/* 2. DEMO BAND                                                        */
/* ------------------------------------------------------------------ */
function DemoReferralBand() {
  return (
    <section id="demo-call" aria-labelledby="demo-call-heading" className="relative">
      <div className={`${COL} py-16 lg:py-[80px]`}>
        <div className="grid overflow-hidden rounded-[28px] border border-line shadow-soft lg:grid-cols-12">
          <figure className="relative h-[260px] sm:h-[340px] lg:col-span-6 lg:h-[420px]">
            <Image
              src="https://cdn.abacus.ai/images/b43acc8c-1b30-4e38-ab3b-473cab221451.png"
              alt="A psychiatric nurse practitioner working calmly at a bright, uncluttered private-practice desk"
              fill
              className="object-cover"
            />
            <figcaption className="absolute bottom-5 left-5 right-5 rounded-2xl bg-paper/95 p-5 shadow-soft sm:right-auto sm:max-w-[320px]">
              <p className="font-display text-[18px] font-medium leading-tight text-forest">
                Growth that feels calm, not like a second job.
              </p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
                Fifteen focused minutes a day. The system handles the rest so your evenings stay yours.
              </p>
            </figcaption>
          </figure>
          <div className="bg-forest px-7 py-10 sm:px-10 lg:col-span-6 lg:px-14 lg:py-14">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.18em] text-clay-light">A clearer path to more referrals</p>
            <h2 id="demo-call-heading" className="mt-4 font-display text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-white sm:text-[36px]">
              Your next referral starts with a real connection.
            </h2>
            <p className="mt-5 text-[16px] leading-relaxed text-white/75">
              Book a free demo with a Client Success Manager. See how NP Collaborator helps you find local referral partners, start conversations, and follow up with confidence. Let’s map out your first three months together.
            </p>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('ava:request-demo'))}
              className="mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-white/40 px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-white hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-forest sm:w-auto"
            >
              <CalendarCheck className="h-5 w-5" aria-hidden="true" /> Book my free demo call
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="mt-4 text-[12.5px] leading-relaxed text-white/60">No obligation. Share your details and we’ll contact you to arrange a time.</p>
          </div>
        </div>
      </div>
    </section>
  );
}


/* ------------------------------------------------------------------ */
/* 3. MISSION + PROBLEM (merged editorial section)                     */
/* ------------------------------------------------------------------ */
const painPoints = [
  {
    title: 'Psychology Today stopped delivering',
    body: 'Managed-care companies flooded the directories with high-volume profiles and pushed yours down. One listing is no longer enough.',
  },
  {
    title: 'Ads are expensive and bring the wrong patients',
    body: 'Google and Meta ads eat your budget, run hot and cold, and often surface med-seeking inquiries instead of the clients you want.',
  },
  {
    title: 'Referrals go to whoever the therapist saw last',
    body: 'Without a system to stay top-of-mind with therapists, PCPs and discharge planners, the referral stream never becomes reliable.',
  },
  {
    title: 'You are the clinician, biller, scheduler and marketer',
    body: 'Marketing was never in your program. Doing it after a full day of patients is how the empty-schedule months stretch into years.',
  },
];

const pillars = [
  {
    icon: <Heart className="h-5 w-5" />,
    title: 'Built only for psychiatric NPs',
    body: 'Every template, directory and workflow is tuned to how mental-health patients search and how referrers think. Not a generic small-business CRM.',
  },
  {
    icon: <Users className="h-5 w-5" />,
    title: 'Referrals, not ads',
    body: 'We grow the one channel that compounds: real relationships with therapists, PCPs and discharge teams. Not a budget you have to keep feeding.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5" />,
    title: 'Make it your own',
    body: 'Your practice name, your story, your words. Build a website that represents you, with custom-domain buying and connection coming next.',
  },
];

function MissionProblemSection() {
  return (
    <section className="border-y border-line-sage bg-mist">
      <div className={`${COL} py-16 lg:py-[112px]`}>
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <h2 className="font-display text-[32px] font-medium leading-[1.1] tracking-[-0.025em] text-forest sm:text-[42px]">
              We exist for one reason: filling your schedule so you can get back to the work you actually trained for.
            </h2>
            <p className="mt-6 text-[17px] leading-relaxed text-ink/80">
              This is the practice-growth system built only for psychiatric mental health
              nurse practitioners. Not a generic CRM. Not another ad platform. A calm, repeatable way to
              become the provider your community and their referral partners actually find.
            </p>

            <div className="mt-10 border-t border-line-sage pt-10">
              <h3 className="font-display text-[22px] font-medium leading-tight tracking-[-0.01em] text-forest">
                Not another tool to manage. A system that works the way you do.
              </h3>
              <ul className="mt-7 space-y-6">
                {pillars.map((p, i) => (
                  <li key={p.title} data-reveal className="reveal flex items-start gap-4" style={{ transitionDelay: `${i * 80}ms` }}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line-sage bg-white text-primary">
                      {p.icon}
                    </span>
                    <div>
                      <h4 className="text-[16px] font-semibold text-forest">{p.title}</h4>
                      <p className="mt-1 text-[14.5px] leading-relaxed text-ink-muted">{p.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-6 lg:col-start-7">
            <h3 className="font-display text-[22px] font-medium leading-tight tracking-[-0.01em] text-forest sm:text-[24px]">
              Marketing wasn&rsquo;t in your training. It shows up in your schedule anyway.
            </h3>
            <p className="mt-4 text-[16px] leading-relaxed text-ink/80">
              The ramp-up to a full caseload takes most psychiatric NPs anywhere from four months to
              three years. Here are the four reasons it drags, and the four things we fix.
            </p>
            <ol className="mt-8 divide-y divide-line-sage border-y border-line-sage">
              {painPoints.map((p, i) => (
                <li key={p.title} data-reveal className="reveal grid grid-cols-[48px_1fr] gap-3 py-6" style={{ transitionDelay: `${i * 80}ms` }}>
                  <span className="font-display text-[14px] font-semibold text-clay-deep">0{i + 1}</span>
                  <div>
                    <h4 className="text-[17px] font-semibold leading-snug text-forest">{p.title}</h4>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-muted">{p.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}


/* ------------------------------------------------------------------ */
/* 4. JOURNEY STAGES (the GHL-style customer-lifecycle framework)      */
/* ------------------------------------------------------------------ */
type Stage = {
  n: string;
  key: string;
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  tagline: string;
  features: string[];
};

const attributionSources = [
  { label: 'Referrals', pct: 58, color: 'bg-primary' },
  { label: 'Directories', pct: 27, color: 'bg-clay' },
  { label: 'Your website', pct: 15, color: 'bg-forest' },
];

function AttributionCard() {
  return (
    <div className="rounded-[20px] border border-line bg-white p-6 shadow-soft">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-muted">New patients this month</span>
        <span className="rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">Example</span>
      </div>
      <div className="mt-2 font-display text-[40px] font-medium leading-none tracking-tight text-forest">14</div>
      <div className="mt-5 flex h-2.5 overflow-hidden rounded-full bg-mist">
        {attributionSources.map((s) => (
          <span key={s.label} className={`${s.color} h-full`} style={{ width: `${s.pct}%` }} />
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {attributionSources.map((s) => (
          <li key={s.label} className="flex items-center justify-between text-[13.5px] text-ink/80">
            <span className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${s.color}`} />
              {s.label}
            </span>
            <span className="font-semibold text-forest">{s.pct}%</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-[12.5px] text-ink-muted">
        <Check className="h-3.5 w-3.5 text-primary" /> You always know what actually filled the slot
      </div>
    </div>
  );
}

const stages: Stage[] = [
  {
    n: '01',
    key: 'found',
    icon: <Globe className="h-5 w-5" />,
    eyebrow: 'Get found',
    title: 'Be the practice patients and referrers actually find',
    tagline: 'Stop renting one directory slot. Own a real digital presence across every place a psychiatric patient looks.',
    features: [
      'Publish your practice website on a shared address; self-serve custom domains are coming soon',
      '12 directory listings written and set up for you (Psychology Today, Zocdoc, Healthgrades & more)',
      'Google Business Profile set up so you rank in local search',
      'Specialty pages built for how patients actually search',
      'Free visibility audit. See exactly where you show up today',
    ],
  },
  {
    n: '02',
    key: 'referrals',
    icon: <Users className="h-5 w-5" />,
    eyebrow: 'Build referrals',
    title: 'Turn therapists, PCPs and discharge planners into a steady stream',
    tagline: 'The single most reliable channel psychiatric NPs have, finally made systematic instead of accidental.',
    features: [
      'Searchable database of referral partners near your practice',
      'Real-pen handwritten introductions, previewed and approved by you',
      'Outreach and thank-you drafts you can make your own',
      'A simple CRM that keeps every relationship warm',
      'Automatic follow-up reminders so no partner goes cold',
      'Track which partners send patients and reciprocate',
    ],
  },
  {
    n: '03',
    key: 'schedule',
    icon: <CalendarCheck className="h-5 w-5" />,
    eyebrow: 'Fill your schedule',
    title: 'Fewer empty slots, far less back-and-forth',
    tagline: 'Booking, intake and attribution in one place, so the schedule fills and you know exactly why.',
    features: [
      'Online booking and digital intake patients can complete before day one',
      'Automated appointment reminders that cut no-shows',
      'Attribution: know whether each patient came from a referral, a directory or your site',
      'A 15-minute daily plan. The few high-leverage tasks that keep growth moving',
    ],
  },
  {
    n: '04',
    key: 'grow',
    icon: <GraduationCap className="h-5 w-5" />,
    eyebrow: 'Grow with confidence',
    title: 'The business skills your program skipped (without the sales-y feeling)',
    tagline: 'Learn the growth side of practice ownership at your own pace, and turn happy patients into more of them.',
    features: [
      'Free Growth Academy. Short courses with real certificates',
      'Automated, HIPAA-aware review requests to build reputation',
      'Reputation management across the directories that matter',
      'Content and outreach templates so you never start from a blank page',
    ],
  },
];

function JourneySection() {
  return (
    <section id="journey" className="relative">
      <div className={`${COL} py-16 lg:py-[112px]`}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-[110px]">
              <p className="text-[12.5px] font-semibold uppercase tracking-[0.18em] text-primary">The path to a full practice</p>
              <h2 className="mt-4 font-display text-[34px] font-medium leading-[1.05] tracking-[-0.025em] text-forest sm:text-[44px]">
                Four stages. One calm system.
              </h2>
              <p className="mt-5 text-[16px] leading-relaxed text-ink/80">
                Everything is organized around how a psychiatric practice actually grows. Not a pile of
                features you have to assemble yourself.
              </p>
              <div className="mt-8">
                <AttributionCard />
              </div>
            </div>
          </div>

          <div className="divide-y divide-line border-y border-line lg:col-span-7 lg:col-start-6">
            {stages.map((s) => (
              <article key={s.key} data-reveal className="reveal grid gap-4 py-10 sm:grid-cols-[72px_1fr]">
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Stage</span>
                  <span className="block font-display text-[34px] font-medium leading-none text-primary">{s.n}</span>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-primary">
                    <span className="text-primary">{s.icon}</span>
                    {s.eyebrow}
                  </div>
                  <h3 className="mt-2 font-display text-[22px] font-medium leading-[1.15] tracking-[-0.02em] text-forest sm:text-[26px]">
                    {s.title}
                  </h3>
                  <p className="mt-3 text-[15.5px] leading-relaxed text-ink/80">{s.tagline}</p>
                  <ul className="mt-5 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                    {s.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-[14px] leading-snug text-ink/85">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}


/* ------------------------------------------------------------------ */
/* 5. TESTIMONIALS                                                     */
/* ------------------------------------------------------------------ */
const reviews = [
  {
    name: 'Jaydee Alan Lopez',
    date: 'May 14',
    src: 'https://cdn.abacus.ai/images/511edbf4-b17b-4553-aed2-a7d729fb8990.png',
    quote: 'I have an amazing experience with this company.',
    reactions: 1,
    story:
      'Jaydee opened his practice with an empty calendar and no idea how to get patients without buying ads. We got his profile listed everywhere at once and put him in front of local referrers. His first self-referred bookings came in within weeks. Today he is booked out and starting a waitlist.',
    outcome: 'Booked out · zero ad spend',
  },
  {
    name: 'Maria Robinson',
    date: 'Apr 17',
    src: 'https://cdn.abacus.ai/images/fd7f62b4-1d35-4bc4-b3e5-6e54c00e5d2d.png',
    quote:
      'If you’re an NP looking to start your own practice, this is a great place to begin. They guide you through everything and make sure you’re set up the right way from the start.',
    reactions: 1,
    story:
      'Maria left a hospital role terrified of the business side. She is a clinician, not a marketer, and never wanted to become one. The step-by-step setup launched her practice the right way and handed her a short daily plan. She filled her schedule in about eight weeks without touching a single ad platform.',
    outcome: 'Full schedule in ~8 weeks',
  },
  {
    name: 'Natalia Winters',
    date: 'Apr 17',
    src: 'https://cdn.abacus.ai/images/e971b172-8d8a-4e62-9979-b8b066855a84.png',
    quote:
      'Very efficient service. Everything was handled quickly, and I was matched with a great collaborating physician. The whole process felt smooth and stress-free.',
    reactions: 1,
    story:
      'Natalia was drowning: clinician, biller, scheduler and marketer all at once. We took the setup off her plate and replaced the overwhelm with a 15-minute daily plan. Now she spends her days seeing patients instead of wrestling spreadsheets.',
    outcome: 'Setup handled end-to-end',
  },
  {
    name: 'Louis Reyes',
    date: 'Apr 17',
    src: 'https://cdn.abacus.ai/images/f0b1c7d4-19b6-4798-ae83-b00df4f91f48.png',
    quote:
      'One thing I really appreciate is their transparent pricing. No surprise fees or hidden costs like I’ve seen with other services. It made budgeting much easier when starting out.',
    reactions: 1,
    story:
      'Louis had been burned before by services whose fees kept climbing. Flat, transparent pricing let him budget with confidence while he built. He shifted his patient flow from expensive ads to warm referrals. He stopped worrying about what next month would cost.',
    outcome: 'Predictable costs, referral-driven',
  },
  {
    name: 'Ashley Nicole',
    date: 'Jan 8',
    src: 'https://cdn.abacus.ai/images/c538a48d-8991-4ff2-a4d3-16e3fac00590.png',
    quote:
      'I started using this service for both Pennsylvania and North Carolina and it’s been a great experience. Having the same MD across states is a huge plus, my coordinator has been wonderful, responsive and proactive, and the website has been easy to follow and navigate.',
    reactions: 2,
    story:
      'Ashley is growing across two states at once. Owning her website and staying visible in every directory in both markets made scaling feel manageable instead of chaotic. A coordinator who escalates fast means nothing slips through the cracks. Both practices are filling.',
    outcome: 'Growing in 2 states',
  },
  {
    name: 'Karen Whitfield',
    date: 'Feb 3',
    src: 'https://cdn.abacus.ai/images/7e9610b2-1af5-4437-a1c5-06b9d175de99.png',
    quote:
      'Psychology Today just stopped bringing patients in for me. Getting listed everywhere and building real referral relationships turned it around. My schedule now fills from people who actually know my work.',
    reactions: 3,
    story:
      'When the directories Karen relied on went quiet, we rebuilt her patient flow around relationships instead of algorithms. A website in her name, listings across the web, and outreach templates for the therapists and PCPs nearby. Her calendar fills from referrers who trust her.',
    outcome: 'Off Psych Today, fully referred',
  },
];

const FEATURED_REVIEW = 1;
const COMPACT_REVIEWS = [2, 3, 5];

function Testimonials() {
  const featured = reviews[FEATURED_REVIEW];
  return (
    <section className="border-y border-line-sage bg-mist">
      <div className={`${COL} py-16 lg:py-[112px]`}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.18em] text-primary">Reviews &amp; Testimonials</p>
            <h2 className="mt-4 font-display text-[34px] font-medium leading-[1.05] tracking-[-0.025em] text-forest sm:text-[44px]">
              Real NPs. Real recommendations. Real full schedules.
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-ink/80">
              Recommendations from practitioners who started right here, and where each of them is now.
            </p>
          </div>
          <Link href="/testimonials" className="inline-flex items-center gap-2 text-[15px] font-semibold text-forest hover:text-primary">
            Read all {reviews.length} recommendations <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <figure data-reveal className="reveal mt-12 grid overflow-hidden rounded-[28px] border border-line bg-white shadow-soft lg:grid-cols-12">
          <div className="p-7 sm:p-10 lg:col-span-8 lg:p-12">
            <Quote className="h-8 w-8 text-clay" aria-hidden="true" />
            <blockquote className="mt-5 font-display text-[22px] font-medium leading-[1.3] tracking-[-0.015em] text-forest sm:text-[30px]">
              &ldquo;{featured.quote}&rdquo;
            </blockquote>
            <figcaption className="mt-8 flex items-center gap-4">
              <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-mist">
                <Image src={featured.src} alt={featured.name} fill className="object-cover" />
              </span>
              <div>
                <div className="text-[15px] font-semibold text-forest">{featured.name}</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-muted">
                  <span>{featured.date}</span>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3 w-3 fill-current text-primary" /> Recommends NP Collaborator
                  </span>
                </div>
              </div>
            </figcaption>
          </div>
          <div className="border-t border-line bg-paper p-7 sm:p-10 lg:col-span-4 lg:border-l lg:border-t-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-clay-deep">Where they are now</p>
            <p className="mt-3 text-[14.5px] leading-relaxed text-ink/85">{featured.story}</p>
            <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-clay-soft px-3 py-1 text-[12.5px] font-semibold text-clay-deep">
              <CalendarCheck className="h-3.5 w-3.5" /> {featured.outcome}
            </span>
          </div>
        </figure>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {COMPACT_REVIEWS.map((idx, i) => {
            const r = reviews[idx];
            return (
              <figure
                key={r.name}
                data-reveal
                className="reveal flex h-full flex-col rounded-[20px] border border-line bg-white p-7"
                style={{ transitionDelay: `${i * 90}ms` }}
              >
                <blockquote className="text-[15.5px] leading-relaxed text-ink/85">&ldquo;{r.quote}&rdquo;</blockquote>
                <figcaption className="mt-auto flex items-center gap-3 pt-6">
                  <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-mist">
                    <Image src={r.src} alt={r.name} fill className="object-cover" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-semibold text-forest">{r.name}</div>
                    <div className="truncate text-[12.5px] text-ink-muted">{r.outcome}</div>
                  </div>
                </figcaption>
              </figure>
            );
          })}
        </div>

        <p className="mt-8 text-[12.5px] text-ink-muted">
          Recommendations shared by NP Collaborator members. “Where they are now” summaries are illustrative of typical member journeys; individual results vary.
        </p>
      </div>
    </section>
  );
}


/* ------------------------------------------------------------------ */
/* 6. PRICING                                                          */
/* ------------------------------------------------------------------ */
function PricingSection({ onSelectPlan }: { onSelectPlan: (id: string) => void }) {
  return (
    <section id="pricing" className="relative">
      <div className="py-16 lg:py-[112px]">
        <GlassPricingPlans onSelectPlan={onSelectPlan} />
      </div>
    </section>
  );
}


/* ------------------------------------------------------------------ */
/* 7. TRUST / REASSURANCE (rendered inside the closing CTA panel)      */
/* ------------------------------------------------------------------ */
const reassurances = [
  { icon: <Clock className="h-5 w-5" />, title: 'Live before your next appointment', body: 'Your website and first listings can be up the same day you sign up.' },
  { icon: <Search className="h-5 w-5" />, title: 'A free visibility audit first', body: 'See exactly where you appear today before you decide to pay for anything.' },
  { icon: <Building2 className="h-5 w-5" />, title: 'No markup on directory fees', body: 'Where directories charge, you pay them directly. We never add a margin.' },
];

function ReassuranceAside() {
  return (
    <ul className="space-y-6">
      {reassurances.map((r) => (
        <li key={r.title} className="flex items-start gap-3">
          <span className="mt-0.5 shrink-0 text-clay-light">{r.icon}</span>
          <div>
            <h3 className="text-[15px] font-semibold text-white">{r.title}</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-white/65">{r.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}


/* ------------------------------------------------------------------ */
/* MAIN                                                                */
/* ------------------------------------------------------------------ */
export function LandingPageRedesign({ showDomainLink = false }: { showDomainLink?: boolean }) {
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [loading, setLoading] = useState(false);
  const { showAuth, setShowAuth, authTab, setAuthTab, closeAuth } = useLandingAuth();
  const [intent, setIntent] = useState<string | null>(null);
  const [chosenTier, setChosenTier] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  // Exact destination only; do not introduce an arbitrary redirect target.
  const domainReturn = showDomainLink && searchParams?.get('returnTo') === '/domains';

  useEffect(() => {
    const it = searchParams?.get('intent');
    if (it) setIntent(it);
    const plan = searchParams?.get('plan');
    setChosenTier(plan ?? null);
  }, [searchParams]);

  // Scroll reveal — gently fade/rise elements marked [data-reveal] into view.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (els.length === 0) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const openAuth = (tab: 'signup' | 'login' = 'signup', tier: string | null = null) => {
    setAuthTab(tab);
    setChosenTier(tier);
    setShowAuth(true);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await signIn('credentials', { email: loginEmail, password: loginPassword, redirect: false });
      if (result?.error) toast.error('Invalid email or password');
      else router.replace(domainReturn ? '/domains' : '/dashboard');
    } catch {
      toast.error('Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: signupEmail,
          password: signupPassword,
          name: signupName,
          signupSource: intent === 'website' ? 'website' : intent === 'referrals' ? 'referrals' : undefined,
          landingVariant: 'redesign',
          interestedPlan: chosenTier ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error ?? 'Signup failed');
        return;
      }
      const result = await signIn('credentials', { email: signupEmail, password: signupPassword, redirect: false });
      if (result?.error) toast.error('Account created but login failed. Please sign in.');
      else router.replace(domainReturn ? '/domains' : chosenTier && chosenTier !== 'free' ? `/checkout?plan=${encodeURIComponent(chosenTier)}` : '/onboarding');
    } catch {
      toast.error('Signup failed');
    } finally {
      setLoading(false);
    }
  };

  const authInputCls = 'h-11 rounded-xl border-line bg-white text-ink focus-visible:ring-primary/20';

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'NP Sprout',
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            description:
              'Practice-growth platform for psychiatric mental health nurse practitioners: practice websites, directory listings, referral relationships, and real-pen handwritten mail you review and approve.',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          }),
        }}
      />

      {showAuth && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-forest/50 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md rounded-[28px] border border-line bg-white p-6 shadow-lift max-h-[90dvh] overflow-y-auto sm:p-8">
            <button onClick={closeAuth} aria-label="Close" className="absolute right-4 top-4 text-ink-muted hover:text-forest">
              <X className="h-5 w-5" />
            </button>
            <h2 className="font-display text-[22px] font-medium tracking-[-0.01em] text-forest mb-1">
              {chosenTier && chosenTier !== 'free'
                ? 'Start your plan'
                : intent === 'website'
                ? 'Build your practice website'
                : intent === 'referrals'
                ? 'Start your referral network'
                : 'Create your free account'}
            </h2>
            <p className="text-sm text-ink-muted mb-3">
              {chosenTier && chosenTier !== 'free'
                ? 'Create your free account first. You can switch plans from Settings once you’re in.'
                : 'Create your free account. Your website can be live in minutes.'}
            </p>
            <div className="mb-4 flex flex-wrap gap-1.5">
              {['No credit card', 'Built for PMHNPs only', 'HIPAA-aware copy'].map((p) => (
                <span key={p} className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-ink/75">
                  <Check className="h-3 w-3 text-primary" />
                  {p}
                </span>
              ))}
            </div>
            <Tabs value={authTab} onValueChange={(v) => setAuthTab(v as 'signup' | 'login')}>
              <TabsList className="w-full bg-mist">
                <TabsTrigger value="signup" className="flex-1">Sign Up</TabsTrigger>
                <TabsTrigger value="login" className="flex-1">Sign In</TabsTrigger>
              </TabsList>
              <TabsContent value="login">
                <AccountSignInOptions mode="signin" className="mt-4" />
                <form onSubmit={handleLogin} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="rd-login-email">Email</Label>
                    <Input id="rd-login-email" type="email" placeholder="your@email.com" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required className={authInputCls} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rd-login-password">Password</Label>
                    <Input id="rd-login-password" type="password" placeholder="••••••••" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required className={authInputCls} />
                  </div>
                  <Button type="submit" className="h-11 w-full rounded-full bg-primary text-white hover:bg-brand-700" disabled={loading}>
                    {loading ? 'Signing in…' : 'Sign In'}
                  </Button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <AccountSignInOptions mode="signup" className="mt-4" />
                <form onSubmit={handleSignup} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="rd-signup-name">Full name</Label>
                    <Input id="rd-signup-name" placeholder="Jane Smith, PMHNP-BC" value={signupName} onChange={(e) => setSignupName(e.target.value)} required className={authInputCls} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rd-signup-email">Email</Label>
                    <Input id="rd-signup-email" type="email" placeholder="your@email.com" value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)} required className={authInputCls} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rd-signup-password">Password</Label>
                    <Input id="rd-signup-password" type="password" placeholder="Min 6 characters" value={signupPassword} onChange={(e) => setSignupPassword(e.target.value)} required minLength={6} className={authInputCls} />
                  </div>
                  <Button type="submit" className="h-11 w-full rounded-full bg-primary text-white hover:bg-brand-700" disabled={loading}>
                    {loading ? 'Creating account…' : 'Create free account'}
                  </Button>
                  <p className="text-center text-[11px] text-ink-muted">No phone number. No sales call. Cancel anytime.</p>
                </form>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      )}

      <GlassPageShell closingAside={<ReassuranceAside />}>
        <HeroRedesign onStartFree={() => openAuth('signup')} />
        <MissionProblemSection />
        <JourneySection />
        {showDomainLink && <CustomDomainShowcase />}
        <HandwrittenMailSpotlight />
        <DemoReferralBand />
        <Testimonials />
        <PricingSection onSelectPlan={(id) => openAuth('signup', id)} />
      </GlassPageShell>

      <CookieConsent />
    </>
  );
}
