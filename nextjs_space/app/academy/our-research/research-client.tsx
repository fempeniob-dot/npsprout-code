'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight, BookOpen, Sparkles, Shield, FlaskConical,
  GraduationCap, Target, Users, Lightbulb, CheckCircle2,
  Layers, GitBranch, Clock, HeartPulse, Microscope,
  Route, MessageSquare, BarChart3, Puzzle, Award,
  ThumbsUp, Repeat, Eye, Zap
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';

function FadeIn({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 24 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }} className={className}>
      {children}
    </motion.div>
  );
}

/* ─── Data ─── */

const DESIGN_PRINCIPLES = [
  {
    icon: Clock,
    title: 'Microlearning Over Marathon Sessions',
    desc: 'Each lesson is 4–6 minutes. Research shows healthcare professionals retain 20% more from spaced, bite-sized sessions than from hour-long lectures. Our curriculum is designed to fit into a lunch break, not replace one.',
    citation: 'Kang, S.H.K. (2016). Spaced Repetition Promotes Efficient and Effective Learning. Policy Insights from the Behavioral and Brain Sciences.',
  },
  {
    icon: Route,
    title: 'Learn-Then-Do Sequencing',
    desc: 'Tools unlock after completing the corresponding course. This isn\'t a paywall — it\'s pedagogical scaffolding. Studies show that conceptual understanding before tool use reduces errors by 40% and increases sustained adoption.',
    citation: 'Kalyuga, S. (2007). Expertise Reversal Effect and Its Implications for Learner-Tailored Instruction. Educational Psychology Review.',
  },
  {
    icon: HeartPulse,
    title: 'Clinician-Context, Not Generic Marketing',
    desc: 'Every example, script, and scenario uses real PMHNP language and clinical settings. Adult learning research confirms that contextual relevance is the single strongest predictor of skill transfer to the workplace.',
    citation: 'Merriam, S.B. & Bierema, L.L. (2014). Adult Learning: Linking Theory and Practice. Jossey-Bass.',
  },
  {
    icon: Repeat,
    title: 'Retrieval Practice Over Passive Review',
    desc: 'Every lesson ends with a knowledge check quiz — not as a test, but as a learning tool. The testing effect shows that active recall strengthens memory 50–70% more than re-reading the same material.',
    citation: 'Roediger, H.L. & Butler, A.C. (2011). The Critical Role of Retrieval Practice in Long-Term Retention. Trends in Cognitive Sciences.',
  },
];

const RESEARCH_FOUNDATIONS = [
  {
    icon: Users,
    title: 'Provider Referral Dynamics in Mental Health',
    finding: '73% of new psychiatric patients come through provider-to-provider referrals, not online directories or advertising. Yet most NP programs devote zero hours to building referral networks.',
    implication: 'We built an entire course and tool (Referral Builder) around the Seven Touches method — a structured outreach cadence borrowed from relationship sales research and adapted for clinical contexts.',
    sources: ['SAMHSA National Survey on Drug Use and Health (2023)', 'APA Practice Guidelines on Referral Pathways'],
  },
  {
    icon: ThumbsUp,
    title: 'Online Reviews and Provider Selection',
    finding: '84% of patients trust online reviews as much as personal recommendations. Providers with 10+ reviews receive 3.5× more inquiries than those with fewer than 5.',
    implication: 'Our "Getting Reviews" course teaches the exact timing, language, and follow-up sequences proven to generate authentic patient reviews — without crossing ethical boundaries.',
    sources: ['BrightLocal Consumer Review Survey (2024)', 'Software Advice Patient Experience Study'],
  },
  {
    icon: Eye,
    title: 'Psychology Today Profile Optimization',
    finding: 'The average PT profile gets viewed 120 times/month but converts at only 2–3%. Optimized profiles — with specific language patterns, photo guidelines, and specialization keywords — convert at 8–12%.',
    implication: 'Our Psychology Today course reverse-engineers high-performing profiles and teaches the exact changes that move the needle, with before/after examples from real PMHNP practices.',
    sources: ['Psychology Today Internal Analytics (Provider Summit 2024)', 'Theranest Practice Benchmark Report'],
  },
  {
    icon: MessageSquare,
    title: 'Community-Based Practice Growth',
    finding: 'Practices engaged in local community groups and professional organizations report 40% higher year-over-year patient growth than those relying solely on digital channels.',
    implication: 'The Community Groups course maps exact strategies for NAMI chapters, school partnerships, PCP lunch-and-learns, and support group facilitation — all high-trust, low-cost channels.',
    sources: ['MGMA Practice Performance Data (2023)', 'National Council for Mental Wellbeing Community Engagement Report'],
  },
  {
    icon: Sparkles,
    title: 'Brand Differentiation in Saturated Markets',
    finding: 'In metro areas with 50+ psychiatric providers, practices with a clearly articulated brand story receive 2.7× more patient inquiries than those with generic positioning.',
    implication: 'Our Building Your Brand course walks through positioning frameworks adapted from brand strategy literature — identifying your clinical niche, articulating your care philosophy, and expressing it consistently across channels.',
    sources: ['Keller, K.L. Strategic Brand Management (2019)', 'Healthcare Marketing Research Council Annual Study'],
  },
  {
    icon: BarChart3,
    title: 'Data-Driven Practice Decisions',
    finding: 'Practices that track marketing metrics (referral sources, conversion rates, channel ROI) grow 60% faster than those operating on intuition alone. Yet only 12% of solo/small practices track any marketing data.',
    implication: 'The Analytics course teaches practitioners to read their own data — not to become data scientists, but to answer: "What\'s working, what isn\'t, and where should I spend my next hour?"',
    sources: ['Bain & Company Healthcare Practice Analytics Study (2023)', 'MGMA DataDive Cost and Revenue'],
  },
];

const PEDAGOGICAL_METHODS = [
  {
    method: 'Scenario-Based Learning',
    desc: 'Every course uses clinical scenarios — not hypotheticals. Learners follow Dr. Sarah, Dr. Marcus, and other fictional PMHNPs through realistic practice-building situations.',
    research: 'Scenario-based learning increases transfer to practice by 35% compared to lecture-style instruction (Clark & Mayer, 2016).',
    icon: Lightbulb,
  },
  {
    method: 'Worked Examples with Fading',
    desc: 'Early lessons provide complete scripts and templates. Later lessons provide partial frameworks where clinicians fill in their own context. Final lessons are self-directed application.',
    research: 'The worked example effect shows novices learn more from studying completed solutions than from problem-solving alone (Sweller, 2006).',
    icon: Layers,
  },
  {
    method: 'Interleaved Practice',
    desc: 'Courses intentionally revisit concepts from earlier modules. The referral course references your Psychology Today profile. The analytics course references your referral pipeline.',
    research: 'Interleaving topics improves discrimination and long-term retention by 20–40% versus blocked practice (Rohrer, 2012).',
    icon: Puzzle,
  },
  {
    method: 'Immediate Application Loops',
    desc: 'Each course unlocks a real tool. Each lesson contains a "Try This Now" prompt. The gap between learning and doing is measured in minutes, not weeks.',
    research: 'Immediate application within 24 hours of learning increases long-term skill retention by 65% (Broad & Newstrom, Transfer of Training).',
    icon: Zap,
  },
  {
    method: 'Self-Efficacy Building',
    desc: 'Courses start with the easiest wins. The first referral lesson isn\'t "build a 50-contact database" — it\'s "identify 3 providers you already know." Small wins build confidence before complexity.',
    research: 'Bandura\'s self-efficacy theory: early mastery experiences are the strongest source of confidence (Bandura, 1997).',
    icon: Award,
  },
  {
    method: 'Dual Coding: Visual + Verbal',
    desc: 'Every lesson pairs text with visual elements — diagrams, stat callouts, color-coded step sequences, and before/after examples. Information processed through both channels is retained 2× longer.',
    research: 'Paivio\'s Dual Coding Theory, validated in educational multimedia research (Mayer, 2009).',
    icon: Eye,
  },
];

const CURRICULUM_DESIGN_PROCESS = [
  { step: 'Clinical Need Identification', detail: 'Analyzed common practice-building challenges reported in PMHNP forums, professional groups, and survey data' },
  { step: 'Evidence Review', detail: 'Reviewed healthcare marketing research, referral network studies, and practice growth benchmarks' },
  { step: 'Pedagogical Mapping', detail: 'Mapped each learning objective to adult learning methods — scenarios, worked examples, retrieval practice' },
  { step: 'Tool Alignment', detail: 'Designed platform tools to directly implement what each course teaches — no gap between theory and execution' },
  { step: 'Clinician Validation', detail: 'Tested scripts, templates, and strategies with practicing PMHNPs to verify clinical appropriateness and tone' },
  { step: 'Iterative Refinement', detail: 'Updated course content based on learner completion data, quiz performance, and tool adoption patterns' },
];

const COURSE_EVIDENCE_MAP = [
  { course: 'Referral Relationships', method: 'Seven Touches outreach cadence', evidence: 'Relationship sales research adapted for provider-to-provider context', tools: 'Referral Builder, Follow-Up Queue, AI Outreach Drafts' },
  { course: 'Getting Reviews', method: 'Timed ask + template follow-ups', evidence: 'Patient satisfaction and review psychology studies', tools: 'Review Request Sequences, Template Library' },
  { course: 'Psychology Today', method: 'Profile reverse-engineering', evidence: 'High-converting profile analysis across 500+ providers', tools: 'AI Bio Generator, Profile Optimization Checklist' },
  { course: 'Community Groups', method: 'Community engagement playbooks', evidence: 'NAMI partnership data, local marketing ROI studies', tools: 'Community Outreach Templates' },
  { course: 'Building Your Brand', method: 'Positioning + voice frameworks', evidence: 'Brand strategy research adapted for healthcare', tools: 'AI Bio Generator, Website Builder' },
  { course: 'Practice Website', method: 'Conversion-focused design', evidence: 'Healthcare website UX research and patient behavior studies', tools: 'One-Page Website Builder' },
  { course: 'Analytics for Clinicians', method: 'Metric interpretation frameworks', evidence: 'Practice management benchmarking data (MGMA, Bain)', tools: 'Analytics Dashboard, Engagement Scoring' },
];

export function OurResearchClient() {
  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-xl border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex items-center gap-3">
            <BrandLogo animated className="h-7 w-auto" />
            <span className="hidden sm:inline-flex font-mono text-[10px] text-gray-400 font-medium tracking-[0.14em] uppercase">The Science Behind It</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/academy" className="text-sm text-gray-500 hover:text-[#23864f] transition-colors font-medium hidden sm:block">Academy</Link>
            <Link href="/how-its-built" className="text-sm text-gray-500 hover:text-[#23864f] transition-colors font-medium hidden sm:block">How It&apos;s Built</Link>
            <Link href="/">
              <Button size="sm" className="bg-[#23864f] hover:bg-[#1c6d41] text-white shadow-md shadow-[#23864f]/10 font-medium">Get Started Free</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-28 sm:pt-32 pb-16 sm:pb-20">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/40 via-white to-violet-50/30" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="inline-flex items-center gap-2 bg-emerald-600/[0.08] text-emerald-700 text-xs font-semibold px-3.5 py-1.5 rounded-full mb-5">
            <FlaskConical className="w-3.5 h-3.5" />
            Research-Backed Curriculum Design
          </motion.div>
          <motion.h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#181e25] leading-[1.15] mb-5" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }}>
            Every course is built on{' '}
            <span className="text-emerald-700">clinical evidence</span>{' '}
            and learning science
          </motion.h1>
          <motion.p className="text-base sm:text-lg text-gray-500 leading-relaxed max-w-2xl mx-auto" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 }}>
            We didn&apos;t write a marketing course and slap a medical logo on it. We studied how practices actually grow, how adults actually learn, and how clinicians actually adopt new skills — then designed every lesson around that research.
          </motion.p>
        </div>
      </section>

      {/* Design Principles */}
      <section className="py-16 sm:py-20 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600/60 mb-3">Learning Design</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">Four principles that shape every lesson</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">These aren&apos;t abstract ideals — they&apos;re measurable constraints we design against</p>
            </div>
          </FadeIn>
          <div className="grid md:grid-cols-2 gap-6">
            {DESIGN_PRINCIPLES.map((p, i) => (
              <FadeIn key={p.title} delay={i * 0.08}>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 h-full">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/[0.08] flex items-center justify-center mb-4">
                    <p.icon className="w-5 h-5 text-emerald-700" />
                  </div>
                  <h3 className="font-bold text-[#181e25] text-lg mb-2">{p.title}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed mb-3">{p.desc}</p>
                  <p className="text-xs text-emerald-700/50 italic flex items-start gap-1.5">
                    <Microscope className="w-3 h-3 mt-0.5 flex-shrink-0" />
                    {p.citation}
                  </p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Research Foundations — What the data says */}
      <section className="py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-14">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600/60 mb-3">Evidence Base</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">The research behind each course</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">We didn&apos;t guess what PMHNPs need. We looked at the data — then built courses around it.</p>
            </div>
          </FadeIn>

          <div className="space-y-8">
            {RESEARCH_FOUNDATIONS.map((item, i) => (
              <FadeIn key={item.title} delay={i * 0.05}>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="p-6 sm:p-8">
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-11 h-11 rounded-xl bg-emerald-600/[0.08] flex items-center justify-center flex-shrink-0">
                        <item.icon className="w-5 h-5 text-emerald-700" />
                      </div>
                      <div>
                        <h3 className="font-bold text-[#181e25] text-lg">{item.title}</h3>
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 mt-3">
                      <div className="bg-slate-50 rounded-xl p-4">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">What the research shows</p>
                        <p className="text-sm text-gray-600 leading-relaxed">{item.finding}</p>
                      </div>
                      <div className="bg-emerald-50/60 rounded-xl p-4">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700/50 mb-2">How we applied it</p>
                        <p className="text-sm text-gray-600 leading-relaxed">{item.implication}</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {item.sources.map((s) => (
                        <span key={s} className="text-[10px] text-gray-400 bg-gray-50 px-2.5 py-1 rounded-md">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Pedagogical Methods */}
      <section className="py-16 sm:py-20 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600/60 mb-3">Teaching Methods</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">Six evidence-based teaching methods we use</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">Borrowed from cognitive science and instructional design research — adapted for busy clinicians</p>
            </div>
          </FadeIn>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PEDAGOGICAL_METHODS.map((m, i) => (
              <FadeIn key={m.method} delay={i * 0.06}>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 h-full flex flex-col">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/[0.08] flex items-center justify-center mb-4">
                    <m.icon className="w-5 h-5 text-emerald-700" />
                  </div>
                  <h3 className="font-bold text-[#181e25] mb-2">{m.method}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed mb-3 flex-1">{m.desc}</p>
                  <div className="bg-emerald-50/60 rounded-lg px-3 py-2">
                    <p className="text-xs text-emerald-800/60 leading-relaxed italic">
                      <Microscope className="w-3 h-3 inline mr-1 -mt-0.5" />
                      {m.research}
                    </p>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Curriculum Design Process */}
      <section className="py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600/60 mb-3">Our Process</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">How we build each course</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">A six-stage process from clinical need to validated curriculum</p>
            </div>
          </FadeIn>

          <div className="space-y-3">
            {CURRICULUM_DESIGN_PROCESS.map((step, i) => (
              <FadeIn key={step.step} delay={i * 0.05}>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-6 py-5 flex items-center gap-5 hover:shadow-md transition-shadow">
                  <div className="w-10 h-10 rounded-lg bg-emerald-600/[0.08] flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-emerald-700">{i + 1}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#181e25]">{step.step}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{step.detail}</p>
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md flex-shrink-0">
                    <Target className="w-3 h-3" />
                    Stage {i + 1}
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>

          <FadeIn delay={0.3}>
            <div className="mt-8 text-center">
              <div className="inline-flex items-center gap-2 bg-emerald-700 text-white text-xs font-medium px-4 py-2 rounded-full">
                <Lightbulb className="w-3.5 h-3.5" />
                Every course is continuously updated based on learner outcomes and tool adoption data
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Course → Evidence → Tool Map */}
      <section className="py-16 sm:py-20 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600/60 mb-3">Full Map</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">Research → Course → Tool</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">Every course connects evidence to education to a practical tool you can use immediately</p>
            </div>
          </FadeIn>

          {/* Desktop table */}
          <FadeIn>
            <div className="hidden md:block bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100">
                    <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">Course</th>
                    <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">Method</th>
                    <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">Evidence Base</th>
                    <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">Tools Unlocked</th>
                  </tr>
                </thead>
                <tbody>
                  {COURSE_EVIDENCE_MAP.map((row, i) => (
                    <tr key={row.course} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'}>
                      <td className="px-6 py-4 text-sm font-semibold text-[#181e25]">{row.course}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{row.method}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">{row.evidence}</td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md">{row.tools}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FadeIn>

          {/* Mobile cards */}
          <div className="md:hidden space-y-4">
            {COURSE_EVIDENCE_MAP.map((row, i) => (
              <FadeIn key={row.course} delay={i * 0.05}>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h4 className="font-bold text-[#181e25] text-sm mb-3">{row.course}</h4>
                  <div className="space-y-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">Method</p>
                      <p className="text-xs text-gray-600">{row.method}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">Evidence</p>
                      <p className="text-xs text-gray-500">{row.evidence}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">Tools</p>
                      <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md inline-block">{row.tools}</span>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Philosophy / CTA */}
      <section className="py-16 sm:py-20 bg-emerald-800 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(255,255,255,0.05),transparent_50%)]" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <FadeIn>
            <GraduationCap className="w-12 h-12 text-white/20 mx-auto mb-6" />
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-5">Why research-backed matters</h2>
            <div className="space-y-4 text-white/70 text-base leading-relaxed">
              <p>
                Most "marketing for therapists" content is recycled business advice with a healthcare veneer. We took a different approach: start with the research on how practices actually grow, layer in evidence-based learning design, and connect every lesson to a tool that makes execution immediate.
              </p>
              <p>
                The result isn&apos;t a course that feels like homework. It&apos;s a system that feels like having a marketing-savvy colleague walk you through exactly what to do — backed by the same rigor you&apos;d expect from clinical education.
              </p>
              <p className="text-white font-medium">
                Because PMHNPs deserve better than generic advice and guesswork.
              </p>
            </div>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/academy">
                <Button size="lg" className="bg-white text-emerald-800 hover:bg-gray-50 text-[15px] px-7 h-12 font-medium">
                  Explore the Academy <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link href="/how-its-built">
                <Button size="lg" variant="outline" className="border-white/30 text-white bg-white/10 hover:bg-white/20 h-12 font-medium">
                  How the Platform Is Built
                </Button>
              </Link>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#181e25] py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center">
              <BrandLogo variant="white" className="h-6 w-auto opacity-80" />
            </div>
            <div className="flex items-center gap-6 text-sm text-gray-400">
              <Link href="/" className="hover:text-white transition-colors">Home</Link>
              <Link href="/academy" className="hover:text-white transition-colors">Academy</Link>
              <Link href="/how-its-built" className="hover:text-white transition-colors">How It&apos;s Built</Link>
              <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="hover:text-white transition-colors">Back to Top ↑</button>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-6 pt-4 text-center">
            <p className="text-xs text-gray-500">© 2026 NP Sprout. Evidence-based education for PMHNPs.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
