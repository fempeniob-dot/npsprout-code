'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight, CheckCircle2, Clock, ShieldCheck, TrendingUp,
  Smartphone, Sparkles, LayoutTemplate, Rocket, Palette, ChevronDown,
  ListChecks, Stethoscope, Eye, Lock, Maximize2, Users,
} from 'lucide-react';
import { GALLERY_TEMPLATES, GALLERY_FILTERS, filterGalleryTemplates, type GalleryTemplate } from '@/lib/website-template-gallery';
import { cn } from '@/lib/utils';
import { TemplatePreviewFrame } from '@/components/template-preview-frame';
import { TemplatePreviewModal } from '@/components/template-preview-modal';
import { PracticeSiteMock } from '@/components/landing-v2/product-mocks';

const NAVY = '#23864f';

function demoDomain(t: GalleryTemplate): string {
  const base = (t.demo?.practiceName || t.name)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 22);
  return `${base || 'practice'}.com`;
}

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

const STATS = [
  { icon: TrendingUp, stat: '8–20%', label: 'of visitors book when a site is built to convert' },
  { icon: Smartphone, stat: '60%+', label: 'of patients search for care on their phone first' },
  { icon: Clock, stat: '~5 min', label: 'to a published, patient-ready website' },
  { icon: ShieldCheck, stat: 'HIPAA-aware', label: 'contact forms and copy from the ground up' },
];

const PROBLEMS = [
  {
    title: 'Generic builders don’t understand psychiatry',
    desc: 'Squarespace and Wix hand you a blank canvas and a design problem. You end up with a pretty page that never mentions the things patients actually decide on — credentials, conditions treated, and how to start.',
  },
  {
    title: 'A directory profile isn’t a practice',
    desc: 'Psychology Today listings put you next to a hundred competitors. Your own website is the one place you control the story, rank on Google, and turn a name into a booked intake.',
  },
  {
    title: 'Hiring it out is slow and expensive',
    desc: 'Agencies charge thousands and take weeks — and you still have to write every word yourself. Most PMHNPs put it off for years.',
  },
];

const STEPS = [
  {
    icon: LayoutTemplate,
    title: 'Pick a template built to convert',
    desc: 'Choose from six psychiatry-specific designs — each with its own distinct look. Every one leads with credentials and a clear next step, so the layout is already doing the persuasion for you.',
  },
  {
    icon: Palette,
    title: 'Personalize in plain language',
    desc: 'We pre-write your headline, about, services, and FAQ. Edit anything right on the page — no design decisions, no blank screens.',
  },
  {
    icon: Rocket,
    title: 'Publish and share',
    desc: 'Publish on your shared NP Sprout address and share it with patients and referrers. Self-serve domain buying and connection are coming soon. Your edits only go live when you publish.',
  },
];

const FAQS = [
  {
    q: 'Do I need any design or technical skills?',
    a: 'None. You pick a template, and every section comes pre-written for a psychiatric practice. You edit the words directly on the page and publish when it looks right.',
  },
  {
    q: 'Is it really built for psychiatric nurse practitioners?',
    a: 'Yes. The templates, copy, and structure are designed specifically for PMHNP private practice — credentials, conditions treated, insurance and fees, what to expect, and a single clear call to book.',
  },
  {
    q: 'Can patients contact me safely through the site?',
    a: 'Contact forms are built to avoid collecting sensitive clinical detail up front, so your first point of contact stays appropriate and professional.',
  },
  {
    q: 'Can I buy a domain or connect one I already own?',
    a: 'Self-serve domain purchasing and automatic connection are coming soon. The planned experience offers two paths: find a new domain, or bring one you already own. You can build and publish on your shared NP Sprout address now. The domain illustrations show the planned experience, not working checkout or a confirmed connection.',
  },
  {
    q: 'What does it cost to launch?',
    a: 'Free includes website publishing, premium templates, service pages, photo uploads and manual editing. AI actions have small usage allowances. Pro ($199/month, or the verified $99/month NP Collaborator rate) offers higher allowances and managed services. See the Free vs Pro comparison for exact limits.',
  },
];

export function PracticeWebsitesLanding() {
  const router = useRouter();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewTpl, setPreviewTpl] = useState<GalleryTemplate | null>(null);
  const [filter, setFilter] = useState('all');
  const visibleTemplates = filterGalleryTemplates(filter);

  return (
    <div className="text-[#14362a]">

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#23864f] via-[#1c6d41] to-[#185636]" />
        <div className="relative max-w-6xl mx-auto px-4 py-16 sm:py-20 lg:py-24">
          <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-14 items-center">
            {/* Copy */}
            <FadeIn className="text-center lg:text-left text-white">
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mb-6">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90">
                  <Sparkles className="w-3.5 h-3.5" /> Websites for psychiatric practices
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 ring-1 ring-white/20">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Available now
                </span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
                A website that feels like your practice.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/80 max-w-xl mx-auto lg:mx-0">
                Introduce your care, explain your services, and give patients a clear next step.
                Start with a PMHNP-focused template and publish on your shared NP Sprout address—no blank canvas required.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row items-center lg:justify-start justify-center gap-3">
                <Link href="/?getstarted=1&intent=website">
                  <Button size="lg" className="bg-white text-[#23864f] hover:bg-gray-100 px-8 py-6 rounded-xl font-semibold shadow-lg w-full sm:w-auto">
                    Build my website <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
                <a href="#templates">
                  <Button size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 px-8 py-6 rounded-xl font-semibold w-full sm:w-auto">
                    See the templates
                  </Button>
                </a>
              </div>
              <p className="mt-4 text-xs text-white/60">No credit card to start • Edit anything later • Nothing is permanent</p>
            </FadeIn>
            {/* Product visual */}
            <FadeIn delay={0.1} className="hidden sm:block">
              <div className="relative mx-auto w-full max-w-md lg:max-w-none">
                <div className="absolute -right-3 -top-3 hidden h-full w-full rounded-2xl border border-white/20 lg:block" aria-hidden />
                <div className="relative">
                  <PracticeSiteMock />
                </div>
                <p className="mt-3 text-center text-[11px] text-white/55">A site built with the product · Fictional practice</p>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="max-w-6xl mx-auto px-4 -mt-10 relative z-10">
        <FadeIn>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {STATS.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={i} className="glass rounded-2xl p-5 text-center">
                  <Icon className="w-5 h-5 mx-auto text-[#23864f]" />
                  <div className="mt-2 text-xl sm:text-2xl font-bold text-[#23864f]">{s.stat}</div>
                  <div className="mt-1 text-xs text-muted-foreground leading-snug">{s.label}</div>
                </div>
              );
            })}
          </div>
        </FadeIn>
      </section>

      {/* Problem */}
      <section className="max-w-5xl mx-auto px-4 py-20 sm:py-24">
        <FadeIn className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold">Most psychiatric practices don’t have a website problem — they have a conversion problem.</h2>
          <p className="mt-3 text-muted-foreground">A website only grows your practice if it’s built to earn trust and make booking obvious. Here’s where the usual options fall short.</p>
        </FadeIn>
        <div className="mt-10 grid md:grid-cols-3 gap-5">
          {PROBLEMS.map((p, i) => (
            <FadeIn key={i} delay={i * 0.08}>
              <div className="glass h-full rounded-2xl p-6">
                <h3 className="font-semibold text-[#14362a]">{p.title}</h3>
                <p className="mt-2 text-sm text-[#14362a]/65 leading-relaxed">{p.desc}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* Made for you — warm human band */}
      <section className="max-w-6xl mx-auto px-4 pb-4 sm:pb-8">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <FadeIn>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#14362a]/55">Made for you</p>
            <h2 className="mt-4 text-2xl sm:text-3xl font-bold text-[#14362a]">A site that looks like <span className="font-serif font-normal italic text-[#23864f]">your</span> practice.</h2>
            <p className="mt-4 max-w-md text-muted-foreground leading-relaxed">
              Add your photo, your story, and the services you actually offer. Patients meet a real clinician before they ever book &mdash; and you own every word of it.
            </p>
          </FadeIn>
          <FadeIn delay={0.12}>
            <div className="grid grid-cols-2 gap-4">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-black/5 bg-[#f6f3ee] shadow-sm">
                <Image src="/images/providers/np-laptop-home-office.png" alt="A nurse practitioner working on her practice website from a home office" fill sizes="(max-width:1024px) 45vw, 300px" className="object-cover" />
              </div>
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-black/5 bg-[#f6f3ee] shadow-sm mt-8">
                <Image src="/images/providers/provider-plant-office.png" alt="A psychiatric provider in a plant-filled home office" fill sizes="(max-width:1024px) 45vw, 300px" className="object-cover" />
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Templates */}
      <section id="templates" className="ambient-cream relative overflow-hidden border-y border-white/40">
        <div className="relative max-w-6xl mx-auto px-4 py-20 sm:py-24">
          <FadeIn className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#23864f]/8 px-3 py-1 text-xs font-semibold tracking-wider uppercase text-[#23864f]">
              <LayoutTemplate className="w-3.5 h-3.5" /> Six designer-grade starts
            </span>
            <h2 className="mt-3 text-2xl sm:text-4xl font-bold tracking-tight">Templates that look individually designed — not just recolored</h2>
            <p className="mt-3 text-muted-foreground">Each design carries its own personality — from a calm clinical editorial to a warm, welcoming practice — and every one leads with credibility and a clear path to book. Click any design to preview the full, live site.</p>
          </FadeIn>

          {/* Filter chips */}
          <FadeIn className="mt-8">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {GALLERY_FILTERS.map((f) => {
                const active = filter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    aria-pressed={active}
                    className={cn(
                      'rounded-full px-4 py-1.5 text-xs font-semibold transition-all border',
                      active
                        ? 'bg-[#23864f] text-white border-[#23864f] shadow-sm'
                        : 'bg-white/80 text-[#23864f] border-[#23864f]/15 hover:border-[#23864f]/40 hover:bg-white'
                    )}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </FadeIn>

          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleTemplates.map((t, i) => (
              <FadeIn key={t.id} delay={i * 0.06}>
                <div className="group/card h-full rounded-2xl border border-black/5 bg-white shadow-[0_2px_10px_rgba(35,134,79,0.08)] hover:shadow-[0_20px_50px_-12px_rgba(35,134,79,0.3)] hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col">
                  {/* Browser-window chrome */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setPreviewTpl(t)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPreviewTpl(t); } }}
                    aria-label={`Preview the ${t.name} design`}
                    className="group/preview relative block w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]"
                  >
                    <div className="flex items-center gap-2 border-b border-black/5 bg-[#eef2f5] px-3 py-2">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                      </span>
                      <span className="ml-1 flex min-w-0 flex-1 items-center gap-1.5 rounded-md bg-white/80 px-2 py-1 text-[10px] text-gray-500">
                        <Lock className="h-2.5 w-2.5 shrink-0 text-[#28a745]" />
                        <span className="truncate">{demoDomain(t)}</span>
                      </span>
                    </div>
                    {/* Live preview */}
                    <div className="relative w-full aspect-[16/10] overflow-hidden bg-[#f0f6fa]">
                      <div className="pointer-events-none absolute inset-0 origin-top transition-transform duration-500 group-hover/preview:scale-[1.04]">
                        <TemplatePreviewFrame template={t} mode="thumb" className="absolute inset-0 h-full" />
                      </div>
                      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#23864f]/25 via-transparent to-transparent opacity-0 group-hover/preview:opacity-100 transition-opacity duration-300" />
                      <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 translate-y-1 opacity-0 group-hover/preview:opacity-100 group-hover/preview:translate-y-0 transition-all duration-300 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#23864f] shadow-lg">
                        <Maximize2 className="w-3.5 h-3.5" /> Preview this design
                      </span>
                    </div>
                  </div>
                  {/* Card body */}
                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-[#14362a]">{t.name}</h3>
                      <span className="flex items-center gap-1" aria-hidden="true">
                        {[t.primaryColor, t.accentColor, t.bgTint].map((c, idx) => (
                          <span key={idx} className="h-3.5 w-3.5 rounded-full ring-1 ring-black/10" style={{ backgroundColor: c }} />
                        ))}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#23864f]/8 px-2 py-0.5 text-[10px] font-medium text-[#23864f]">{t.tone}</span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{t.whoFor}</p>
                    <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#F0F6FA] p-3">
                      <CheckCircle2 className="w-4 h-4 text-[#23864f] shrink-0 mt-0.5" />
                      <p className="text-xs text-[#14362a]/80 leading-relaxed">{t.whyItConverts}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewTpl(t)}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#23864f] hover:gap-2 transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview full site <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
          <FadeIn className="mt-12 text-center">
            <Link href="/?getstarted=1&intent=website">
              <Button size="lg" className="bg-[#23864f] hover:bg-[#1c6d41] text-white px-8 py-6 rounded-xl font-semibold shadow-lg">
                Start with a template <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">Switch designs anytime — your content carries over.</p>
          </FadeIn>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-5xl mx-auto px-4 py-20 sm:py-24">
        <FadeIn className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold">From blank to booked in three steps</h2>
          <p className="mt-3 text-muted-foreground">The builder does the heavy lifting. You make the decisions only you can make.</p>
        </FadeIn>
        <div className="mt-10 grid md:grid-cols-3 gap-5">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            return (
              <FadeIn key={i} delay={i * 0.08}>
                <div className="glass h-full rounded-2xl p-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#23864f]/8 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[#23864f]" />
                    </div>
                    <span className="text-xs font-semibold text-[#23864f]">Step {i + 1}</span>
                  </div>
                  <h3 className="mt-4 font-semibold text-[#14362a]">{s.title}</h3>
                  <p className="mt-2 text-sm text-[#14362a]/65 leading-relaxed">{s.desc}</p>
                </div>
              </FadeIn>
            );
          })}
        </div>
      </section>

      {/* Custom-domain preview; informational only, no checkout or connection action. */}
      <section id="custom-domains" aria-labelledby="website-domains-heading" className="bg-mist">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-16 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div>
            <p className="text-sm font-medium text-clay-deep">Custom domains · Coming soon</p>
            <h2 id="website-domains-heading" className="mt-3 font-display text-3xl font-medium leading-tight tracking-tight text-forest sm:text-4xl">Your practice name.<br /><span className="font-serif italic text-clay-deep">Your own web address.</span></h2>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-muted">We’re building two simple paths: buy a new domain for your practice, or connect one you already own. Start your website now; keep your shared address while the new experience is in development.</p>
            <Link href="/?v=redesign#custom-domains" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Explore the domain UI previews <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
          <figure className="min-w-0 overflow-hidden rounded-[20px] border border-line bg-white shadow-soft">
            <div className="flex items-center gap-2 border-b border-line bg-paper px-5 py-3 text-xs text-ink-muted"><Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="break-all">www.yourpractice.example</span></div>
            <div className="p-6 sm:p-8">
              <p className="text-xs text-ink-muted">Illustrative website preview</p>
              <p className="mt-4 font-display text-2xl font-medium text-forest">Your practice, at home online.</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">Your story. Your services. A clear way to take the next step.</p>
              <div className="mt-6 grid grid-cols-2 gap-3 text-sm text-forest"><span className="rounded-xl bg-mist p-4">Find a new name</span><span className="rounded-xl bg-mist p-4">Bring your domain</span></div>
            </div>
            <figcaption className="border-t border-line px-6 py-4 text-xs leading-relaxed text-ink-muted">Concept preview with a fictional address. Purchasing and automatic connection are not enabled yet.</figcaption>
          </figure>
        </div>
      </section>

      {/* Niche credibility */}
      <section className="bg-gradient-to-br from-[#23864f] via-[#1c6d41] to-[#185636] text-white">
        <div className="max-w-4xl mx-auto px-4 py-20 sm:py-24 text-center">
          <FadeIn>
            <Stethoscope className="w-8 h-8 mx-auto text-white/70" />
            <h2 className="mt-4 text-2xl sm:text-3xl font-bold">Built for psychiatric nurse practitioners — not everyone</h2>
            <p className="mt-4 text-white/80 max-w-2xl mx-auto leading-relaxed">
              This isn’t a general website builder with a health template bolted on. Every layout, prompt, and line of starter
              copy was written for PMHNP private practice — so your site speaks to the patients and referrers you actually want.
            </p>
            <div className="mt-8 grid sm:grid-cols-3 gap-4 text-left">
              {[
                'Credential-first layouts that build medical trust fast',
                'Language for conditions, insurance, and what to expect',
                'One clear path to book — on every screen size',
              ].map((point, i) => (
                <div key={i} className="flex items-start gap-2 rounded-xl bg-white/5 p-4">
                  <CheckCircle2 className="w-4 h-4 text-white/80 shrink-0 mt-0.5" />
                  <span className="text-sm text-white/85">{point}</span>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Checklist lead magnet */}
      <section className="max-w-5xl mx-auto px-4 py-20 sm:py-24">
        <FadeIn>
          <div className="glass rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-center gap-8">
            <div className="w-16 h-16 rounded-2xl bg-[#23864f]/8 flex items-center justify-center shrink-0">
              <ListChecks className="w-8 h-8 text-[#23864f]" />
            </div>
            <div className="flex-1 text-center md:text-left">
              <h3 className="text-xl font-bold text-[#14362a]">Free: The Converting Psychiatric Website Checklist</h3>
              <p className="mt-2 text-sm text-[#14362a]/65 leading-relaxed">
                The 8 things every psychiatric practice website needs to turn visitors into booked patients — with plain-English
                guidance on each. Print it, save it, or use it as you build.
              </p>
            </div>
            <Link href="/practice-websites/checklist" className="shrink-0">
              <Button size="lg" variant="outline" className="border-[#23864f]/30 text-[#23864f] hover:bg-[#23864f]/5 rounded-xl px-6 py-6 font-semibold">
                View the checklist <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </FadeIn>

        {/* Pair with referral network */}
        <FadeIn delay={0.05}>
          <div className="glass-soft mt-6 rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-center gap-8">
            <div className="w-16 h-16 rounded-2xl bg-white/70 shadow-sm flex items-center justify-center shrink-0">
              <Users className="w-8 h-8 text-[#23864f]" />
            </div>
            <div className="flex-1 text-center md:text-left">
              <h3 className="text-xl font-bold text-[#14362a]">Pair it with your referral network</h3>
              <p className="mt-2 text-sm text-[#14362a]/65 leading-relaxed">
                A website gives referring providers somewhere to send patients. The Referral Network Builder finds
                the primary care, OB-GYN, and pediatric practices near you, drafts your introductions, and mails real
                handwritten cards — so your new site has a steady source of referrals from day one.
              </p>
            </div>
            <Link href="/referral-network" className="shrink-0">
              <Button size="lg" className="bg-[#23864f] hover:bg-[#1c6d41] text-white rounded-xl px-6 py-6 font-semibold">
                See how referrals work <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </FadeIn>
      </section>

      {/* FAQ */}
      <section className="ambient-light border-y border-white/40">
        <div className="max-w-3xl mx-auto px-4 py-20 sm:py-24">
          <FadeIn className="text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#14362a]">Questions, answered</h2>
          </FadeIn>
          <div className="mt-8 space-y-3">
            {FAQS.map((f, i) => {
              const open = openFaq === i;
              return (
                <FadeIn key={i} delay={i * 0.05}>
                  <div className="glass-soft rounded-xl overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(open ? null : i)}
                      className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left"
                    >
                      <span className="font-medium text-sm text-[#14362a]">{f.q}</span>
                      <ChevronDown className={`w-4 h-4 text-[#23864f] transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && (
                      <div className="px-5 pb-4 text-sm text-[#14362a]/65 leading-relaxed">{f.a}</div>
                    )}
                  </div>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-4xl mx-auto px-4 py-20 sm:py-28 text-center">
        <FadeIn>
          <h2 className="text-2xl sm:text-4xl font-bold text-[#14362a]">Your practice deserves a website that works as hard as you do.</h2>
          <p className="mt-4 text-[#14362a]/65 max-w-xl mx-auto">Start with your story and services. Publish when you’re ready, then keep making it yours.</p>
          <div className="mt-8">
            <Link href="/?getstarted=1&intent=website">
              <Button size="lg" className="bg-[#23864f] hover:bg-[#1c6d41] text-white px-10 py-6 rounded-xl font-semibold shadow-lg">
                Build my website <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </FadeIn>
      </section>

      {/* Template preview modal */}
      <TemplatePreviewModal
        template={previewTpl}
        open={!!previewTpl}
        onOpenChange={(o) => { if (!o) setPreviewTpl(null); }}
        onSelect={() => router.push('/?getstarted=1&intent=website')}
      />

    </div>
  );
}
