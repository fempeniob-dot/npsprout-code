'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { motion, useInView } from 'framer-motion';
import {
  ArrowRight, Target, Users, Flame, Sparkles, BarChart3,
  BookOpen, Zap, Shield, TrendingUp, Clock, Award, ChevronRight,
  Mail, Bell, Layers, GitBranch, Bot, Lightbulb, CheckCircle2,
  Activity, GraduationCap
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

const DESIGN_PRINCIPLES = [
  {
    icon: Clock,
    title: 'Under 60 Seconds Per Action',
    desc: 'Every marketing action in the hub is designed to complete in under a minute. We pre-write content, queue recipients, and prepare links — the user just confirms.',
    ref: 'Inspired by Duolingo\'s "one lesson in 5 minutes" philosophy',
  },
  {
    icon: BookOpen,
    title: 'Learn It, Then Use It',
    desc: 'Each academy course unlocks the matching tool. You don\'t get the Referral Builder until you understand the Seven Touches method. Education-gated features ensure confident adoption.',
    ref: 'Modeled after HubSpot Academy\'s certification → tool unlock pattern',
  },
  {
    icon: Target,
    title: 'Smart Coach, Not Autopilot',
    desc: 'The system thinks for you and prepares everything, but the human sends. This preserves the authentic relationships that matter in healthcare referrals.',
    ref: 'Path B philosophy with selective Path A automation (physical mail, data gathering)',
  },
  {
    icon: Activity,
    title: 'Silent Tracking, Zero Data Entry',
    desc: 'Every action publishes an event. Behind the scenes, the system calculates streaks, aggregates engagement snapshots, checks milestones, and triggers re-engagement — without asking users to log anything.',
    ref: 'Inspired by Strava\'s passive activity tracking and Apple Health\'s background intelligence',
  },
];

const ENGAGEMENT_SYSTEMS = [
  {
    icon: Flame,
    title: 'Auto-Streak Milestones',
    desc: 'When you complete daily moves, the server calculates your consecutive-day streak and automatically awards milestones at 3, 7, 14, 21, 30, 60, and 90 days. Each milestone is a UserMilestone record — celebrated in-app with confetti and tracked for your history.',
    technical: 'Server-side streak calculation in the /api/daily-moves/complete endpoint. Loops backward through ActionLog entries by day, counting consecutive active days. Awards are upserted to prevent duplicates.',
    comparison: 'Like Duolingo\'s streak system, but tuned for weekly business rhythms instead of daily language drills. We added milestone tiers beyond the basic 3/7 to reward long-term habit formation.',
  },
  {
    icon: Users,
    title: 'Smart Follow-Up Queue',
    desc: 'Every morning, the system surfaces referral contacts whose nextFollowUpAt date has passed. You see the contact, their stage in the relationship, and an AI-drafted personalized outreach message — ready to copy and send.',
    technical: 'The /api/followup-queue endpoint queries ReferralContact where nextFollowUpAt ≤ now or lastContactedAt is null. LLM generates personalized email + SMS drafts using the contact\'s specialty, practice, and relationship stage.',
    comparison: 'HubSpot\'s "Tasks" queue meets AI writing. The key difference: our messages are tailored for the provider-to-provider referral context that PMHNPs navigate — not generic sales outreach.',
  },
  {
    icon: Mail,
    title: 'AI-Personalized Weekly Digest',
    desc: 'Every Monday, each user gets a "Practice Pulse" email with their stats, pipeline status, and academy progress. What makes it different: an LLM reads your actual week\'s data and generates a personalized "This Week\'s Insight" and "Next Priority" section.',
    technical: 'The weekly digest endpoint compiles per-user stats (streak, actions, contacts, academy %) then calls the LLM API with that data as context. The AI sections are injected into the HTML email template alongside traditional stats. Insights are stored in EngagementSnapshot for longitudinal tracking.',
    comparison: 'Traditional digest emails (Mailchimp, HubSpot) show stats. Ours interprets them. If you added 3 contacts but have 5 stale ones, the AI will point that out — not just show the number.',
  },
  {
    icon: Zap,
    title: 'Behavioral Trigger Engine',
    desc: 'Admin-configured rules that watch for specific patterns across all users: hitting the contact limit on free plans, completing 3 courses in a week, health score drops, unused features after course completion, and broken streaks. When a condition fires, the system sends a contextual email or in-app nudge.',
    technical: 'The /api/admin/triggers/evaluate endpoint iterates all active BehavioralTrigger records against all users. Each trigger has a condition (metric + operator + threshold), an action (email template + channel), and a per-user cooldown tracked via ActionLog entries with trigger-specific action types.',
    comparison: 'Like HubSpot\'s Workflows, but purpose-built for a PLG engagement model. Instead of CRM-style lead scoring, we\'re tracking product adoption signals — courses completed, tools used, streaks maintained.',
  },
  {
    icon: BarChart3,
    title: 'Onboarding Funnel Dashboard',
    desc: 'Admin view showing the full activation funnel: Signup → Profile Started → Onboarded → First Course Completed → First Tool Used, with conversion rates between each stage, retention cohorts at 7/14/30 days, and auto-generated insights about drop-off points.',
    technical: 'Server-side aggregation queries User, UserCourseProgress, ActionLog, and UserMilestone tables. Computes stage distributions, weekly signup trends, retention rates, and plan conversion metrics. Client renders a funnel visualization with conversion arrows and color-coded health indicators.',
    comparison: 'Amplitude\'s funnel analysis, simplified. Instead of requiring event taxonomy setup, we derive the funnel from existing schema relationships — every user already has onboardingStage, createdAt, lastActiveAt, and course/action records.',
  },
  {
    icon: Bell,
    title: 'Re-engagement Sequences',
    desc: 'When users go inactive, an automated sequence fires at 3, 7, 14, 30, and 60 days — each with progressively different messaging. Day 3 mentions their streak. Day 14 uses market intelligence to show what changed in their area. Day 60 asks for honest feedback.',
    technical: 'A daily scheduled task checks user.lastActiveAt against today. Each stage has its own notification type, cooldown tracking, and personalized HTML template. Users can opt out via notification preferences.',
    comparison: 'Similar to Intercom\'s re-engagement campaigns, but the content is auto-personalized using the user\'s actual platform data — their streak before they left, their stale contacts, their incomplete courses.',
  },
];

const REFERENCE_APPS = [
  {
    name: 'HubSpot',
    category: 'CRM & Marketing Automation',
    whatWeAdopted: 'Academy-gated features, contact pipeline stages, weekly digest emails, behavioral workflows',
    whatWeDifferently: 'HubSpot is built for sales teams. We adapted the patterns for clinician-to-clinician referral relationships — no "deals" or "lead scoring," just authentic provider connections.',
  },
  {
    name: 'Duolingo',
    category: 'Habit Formation & Gamification',
    whatWeAdopted: 'Daily streaks, milestone celebrations, bite-sized daily tasks, progress points, confetti moments',
    whatWeDifferently: 'Duolingo optimizes for daily engagement. We optimize for weekly business outcomes — a 15-minute daily routine that moves the needle on referral partnerships, not just gamification metrics.',
  },
  {
    name: 'Strava',
    category: 'Silent Tracking & Social Proof',
    whatWeAdopted: 'Passive activity tracking, engagement snapshots, weekly summaries, streak-based motivation',
    whatWeDifferently: 'Strava tracks athletic performance. We track marketing performance — contacts nurtured, profiles optimized, reviews generated — with the same "set it and forget it" philosophy.',
  },
  {
    name: 'Amplitude / Mixpanel',
    category: 'Product Analytics',
    whatWeAdopted: 'Funnel analysis, retention cohorts, feature adoption tracking',
    whatWeDifferently: 'Instead of requiring custom event taxonomy, our admin dashboard derives funnels from natural schema relationships. No analytics engineer required — the data model IS the event model.',
  },
];

const TECH_ARCHITECTURE = [
  { label: 'Education Layer', desc: '10 courses, 40 lessons, quizzes → feature gating via UserCourseProgress', icon: GraduationCap },
  { label: 'Daily Engagement', desc: 'MoveTemplate → ActionLog → streak calculation → milestone awards', icon: Target },
  { label: 'Referral Pipeline', desc: 'ReferralContact → OutreachSequence → follow-up queue → AI message drafting', icon: Users },
  { label: 'Intelligence Layer', desc: 'LLM-powered bios, smart moves, market analysis, personalized digest insights', icon: Bot },
  { label: 'Behavioral Engine', desc: 'BehavioralTrigger rules → per-user evaluation → cooldown-aware action firing', icon: Zap },
  { label: 'Retention System', desc: 'EngagementSnapshot → re-engagement sequences → notification preferences', icon: Activity },
];

export default function HowItsBuiltPage() {
  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-xl border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex items-center gap-3">
            <BrandLogo animated className="h-7 w-auto" />
            <span className="hidden sm:inline-flex font-mono text-[10px] text-gray-400 font-medium tracking-[0.14em] uppercase">How It's Built</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/academy" className="text-sm text-gray-500 hover:text-[#23864f] transition-colors font-medium hidden sm:block">Academy</Link>
            <Link href="/">
              <Button size="sm" className="bg-[#23864f] hover:bg-[#1c6d41] text-white shadow-md shadow-[#23864f]/10 font-medium">Get Started Free</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-28 sm:pt-32 pb-16 sm:pb-20">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-white to-violet-50/30" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="inline-flex items-center gap-2 bg-[#23864f]/[0.06] text-[#23864f] text-xs font-semibold px-3.5 py-1.5 rounded-full mb-5">
            <Layers className="w-3.5 h-3.5" />
            Product Engineering Deep-Dive
          </motion.div>
          <motion.h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#181e25] leading-[1.15] mb-5" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }}>
            How we built a{' '}
            <span className="text-[#23864f]">HubSpot-class engagement system</span>{' '}
            for nurse practitioners
          </motion.h1>
          <motion.p className="text-base sm:text-lg text-gray-500 leading-relaxed max-w-2xl mx-auto" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.15 }}>
            The research, design decisions, and engineering behind every feature — from streak milestones to behavioral triggers. Here's what we borrowed from the best products in the world, and what we built differently.
          </motion.p>
        </div>
      </section>

      {/* Design Principles */}
      <section className="py-16 sm:py-20 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f] mb-3">Foundation</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">Four design principles guide every feature</h2>
            </div>
          </FadeIn>
          <div className="grid md:grid-cols-2 gap-6">
            {DESIGN_PRINCIPLES.map((p, i) => (
              <FadeIn key={p.title} delay={i * 0.08}>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 h-full">
                  <div className="w-10 h-10 rounded-xl bg-[#23864f]/[0.07] flex items-center justify-center mb-4">
                    <p.icon className="w-5 h-5 text-[#23864f]" />
                  </div>
                  <h3 className="font-bold text-[#181e25] text-lg mb-2">{p.title}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed mb-3">{p.desc}</p>
                  <p className="text-xs text-[#23864f]/60 italic flex items-start gap-1.5">
                    <GitBranch className="w-3 h-3 mt-0.5 flex-shrink-0" />
                    {p.ref}
                  </p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Engagement Systems Deep Dive */}
      <section className="py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-14">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f] mb-3">Engagement Engine</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">Six systems that keep practices growing</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">Each system is independently functional but shares data through a common event architecture</p>
            </div>
          </FadeIn>

          <div className="space-y-8">
            {ENGAGEMENT_SYSTEMS.map((sys, i) => (
              <FadeIn key={sys.title} delay={i * 0.05}>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="p-6 sm:p-8">
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-11 h-11 rounded-xl bg-[#23864f]/[0.07] flex items-center justify-center flex-shrink-0">
                        <sys.icon className="w-5 h-5 text-[#23864f]" />
                      </div>
                      <div>
                        <h3 className="font-bold text-[#181e25] text-lg">{sys.title}</h3>
                        <p className="text-gray-500 text-sm leading-relaxed mt-1">{sys.desc}</p>
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 mt-5">
                      <div className="bg-slate-50 rounded-xl p-4">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">How It Works</p>
                        <p className="text-xs text-gray-600 leading-relaxed">{sys.technical}</p>
                      </div>
                      <div className="bg-violet-50/50 rounded-xl p-4">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#23864f]/50 mb-2">vs. Reference Apps</p>
                        <p className="text-xs text-gray-600 leading-relaxed">{sys.comparison}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Reference App Comparison */}
      <section className="py-16 sm:py-20 bg-slate-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f] mb-3">Standing on Giants</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">What we borrowed — and what we built differently</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">We studied the best products in learning, CRM, fitness, and analytics — then adapted their patterns for healthcare</p>
            </div>
          </FadeIn>

          <div className="grid md:grid-cols-2 gap-6">
            {REFERENCE_APPS.map((app, i) => (
              <FadeIn key={app.name} delay={i * 0.08}>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 h-full">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#23864f] to-[#1c6d41] flex items-center justify-center">
                      <span className="text-white text-xs font-bold">{app.name.charAt(0)}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-[#181e25]">{app.name}</h3>
                      <p className="text-xs text-gray-400">{app.category}</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 mb-1 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> What We Adopted</p>
                      <p className="text-sm text-gray-600 leading-relaxed">{app.whatWeAdopted}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#23864f] mb-1 flex items-center gap-1"><Sparkles className="w-3 h-3" /> What We Did Differently</p>
                      <p className="text-sm text-gray-600 leading-relaxed">{app.whatWeDifferently}</p>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Overview */}
      <section className="py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f] mb-3">Architecture</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">Six interconnected layers</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">Every user action flows through these layers — from learning to engagement to retention</p>
            </div>
          </FadeIn>

          <div className="space-y-3">
            {TECH_ARCHITECTURE.map((layer, i) => (
              <FadeIn key={layer.label} delay={i * 0.05}>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-6 py-5 flex items-center gap-5 hover:shadow-md transition-shadow">
                  <div className="w-10 h-10 rounded-lg bg-[#23864f]/[0.07] flex items-center justify-center flex-shrink-0">
                    <layer.icon className="w-5 h-5 text-[#23864f]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#181e25]">{layer.label}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{layer.desc}</p>
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-medium text-[#23864f] bg-[#23864f]/[0.06] px-2.5 py-1 rounded-md flex-shrink-0">
                    <Layers className="w-3 h-3" />
                    Layer {i + 1}
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>

          {/* Connection arrows */}
          <FadeIn delay={0.3}>
            <div className="mt-8 text-center">
              <div className="inline-flex items-center gap-2 bg-[#23864f] text-white text-xs font-medium px-4 py-2 rounded-full">
                <Lightbulb className="w-3.5 h-3.5" />
                All layers share a common data model — user actions ripple through every system automatically
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Philosophy Statement */}
      <section className="py-16 sm:py-20 bg-[#23864f] relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(255,255,255,0.05),transparent_50%)]" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <FadeIn>
            <Shield className="w-12 h-12 text-white/20 mx-auto mb-6" />
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-5">Why we built it this way</h2>
            <div className="space-y-4 text-white/70 text-base leading-relaxed">
              <p>
                PMHNPs are among the most needed healthcare providers in the country. They chose this career to help people with mental health — not to become marketers. But without referrals and visibility, they can't sustain a practice.
              </p>
              <p>
                We built NP Sprout with the conviction that marketing should feel like a 15-minute daily routine, not a second job. Every system described above exists to reduce friction: the AI writes the message, the trigger fires the nudge, the streak keeps the habit alive, and the digest shows what's working.
              </p>
              <p className="text-white font-medium">
                The goal isn't engagement for engagement's sake. It's referrals, patients, and sustainable practices.
              </p>
            </div>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/academy">
                <Button size="lg" className="bg-white text-[#23864f] hover:bg-gray-50 text-[15px] px-7 h-12 font-medium">
                  Start the Academy — Free <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link href="/">
                <Button size="lg" variant="outline" className="border-white/30 text-white bg-white/10 hover:bg-white/20 h-12 font-medium">
                  Back to Main Site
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
              <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="hover:text-white transition-colors">Back to Top ↑</button>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-6 pt-4 text-center">
            <p className="text-xs text-gray-500">© 2026 NP Sprout. Built specifically for PMHNPs.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
