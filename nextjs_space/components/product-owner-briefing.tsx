'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Globe,
  MapPin,
  Mail,
  Layers,
  Sparkles,
  Target,
  Compass,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Lock,
  ClipboardList,
  TrendingUp,
  Users,
} from 'lucide-react';

/* ---------------------------------------------------------------- helpers */

function FadeIn({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#23864f]">
      {children}
    </p>
  );
}

function SectionTitle({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
}) {
  return (
    <div className="max-w-3xl">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#181e25] sm:text-4xl">
        {title}
      </h2>
      {intro ? (
        <p className="mt-4 text-lg leading-relaxed text-[#181e25]/70">{intro}</p>
      ) : null}
    </div>
  );
}

/* --------------------------------------------------------------- content */

const TOC = [
  { id: 'arc', label: 'The 48-hour arc' },
  { id: 'variations', label: 'Homepage variations' },
  { id: 'landing', label: 'Landing pages' },
  { id: 'listings', label: 'Directory listings' },
  { id: 'competitor', label: 'Blume Health' },
  { id: 'channels', label: 'Channel strategy' },
  { id: 'pricing', label: 'Pricing (open)' },
  { id: 'next', label: 'Your first week' },
];

const HERO_STATS = [
  { value: '9', label: 'releases shipped in ~48 hours' },
  { value: '3', label: 'homepage variations live & split-testable' },
  { value: '12', label: 'directories wired into the listings engine' },
  { value: '1', label: 'canonical pricing source, live at /pricing' },
];

const ARC_TRACKS = [
  {
    icon: Globe,
    track: 'Track A — Homepage & A/B testing',
    blurb:
      'Three real homepages we can point traffic at, with a split test and the plumbing to attribute signups.',
    items: [
      'Ownership homepage (B) + 50/50 split test, Starter tier, free Visibility Check, Google sign-in, llms.txt',
      'Variation A2 — the original page re-set in the editorial design language',
      'Interactive “How it works” on the default page + a design pass on the original (A1)',
    ],
  },
  {
    icon: Sparkles,
    track: 'Track B — Landing-page streamlining',
    blurb:
      'A calmer, warmer, more honest front door — same claims, better first impression.',
    items: [
      'Public pages decolorized to one calm navy palette (no more “template” rainbow)',
      'Practice-websites hero rebuilt to show a real site mock; handwritten-card proof added to referrals',
      'Warmth pass — real-feeling provider photography + gentle motion across every homepage & public page',
    ],
  },
  {
    icon: MapPin,
    track: 'Track C — Directory Listings engine',
    blurb:
      'A brand-new capability: get an NP listed everywhere patients search — in their name.',
    items: [
      'The engine — free Google visibility audit, pre-written copy pack, self-serve + assisted lanes, admin ops console',
      'Re-pitched to one form — “tell us once, we write / claim / publish, our team fills the gaps”',
      'A dedicated /directory-listings landing page, plus Listings surfaced in every top nav & footer',
    ],
  },
];

const VARIATIONS = [
  {
    tag: 'A1 · Original',
    href: '/?v=original',
    title: 'The original page, cleaned up',
    body:
      'Every word, section and order of the first homepage — restyled to a single navy accent, ink text, warm neutral bands and hairline cards so it no longer reads like a colorful template.',
    note: 'Best for: a familiar, conversion-tested baseline.',
  },
  {
    tag: 'A2 · Original, redesigned',
    href: '/?v=original-enhanced',
    title: 'Same words, editorial design',
    body:
      'The original copy re-set in the typography-led design language — bigger type, hairline rules, numbered lists, warm bands. A more premium take on the exact same message.',
    note: 'Best for: testing whether design alone lifts the original copy.',
  },
  {
    tag: 'B · Simplified',
    href: '/?v=ownership',
    title: 'Plain language, outcomes first',
    body:
      'Rewritten around outcomes (“More patients. Less marketing.”) in a six-section layout with an interactive “How it works.” This is the default visitors see today.',
    note: 'Best for: the clearest, least-jargon first impression. Current default.',
    isDefault: true,
  },
];

const BLUME_TIERS = [
  { tier: 'Free', price: '$0', included: '2 directories' },
  { tier: 'Basic', price: '$24/mo', included: '6 directories · 1 profile update / mo' },
  {
    tier: 'Plus',
    price: '$45/mo',
    included: '20 directories · 3 updates / mo · Psychology Today optimization · Google posts',
  },
  { tier: 'Add-ons', price: 'quoted', included: 'website, social, ads' },
];

const OUR_TIERS = [
  { tier: 'Free', price: '$0', included: '2 directories + a starter website & referral tools' },
  { tier: 'Starter', price: '$99/mo', included: '8 directories + full website, referral network, card studio (member rate $49/mo)' },
  { tier: 'Pro', price: '$199/mo', included: '12 directories incl. done-for-you Google / Apple / Bing / Zocdoc (member rate $99/mo)' },
];

const BLUME_STRENGTHS = [
  'The service promise — “don’t make me do it” — is exactly what solo clinicians want. Our one-form pivot is a recognition they read the customer correctly.',
  'A human-reviewed free audit (“reviewed by a real person, in 24 hours”) is a strong lead magnet with a built-in sales conversation.',
  'Directory breadth (“40+”) reads well on a pricing page, even if most of it is syndication.',
  'Entry price points ($24 / $45) undercut our Starter / Pro — so any comparison has to be whole-product, not listings-vs-listings.',
];

const BLUME_WEAKNESS = [
  {
    theirs: 'Update caps (1–3 per month) — humans logging in, labor-rationed',
    ours: 'Unlimited updates: re-submit the form, the system regenerates copy, adapters or the team apply it',
  },
  {
    theirs: 'No attribution — you can’t tell which of 40 directories actually works',
    ours: 'A tracked link per directory, clicks visible in the tracker; bookings attributable later',
  },
  {
    theirs: 'Generic mental-health positioning (therapists, counselors, NPs all the same)',
    ours: 'PMHNP / telehealth-specific — service-area verification, NPI-driven claims, prescriber-appropriate copy',
  },
  {
    theirs: 'Ownership ambiguity — who holds the logins?',
    ours: 'Every listing created in the NP’s name; we manage, we don’t own — nothing to hand back that isn’t already theirs',
  },
  {
    theirs: 'Possible referral margin on “premium” channels',
    ours: 'Directory fees paid directly to directories, never marked up — stated on every card',
  },
];

const CHANNELS = [
  {
    icon: MapPin,
    name: 'Directory listings',
    effort: 'Low ongoing effort',
    payoff: 'Foundational — modest on its own',
    read:
      'Part of the puzzle, not the whole answer. Set-and-forget under-performs; the value shows up when you rotate ZIPs and keep optimizing the profiles. Think table stakes: you need to be findable before anything else pays off.',
    accent: '#23864f',
  },
  {
    icon: Mail,
    name: 'Referral outreach',
    effort: 'Higher, ongoing effort',
    payoff: 'Does a bit better',
    read:
      'Consistently outperforms directories on results — but it’s real, relationship-driven work that never fully automates. The lever with the most upside, and the one that most needs the product to make the work lighter.',
    accent: '#1c6d41',
  },
  {
    icon: Globe,
    name: 'The website you own',
    effort: 'One-time build, light upkeep',
    payoff: 'The asset everything points to',
    read:
      'Both channels above ultimately point patients somewhere. A site the NP owns — not a rented profile — is where visibility and referrals convert, and it’s the piece competitors treat as an afterthought add-on.',
    accent: '#181e25',
  },
];

const ASSIGNMENTS = [
  {
    icon: Users,
    title: 'Evaluate Blume Health, end to end',
    body:
      'They tell the market they have ~450 clients (David’s figure — unverified on our side). Go in as a prospect: book the demo, take their free audit, and map what “40+ directories” really is. Come back with a triangulated read on their size, coverage and where they’re genuinely better.',
  },
  {
    icon: TrendingUp,
    title: 'Pressure-test our pricing',
    body:
      'Decision made: we hold on whole-product value. Public list price is Starter $99 / Pro $199, with a standing NP Collaborator member rate of $49 / $99 shown as strikethrough (member view is the default, since we are advertising to existing clients). Their entry tiers ($24 / $45) sit below our list price, but we include the website, referrals, cards and the academy. One canonical pricing source now feeds every page (/pricing).',
  },
  {
    icon: Compass,
    title: 'Form a point of view on channel weighting',
    body:
      'Directories are the foundation, referral outreach has the upside, the website is the asset. How should we package and price each so a solo PMHNP buys the right combination — and so the pricing reflects where the real work (and value) is?',
  },
];

/* --------------------------------------------------------------- page */

export function ProductOwnerBriefing() {
  return (
    <div className="min-h-screen bg-[#fcfcfc] text-[#181e25] antialiased">
      {/* ---------------------------------------------------------- hero */}
      <header className="relative overflow-hidden bg-[#23864f] text-white">
        <div className="absolute inset-0 opacity-[0.06]" aria-hidden>
          <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <FadeIn>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium tracking-wide">
              <Lock className="h-3.5 w-3.5" />
              Confidential · internal briefing · unlisted link
            </div>
          </FadeIn>
          <FadeIn delay={0.05}>
            <h1 className="mt-6 max-w-3xl font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
              Product Owner briefing:{' '}
              <span className="font-serif italic text-white/90">where we are after 48 hours</span>
            </h1>
          </FadeIn>
          <FadeIn delay={0.1}>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/80">
              Welcome aboard. This is the fast, honest version of everything we’ve
              shipped and re-thought in the last two days — the homepage variations,
              the streamlined landing pages, the new directory-listings engine, what
              we’ve learned about the competitor, and the one decision we’ve left open
              for you: pricing.
            </p>
          </FadeIn>

          <FadeIn delay={0.15}>
            <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/15 bg-white/10 sm:grid-cols-4">
              {HERO_STATS.map((s) => (
                <div key={s.label} className="bg-[#23864f]/40 p-5">
                  <div className="font-display text-3xl font-semibold">{s.value}</div>
                  <div className="mt-1 text-xs leading-snug text-white/70">{s.label}</div>
                </div>
              ))}
            </div>
          </FadeIn>

          <FadeIn delay={0.2}>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#arc"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#23864f] transition hover:bg-white/90"
              >
                Start the walk-through <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/?v=ownership"
                target="_blank"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Open the live homepage <ExternalLink className="h-4 w-4" />
              </Link>
            </div>
          </FadeIn>
        </div>
      </header>

      {/* ------------------------------------------------------ toc (sticky) */}
      <nav className="sticky top-0 z-20 border-b border-black/5 bg-[#fcfcfc]/90 backdrop-blur">
        <div className="mx-auto max-w-6xl overflow-x-auto px-5">
          <ul className="flex gap-1 py-2">
            {TOC.map((t) => (
              <li key={t.id}>
                <a
                  href={`#${t.id}`}
                  className="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-[#181e25]/60 transition hover:bg-[#f6f3ee] hover:text-[#23864f]"
                >
                  {t.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-5">
        {/* -------------------------------------------------- the 48h arc */}
        <section id="arc" className="scroll-mt-16 py-16 sm:py-20">
          <FadeIn>
            <SectionTitle
              eyebrow="What happened"
              title="Two days, three tracks of work"
              intro="Everything below shipped and is live now. It falls into three parallel tracks — the homepage experiments, the landing-page polish, and one entirely new capability."
            />
          </FadeIn>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {ARC_TRACKS.map((t, i) => (
              <FadeIn key={t.track} delay={i * 0.08}>
                <div className="flex h-full flex-col rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f6f3ee] text-[#23864f]">
                    <t.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-[#181e25]">
                    {t.track}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#181e25]/60">{t.blurb}</p>
                  <ul className="mt-4 space-y-2.5 border-t border-black/5 pt-4">
                    {t.items.map((it) => (
                      <li key={it} className="flex gap-2.5 text-sm leading-relaxed text-[#181e25]/75">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#23864f]" />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </FadeIn>
            ))}
          </div>
        </section>

        {/* -------------------------------------------------- variations */}
        <section id="variations" className="scroll-mt-16 border-t border-black/5 py-16 sm:py-20">
          <FadeIn>
            <SectionTitle
              eyebrow="Homepage variations"
              title="Three real homepages, one switch"
              intro="We can point any visitor at any of these, run a 50/50 split, and attribute signups back to the variation that earned them. All three now carry the same warm provider imagery and gentle motion."
            />
          </FadeIn>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {VARIATIONS.map((v, i) => (
              <FadeIn key={v.tag} delay={i * 0.08}>
                <div className="flex h-full flex-col rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#23864f]">
                      {v.tag}
                    </span>
                    {v.isDefault ? (
                      <span className="rounded-full bg-[#23864f] px-2 py-0.5 text-[10px] font-semibold text-white">
                        Default
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold text-[#181e25]">
                    {v.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[#181e25]/70">{v.body}</p>
                  <p className="mt-3 text-xs italic text-[#181e25]/50">{v.note}</p>
                  <Link
                    href={v.href}
                    target="_blank"
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#23864f] transition hover:gap-2.5"
                  >
                    Preview this version <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </FadeIn>
            ))}
          </div>
          <FadeIn>
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-black/5 bg-[#f6f3ee] p-5 text-sm leading-relaxed text-[#181e25]/75">
              <Layers className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#23864f]" />
              <p>
                <span className="font-semibold text-[#181e25]">How the split test works:</span>{' '}
                in split mode each visitor is pinned to one variation for 90 days; we record
                exposures and any signups attributed to it, and the read-out lives in Admin →
                Config. Today the split runs B vs. A1; A2 is available to preview and can be added.
              </p>
            </div>
          </FadeIn>
        </section>

        {/* -------------------------------------------------- landing pages */}
        <section id="landing" className="scroll-mt-16 border-t border-black/5 py-16 sm:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <FadeIn>
              <SectionTitle
                eyebrow="Streamlined front door"
                title="Calmer, warmer, more honest"
                intro="We kept every claim but changed how the pages feel. The goal: look like a real product built for nurse practitioners, not a colorful template — without inventing a single testimonial or metric."
              />
              <ul className="mt-6 space-y-4">
                {[
                  ['Decolorized to one palette', 'The public pages dropped the multi-gradient “template” look for a single calm navy accent, ink text and warm neutral bands.'],
                  ['Show, don’t tell', 'The practice-websites hero now shows a realistic site mock instead of empty space; the referral page adds honest, sourced handwritten-card benchmarks.'],
                  ['Warmth pass', 'Real-feeling photos of NPs actually running their practices — in an offset “Made for you” collage with gentle motion — across every homepage and public page.'],
                  ['One-form done-for-you', 'The listings pitch became “tell us once, we do the rest” instead of a workbench the NP has to maintain.'],
                ].map(([t, b]) => (
                  <li key={t} className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#23864f]" />
                    <div>
                      <div className="font-semibold text-[#181e25]">{t}</div>
                      <div className="text-sm leading-relaxed text-[#181e25]/65">{b}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </FadeIn>
            <FadeIn delay={0.1}>
              <div className="grid grid-cols-2 gap-4">
                <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-black/5 bg-[#f6f3ee] shadow-sm">
                  <Image
                    src="/images/providers/provider-headshot-latina.png"
                    alt="A psychiatric nurse practitioner"
                    fill
                    sizes="(max-width:1024px) 45vw, 280px"
                    className="object-cover"
                  />
                </div>
                <div className="relative mt-8 aspect-[3/4] overflow-hidden rounded-2xl border border-black/5 bg-[#f6f3ee] shadow-sm">
                  <Image
                    src="/images/providers/np-laptop-home-office.png"
                    alt="A nurse practitioner working on her practice from a home office"
                    fill
                    sizes="(max-width:1024px) 45vw, 280px"
                    className="object-cover"
                  />
                </div>
              </div>
            </FadeIn>
          </div>
        </section>

        {/* -------------------------------------------------- listings */}
        <section id="listings" className="scroll-mt-16 border-t border-black/5 py-16 sm:py-20">
          <FadeIn>
            <SectionTitle
              eyebrow="The new capability"
              title="Directory listings, done for them"
              intro="This is the biggest single addition of the last 48 hours — and the one that puts us head-to-head with the competitor below."
            />
          </FadeIn>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['One form, not a workbench', 'The NP tells us about their practice once. The system writes the copy, claims and publishes what it can, and routes the rest to our team.'],
              ['Free Google visibility audit', 'A no-signup check that shows what Google shows about them today — a lead magnet that opens the conversation.'],
              ['In the NP’s name', 'Every listing is created under the provider’s own account. We manage; we never own. Nothing to “hand back.”'],
              ['Tracked links', 'A tracked link per directory so we can eventually show which listings actually send patients — attribution the competitor doesn’t offer.'],
              ['Self-serve + assisted lanes', 'Simple directories the NP can do alone; the hard ones (Google, Apple, Bing, Zocdoc) are done-for-you on Pro.'],
              ['Admin ops console', 'An internal queue where intake requests land with the NP’s name, city, states and notes — plus a setup checklist and publisher registry.'],
            ].map(([t, b], i) => (
              <FadeIn key={t} delay={(i % 3) * 0.06}>
                <div className="flex h-full flex-col rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                  <h3 className="font-display text-base font-semibold text-[#181e25]">{t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#181e25]/65">{b}</p>
                </div>
              </FadeIn>
            ))}
          </div>
          <FadeIn>
            <Link
              href="/directory-listings"
              target="_blank"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#23864f] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1c6d41]"
            >
              Open the /directory-listings page <ExternalLink className="h-4 w-4" />
            </Link>
          </FadeIn>
        </section>

        {/* -------------------------------------------------- competitor */}
        <section id="competitor" className="scroll-mt-16 border-t border-black/5 py-16 sm:py-20">
          <FadeIn>
            <SectionTitle
              eyebrow="Competitor deep-dive"
              title={<>Blume Health <span className="font-serif italic text-[#181e25]/60">(a.k.a. “Bloom”)</span></>}
              intro="The closest thing to a direct competitor on the listings side. Everything here is either their own public claim or our inference — we have no independent verification, which is exactly why evaluating them is your first assignment."
            />
          </FadeIn>

          <FadeIn>
            <div className="mt-8 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-relaxed text-[#181e25]/80">
              <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
              <p>
                <span className="font-semibold text-[#181e25]">The headline claim to verify:</span>{' '}
                Blume tells the market they have around <span className="font-semibold">450 clients</span>{' '}
                (David’s figure). We could not confirm a client count, funding, or headcount from
                public sources. Treat 450 as a claim to triangulate, not a fact.
              </p>
            </div>
          </FadeIn>

          {/* positioning + pricing tables */}
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <FadeIn>
              <div className="h-full rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
                <h3 className="font-display text-lg font-semibold text-[#181e25]">Positioning</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#181e25]/70">
                  Tagline: <span className="italic">“Market your mental health practice without doing it yourself.”</span>{' '}
                  Core promise: <span className="font-semibold">“One profile · 40+ directories.”</span>{' '}
                  They target the whole mental-health field — therapists, counselors and PMHNPs
                  alike — and lead with <span className="font-semibold">service</span>: a human team
                  does the marketing for you. Secondary CTA is <span className="font-semibold">Book a Demo</span>,
                  plus a free audit “reviewed by a real person, in 24 hours.”
                </p>
              </div>
            </FadeIn>
            <FadeIn delay={0.06}>
              <div className="h-full rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
                <h3 className="font-display text-lg font-semibold text-[#181e25]">
                  What “40+ directories” really is
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#181e25]/70">
                  Of roughly 41 directories: about 9 are general local aggregators (any syndication
                  covers them), about 9 sit in the Healthgrades / WebMD ecosystem (one claim, then
                  syndicated), and roughly 20 are niche mental-health directories handled{' '}
                  <span className="font-semibold">manually</span>. The impressive count is really two
                  claims + one syndication push + a long tail of small manual listings.
                </p>
              </div>
            </FadeIn>
          </div>

          {/* pricing tables */}
          <FadeIn>
            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
                <div className="border-b border-black/5 bg-[#f6f3ee] px-5 py-3 text-sm font-semibold text-[#181e25]">
                  Blume’s published tiers
                </div>
                <table className="w-full text-sm">
                  <tbody>
                    {BLUME_TIERS.map((t) => (
                      <tr key={t.tier} className="border-b border-black/5 last:border-0">
                        <td className="px-5 py-3 font-semibold text-[#181e25]">{t.tier}</td>
                        <td className="px-5 py-3 font-display text-[#23864f]">{t.price}</td>
                        <td className="px-5 py-3 text-[#181e25]/65">{t.included}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
                <div className="border-b border-black/5 bg-[#23864f] px-5 py-3 text-sm font-semibold text-white">
                  Our current tiers (whole-product)
                </div>
                <table className="w-full text-sm">
                  <tbody>
                    {OUR_TIERS.map((t) => (
                      <tr key={t.tier} className="border-b border-black/5 last:border-0">
                        <td className="px-5 py-3 font-semibold text-[#181e25]">{t.tier}</td>
                        <td className="px-5 py-3 font-display text-[#23864f]">{t.price}</td>
                        <td className="px-5 py-3 text-[#181e25]/65">{t.included}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </FadeIn>
          <FadeIn>
            <p className="mt-3 text-xs italic text-[#181e25]/50">
              Note: their $24 / $45 entry points sit below our list price ($99 / $199) — but they sell
              listings as a service, while our price includes the website, referral network, card studio
              and the academy. NP Collaborator members pay $49 / $99. Any comparison has to be
              whole-product. Billing is not wired yet on our side.
            </p>
          </FadeIn>

          {/* strengths + weaknesses */}
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <FadeIn>
              <div className="h-full rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
                <h3 className="font-display text-lg font-semibold text-[#181e25]">Strengths to respect</h3>
                <ul className="mt-4 space-y-3">
                  {BLUME_STRENGTHS.map((s) => (
                    <li key={s} className="flex gap-2.5 text-sm leading-relaxed text-[#181e25]/75">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#23864f]" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </FadeIn>
            <FadeIn delay={0.06}>
              <div className="h-full rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
                <h3 className="font-display text-lg font-semibold text-[#181e25]">Where we win</h3>
                <ul className="mt-4 space-y-4">
                  {BLUME_WEAKNESS.map((w) => (
                    <li key={w.theirs} className="border-l-2 border-[#23864f]/20 pl-3">
                      <div className="text-xs font-medium uppercase tracking-wide text-[#181e25]/40">
                        Their gap
                      </div>
                      <div className="text-sm text-[#181e25]/70">{w.theirs}</div>
                      <div className="mt-1.5 text-xs font-medium uppercase tracking-wide text-[#23864f]/70">
                        Our answer
                      </div>
                      <div className="text-sm font-medium text-[#181e25]">{w.ours}</div>
                    </li>
                  ))}
                </ul>
              </div>
            </FadeIn>
          </div>
        </section>

        {/* -------------------------------------------------- channels */}
        <section id="channels" className="scroll-mt-16 border-t border-black/5 py-16 sm:py-20">
          <FadeIn>
            <SectionTitle
              eyebrow="Strategy adjustment"
              title="How the channels actually stack up"
              intro="The read we’ve settled on over the last two days. It shapes what we build next — and how we should think about pricing each piece."
            />
          </FadeIn>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {CHANNELS.map((c, i) => (
              <FadeIn key={c.name} delay={i * 0.08}>
                <div className="flex h-full flex-col rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: c.accent }}
                  >
                    <c.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-[#181e25]">{c.name}</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full bg-[#f6f3ee] px-2.5 py-1 text-xs font-medium text-[#181e25]/70">
                      {c.effort}
                    </span>
                    <span className="rounded-full bg-[#23864f]/10 px-2.5 py-1 text-xs font-medium text-[#23864f]">
                      {c.payoff}
                    </span>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-[#181e25]/70">{c.read}</p>
                </div>
              </FadeIn>
            ))}
          </div>
          <FadeIn>
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-black/5 bg-[#f6f3ee] p-5 text-sm leading-relaxed text-[#181e25]/75">
              <Target className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#23864f]" />
              <p>
                <span className="font-semibold text-[#181e25]">The one-line thesis:</span>{' '}
                directories get you found and are the foundation, but don’t move the needle much
                on their own unless you rotate and optimize them; referral outreach does a bit
                better on results but is meaningfully more work; and the website is the asset both
                channels point patients toward. Price and package with that hierarchy in mind.
              </p>
            </div>
          </FadeIn>
        </section>

        {/* -------------------------------------------------- pricing */}
        <section id="pricing" className="scroll-mt-16 border-t border-black/5 py-16 sm:py-20">
          <FadeIn>
            <div className="rounded-3xl bg-[#23864f] p-8 text-white sm:p-12">
              <Eyebrow>
                <span className="text-white/70">The decision we made</span>
              </Eyebrow>
              <h2 className="mt-3 max-w-3xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Pricing is set —{' '}
                <span className="font-serif italic text-white/90">hold on whole-product value</span>
              </h2>
              <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white/80">
                Decided: we hold on whole-product value. List price is Starter $99 / Pro $199, with a
                standing NP Collaborator member rate of $49 / $99 shown as strikethrough (member view is
                the default). Blume’s entry points ($24 / $45) sit below ours, and they compete on price
                for a narrower promise — we price a whole product (website + referrals + listings +
                academy) and lead with the member rate to existing clients.
              </p>
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {[
                  ['List price set', 'Starter $99 / Pro $199 — win on whole-product: the website, referrals, cards and academy they don’t include.'],
                  ['Member rate live', 'A standing NP Collaborator rate of $49 / $99 shown as strikethrough; member view is the default since we advertise to existing clients.'],
                  ['Still open', 'Whether to add a listings-led entry price near their $24, and how to package by channel over time. Billing is not wired yet.'],
                ].map(([t, b]) => (
                  <div key={t} className="rounded-2xl border border-white/15 bg-white/5 p-5">
                    <div className="font-display text-base font-semibold">{t}</div>
                    <div className="mt-2 text-sm leading-relaxed text-white/70">{b}</div>
                  </div>
                ))}
              </div>
            </div>
          </FadeIn>
        </section>

        {/* -------------------------------------------------- next / assignments */}
        <section id="next" className="scroll-mt-16 border-t border-black/5 py-16 sm:py-20">
          <FadeIn>
            <SectionTitle
              eyebrow="Your first week"
              title="Three things to dig into"
              intro="Concrete starting points — the fastest way to build your own point of view on where this goes next."
            />
          </FadeIn>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {ASSIGNMENTS.map((a, i) => (
              <FadeIn key={a.title} delay={i * 0.08}>
                <div className="flex h-full flex-col rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f6f3ee] text-[#23864f]">
                      <a.icon className="h-5 w-5" />
                    </div>
                    <span className="font-display text-2xl font-semibold text-[#181e25]/15">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-[#181e25]">{a.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#181e25]/70">{a.body}</p>
                </div>
              </FadeIn>
            ))}
          </div>

          {/* quick links */}
          <FadeIn>
            <div className="mt-10 rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-[#23864f]" />
                <h3 className="font-display text-lg font-semibold text-[#181e25]">Jump straight in</h3>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['Homepage — A1 (original)', '/?v=original'],
                  ['Homepage — A2 (redesigned)', '/?v=original-enhanced'],
                  ['Homepage — B (default)', '/?v=ownership'],
                  ['Directory listings page', '/directory-listings'],
                  ['Listing-services comparison', '/compare/listing-services'],
                  ['Full release notes', '/release-notes'],
                ].map(([label, href]) => (
                  <Link
                    key={href}
                    href={href}
                    target="_blank"
                    className="flex items-center justify-between rounded-lg border border-black/5 bg-[#fcfcfc] px-4 py-3 text-sm font-medium text-[#181e25] transition hover:border-[#23864f]/30 hover:text-[#23864f]"
                  >
                    {label}
                    <ExternalLink className="h-4 w-4 opacity-60" />
                  </Link>
                ))}
              </div>
              <p className="mt-4 text-xs italic text-[#181e25]/50">
                Deeper internal docs — the full listings platform spec and MVP strategy — are kept
                as working documents and can be shared with you directly; they’re not part of the
                public app.
              </p>
            </div>
          </FadeIn>
        </section>
      </main>

      {/* ---------------------------------------------------------- footer */}
      <footer className="border-t border-black/5 bg-[#f6f3ee]">
        <div className="mx-auto max-w-6xl px-5 py-10">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="font-display text-sm font-semibold text-[#181e25]">
                Product Owner briefing
              </div>
              <div className="mt-1 text-xs text-[#181e25]/55">
                Confidential · internal · unlisted link, not indexed by search engines.
              </div>
            </div>
            <div className="text-xs text-[#181e25]/50">
              Figures attributed to Blume are their own public claims or our inference, unverified.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
