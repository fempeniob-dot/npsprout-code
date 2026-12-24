'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { HandwrittenMailDetails } from '@/components/marketing-glass/handwritten-mail-showcase';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight, CheckCircle2, ChevronDown, Search, Mail, PenTool,
  Users, Stethoscope, MapPin, Sparkles, Clock, BellRing, GraduationCap,
  BookOpen, Star, MessageSquare, ShieldCheck, Globe,
} from 'lucide-react';

const SIGNUP_HREF = '/?getstarted=1&intent=referrals';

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

// Facts below are drawn from what the product actually does (provider types
// searched, pipeline stages, card fulfillment) — no invented performance stats.
const FACTS = [
  { icon: Search, stat: '8 provider types', label: 'searched in the national NPI Registry around your ZIP' },
  { icon: Users, stat: '4-stage pipeline', label: 'To Contact → Contacted → Warm → Referring, in one place' },
  { icon: PenTool, stat: 'Real pen & ink', label: 'physical notecards, mailed in an envelope after your approval' },
  { icon: ShieldCheck, stat: 'HIPAA-aware', label: 'outreach drafts — no patient detail ever leaves your practice' },
];

const PROBLEMS = [
  {
    title: 'You don\'t know who to contact',
    desc: 'The therapists, PCPs, and pediatricians who should be sending you patients are a ZIP code away — but nobody hands you the list. Most PMHNPs start with a Google search and stall out.',
  },
  {
    title: 'Outreach dies after one email',
    desc: 'Referral relationships are built on the third, fourth, and fifth touch. Without a system, the follow-up never happens and a warm lead quietly goes cold.',
  },
  {
    title: 'You want a more personal introduction',
    desc: 'Email is one way to connect. A handwritten note offers another: a physical introduction to your practice, with a message you have made your own.',
  },
];

const STEPS = [
  {
    icon: Search,
    title: 'Find the providers who should know you',
    desc: 'Enter your ZIP and the practice tells you who is nearby: psychologists, LCSWs, marriage & family therapists, counselors, family medicine, internal medicine, pediatrics, and OB/GYN — pulled from the national NPI Registry, not a stale purchased list.',
    bullets: ['Name, specialty, address, and phone for each', 'Add anyone to your pipeline in one tap', 'Bring your own contacts too'],
  },
  {
    icon: Mail,
    title: 'Reach out with intros you actually approve',
    desc: 'We draft a warm, clinician-to-clinician introduction in your voice — what you treat, who you take, how to refer. You read it, tweak it, send it. Every contact moves through a simple pipeline so you always know who is warm and who needs a nudge.',
    bullets: ['Drafted intro emails, edited by you', 'Follow-up reminders when a lead goes quiet', 'Notes and history on every relationship'],
  },
  {
    icon: PenTool,
    title: 'Make the introduction personal with handwritten mail',
    desc: 'Choose a recipient, write or draft your note, preview it, and confirm both addresses. After your final approval, our fulfillment provider writes it with a robotic pen in real ink and mails it in an envelope.',
    bullets: ['Real-pen notecards, not printed handwriting', 'Your wording and final approval', 'Order progress in your mail history'],
  },
];

const SAMPLE_PIPELINE: { stage: string; dot: string; chip: string; items: { name: string; type: string; note: string }[] }[] = [
  { stage: 'To Contact', dot: 'bg-[#c7d2da]', chip: 'bg-[#f6f3ee] text-[#14362a]/70', items: [{ name: 'Dr. Maya Chen, PsyD', type: 'Clinical Psychologist · Evanston', note: 'Found via NPI search' }, { name: 'Riverside Family Medicine', type: 'Family Medicine · Skokie', note: 'Found via NPI search' }] },
  { stage: 'Contacted', dot: 'bg-[#5a7a92]', chip: 'bg-[#23864f]/8 text-[#23864f]', items: [{ name: 'Jordan Ellis, LCSW', type: 'Clinical Social Worker · Evanston', note: 'Intro sent · follow up Thu' }] },
  { stage: 'Warm', dot: 'bg-[#1c6d41]', chip: 'bg-[#23864f]/12 text-[#23864f]', items: [{ name: 'Oak Street Pediatrics', type: 'Pediatrics · Wilmette', note: 'Replied · card mailed' }] },
  { stage: 'Referring', dot: 'bg-[#23864f]', chip: 'bg-[#23864f]/15 text-[#23864f]', items: [{ name: 'Sam Rivera, LMFT', type: 'Marriage & Family Therapist', note: 'Thank-you card mailed' }] },
];

const COURSES = [
  { icon: Users, slug: 'referral-relationships', title: 'Referral Relationships That Last', meta: '6 lessons · 30 min', desc: 'The 7-touch system, what to say to a front desk, and why referrers refer.', iconBg: 'bg-[#23864f]' },
  { icon: Star, slug: 'patient-experience', title: 'Patient Experience ROI', meta: '3 lessons · 15 min', desc: 'Turn the patients you already see into your quietest, most reliable referral source.', iconBg: 'bg-[#23864f]' },
  { icon: MessageSquare, slug: 'community-groups', title: 'Community Groups Strategy', meta: '4 lessons · 20 min', desc: 'Show up where local clinicians already talk — without sounding like an ad.', iconBg: 'bg-[#23864f]' },
];

const FAQS = [
  {
    q: 'Where does the provider list come from?',
    a: 'From the U.S. NPI Registry (NPPES), the public database every licensed provider is in. We search it live around your ZIP for the specialties that most often refer to psychiatric care, so you are working from current public records rather than a purchased list.',
  },
  {
    q: 'Do I have to write the outreach myself?',
    a: 'No — we draft each intro from your practice profile (what you treat, ages, insurance, telehealth). You review and edit before anything is sent. Nothing goes out without you.',
  },
  {
    q: 'Are the handwritten cards really handwritten?',
    a: 'Yes — the current mail workflow uses a robotic pen that writes your approved message in real ink on a physical notecard, mailed in an envelope. AI can help draft the words for an individual recipient; it does not print the handwriting. The preview is an approximation, not a production proof. Fulfillment and postal timing vary.',
  },
  {
    q: 'Is this HIPAA-safe?',
    a: 'Yes. Outreach is clinician-to-clinician and never references a patient. The drafts are written to introduce your practice and how to refer — nothing more.',
  },
  {
    q: 'What does it cost?',
    a: 'You can create a free account to get started. Access and mail allowances depend on your plan. Mailed cards use your available allowance or mail credits, and the Review & send step shows the credit requirement before you approve. Check the Pricing page for current plans.',
  },
];

export function ReferralNetworkLanding() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="text-[#14362a] pb-20 sm:pb-0">

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#23864f] via-[#1c6d41] to-[#185636]" />
        <div className="relative max-w-6xl mx-auto px-4 pt-16 pb-20 sm:pt-24 sm:pb-28">
          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-14 items-center">
            <FadeIn className="min-w-0 text-white text-center lg:text-left">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 mb-6">
                <Sparkles className="w-3.5 h-3.5" /> Referral network builder for PMHNPs
              </span>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
                The providers near you who should be referring to you &mdash; found, contacted, and remembered.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/80 max-w-xl mx-auto lg:mx-0">
                Find nearby providers, send warm introductions, and add a personal touch with real-pen handwritten mail. Preview every note and approve it before it goes out. One pipeline for every relationship.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                <Link href={SIGNUP_HREF} className="w-full sm:w-auto">
                  <Button size="lg" className="bg-white text-[#23864f] hover:bg-gray-100 px-8 py-6 rounded-xl font-semibold shadow-lg w-full sm:w-auto">
                    Start my referral network <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
                <a href="#cards" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/40 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto">
                  <PenTool className="h-4 w-4" /> See handwritten mail
                </a>
              </div>
              <p className="mt-4 text-xs text-white/60">Free to start &bull; Mail allowances and credits vary by plan</p>
            </FadeIn>

            {/* Product mock: pipeline board (CSS, clearly sample data) */}
            <FadeIn delay={0.1} className="min-w-0">
              <div className="min-w-0 rounded-2xl bg-white shadow-2xl shadow-black/20 border border-white/40 overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-black/5 bg-[#f4f7fa] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                    <span className="ml-2 text-[11px] font-semibold text-[#23864f]">My Referral Network</span>
                  </div>
                  <span className="text-[10px] font-medium text-gray-600">Sample data</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-[#fbfcfd]">
                  {SAMPLE_PIPELINE.map((col) => (
                    <div key={col.stage} className="rounded-xl bg-[#f3f5f7] p-2 min-h-[150px]">
                      <div className="flex items-center gap-1.5 px-1 pb-2">
                        <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                        <span className="text-[10px] font-semibold text-gray-600 truncate">{col.stage}</span>
                        <span className="ml-auto text-[10px] text-gray-400">{col.items.length}</span>
                      </div>
                      <div className="space-y-1.5">
                        {col.items.map((it) => (
                          <div key={it.name} className="rounded-lg bg-white border border-black/5 shadow-sm p-2">
                            <p className="text-[11px] font-semibold text-[#14362a] leading-tight truncate">{it.name}</p>
                            <p className="text-[9.5px] text-gray-500 leading-tight mt-0.5 truncate">{it.type}</p>
                            <span className={`mt-1.5 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-medium ${col.chip}`}>{it.note}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 border-t border-black/5 bg-white px-4 py-2.5">
                  <BellRing className="w-3.5 h-3.5 text-[#23864f]" />
                  <p className="min-w-0 flex-1 text-[11px] text-gray-600 truncate"><span className="font-semibold text-[#14362a]">Follow-up due:</span> Jordan Ellis hasn&rsquo;t replied in 6 days &mdash; a short check-in is drafted.</p>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Facts */}
      <section className="max-w-6xl mx-auto px-4 -mt-10 relative z-10">
        <FadeIn>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {FACTS.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={i} className="glass rounded-2xl p-5 text-center">
                  <Icon className="w-5 h-5 mx-auto text-[#23864f]" />
                  <div className="mt-2 text-lg sm:text-xl font-bold text-[#23864f]">{s.stat}</div>
                  <div className="mt-1 text-xs text-muted-foreground leading-snug">{s.label}</div>
                </div>
              );
            })}
          </div>
        </FadeIn>
      </section>

      <HandwrittenMailDetails />

      {/* Problem */}
      <section className="max-w-5xl mx-auto px-4 py-20 sm:py-24">
        <FadeIn className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold">Referrals fill psychiatric practices. They are also the easiest thing to put off.</h2>
          <p className="mt-3 text-muted-foreground">Every PMHNP knows local providers should be sending them patients. Here is why it rarely happens on its own.</p>
        </FadeIn>
        <div className="mt-10 grid md:grid-cols-3 gap-5">
          {PROBLEMS.map((p, i) => (
            <FadeIn key={i} delay={i * 0.08}>
              <div className="glass h-full rounded-2xl p-6">
                <h3 className="font-semibold text-[#14362a]">{p.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{p.desc}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* Made for you — warm human band */}
      <section className="max-w-6xl mx-auto px-4 pb-4 sm:pb-8">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <FadeIn delay={0.12} className="order-2 lg:order-1">
            <div className="grid grid-cols-2 gap-4">
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-black/5 bg-[#f6f3ee] shadow-sm">
                <Image src="/images/providers/provider-telehealth-call.png" alt="A psychiatric provider on a telehealth call" fill sizes="(max-width:1024px) 45vw, 300px" className="object-cover" />
              </div>
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-black/5 bg-[#f6f3ee] shadow-sm mt-8">
                <Image src="/images/providers/provider-coffee-phone.png" alt="A provider checking her referrals on her phone over coffee" fill sizes="(max-width:1024px) 45vw, 300px" className="object-cover" />
              </div>
            </div>
          </FadeIn>
          <FadeIn className="order-1 lg:order-2">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#14362a]/55">Made for you</p>
            <h2 className="mt-4 text-2xl sm:text-3xl font-bold text-[#14362a]">Building referrals, <span className="font-serif font-normal italic text-[#23864f]">the way you&rsquo;d actually do it.</span></h2>
            <p className="mt-4 max-w-md text-muted-foreground leading-relaxed">
              One warm intro at a time, in your voice, between patients &mdash; not a cold-email blast. We draft it and remind you who to follow up with; you stay the person behind every message.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="relative overflow-hidden ambient-cream border-y border-white/40">
        <div className="relative max-w-5xl mx-auto px-4 py-20 sm:py-24">
          <FadeIn className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#23864f]/8 px-3 py-1 text-xs font-semibold tracking-wider uppercase text-[#23864f]">
              <MapPin className="w-3.5 h-3.5" /> Find &middot; Reach out &middot; Mail a card
            </span>
            <h2 className="mt-3 text-2xl sm:text-4xl font-bold tracking-tight">Three steps, one pipeline</h2>
            <p className="mt-3 text-muted-foreground">The system does the finding, drafting, and remembering. You make the calls only a clinician can make.</p>
          </FadeIn>

          <div className="mt-12 space-y-6">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <FadeIn key={i} delay={i * 0.06}>
                  <div className="glass rounded-2xl p-6 sm:p-8 grid md:grid-cols-[auto_1fr] gap-5 sm:gap-7">
                    <div className="flex md:flex-col items-center md:items-start gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#23864f] flex items-center justify-center shrink-0">
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <span className="text-xs font-semibold text-[#23864f] whitespace-nowrap">Step {i + 1}</span>
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-xl font-semibold">{s.title}</h3>
                      <p className="mt-2 text-sm sm:text-[15px] text-muted-foreground leading-relaxed">{s.desc}</p>
                      <ul className="mt-4 grid sm:grid-cols-3 gap-2">
                        {s.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2 rounded-lg bg-[#F0F6FA] px-3 py-2">
                            <CheckCircle2 className="w-4 h-4 text-[#23864f] shrink-0 mt-0.5" />
                            <span className="text-xs text-[#14362a]/80 leading-snug">{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </FadeIn>
              );
            })}
          </div>

          <FadeIn className="mt-12 text-center">
            <Link href={SIGNUP_HREF}>
              <Button size="lg" className="bg-[#23864f] hover:bg-[#1c6d41] text-white px-8 py-6 rounded-xl font-semibold shadow-lg">
                Find providers near me <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">Takes a ZIP code and about two minutes.</p>
          </FadeIn>
        </div>
      </section>

      {/* Niche credibility */}
      <section className="bg-gradient-to-br from-[#23864f] via-[#1c6d41] to-[#185636] text-white">
        <div className="max-w-4xl mx-auto px-4 py-20 sm:py-24 text-center">
          <FadeIn>
            <Stethoscope className="w-8 h-8 mx-auto text-white/70" />
            <h2 className="mt-4 text-2xl sm:text-3xl font-bold">Built for psychiatric nurse practitioners &mdash; not a generic CRM</h2>
            <p className="mt-4 text-white/80 max-w-2xl mx-auto leading-relaxed">
              The provider types we search, the way intros are worded, and the cards you can send were all shaped around how psychiatric referrals actually happen: a therapist who needs a med eval, a PCP who is out of their depth, a pediatrician with a waitlist.
            </p>
            <div className="mt-8 grid sm:grid-cols-3 gap-4 text-left">
              {[
                'Searches the specialties that refer to psychiatry, not every NPI in town',
                'Clinician-to-clinician language: what you treat, who you see, how to refer',
                'Nothing goes out without your approval — and never a patient detail',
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

      {/* Learn it first — Academy */}
      <section className="max-w-6xl mx-auto px-4 py-20 sm:py-24">
        <FadeIn className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#23864f]/8 px-3 py-1 text-xs font-semibold tracking-wider uppercase text-[#23864f]">
            <GraduationCap className="w-3.5 h-3.5" /> Growth Academy &middot; free
          </span>
          <h2 className="mt-3 text-2xl sm:text-3xl font-bold">Learn the why before you send the first email</h2>
          <p className="mt-3 text-muted-foreground">Short, practical courses written for PMHNPs. The tool does the work; the Academy makes sure you know what a good referral relationship looks like.</p>
        </FadeIn>
        <div className="mt-10 grid md:grid-cols-3 gap-5">
          {COURSES.map((c, i) => {
            const Icon = c.icon;
            return (
              <FadeIn key={c.slug} delay={i * 0.08}>
                <Link href={`/academy/${c.slug}`} className="group block h-full glass rounded-2xl hover:shadow-md hover:border-[#23864f]/30 transition-all p-6">
                  <div className={`w-10 h-10 rounded-xl ${c.iconBg} flex items-center justify-center`}>
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="mt-4 font-semibold group-hover:text-[#23864f] transition-colors">{c.title}</h3>
                  <p className="mt-1 text-xs text-gray-400">{c.meta}</p>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{c.desc}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#23864f]">
                    <BookOpen className="w-3.5 h-3.5" /> Preview the course <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </FadeIn>
            );
          })}
        </div>
      </section>

      {/* Pair with website */}
      <section className="max-w-5xl mx-auto px-4 pb-20 sm:pb-24">
        <FadeIn>
          <div className="glass rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row items-center gap-8">
            <div className="w-16 h-16 rounded-2xl bg-[#23864f]/8 flex items-center justify-center shrink-0">
              <Globe className="w-8 h-8 text-[#23864f]" />
            </div>
            <div className="flex-1 text-center md:text-left">
              <h3 className="text-xl font-bold">Give every intro somewhere to land</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                The first thing a provider does after reading your card is look you up. A patient-ready practice website &mdash; also included with your account &mdash; is live in about five minutes.
              </p>
            </div>
            <Link href="/practice-websites" className="shrink-0">
              <Button size="lg" variant="outline" className="border-[#23864f]/30 text-[#23864f] hover:bg-[#23864f]/5 rounded-xl px-6 py-6 font-semibold">
                See the website builder <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </FadeIn>
      </section>

      {/* FAQ */}
      <section className="ambient-light border-y border-white/40">
        <div className="max-w-3xl mx-auto px-4 py-20 sm:py-24">
          <FadeIn className="text-center">
            <h2 className="text-2xl sm:text-3xl font-bold">Questions, answered</h2>
          </FadeIn>
          <div className="mt-8 space-y-3">
            {FAQS.map((f, i) => {
              const open = openFaq === i;
              return (
                <FadeIn key={i} delay={i * 0.05}>
                  <div className="glass-soft rounded-xl overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(open ? null : i)}
                      className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left min-h-[48px]"
                    >
                      <span className="font-medium text-sm text-[#14362a]">{f.q}</span>
                      <ChevronDown className={`w-4 h-4 text-[#23864f] transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && (
                      <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed">{f.a}</div>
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
          <h2 className="text-2xl sm:text-4xl font-bold">Your next referral partner is a ZIP code away.</h2>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">Find them today, send the intro this week, and mail the card that makes them remember you.</p>
          <div className="mt-8">
            <Link href={SIGNUP_HREF}>
              <Button size="lg" className="bg-[#23864f] hover:bg-[#1c6d41] text-white px-10 py-6 rounded-xl font-semibold shadow-lg">
                Start my referral network <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted-foreground inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Free to start &bull; Every practice grows at its own pace</p>
        </FadeIn>
      </section>

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 z-40 sm:hidden border-t border-black/5 bg-white/95 backdrop-blur p-3">
        <Link href={SIGNUP_HREF} className="block">
          <Button className="w-full h-12 bg-[#23864f] hover:bg-[#1c6d41] text-white rounded-xl font-semibold">
            Start my referral network <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
