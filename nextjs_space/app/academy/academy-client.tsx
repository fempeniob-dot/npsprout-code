'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { motion, useInView, AnimatePresence } from 'framer-motion';
import {
  GraduationCap, Users, Star, ThumbsUp, MessageSquare,
  Sparkles, Globe, BarChart3, ChevronRight, CheckCircle2, ArrowRight,
  BookOpen, Award, Clock, Zap, Target, TrendingUp, Play, Shield,
  Lock, Unlock, ChevronDown, Quote, Linkedin, ExternalLink,
  Stethoscope, Building2, Trophy, Lightbulb, Menu, X
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { getToolByCourseSlug } from '@/lib/tool-marketing-data';
import { AccreditationBanner } from '@/components/accreditation-banner';

/* ── Course Data ─────────────────────────────────────── */
const courses = [
  {
    slug: 'referral-relationships',
    title: 'Referral Relationships That Last',
    hook: 'One therapist who trusts you = 2-4 new patients a month. Learn the Seven Touches method that transforms cold outreach into warm referral partnerships.',
    bigNumber: '73%',
    bigLabel: 'of new patients come from provider referrals',
    icon: Users,
    unlocks: 'Referral Builder',
    unlockDesc: 'CRM to track & nurture referral partners',
    duration: '25 min',
    lessons: 5,
    color: 'from-blue-600 to-blue-700',
    lightBg: 'bg-blue-50',
    lightText: 'text-blue-700',
    accent: '#2563eb',
  },
  {
    slug: 'getting-reviews',
    title: 'Getting Reviews That Convert',
    hook: 'The ethical ask framework that turns happy patients into your best marketing asset — without feeling awkward or crossing boundaries.',
    bigNumber: '4.8★',
    bigLabel: 'average rating needed to rank top-3 in your area',
    icon: ThumbsUp,
    unlocks: 'Review Booster',
    unlockDesc: 'HIPAA-safe review request generator',
    duration: '20 min',
    lessons: 4,
    color: 'from-emerald-600 to-emerald-700',
    lightBg: 'bg-emerald-50',
    lightText: 'text-emerald-700',
    accent: '#059669',
  },
  {
    slug: 'psychology-today',
    title: 'Psychology Today Mastery',
    hook: 'Most profiles are invisible. Yours won\'t be. The proven framework to write bios that make patients click "Contact" instead of scrolling past.',
    bigNumber: '40%',
    bigLabel: 'more inquiries after profile optimization',
    icon: Star,
    unlocks: 'PT Optimizer',
    unlockDesc: 'AI-powered profile builder with char limits',
    duration: '20 min',
    lessons: 4,
    color: 'from-amber-500 to-amber-600',
    lightBg: 'bg-amber-50',
    lightText: 'text-amber-700',
    accent: '#d97706',
  },
  {
    slug: 'community-groups',
    title: 'Community Groups Strategy',
    hook: 'Your ideal referral partners are already meeting weekly in local groups. Here\'s how to find them and show up as the go-to prescriber.',
    bigNumber: '12+',
    bigLabel: 'local groups most PMHNPs miss entirely',
    icon: MessageSquare,
    unlocks: 'Community Groups Tool',
    unlockDesc: 'AI-powered local group discovery',
    duration: '20 min',
    lessons: 4,
    color: 'from-violet-600 to-violet-700',
    lightBg: 'bg-violet-50',
    lightText: 'text-violet-700',
    accent: '#23864f',
  },
  {
    slug: 'building-your-brand',
    title: 'Building Your Professional Brand',
    hook: 'You\'re not a commodity. Position yourself as THE provider in your market with a clear, authentic professional identity.',
    bigNumber: '3x',
    bigLabel: 'more referrals with a clear brand identity',
    icon: Sparkles,
    unlocks: 'AI Bio Generator',
    unlockDesc: 'Platform-specific bio writer',
    duration: '25 min',
    lessons: 5,
    color: 'from-pink-600 to-pink-700',
    lightBg: 'bg-pink-50',
    lightText: 'text-pink-700',
    accent: '#db2777',
  },
  {
    slug: 'practice-website',
    title: 'Your Practice Website Blueprint',
    hook: 'No design skills needed. Just the 5 pages that actually convert visitors to patients — built with clinical credibility in mind.',
    bigNumber: '5',
    bigLabel: 'essential pages that do the work of 50',
    icon: Globe,
    unlocks: 'Website Builder',
    unlockDesc: 'One-page practice site builder',
    duration: '25 min',
    lessons: 5,
    color: 'from-cyan-600 to-cyan-700',
    lightBg: 'bg-cyan-50',
    lightText: 'text-cyan-700',
    accent: '#0891b2',
  },
  {
    slug: 'analytics-for-clinicians',
    title: 'Analytics for Clinicians',
    hook: 'Stop guessing. Know exactly which effort brought each new patient — in just 15 minutes a week.',
    bigNumber: '15 min',
    bigLabel: 'per week to track everything that matters',
    icon: BarChart3,
    unlocks: 'Analytics Dashboard',
    unlockDesc: 'Visual marketing performance tracker',
    duration: '20 min',
    lessons: 4,
    color: 'from-indigo-600 to-indigo-700',
    lightBg: 'bg-indigo-50',
    lightText: 'text-indigo-700',
    accent: '#4f46e5',
  },
  {
    slug: 'telehealth-marketing',
    title: 'Telehealth Marketing Mastery',
    hook: '40% of psychiatric visits are now virtual. Learn how to rank for "online psychiatrist" keywords and fill your caseload across state lines.',
    bigNumber: '40%',
    bigLabel: 'of psych visits are now telehealth',
    icon: Globe,
    unlocks: 'Website Builder',
    unlockDesc: 'Telehealth-optimized landing pages',
    duration: '25 min',
    lessons: 3,
    color: 'from-sky-500 to-sky-600',
    lightBg: 'bg-sky-50',
    lightText: 'text-sky-700',
    accent: '#0ea5e9',
  },
  {
    slug: 'insurance-credentialing',
    title: 'Insurance Credentialing as Marketing',
    hook: 'Every insurance panel you join is a marketing channel. Credentialed providers get 3x more referrals from PCPs who need in-network options.',
    bigNumber: '3x',
    bigLabel: 'more referrals when you accept insurance',
    icon: Shield,
    unlocks: 'Referral Builder',
    unlockDesc: 'Track credentialing-driven referrals',
    duration: '20 min',
    lessons: 3,
    color: 'from-green-600 to-green-700',
    lightBg: 'bg-green-50',
    lightText: 'text-green-700',
    accent: '#16a34a',
  },
  {
    slug: 'patient-experience',
    title: 'Patient Experience Optimization',
    hook: 'Happy patients are your best marketing channel. Reduce no-shows by 40% and turn every appointment into a word-of-mouth referral engine.',
    bigNumber: '40%',
    bigLabel: 'no-show reduction with simple systems',
    icon: Users,
    unlocks: 'Review Booster',
    unlockDesc: 'Turn great experiences into reviews',
    duration: '20 min',
    lessons: 3,
    color: 'from-pink-500 to-pink-600',
    lightBg: 'bg-pink-50',
    lightText: 'text-pink-700',
    accent: '#ec4899',
  },
];

/* ── Animated Section Wrapper ─────────────────────────── */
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

/* ── Counter Animation ────────────────────────────────── */
function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const end = value;
    const duration = 1200;
    const step = Math.max(1, Math.floor(end / (duration / 16)));
    const timer = setInterval(() => {
      start += step;
      if (start >= end) { setCount(end); clearInterval(timer); }
      else setCount(start);
    }, 16);
    return () => clearInterval(timer);
  }, [inView, value]);
  return <span ref={ref}>{count}{suffix}</span>;
}

/* ── Inline Auth Modal ────────────────────────────────── */
function AuthModal({ open, onClose, onLogin, onSignup, loading, loginEmail, setLoginEmail, loginPassword, setLoginPassword, signupName, setSignupName, signupEmail, setSignupEmail, signupPassword, setSignupPassword }: any) {
  if (!open) return null;
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.25 }}
          className="bg-white rounded-[28px] border border-line shadow-lift max-w-md w-full p-6 sm:p-8 relative"
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
        >
          <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-[#23864f] flex items-center justify-center mx-auto mb-3">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-xl font-bold text-[#14362a]">Start Your First Course</h3>
            <p className="text-sm text-gray-500 mt-1">Free forever — no credit card required</p>
          </div>
          <Tabs defaultValue="signup">
            <TabsList className="w-full bg-gray-100/80 mb-5">
              <TabsTrigger value="signup" className="flex-1 text-sm">Create Account</TabsTrigger>
              <TabsTrigger value="login" className="flex-1 text-sm">Sign In</TabsTrigger>
            </TabsList>
            <TabsContent value="signup">
              <form onSubmit={onSignup} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="m-signup-name" className="text-sm">Full Name</Label>
                  <Input id="m-signup-name" placeholder="Dr. Jane Smith, PMHNP-BC" value={signupName} onChange={(e: any) => setSignupName(e?.target?.value ?? '')} required className="h-10 rounded-xl bg-white border-line text-ink" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-signup-email" className="text-sm">Email</Label>
                  <Input id="m-signup-email" type="email" placeholder="your@email.com" value={signupEmail} onChange={(e: any) => setSignupEmail(e?.target?.value ?? '')} required className="h-10 rounded-xl bg-white border-line text-ink" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-signup-pass" className="text-sm">Password</Label>
                  <Input id="m-signup-pass" type="password" placeholder="Min 6 characters" value={signupPassword} onChange={(e: any) => setSignupPassword(e?.target?.value ?? '')} required minLength={6} className="h-10 rounded-xl bg-white border-line text-ink" />
                </div>
                <Button type="submit" className="w-full bg-[#23864f] hover:bg-[#1c6d41] text-white h-11 font-medium" disabled={loading}>
                  {loading ? 'Creating account...' : 'Start Free Course →'}
                </Button>
                <p className="text-[11px] text-center text-gray-400">Free forever. Upgrade to Pro anytime.</p>
              </form>
            </TabsContent>
            <TabsContent value="login">
              <form onSubmit={onLogin} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="m-login-email" className="text-sm">Email</Label>
                  <Input id="m-login-email" type="email" placeholder="your@email.com" value={loginEmail} onChange={(e: any) => setLoginEmail(e?.target?.value ?? '')} required className="h-10 rounded-xl bg-white border-line text-ink" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-login-pass" className="text-sm">Password</Label>
                  <Input id="m-login-pass" type="password" placeholder="••••••••" value={loginPassword} onChange={(e: any) => setLoginPassword(e?.target?.value ?? '')} required className="h-10 rounded-xl bg-white border-line text-ink" />
                </div>
                <Button type="submit" className="w-full bg-[#23864f] hover:bg-[#1c6d41] text-white h-11 font-medium" disabled={loading}>
                  {loading ? 'Signing in...' : 'Continue to Academy →'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/* ── Main Page ────────────────────────────────────────── */
export function AcademyPageClient() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <AcademyPage />
    </Suspense>
  );
}

function AcademyPage() {
  const router = useRouter();
  const [showAuth, setShowAuth] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeCourse, setActiveCourse] = useState(0);
  const searchParams = useSearchParams();
  const refCode = searchParams.get('ref') || '';
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  /* Inline CTA form */
  const [ctaName, setCtaName] = useState('');
  const [ctaEmail, setCtaEmail] = useState('');
  const [ctaPassword, setCtaPassword] = useState('');
  const [ctaLoading, setCtaLoading] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await signIn('credentials', { email: loginEmail, password: loginPassword, redirect: false });
      if (result?.error) { toast.error('Invalid email or password'); } else { router.replace('/learning'); }
    } catch { toast.error('Login failed'); } finally { setLoading(false); }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/signup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: signupEmail, password: signupPassword, name: signupName, signupSource: 'academy', referralCode: refCode || undefined }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data?.error ?? 'Signup failed'); return; }
      const result = await signIn('credentials', { email: signupEmail, password: signupPassword, redirect: false });
      if (result?.error) { toast.error('Account created but login failed. Please sign in.'); } else { router.replace('/academy-onboarding'); }
    } catch { toast.error('Signup failed'); } finally { setLoading(false); }
  };

  const handleCtaSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCtaLoading(true);
    try {
      const res = await fetch('/api/signup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: ctaEmail, password: ctaPassword, name: ctaName, signupSource: 'academy_cta', referralCode: refCode || undefined }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data?.error ?? 'Signup failed'); return; }
      const result = await signIn('credentials', { email: ctaEmail, password: ctaPassword, redirect: false });
      if (result?.error) { toast.error('Account created but login failed. Please sign in.'); } else { router.replace('/academy-onboarding'); }
    } catch { toast.error('Signup failed'); } finally { setCtaLoading(false); }
  };

  const openAuth = useCallback(() => setShowAuth(true), []);

  if (!mounted) return null;

  const selected = courses[activeCourse];

  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      {/* ── Auth Modal ── */}
      <AuthModal
        open={showAuth}
        onClose={() => setShowAuth(false)}
        onLogin={handleLogin}
        onSignup={handleSignup}
        loading={loading}
        loginEmail={loginEmail} setLoginEmail={setLoginEmail}
        loginPassword={loginPassword} setLoginPassword={setLoginPassword}
        signupName={signupName} setSignupName={setSignupName}
        signupEmail={signupEmail} setSignupEmail={setSignupEmail}
        signupPassword={signupPassword} setSignupPassword={setSignupPassword}
      />

      {/* ── Sticky Nav ── */}
      <nav className="glass-nav fixed top-0 left-0 right-0 z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex items-center gap-3">
            <BrandLogo animated className="h-7 w-auto" />
            <span className="hidden sm:inline-flex font-mono text-[10px] text-gray-400 font-medium tracking-[0.14em] uppercase">Growth Academy</span>
          </Link>
          <div className="flex items-center gap-3 sm:gap-5">
            <nav className="hidden items-center gap-6 md:flex">
              {[
                { label: 'How it works', href: '/how-it-works' },
                { label: 'Websites', href: '/practice-websites' },
                { label: 'Referrals', href: '/referral-network' },
                { label: 'Testimonials', href: '/testimonials' },
                { label: 'Academy', href: '/academy' },
                { label: 'Pricing', href: '/pricing' },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium transition-colors hover:text-[#23864f] ${
                    link.href === '/academy' ? 'text-[#23864f]' : 'text-gray-600'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <button
              onClick={openAuth}
              className="text-sm text-gray-500 hover:text-[#23864f] transition-colors font-medium hidden sm:block"
            >
              Sign In
            </button>
            <Button size="sm" className="bg-[#23864f] hover:bg-[#1c6d41] text-white shadow-md shadow-[#23864f]/10 font-medium hidden sm:inline-flex" onClick={openAuth}>
              Start Free
            </Button>
            <button
              aria-label="Menu"
              className="p-2 text-gray-600 hover:text-[#23864f] md:hidden"
              onClick={() => setMobileNavOpen((o) => !o)}
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="glass-strong border-t border-white/40 px-5 py-4 md:hidden">
            <nav className="flex flex-col gap-3">
              {[
                { label: 'Home', href: '/' },
                { label: 'How it works', href: '/how-it-works' },
                { label: 'Websites', href: '/practice-websites' },
                { label: 'Referrals', href: '/referral-network' },
                { label: 'Testimonials', href: '/testimonials' },
                { label: 'Academy', href: '/academy' },
                { label: 'Pricing', href: '/pricing' },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`text-sm font-medium transition-colors hover:text-[#23864f] ${
                    link.href === '/academy' ? 'text-[#23864f]' : 'text-gray-600'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <button
                onClick={() => { setMobileNavOpen(false); openAuth(); }}
                className="text-left text-sm font-medium text-gray-600 transition-colors hover:text-[#23864f]"
              >
                Sign In
              </button>
              <Button size="sm" className="mt-1 bg-[#23864f] hover:bg-[#1c6d41] text-white font-medium" onClick={() => { setMobileNavOpen(false); openAuth(); }}>
                Start Free
              </Button>
            </nav>
          </div>
        )}
      </nav>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── HERO SECTION ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="relative pt-24 sm:pt-28 pb-0 overflow-hidden">
        {/* Subtle gradient background */}
        <div className="absolute inset-0 bg-paper" />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[radial-gradient(circle,rgba(20,54,42,0.05),transparent_70%)]" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            {/* Left: Copy */}
            <div className="py-8 sm:py-12 lg:py-16">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 text-xs font-bold px-4 py-2 rounded-full mb-5 border border-emerald-100"
              >
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                100% Free for Psychiatric NPs — No Credit Card Ever
              </motion.div>

              <motion.h1
                className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-medium tracking-[-0.025em] text-forest leading-[1.05] mb-5"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08 }}
              >
                The marketing education your{' '}
                <span className="font-serif italic font-normal text-clay">NP program never gave you.</span>
              </motion.h1>

              <motion.p
                className="text-base sm:text-lg text-ink-muted leading-relaxed mb-4 max-w-lg"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 }}
              >
                10 focused courses built exclusively for PMHNPs in private practice. Each one teaches a real marketing skill you can use this week.
              </motion.p>

              {/* Who this is for qualifier */}
              <motion.div
                className="bg-[#23864f]/[0.04] border border-[#23864f]/10 rounded-xl p-3.5 mb-7 max-w-lg"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.18 }}
              >
                <p className="text-sm text-[#23864f] font-medium flex items-start gap-2">
                  <Target className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>For PMHNPs who want more patients without more hours — whether you&apos;re launching a practice or growing one.</span>
                </p>
              </motion.div>

              <motion.div
                className="flex flex-col sm:flex-row gap-3 mb-8"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.22 }}
              >
                <Button size="lg" className="bg-[#23864f] hover:bg-[#1c6d41] text-white text-[15px] px-7 h-12 shadow-lg shadow-[#23864f]/15 group font-medium" onClick={openAuth}>
                  Start Course 1 — Free
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-0.5 transition-transform" />
                </Button>
                <Button size="lg" variant="outline" className="border-gray-200 text-gray-600 hover:bg-gray-50 h-12 font-medium" onClick={() => document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' })}>
                  View Curriculum
                </Button>
              </motion.div>

              {/* Enhanced micro-badges */}
              <motion.div
                className="flex flex-wrap items-center gap-3"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.35 }}
              >
                {[
                  { icon: Clock, label: '~3 hours total', bg: 'bg-blue-50 text-blue-600' },
                  { icon: BookOpen, label: 'Self-paced', bg: 'bg-violet-50 text-violet-600' },
                  { icon: Award, label: 'Certificates', bg: 'bg-amber-100 text-amber-800' },
                  { icon: Shield, label: 'PMHNP-specific', bg: 'bg-emerald-50 text-emerald-600' },
                ].map((badge, i) => (
                  <span key={i} className={`inline-flex items-center gap-1.5 ${badge.bg} text-xs font-semibold px-3 py-1.5 rounded-full`}>
                    <badge.icon className="w-3.5 h-3.5" /> {badge.label}
                  </span>
                ))}
              </motion.div>
            </div>

            {/* Right: Hero Image */}
            <motion.div
              className="relative hidden lg:block"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="relative aspect-[4/3] rounded-[28px] overflow-hidden shadow-lift">
                <Image src="/images/academy-hero-new.jpg" alt="Psychiatric nurse practitioner studying practice growth strategies in a clinical office setting" fill className="object-cover" priority />
                {/* Overlay gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#23864f]/30 via-transparent to-transparent" />
              </div>
              {/* Floating stats card */}
              <motion.div
                className="absolute -bottom-4 -left-6 bg-white rounded-xl shadow-lg shadow-gray-200/60 border border-gray-100 p-4 flex items-center gap-3"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.5 }}
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#14362a]">73% of new patients</p>
                  <p className="text-xs text-gray-400">come from provider referrals</p>
                </div>
              </motion.div>
              {/* Floating enrollment card */}
              <motion.div
                className="absolute -top-2 -right-4 bg-white rounded-xl shadow-lg shadow-gray-200/60 border border-gray-100 p-3.5 flex items-center gap-2.5"
                initial={{ opacity: 0, y: -15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65, duration: 0.5 }}
              >
                <div className="w-8 h-8 rounded-lg bg-[#23864f]/10 flex items-center justify-center">
                  <Users className="w-4 h-4 text-[#23864f]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#14362a]">Join 500+ PMHNPs</p>
                  <p className="text-[10px] text-gray-400">already building their pipeline</p>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── TRUST STRIP ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="border-y border-line bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8">
            {[
              { value: 10, suffix: '', label: 'Focused Courses', icon: BookOpen },
              { value: 40, suffix: '', label: 'Bite-Sized Lessons', icon: Play },
              { value: 7, suffix: '', label: 'Tools Unlocked', icon: Zap },
              { value: 0, suffix: '', label: 'Cost — Forever', icon: Shield, prefix: '$' },
            ].map((stat, i) => (
              <FadeIn key={i} delay={i * 0.08}>
                <div className="text-center">
                  <div className="w-10 h-10 rounded-xl bg-[#23864f]/[0.06] flex items-center justify-center mx-auto mb-3">
                    <stat.icon className="w-4.5 h-4.5 text-[#23864f]" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#14362a]">
                    {stat.prefix || ''}<AnimatedCounter value={stat.value} suffix={stat.suffix} />
                  </div>
                  <div className="text-xs sm:text-sm text-gray-400 mt-1 font-medium">{stat.label}</div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── THE PROBLEM ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <FadeIn>
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden">
                <Image src="/images/gap-section-v2.jpg" alt="Healthcare professionals collaborating in a clinical setting" fill className="object-cover" />
              </div>
            </FadeIn>
            <FadeIn delay={0.1}>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#23864f]/40 mb-3">The Gap</p>
                <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.02em] text-forest mb-5 leading-snug">
                  You mastered psychiatric care.
                  <br />
                  <span className="text-gray-400">Nobody taught you how to fill a caseload.</span>
                </h2>
                <div className="space-y-4 text-gray-500 leading-relaxed">
                  <p>
                    You post on Psychology Today. Silence. You ask colleagues for referrals. Crickets.
                    You Google marketing advice written for dentists.
                  </p>
                  <p>
                    Meanwhile, the PMHNP across town — same credentials — has a 3-month waitlist.
                    The difference isn&apos;t clinical skill. <strong className="text-[#14362a]">It&apos;s having a system.</strong>
                  </p>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  {['No marketing classes in NP school', 'Generic advice doesn\'t fit psychiatry', 'No time to figure it out alone'].map((item, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 bg-red-50 text-red-600 text-xs font-medium px-3 py-1.5 rounded-full">
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── INSTRUCTOR / CREATOR CREDIBILITY ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24 bg-mist">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-10">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f]/40 mb-3">Built By a Nurse Practitioner</p>
              <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.02em] text-forest">Built by an NP who&apos;s helped 1,000+ practitioners launch</h2>
            </div>
          </FadeIn>

          <FadeIn delay={0.1}>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-lg shadow-gray-100/50 overflow-hidden">
              <div className="grid md:grid-cols-[280px_1fr] lg:grid-cols-[320px_1fr]">
                {/* Photo side */}
                <div className="relative bg-gradient-to-br from-[#23864f] to-[#1c6d41] p-6 sm:p-8 flex flex-col items-center justify-center text-center">
                  <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-2xl overflow-hidden border-4 border-white/20 shadow-xl mb-5">
                    <Image
                      src="/images/chris-headshot-v2.jpg"
                      alt="Christopher Caulfield, RN, NP-BC — Founder of NP Sprout"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <h3 className="text-white font-bold text-lg">Chris Caulfield</h3>
                  <p className="text-white/70 text-sm mt-0.5">RN, NP-BC</p>
                  <div className="flex items-center gap-2 mt-4">
                    <a href="https://www.linkedin.com/in/christophercaulfield" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                      <Linkedin className="w-4 h-4 text-white" />
                    </a>
                    <a href="https://npcollaborator.com/about" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                      <ExternalLink className="w-4 h-4 text-white" />
                    </a>
                  </div>
                  {/* Credential badges */}
                  <div className="flex flex-wrap justify-center gap-2 mt-5">
                    {[
                      'EY Entrepreneur of the Year',
                      'Forbes Tech Council',
                      'Featured on Nurse.org',
                    ].map((badge) => (
                      <span key={badge} className="text-[10px] font-medium bg-white/10 text-white/80 px-2.5 py-1 rounded-full">
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Bio side */}
                <div className="p-6 sm:p-8 lg:p-10">
                  <div className="flex items-center gap-2 mb-4">
                    <Quote className="w-5 h-5 text-[#23864f]/20" />
                    <span className="text-xs font-bold text-[#23864f]/40 uppercase tracking-wider">Why I built this</span>
                  </div>
                  <div className="space-y-4 text-gray-600 leading-relaxed">
                    <p>
                      I started at the bedside — trained as a nurse practitioner, spent the last decade building things I wished existed when I was the one working the shifts. I&apos;ve helped <strong className="text-[#14362a]">over 1,000 NPs launch and stay compliant</strong> with their own practices through NP Collaborator.
                    </p>
                    <p>
                      Before that, my co-founders and I built <strong className="text-[#14362a]">IntelyCare</strong> into the nation&apos;s largest digital healthcare staffing marketplace — 50,000+ clinicians, $500M+ in revenue, Massachusetts&apos; fastest-growing company multiple years running. Named <strong className="text-[#14362a]">EY Entrepreneur of the Year</strong> and BBJ 40 Under 40 along the way.
                    </p>
                    <p>
                      The throughline hasn&apos;t changed: <strong className="text-[#14362a]">clinicians on their own terms, patients with better access to care.</strong> I built this academy because NPs are some of the most capable clinicians in healthcare — they just never got taught how to fill a caseload.
                    </p>
                  </div>

                  {/* Credential highlights */}
                  <div className="grid grid-cols-2 gap-3 mt-6 pt-6 border-t border-gray-100">
                    {[
                      { icon: Stethoscope, label: 'Board-Certified NP', sublabel: 'RN, NP-BC · Frontier Nursing' },
                      { icon: Users, label: '1,000+ NPs Helped', sublabel: 'Launch & stay compliant' },
                      { icon: Building2, label: 'Multiple 8-Figure Orgs', sublabel: 'Nurse-first companies' },
                      { icon: Trophy, label: 'EY Entrepreneur of the Year', sublabel: 'Featured on Nurse.org' },
                    ].map((cred) => (
                      <div key={cred.label} className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#23864f]/[0.06] flex items-center justify-center shrink-0 mt-0.5">
                          <cred.icon className="w-4 h-4 text-[#23864f]" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[#14362a]">{cred.label}</p>
                          <p className="text-[11px] text-gray-400">{cred.sublabel}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── HOW IT WORKS ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24 bg-mist">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-14">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f]/40 mb-3">How It Works</p>
              <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.02em] text-forest">Learn it. Build it. Grow.</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">A simple three-step process designed for busy clinicians</p>
            </div>
          </FadeIn>

          <div className="relative">
            {/* Connector line (desktop only) */}
            <div className="hidden md:block absolute top-[52px] left-[calc(16.67%+24px)] right-[calc(16.67%+24px)] h-0.5 bg-gradient-to-r from-blue-200 via-emerald-200 to-violet-200" />

            <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
              {[
                {
                  step: '01',
                  icon: BookOpen,
                  title: 'Take a focused course',
                  desc: '20-25 minutes of PMHNP-specific content. Real examples from psychiatric practices, not generic marketing for dentists.',
                  color: 'bg-blue-50 text-blue-600',
                  ringColor: 'ring-blue-100',
                },
                {
                  step: '02',
                  icon: Unlock,
                  title: 'Unlock the companion tool',
                  desc: 'Pass the quiz and the matching marketing tool activates in your dashboard. Referral CRM, profile builder, review generator — each tied to what you learned.',
                  color: 'bg-emerald-50 text-emerald-600',
                  ringColor: 'ring-emerald-100',
                },
                {
                  step: '03',
                  icon: Target,
                  title: 'Execute daily moves',
                  desc: 'After two courses, your Daily Moves dashboard unlocks — a 15-minute daily plan that keeps your pipeline growing without eating into patient time.',
                  color: 'bg-violet-50 text-violet-600',
                  ringColor: 'ring-violet-100',
                },
              ].map((item, i) => (
                <FadeIn key={item.step} delay={i * 0.1}>
                  <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-sm border border-gray-100 h-full relative">
                    {/* Step number circle with ring */}
                    <div className={`w-12 h-12 rounded-xl ${item.color} ring-4 ${item.ringColor} flex items-center justify-center mb-5 relative z-10`}>
                      <item.icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold text-gray-300 uppercase tracking-wider">Step {item.step}</span>
                    <h3 className="font-bold text-[#14362a] text-lg mt-1 mb-2">{item.title}</h3>
                    <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
                    {/* Arrow to next step (mobile) */}
                    {i < 2 && (
                      <div className="md:hidden flex justify-center mt-4">
                        <ChevronDown className="w-5 h-5 text-gray-300" />
                      </div>
                    )}
                  </div>
                </FadeIn>
              ))}
            </div>
          </div>

          {/* After 2 courses milestone callout */}
          <FadeIn delay={0.3}>
            <div className="mt-8 bg-[#23864f] rounded-xl px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-white shadow-lg shadow-[#23864f]/15 max-w-2xl mx-auto">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">After 2 courses, Daily Moves unlocks</p>
                  <p className="text-xs text-white/50">Your personalized 15-min/day marketing routine</p>
                </div>
              </div>
              <span className="text-xs bg-white/15 px-3 py-1.5 rounded-full font-medium shrink-0">Key Milestone</span>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── OUTCOMES / TRANSFORMATION ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f]/40 mb-3">The Transformation</p>
              <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.02em] text-forest">After completing the academy, you&apos;ll have:</h2>
            </div>
          </FadeIn>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Users,
                outcome: 'A referral pipeline with 5+ active provider relationships',
                detail: 'Using the Seven Touches method to build trust that lasts',
                color: 'bg-blue-50 text-blue-600',
              },
              {
                icon: Star,
                outcome: 'A Psychology Today profile that ranks and converts',
                detail: 'Optimized bio, photos, and specialties that patients click',
                color: 'bg-amber-50 text-amber-600',
              },
              {
                icon: ThumbsUp,
                outcome: 'A review system running on autopilot',
                detail: 'Ethical, HIPAA-safe framework your team can run',
                color: 'bg-emerald-50 text-emerald-600',
              },
              {
                icon: MessageSquare,
                outcome: 'Local community groups feeding you referrals',
                detail: 'Found, joined, and positioned as the go-to prescriber',
                color: 'bg-violet-50 text-violet-600',
              },
              {
                icon: Sparkles,
                outcome: 'A professional brand that sets you apart',
                detail: 'Clear identity across every platform and conversation',
                color: 'bg-pink-50 text-pink-600',
              },
              {
                icon: Target,
                outcome: 'A 15-minute daily marketing routine',
                detail: 'One system that keeps your pipeline full — every single day',
                color: 'bg-indigo-50 text-indigo-600',
              },
            ].map((item, i) => (
              <FadeIn key={i} delay={i * 0.06}>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 h-full hover:shadow-md transition-shadow">
                  <div className="flex items-start gap-3.5">
                    <div className={`w-10 h-10 rounded-xl ${item.color} flex items-center justify-center shrink-0`}>
                      <item.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#14362a] leading-snug mb-1">{item.outcome}</p>
                      <p className="text-xs text-gray-400">{item.detail}</p>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>

          <FadeIn delay={0.4}>
            <div className="text-center mt-10">
              <Button size="lg" className="bg-[#23864f] hover:bg-[#1c6d41] text-white font-medium shadow-lg shadow-[#23864f]/10" onClick={openAuth}>
                Start Building Your System — Free <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── CURRICULUM ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24 bg-mist" id="courses">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f]/40 mb-3">The Curriculum</p>
              <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.02em] text-forest">10 courses. Real skills. Real tools.</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">Click any course to see what you&apos;ll learn and the tool it activates</p>
            </div>
          </FadeIn>

          <div className="grid lg:grid-cols-[300px_1fr] gap-6 lg:gap-8">
            {/* Course selector (left) */}
            <FadeIn>
              <div className="bg-white rounded-2xl p-3 space-y-1 border border-gray-100 shadow-sm">
                {courses.map((c, i) => (
                  <button
                    key={c.slug}
                    onClick={() => setActiveCourse(i)}
                    className={`w-full text-left px-4 py-3.5 rounded-xl transition-all duration-200 group flex items-center gap-3 ${
                      activeCourse === i
                        ? 'bg-[#23864f]/[0.04] text-[#14362a] shadow-sm border border-[#23864f]/10'
                        : 'hover:bg-gray-50 text-gray-500'
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                      activeCourse === i ? 'bg-[#23864f] text-white' : 'bg-gray-200/60 text-gray-400'
                    }`}>
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className={`text-sm font-medium leading-tight block truncate ${
                        activeCourse === i ? 'text-[#14362a]' : 'group-hover:text-gray-700'
                      }`}>
                        {c.title}
                      </span>
                      <span className="text-[10px] text-gray-400">{c.duration} · {c.lessons} lessons</span>
                    </div>
                    {activeCourse === i && <ChevronRight className="w-4 h-4 ml-auto flex-shrink-0 text-[#23864f]" />}
                  </button>
                ))}
              </div>
            </FadeIn>

            {/* Course detail (right) */}
            <div className="relative min-h-[380px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selected.slug}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25 }}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
                >
                  {/* Course header band */}
                  <div className={`bg-gradient-to-r ${selected.color} px-6 sm:px-8 py-5 text-white`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <selected.icon className="w-6 h-6" />
                        <div>
                          <span className="text-white/70 text-xs font-medium uppercase tracking-wider">Course {activeCourse + 1} of 7</span>
                          <h3 className="font-bold text-lg">{selected.title}</h3>
                        </div>
                      </div>
                      <div className="hidden sm:flex items-center gap-3 text-white/70 text-xs">
                        <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {selected.duration}</span>
                        <span className="flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" /> {selected.lessons} lessons</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 sm:p-8">
                    <p className="text-gray-600 leading-relaxed mb-6">{selected.hook}</p>

                    {/* Stat highlight */}
                    <div className={`${selected.lightBg} rounded-xl p-5 mb-6 flex items-center gap-4`}>
                      <div className={`text-3xl sm:text-4xl font-extrabold ${selected.lightText}`}>
                        {selected.bigNumber}
                      </div>
                      <div className="text-sm text-gray-500 leading-snug">{selected.bigLabel}</div>
                    </div>

                    {/* Unlock indicator */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-2">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#23864f]/[0.07] flex items-center justify-center">
                          <Zap className="w-4 h-4 text-[#23864f]" />
                        </div>
                        <div>
                          <span className="text-xs text-gray-400 block">Completing this course unlocks</span>
                          {(() => { const t = getToolByCourseSlug(selected.slug); return t ? (
                            <Link href={`/tools/${t.slug}`} className="text-sm font-bold text-[#23864f] hover:underline">{selected.unlocks}</Link>
                          ) : (
                            <p className="text-sm font-bold text-[#23864f]">{selected.unlocks}</p>
                          ); })()}
                          <p className="text-xs text-gray-400">{selected.unlockDesc}</p>
                        </div>
                      </div>
                      <Link href={`/academy/${selected.slug}`}>
                        <Button className="bg-[#23864f] hover:bg-[#1c6d41] text-white font-medium shadow-md shadow-[#23864f]/10">
                          Start This Course <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 mt-10">
          <AccreditationBanner variant="full" />
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── MID-PAGE CTA ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-14 sm:py-16 bg-forest">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <div className="inline-flex items-center gap-2 bg-white/10 text-white/80 text-xs font-medium px-3 py-1.5 rounded-full mb-3">
                  <Clock className="w-3 h-3" />
                  Start today, unlock your first tool in 25 minutes
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white mb-1.5">Ready to start filling your caseload?</h2>
                <p className="text-white/50 text-sm sm:text-base">Course 1 takes 25 minutes. By the end you&apos;ll have a referral strategy and the tool to run it.</p>
              </div>
              <Button size="lg" className="bg-white text-[#23864f] hover:bg-gray-50 font-semibold shadow-lg shrink-0 px-7 h-12" onClick={openAuth}>
                Start Free Course <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── TESTIMONIALS ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f]/40 mb-3">Real Results</p>
              <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.02em] text-forest">PMHNPs who built their pipeline</h2>
              <p className="text-gray-400 mt-3 max-w-md mx-auto">See how other psychiatric NPs transformed their practices with the academy</p>
            </div>
          </FadeIn>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                quote: 'I went from 3 referral partners to 12 in two months using the Seven Touches method. My caseload is full for the first time since opening.',
                name: 'Dr. Sarah K., PMHNP-BC',
                loc: 'Private Practice · Austin, TX',
                initials: 'SK',
                color: 'bg-[#23864f]/10 text-[#23864f]',
                highlight: '3 → 12 referral partners',
                course: 'Referral Relationships',
              },
              {
                quote: 'The PT profile framework completely changed my approach. I stopped writing for other clinicians and started writing for the scared patient searching at 11pm. Game changer.',
                name: 'PMHNP, Telehealth Practice',
                loc: 'Psychology Today Mastery Graduate',
                initials: 'PT',
                color: 'bg-emerald-500/10 text-emerald-600',
                highlight: 'Profile rewrite → more inquiries',
                course: 'Psychology Today Mastery',
              },
              {
                quote: 'Marketing advice that doesn\'t feel sleazy. The daily moves feature turned marketing from overwhelming into a 15-minute routine I actually stick to.',
                name: 'Dr. Michael T., PMHNP-BC',
                loc: 'Group Practice · Nashville, TN',
                initials: 'MT',
                color: 'bg-amber-500/10 text-amber-600',
                highlight: '15 min/day marketing routine',
                course: 'Analytics for Clinicians',
              },
            ].map((t, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 h-full flex flex-col">
                  {/* Highlight badge */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-xs font-semibold px-2.5 py-1 rounded-full">
                      <TrendingUp className="w-3 h-3" />
                      {t.highlight}
                    </span>
                    <span className="text-[10px] text-gray-400 font-medium bg-gray-50 px-2 py-0.5 rounded">
                      {t.course}
                    </span>
                  </div>
                  {/* Stars */}
                  <div className="flex gap-0.5 mb-3">
                    {[1,2,3,4,5].map(s => (
                      <Star key={s} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-gray-600 text-sm leading-relaxed flex-1 mb-5">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="flex items-center gap-3 pt-4 border-t border-gray-50">
                    <div className={`w-9 h-9 rounded-full ${t.color} flex items-center justify-center font-bold text-xs`}>{t.initials}</div>
                    <div>
                      <p className="text-sm font-semibold text-[#14362a]">{t.name}</p>
                      <p className="text-xs text-gray-400">{t.loc}</p>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── COURSE PROGRESSION VISUAL ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24 bg-mist">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f]/40 mb-3">Your Journey</p>
              <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.02em] text-forest">Every course builds on the last</h2>
              <p className="text-gray-400 mt-3 max-w-lg mx-auto">Complete all 10 courses in under 5 hours — unlock your full marketing toolkit</p>
            </div>
          </FadeIn>

          <div className="relative">
            {/* Vertical connector line */}
            <div className="absolute left-[27px] sm:left-[29px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-blue-200 via-violet-200 to-indigo-200 hidden sm:block" />

            <div className="space-y-3">
              {courses.map((c, i) => (
                <FadeIn key={c.slug} delay={i * 0.05}>
                  <Link href={`/academy/${c.slug}`} className="block">
                  <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-5 py-4 flex items-center gap-4 hover:shadow-md hover:border-[#23864f]/20 transition-all relative group">
                    <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${c.color} flex items-center justify-center text-white text-xs font-bold shrink-0 relative z-10`}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#14362a] truncate group-hover:text-[#23864f] transition-colors">{c.title}</p>
                      <p className="text-xs text-gray-400">{c.duration} · {c.lessons} lessons</p>
                    </div>
                    <div className="hidden sm:flex items-center gap-2 shrink-0">
                      <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#23864f] transition-colors" />
                      <div className="flex items-center gap-1.5 bg-[#23864f]/[0.06] text-[#23864f] text-xs font-medium px-2.5 py-1 rounded-md">
                        <Unlock className="w-3 h-3" />
                        {c.unlocks}
                      </div>
                    </div>
                  </div>
                </Link>
                </FadeIn>
              ))}
              {/* Milestone row */}
              <FadeIn delay={0.4}>
                <div className="bg-[#23864f] rounded-xl px-5 py-4 flex items-center gap-4 text-white shadow-lg shadow-[#23864f]/15 relative">
                  <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0 relative z-10">
                    <Star className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">Complete any 2 courses → Daily Moves unlocks</p>
                    <p className="text-xs text-white/60">Your personalized 15-min/day marketing routine</p>
                  </div>
                  <div className="hidden sm:block">
                    <span className="text-xs bg-white/15 px-2.5 py-1 rounded-md font-medium">Milestone Unlock</span>
                  </div>
                </div>
              </FadeIn>
            </div>
          </div>

          {/* Total time callout */}
          <FadeIn delay={0.45}>
            <div className="mt-6 text-center">
              <span className="inline-flex items-center gap-2 text-sm text-gray-500 bg-white px-4 py-2 rounded-full border border-gray-100 shadow-sm">
                <Clock className="w-4 h-4 text-[#23864f]" />
                Total time: ~4 hours &middot; 40 lessons &middot; 7 tools unlocked
              </span>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── FAQ ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-10">
              <p className="text-xs font-bold uppercase tracking-widest text-[#23864f]/40 mb-3">Questions</p>
              <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.02em] text-forest">Common questions answered</h2>
            </div>
          </FadeIn>

          <FadeIn delay={0.1}>
            <div className="space-y-2">
              {[
                { q: 'Is this really free?', a: 'Yes. All 10 courses, 40 lessons, quizzes, and certificates are free forever. You can optionally upgrade to Pro ($99/mo) for advanced tools like Market Intel and bulk templates, but the core academy and companion tools cost nothing.' },
                { q: 'I\'m not "good at marketing." Will I keep up?', a: 'This was built for clinicians who have never marketed anything. Every concept is broken into 4-5 minute lessons with real PMHNP-specific examples. If you can master pharmacology, you can learn this.' },
                { q: 'How is this different from generic marketing courses?', a: 'Every lesson, example, and template is written specifically for psychiatric nurse practitioners. We don\'t teach abstract branding — we teach you to get therapists to send you medication management referrals.' },
                { q: 'What\'s the catch?', a: 'Each course unlocks a companion tool in NP Sprout. We bet that once you learn the strategy and try the tool, you\'ll want to keep using it. That\'s the model — education first, tools second.' },
                { q: 'How long does it take to see results?', a: 'Many PMHNPs start seeing new referral inquiries within 2 weeks of implementing Course 1. The full academy takes about 3 hours — but you can start seeing results from just the first course.' },
              ].map((item, i) => (
                <div key={i} className="border border-gray-100 rounded-xl overflow-hidden">
                  <button
                    onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                    className="w-full flex items-center justify-between p-5 text-left hover:bg-gray-50/50 transition-colors"
                  >
                    <h3 className="font-semibold text-[#14362a] text-sm sm:text-base pr-4">{item.q}</h3>
                    <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${expandedFaq === i ? 'rotate-180' : ''}`} />
                  </button>
                  <AnimatePresence>
                    {expandedFaq === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 pb-5 text-sm text-gray-500 leading-relaxed">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════ */}
      {/* ── FINAL CTA WITH INLINE SIGNUP ── */}
      {/* ═══════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24 bg-forest relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(255,255,255,0.05),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_80%,rgba(255,255,255,0.03),transparent_50%)]" />
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            {/* Left: Copy + benefits */}
            <FadeIn>
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4 leading-snug">
                  Every day without a system is patients going to someone else.
                </h2>
                <p className="text-white/50 text-base sm:text-lg mb-8">
                  Course 1 takes 25 minutes. By the end, you&apos;ll have a referral strategy and the tool to execute it.
                </p>

                {/* Benefits restate */}
                <div className="space-y-3 mb-6">
                  {[
                    '10 courses with actionable PMHNP-specific strategies',
                    'Companion tools that activate as you learn',
                    'Daily Moves — your 15-min/day marketing routine',
                    'Certificates of completion for every course',
                  ].map((benefit, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400 shrink-0" />
                      <span className="text-white/70 text-sm">{benefit}</span>
                    </div>
                  ))}
                </div>

                {/* Guarantee */}
                <div className="flex items-center gap-2 bg-white/[0.06] rounded-lg px-4 py-3">
                  <Shield className="w-4 h-4 text-white/40" />
                  <span className="text-white/40 text-xs">100% free. No credit card. No trial period. Unsubscribe anytime.</span>
                </div>
              </div>
            </FadeIn>

            {/* Right: Inline signup form */}
            <FadeIn delay={0.15}>
              <div className="bg-white rounded-[28px] p-6 sm:p-8 shadow-lift">
                <div className="text-center mb-6">
                  <div className="w-12 h-12 rounded-xl bg-[#23864f] flex items-center justify-center mx-auto mb-3">
                    <GraduationCap className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-[#14362a]">Start Your First Course</h3>
                  <p className="text-sm text-gray-400 mt-1">Join 500+ PMHNPs already enrolled</p>
                </div>
                <form onSubmit={handleCtaSignup} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="cta-name" className="text-sm text-gray-700">Full Name</Label>
                    <Input id="cta-name" placeholder="Dr. Jane Smith, PMHNP-BC" value={ctaName} onChange={(e: any) => setCtaName(e?.target?.value ?? '')} required className="h-10 rounded-xl bg-white border-line text-ink" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cta-email" className="text-sm text-gray-700">Email</Label>
                    <Input id="cta-email" type="email" placeholder="your@email.com" value={ctaEmail} onChange={(e: any) => setCtaEmail(e?.target?.value ?? '')} required className="h-10 rounded-xl bg-white border-line text-ink" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cta-pass" className="text-sm text-gray-700">Password</Label>
                    <Input id="cta-pass" type="password" placeholder="Min 6 characters" value={ctaPassword} onChange={(e: any) => setCtaPassword(e?.target?.value ?? '')} required minLength={6} className="h-10 rounded-xl bg-white border-line text-ink" />
                  </div>
                  <Button type="submit" className="w-full bg-[#23864f] hover:bg-[#1c6d41] text-white h-11 font-medium text-[15px]" disabled={ctaLoading}>
                    {ctaLoading ? 'Creating account...' : 'Start Free Course →'}
                  </Button>
                  <p className="text-[11px] text-center text-gray-400">Already have an account? <button type="button" onClick={openAuth} className="text-[#23864f] font-medium hover:underline">Sign in</button></p>
                </form>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-[#14362a] py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-10">
            {/* Brand */}
            <div className="col-span-2 md:col-span-1">
              <div className="mb-4 flex items-center">
                <BrandLogo variant="white" className="h-8 w-auto" />
              </div>
              <p className="text-sm text-gray-400 leading-relaxed">
                Marketing education and tools built exclusively for psychiatric nurse practitioners.
              </p>
            </div>

            {/* Courses — Left Column */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-4">Courses</h4>
              <ul className="space-y-2.5">
                <li><Link href="/academy/referral-relationships" className="text-sm text-gray-400 hover:text-white transition-colors">Referral Relationships</Link></li>
                <li><Link href="/academy/getting-reviews" className="text-sm text-gray-400 hover:text-white transition-colors">Getting Reviews</Link></li>
                <li><Link href="/academy/psychology-today" className="text-sm text-gray-400 hover:text-white transition-colors">Psychology Today Mastery</Link></li>
                <li><Link href="/academy/community-groups" className="text-sm text-gray-400 hover:text-white transition-colors">Community Groups</Link></li>
              </ul>
            </div>

            {/* Courses — Right Column */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-4">&nbsp;</h4>
              <ul className="space-y-2.5">
                <li><Link href="/academy/building-your-brand" className="text-sm text-gray-400 hover:text-white transition-colors">Building Your Brand</Link></li>
                <li><Link href="/academy/practice-website" className="text-sm text-gray-400 hover:text-white transition-colors">Practice Website</Link></li>
                <li><Link href="/academy/analytics-for-clinicians" className="text-sm text-gray-400 hover:text-white transition-colors">Analytics for Clinicians</Link></li>
              </ul>
            </div>

            {/* Resources */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-4">Resources</h4>
              <ul className="space-y-2.5">
                <li><Link href="/academy/our-research" className="text-sm text-gray-400 hover:text-white transition-colors">The Science Behind It</Link></li>
                <li><Link href="/how-its-built" className="text-sm text-gray-400 hover:text-white transition-colors">How It&apos;s Built</Link></li>
                <li><Link href="/" className="text-sm text-gray-400 hover:text-white transition-colors">Main Site</Link></li>
                <li><button onClick={() => document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' })} className="text-sm text-gray-400 hover:text-white transition-colors">Browse Courses ↑</button></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-sm text-gray-500">© 2026 NP Sprout. Built specifically for PMHNPs.</p>
            <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="text-sm text-gray-500 hover:text-white transition-colors">Back to Top ↑</button>
          </div>
        </div>
      </footer>
    </div>
  );
}