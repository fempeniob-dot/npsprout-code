'use client';

// Variation A2 — the ORIGINAL homepage's copy and section order, re-set in the
// editorial design language introduced on Variation B (typography + hairlines,
// one accent, warm/light bands, no uniform colored cards, no scroll animation).
// Variation A1 (components/landing-page.tsx) is untouched.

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
  Users, Globe, ArrowRight, Play, X, Check, Menu, PenTool, Layout, Star, ThumbsUp,
  MessageSquare, Search, Palette, BarChart3, Shield, MapPin, type LucideIcon,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { ProductDemo } from './product-demo';
import { PricingPlans } from '@/components/pricing/pricing-plans';
import { AccountSignInOptions } from './account-sign-in-options';

const NAV = [
  { label: 'Features', href: '#features' },
  { label: 'Academy', href: '#academy' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Websites', href: '/practice-websites' },
  { label: 'Referrals', href: '/referral-network' },
  { label: 'Listings', href: '/directory-listings' },
];

const FEATURES: { icon: LucideIcon; title: string; desc: string; href: string; live: boolean }[] = [
  { icon: Globe, title: 'Practice Website', desc: 'Designer-grade websites built for psychiatry — six distinct looks, live in minutes. Zero design skills.', href: '/practice-websites', live: true },
  { icon: Users, title: 'Referral Builder', desc: 'AI finds therapists and PCPs near you. Track every relationship in a Kanban pipeline.', href: '/referral-network', live: true },
  { icon: PenTool, title: 'Handwritten Card Studio', desc: 'Send real handwritten cards via mail. Real pen & ink or AI-realistic — 99% open rate vs 21% for email.', href: '/referral-network#cards', live: true },
  { icon: MapPin, title: 'Directory Listings', desc: 'One form. We write, claim and publish Psychology Today, Google, Healthgrades and 9 more — in your name — and show you which one sends patients.', href: '/directory-listings', live: true },
  { icon: Layout, title: 'Daily Moves', desc: 'Open your dashboard, see exactly what to do today. 3–5 tasks, 15 minutes. Done.', href: '#how-it-works', live: true },
  { icon: Star, title: 'PT Optimizer', desc: 'ZIP rotation, competitor analysis, AI headlines that convert browsers to patients.', href: '/academy/psychology-today', live: false },
  { icon: ThumbsUp, title: 'Review Booster', desc: 'HIPAA-safe review requests. Track ratings across Google and Healthgrades.', href: '/academy/getting-reviews', live: false },
  { icon: MessageSquare, title: 'Community Groups', desc: 'Find Facebook & LinkedIn groups where patients hang out. AI writes intro posts.', href: '/academy/community-groups', live: false },
  { icon: Search, title: 'Market Intelligence', desc: 'Analyze any ZIP for demand, competition, and opportunity before you invest time.', href: '/academy/analytics-for-clinicians', live: false },
  { icon: Palette, title: 'AI Bio Generator', desc: 'Bios optimized for PT, your website, or social. Written in your voice, not AI slop.', href: '/academy/building-your-brand', live: false },
  { icon: BarChart3, title: 'Analytics & AI Coach', desc: 'Your pipeline, activity streak, growth trajectory — plus AI insights on what to do next.', href: '/academy/analytics-for-clinicians', live: false },
];

const COURSES: { icon: LucideIcon; title: string; slug: string; lessons: number; minutes: number; tag: string }[] = [
  { icon: Users, title: 'Referral Relationships That Last', slug: 'referral-relationships', lessons: 6, minutes: 30, tag: 'Tool available now' },
  { icon: Star, title: 'Psychology Today Mastery', slug: 'psychology-today', lessons: 5, minutes: 25, tag: '' },
  { icon: ThumbsUp, title: 'Getting Reviews That Convert', slug: 'getting-reviews', lessons: 4, minutes: 20, tag: '' },
  { icon: MessageSquare, title: 'Community Groups Strategy', slug: 'community-groups', lessons: 4, minutes: 20, tag: '' },
  { icon: Palette, title: 'Building Your Professional Brand', slug: 'building-your-brand', lessons: 5, minutes: 25, tag: '' },
  { icon: Globe, title: 'Your Practice Website Blueprint', slug: 'practice-website', lessons: 5, minutes: 25, tag: 'Tool available now' },
  { icon: BarChart3, title: 'Analytics for Clinicians', slug: 'analytics-for-clinicians', lessons: 4, minutes: 20, tag: '' },
  { icon: Globe, title: 'Telehealth Marketing Mastery', slug: 'telehealth-marketing', lessons: 3, minutes: 15, tag: 'New' },
  { icon: Shield, title: 'Insurance Credentialing as Growth', slug: 'insurance-credentialing', lessons: 3, minutes: 15, tag: 'New' },
  { icon: Star, title: 'Patient Experience ROI', slug: 'patient-experience', lessons: 3, minutes: 15, tag: 'New' },
];

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">{children}</p>
);

const H2 = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <h2 className={`mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-[#181e25] sm:text-4xl ${className}`}>{children}</h2>
);

const FadeIn = ({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-80px' }}
    transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    className={className}
  >
    {children}
  </motion.div>
);

export function LandingPageA2() {
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [loading, setLoading] = useState(false);
  const { showAuth, setShowAuth, authTab, setAuthTab, closeAuth } = useLandingAuth();
  const [showDemo, setShowDemo] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [intent, setIntent] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const it = searchParams?.get('intent');
    if (it) setIntent(it);
  }, [searchParams]);

  const isWebsiteIntent = intent === 'website';
  const isReferralIntent = intent === 'referrals';

  const openAuth = () => { setShowAuth(true); setMobileMenuOpen(false); };
  const scrollTo = (hash: string) => {
    const el = document.getElementById(hash.replace('#', ''));
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    setMobileMenuOpen(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await signIn('credentials', { email: loginEmail, password: loginPassword, redirect: false });
      if (result?.error) toast.error('Invalid email or password');
      else router.replace('/dashboard');
    } catch { toast.error('Login failed'); } finally { setLoading(false); }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/signup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: signupEmail, password: signupPassword, name: signupName, signupSource: isWebsiteIntent ? 'website' : isReferralIntent ? 'referrals' : undefined, landingVariant: 'original-enhanced' }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data?.error ?? 'Signup failed'); return; }
      const result = await signIn('credentials', { email: signupEmail, password: signupPassword, redirect: false });
      if (result?.error) toast.error('Account created but login failed. Please sign in.');
      else router.replace('/onboarding');
    } catch { toast.error('Signup failed'); } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-[#181e25]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org', '@type': 'SoftwareApplication',
            name: 'NP Sprout', applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
            description: 'Marketing automation platform for Psychiatric Mental Health Nurse Practitioners.',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          }),
        }}
      />

      <AnimatePresence>
        {showDemo && <ProductDemo onClose={() => setShowDemo(false)} onSignUp={() => { setShowDemo(false); setShowAuth(true); }} />}
      </AnimatePresence>

      {/* Auth modal — identical behaviour to Variation A */}
      {showAuth && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <button onClick={closeAuth} className="absolute right-4 top-4 text-gray-400 hover:text-gray-600" aria-label="Close"><X className="h-5 w-5" /></button>
            <h2 className="mb-1 font-display text-xl font-bold text-[#181e25]">{isWebsiteIntent ? 'Build your practice website' : isReferralIntent ? 'Start your referral network' : 'Welcome to NP Sprout'}</h2>
            <p className="mb-5 text-sm text-gray-500">{isWebsiteIntent ? 'Create your free account — your site is ready in about 5 minutes.' : isReferralIntent ? 'Create your free account — we will find the providers near you who should know your name.' : 'Start building your practice today.'}</p>
            <Tabs value={authTab} onValueChange={(v) => setAuthTab(v as 'signup' | 'login')}>
              <TabsList className="w-full bg-[#f3f5f7]">
                <TabsTrigger value="signup" className="flex-1">Sign Up</TabsTrigger>
                <TabsTrigger value="login" className="flex-1">Sign In</TabsTrigger>
              </TabsList>
              <TabsContent value="login">
                <AccountSignInOptions mode="signin" className="mt-4" />
                <form onSubmit={handleLogin} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="a2-login-email">Email</Label>
                    <Input id="a2-login-email" type="email" placeholder="your@email.com" value={loginEmail} onChange={(e: any) => setLoginEmail(e?.target?.value ?? '')} required className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="a2-login-password">Password</Label>
                    <Input id="a2-login-password" type="password" placeholder="••••••••" value={loginPassword} onChange={(e: any) => setLoginPassword(e?.target?.value ?? '')} required className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <Button type="submit" className="w-full bg-[#074469] text-white hover:bg-[#0a5a8a]" disabled={loading}>{loading ? 'Signing in...' : 'Sign In'}</Button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <AccountSignInOptions mode="signup" className="mt-4" />
                <form onSubmit={handleSignup} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="a2-signup-name">Full Name</Label>
                    <Input id="a2-signup-name" placeholder="Dr. Jane Smith, PMHNP-BC" value={signupName} onChange={(e: any) => setSignupName(e?.target?.value ?? '')} required className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="a2-signup-email">Email</Label>
                    <Input id="a2-signup-email" type="email" placeholder="your@email.com" value={signupEmail} onChange={(e: any) => setSignupEmail(e?.target?.value ?? '')} required className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="a2-signup-password">Password</Label>
                    <Input id="a2-signup-password" type="password" placeholder="Min 6 characters" value={signupPassword} onChange={(e: any) => setSignupPassword(e?.target?.value ?? '')} required minLength={6} className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <Button type="submit" className="w-full bg-[#074469] text-white hover:bg-[#0a5a8a]" disabled={loading}>{loading ? 'Creating account...' : 'Create Free Account'}</Button>
                  <p className="text-center text-[11px] text-gray-500">No credit card required. Setup takes 60 seconds.</p>
                </form>
              </TabsContent>
            </Tabs>
          </motion.div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-[#181e25]/10 bg-[#fcfcfc]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-6">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex items-center">
            <BrandLogo animated className="h-8 w-auto" />
          </Link>
          <div className="flex items-center gap-3 sm:gap-5">
            <nav className="hidden items-center gap-6 md:flex">
              {NAV.map((n) => n.href.startsWith('#') ? (
                <button key={n.label} onClick={() => scrollTo(n.href)} className="text-sm font-medium text-gray-600 transition-colors hover:text-[#074469]">{n.label}</button>
              ) : (
                <Link key={n.label} href={n.href} className="text-sm font-medium text-gray-600 transition-colors hover:text-[#074469]">{n.label}</Link>
              ))}
            </nav>
            <button onClick={openAuth} className="hidden text-sm font-medium text-gray-600 transition-colors hover:text-[#074469] sm:block">Log In</button>
            <Button onClick={openAuth} className="hidden rounded-md bg-[#074469] px-4 text-sm text-white hover:bg-[#0a5a8a] sm:inline-flex">Start Building Free</Button>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Menu" className="p-2 text-gray-600 hover:text-[#074469] md:hidden">{mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          </div>
        </div>
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden border-t border-gray-100 bg-white md:hidden">
              <div className="space-y-1 px-5 py-4">
                {NAV.map((n) => n.href.startsWith('#') ? (
                  <button key={n.label} onClick={() => scrollTo(n.href)} className="block w-full py-2 text-left text-sm font-medium text-gray-700">{n.label}</button>
                ) : (
                  <Link key={n.label} href={n.href} onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-gray-700">{n.label}</Link>
                ))}
                <Link href="/academy" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-gray-700">Growth Academy</Link>
                <div className="flex flex-col gap-2 border-t border-gray-100 pt-3">
                  <button onClick={openAuth} className="py-2 text-left text-sm font-medium text-gray-700">Log In</button>
                  <Button onClick={openAuth} className="w-full rounded-lg bg-[#074469] text-white hover:bg-[#0a5a8a]">Get Started Free</Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-6 sm:pt-20 lg:pb-24 lg:pt-24">
          <div className="grid items-end gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">
                <span className="h-px w-8 bg-[#074469]" /> Built with practicing PMHNPs &mdash; free to start
              </p>
              <h1 className="mt-6 font-display text-[2.5rem] font-bold leading-[1.0] tracking-[-0.035em] text-[#181e25] sm:text-6xl lg:text-[4.75rem]">
                You didn&rsquo;t go to school for marketing &mdash;{' '}
                <span className="whitespace-nowrap font-serif font-normal italic tracking-[-0.02em] text-[#074469]">we get it.</span>
              </h1>
              <p className="mt-7 max-w-[34rem] text-lg leading-relaxed text-[#181e25]/70 sm:text-xl">
                Two things this week: a practice website that&rsquo;s actually live, and a referral network you&rsquo;re actively building &mdash; with a free Growth Academy that teaches you the why behind every move. 15 minutes a day. No jargon.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button onClick={openAuth} size="lg" className="h-12 rounded-md bg-[#074469] px-7 text-base text-white shadow-sm hover:bg-[#0a5a8a]">
                  Start Building Your Practice Free <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <button onClick={() => setShowDemo(true)} className="inline-flex h-12 items-center gap-2 px-2 text-base font-medium text-[#181e25]/75 hover:text-[#074469]">
                  <Play className="h-3.5 w-3.5 fill-current" /> See how it works
                </button>
              </div>
              <p className="mt-6 text-sm text-[#181e25]/50">No credit card &middot; Ready in 60 seconds &middot; Built by PMHNPs</p>
            </div>

            <div className="lg:col-span-5 lg:self-start">
              <div className="relative">
                <div aria-hidden className="absolute -right-3 -top-3 hidden h-full w-full rounded-xl border border-[#074469]/25 lg:block" />
                <div className="relative aspect-[5/4] overflow-hidden rounded-xl bg-[#f3f5f7] lg:aspect-[4/5]">
                  <Image src="/images/hero-doctor.jpg" alt="PMHNP healthcare professional at desk with laptop, building their practice" fill className="object-cover" priority />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The problem */}
      <section className="border-t border-[#181e25]/10 bg-[#f6f3ee]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Eyebrow>The problem</Eyebrow>
              <H2>The marketing problem nobody warned you about.</H2>
              <p className="mt-5 max-w-md text-base leading-relaxed text-[#181e25]/65">
                It&rsquo;s not your fault &mdash; NP programs don&rsquo;t teach marketing. <span className="font-serif italic text-[#074469]">That&rsquo;s why we built this.</span>
              </p>
            </div>
            <dl className="grid gap-8 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[#181e25]/10 lg:col-span-7">
              {[
                { stat: '73%', label: 'struggle to find patients consistently' },
                { stat: '89%', label: 'overwhelmed by marketing technology' },
                { stat: '$2.4K', label: 'lost monthly from empty slots' },
              ].map((s) => (
                <div key={s.stat} className="sm:px-8 first:sm:pl-0 last:sm:pr-0">
                  <dt className="font-display text-5xl font-bold tracking-[-0.04em] text-[#181e25] sm:text-6xl">{s.stat}</dt>
                  <dd className="mt-3 max-w-[12rem] text-sm leading-snug text-[#181e25]/60">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Forum quotes */}
      <section id="testimonials" className="border-t border-[#181e25]/10">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="max-w-2xl">
            <Eyebrow>From the forums</Eyebrow>
            <H2>What PMHNPs are saying.</H2>
            <p className="mt-4 text-base leading-relaxed text-[#181e25]/65">Real quotes from real practitioners &mdash; these are the tactics we built into the platform.</p>
          </div>
          <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[#181e25]/10">
            {[
              { quote: '$200 in letters and cards brought so many referrals — then word-of-mouth did the rest. Best marketing investment I ever made.', name: 'PMHNP', location: 'Private Practice Startup Group' },
              { quote: 'Switching up my Psychology Today ZIP every few weeks was the best strategy I found. Way more profile views than I expected.', name: 'Provider', location: 'PMHNP Community Forum' },
              { quote: 'Google Business brought me more clients than anything else I tried. I just wish I\'d set it up sooner.', name: 'Provider', location: 'Headway Community' },
            ].map((t) => (
              <figure key={t.location} className="flex flex-col md:px-8 first:md:pl-0 last:md:pr-0">
                <span aria-hidden className="font-serif text-5xl leading-none text-[#074469]">&ldquo;</span>
                <blockquote className="mt-2 flex-1 text-base leading-relaxed text-[#181e25]/85">{t.quote}</blockquote>
                <figcaption className="mt-6 border-t border-[#181e25]/10 pt-3 text-sm">
                  <span className="font-medium text-[#181e25]">{t.name}</span>
                  <span className="text-[#181e25]/50"> &middot; {t.location}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Made for you — warm human band */}
      <section className="border-t border-[#181e25]/10">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <FadeIn className="lg:col-span-5">
              <Eyebrow>Made for you</Eyebrow>
              <H2>Built around the way nurse practitioners <span className="font-serif font-normal italic text-[#074469]">actually work.</span></H2>
              <p className="mt-5 max-w-md text-base leading-relaxed text-[#181e25]/65">
                Between sessions, from a home office, on the days you see patients back to back &mdash; the plan is short enough to fit real life. No agency, no jargon, no marketing degree required.
              </p>
              <dl className="mt-8 space-y-4">
                {[
                  { t: 'In your words', d: 'Copy written for psychiatric practice, not generic small business.' },
                  { t: 'On your schedule', d: 'One small step a day. Skip a day and nothing breaks.' },
                  { t: 'On your terms', d: 'You own the website, the list, and every message that goes out.' },
                ].map((x) => (
                  <div key={x.t} className="flex gap-3">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#074469]" />
                    <div>
                      <dt className="font-display text-sm font-semibold text-[#181e25]">{x.t}</dt>
                      <dd className="text-sm leading-relaxed text-[#181e25]/60">{x.d}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </FadeIn>
            <FadeIn delay={0.15} className="lg:col-span-7">
              <div className="grid grid-cols-2 gap-4 sm:gap-5">
                <div className="space-y-4 sm:space-y-5">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-[#181e25]/10 bg-[#f6f3ee] shadow-[0_30px_60px_-40px_rgba(7,68,105,0.4)]">
                    <Image src="/images/providers/np-tablet-clinic.png" alt="A nurse practitioner reviewing her practice on a tablet in a bright clinic" fill sizes="(max-width:1024px) 45vw, 320px" className="object-cover" />
                  </div>
                  <div className="relative aspect-square overflow-hidden rounded-2xl border border-[#181e25]/10 bg-[#f6f3ee] shadow-[0_30px_60px_-40px_rgba(7,68,105,0.4)]">
                    <Image src="/images/providers/provider-coffee-phone.png" alt="A provider checking her practice on her phone over coffee" fill sizes="(max-width:1024px) 45vw, 320px" className="object-cover" />
                  </div>
                </div>
                <div className="space-y-4 pt-8 sm:space-y-5">
                  <div className="relative aspect-square overflow-hidden rounded-2xl border border-[#181e25]/10 bg-[#f6f3ee] shadow-[0_30px_60px_-40px_rgba(7,68,105,0.4)]">
                    <Image src="/images/providers/provider-plant-office.png" alt="A psychiatric provider in a plant-filled home office" fill sizes="(max-width:1024px) 45vw, 320px" className="object-cover" />
                  </div>
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-[#181e25]/10 bg-[#f6f3ee] shadow-[0_30px_60px_-40px_rgba(7,68,105,0.4)]">
                    <Image src="/images/providers/np-laptop-home-office.png" alt="A nurse practitioner working on her practice website from a home office" fill sizes="(max-width:1024px) 45vw, 320px" className="object-cover" />
                  </div>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* How it works — 30 days + first week */}
      <section id="how-it-works" className="border-t border-[#181e25]/10 bg-[#f6f3ee]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="max-w-2xl">
            <Eyebrow>How it works</Eyebrow>
            <H2>Your first handwritten letter goes out tomorrow.</H2>
            <p className="mt-4 text-base leading-relaxed text-[#181e25]/65">Concrete steps, real outcomes, no marketing jargon.</p>
            <p className="mt-2 text-xs text-[#181e25]/45">Illustrative timeline &mdash; every practice grows at its own pace.</p>
          </div>

          <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
            {[
              { day: 'Day 7', t: 'Foundation set', d: 'Website drafted, first handwritten letters mailed, 5+ providers identified.' },
              { day: 'Day 14', t: 'Pipeline growing', d: 'Website live, 3+ providers responding, first handwritten cards delivered.' },
              { day: 'Day 30', t: 'Referrals flowing', d: 'Active referral relationships, consistent patient inquiries coming in.' },
            ].map((m) => (
              <li key={m.day} className="relative border-t-2 border-[#181e25]/10 pt-6">
                <span className="absolute -top-[5px] left-0 h-2 w-2 rounded-full bg-[#074469]" />
                <p className="font-display text-sm font-semibold tabular-nums text-[#074469]">{m.day}</p>
                <h3 className="mt-2 font-display text-lg font-semibold tracking-tight text-[#181e25]">{m.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#181e25]/60">{m.d}</p>
              </li>
            ))}
          </ol>

          <div className="mt-20 grid gap-10 border-t border-[#181e25]/10 pt-12 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h3 className="font-display text-2xl font-bold tracking-[-0.03em] text-[#181e25] sm:text-3xl">What your first week looks like</h3>
              <Button onClick={openAuth} className="mt-8 h-11 rounded-md bg-[#074469] px-6 text-sm text-white hover:bg-[#0a5a8a]">
                Start Your First Week Free <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
            <ol className="lg:col-span-7 lg:col-start-6">
              {[
                { n: '01', day: 'Day 1–2', d: 'Pick a website look and personalize it. Find the therapists and PCPs near you who should know your name.' },
                { n: '02', day: 'Day 3–4', d: 'Publish your practice website. Send warm intros to the providers you found — we draft them, you approve.' },
                { n: '03', day: 'Day 5–7', d: 'Follow up on responses, mail your first handwritten cards, and review your pipeline in one place.' },
              ].map((s) => (
                <li key={s.n} className="grid gap-3 border-t border-[#181e25]/10 py-6 first:border-t-0 first:pt-0 sm:grid-cols-[4.5rem_1fr]">
                  <span className="font-display text-sm font-semibold tabular-nums text-[#074469]">{s.n}</span>
                  <div>
                    <p className="font-display text-base font-semibold tracking-tight text-[#181e25]">{s.day}</p>
                    <p className="mt-1.5 max-w-[38rem] text-sm leading-relaxed text-[#181e25]/65">{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-[#181e25]/10">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Eyebrow>Everything you need</Eyebrow>
              <H2>Every tool a PMHNP needs to grow.</H2>
            </div>
            <div className="lg:col-span-6 lg:col-start-7 lg:pt-12">
              <p className="text-base leading-relaxed text-[#181e25]/65">No fluff, no generic marketing advice. Built for the specific challenges psychiatric providers face.</p>
              <p className="mt-3 text-sm leading-relaxed text-[#181e25]/55">We&rsquo;re launching with the three tools that move the needle fastest &mdash; your website, your referral network and your directory listings. Everything else is in the Academy today and arrives as a tool soon.</p>
            </div>
          </div>

          <ul className="mt-14 grid border-t border-[#181e25]/10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const inner = (
                <>
                  <div className="flex items-center justify-between">
                    <f.icon className="h-5 w-5 text-[#074469]" strokeWidth={1.75} />
                    <span className={`text-[10px] font-medium uppercase tracking-[0.14em] ${f.live ? 'text-[#074469]' : 'text-[#181e25]/45'}`}>{f.live ? 'Available now' : 'Coming soon'}</span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold tracking-tight text-[#181e25] group-hover:text-[#074469]">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#181e25]/60">{f.desc}</p>
                  {!f.live && <p className="mt-3 text-xs font-medium text-[#181e25]/55">Learn it now in the Academy &rarr;</p>}
                </>
              );
              const cls = 'group block h-full border-b border-[#181e25]/10 py-7 sm:pr-8 sm:[&:nth-child(2n)]:pl-8 lg:[&:nth-child(2n)]:pl-0 lg:[&:nth-child(3n+2)]:px-8 lg:[&:nth-child(3n)]:pl-8 lg:[&:nth-child(3n)]:pr-0';
              return (
                <li key={f.title} className={cls}>
                  {f.href.startsWith('#') ? (
                    <a href={f.href} onClick={(e) => { e.preventDefault(); scrollTo(f.href); }}>{inner}</a>
                  ) : (
                    <Link href={f.href}>{inner}</Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Website builder band — the one dark moment on the page */}
      <section className="bg-[#074469] text-white">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/60">Practice website builder</p>
              <h2 className="mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
                A website that looks like a designer built it &mdash; <span className="font-serif font-normal italic">for psychiatry.</span>
              </h2>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
                Six distinct, conversion-focused designs &mdash; each with its own personality, not just a recolored template. Pick a look, personalize it, and go live in minutes. No code, no designer, no monthly agency fees.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/practice-websites">
                  <Button className="h-11 w-full rounded-md bg-white px-6 text-sm text-[#074469] hover:bg-[#f6f3ee] sm:w-auto">Explore the Templates <ArrowRight className="ml-1.5 h-4 w-4" /></Button>
                </Link>
                <button onClick={openAuth} className="px-2 py-2 text-left text-sm font-medium text-white/85 hover:text-white">Start building free &rarr;</button>
              </div>
            </div>
            <ul className="lg:col-span-4 lg:col-start-9">
              {[
                { t: 'Calm Clinical', d: 'Editorial, evidence-forward' },
                { t: 'Warm & Human', d: 'Organic, approachable' },
                { t: 'Modern Telehealth', d: 'Clean, tech-forward' },
                { t: 'Elevated Slate', d: 'Executive, premium' },
              ].map((k, i) => (
                <li key={k.t} className="flex items-baseline gap-4 border-t border-white/15 py-4 last:border-b">
                  <span className="w-6 shrink-0 font-display text-xs font-semibold tabular-nums text-white/45">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <p className="font-display font-semibold">{k.t}</p>
                    <p className="text-sm text-white/60">{k.d}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Handwritten cards */}
      <section className="border-t border-[#181e25]/10">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5 lg:self-center">
              <div className="relative">
                <div aria-hidden className="absolute -left-3 -top-3 hidden h-full w-full rounded-xl border border-[#074469]/25 lg:block" />
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#f3f5f7]">
                  <Image src="/images/handwritten-card.jpg" alt="Real handwritten thank-you letter on premium card stock with elegant cursive penmanship" fill className="object-cover" />
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 lg:col-start-7">
              <Eyebrow>Included with the Pro plan</Eyebrow>
              <H2>Send real handwritten letters that get opened <span className="font-serif font-normal italic text-[#074469]">99% of the time.</span></H2>
              <p className="mt-5 text-base leading-relaxed text-[#181e25]/65">
                The average American receives only 4&ndash;10 handwritten pieces per year. Your referral partners will remember the one that came from you.
              </p>
              <dl className="mt-8 divide-y divide-[#181e25]/10 border-y border-[#181e25]/10">
                {[
                  { stat: '99%', label: 'Open rate, vs 21% for email' },
                  { stat: '37×', label: 'Response rate, vs email marketing' },
                  { stat: '4.09%', label: 'Healthcare mail response rate' },
                  { stat: '135%', label: 'Lift when personalized with name' },
                  { stat: '509%', label: 'More revenue from direct mail leads' },
                ].map((x) => (
                  <div key={x.stat} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-4 py-3">
                    <dt className="font-display text-xl font-bold tabular-nums tracking-tight text-[#181e25]">{x.stat}</dt>
                    <dd className="text-sm text-[#181e25]/65">{x.label}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-6 text-sm leading-relaxed text-[#181e25]/65">
                <span className="font-semibold text-[#181e25]">Included with the $99/mo Pro plan.</span> Two tiers of handwritten mail &mdash; Premium (real pen &amp; ink) and Smart (hyper-realistic AI) &mdash; plus free PDF downloads. Credits included monthly.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Objection */}
      <section className="border-t border-[#181e25]/10 bg-[#f6f3ee]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="max-w-3xl">
            <Eyebrow>The objection</Eyebrow>
            <H2>&ldquo;But I don&rsquo;t have time to learn <span className="font-serif font-normal italic text-[#074469]">another system&hellip;</span>&rdquo;</H2>
          </div>
          <div className="mt-12 grid gap-12 md:grid-cols-2 md:gap-0 md:divide-x md:divide-[#181e25]/10">
            {[
              { h: 'What you\'re thinking', icon: X, items: ['"I barely have time to chart, let alone market myself"', '"Every tool I\'ve tried is way too complicated"', '"I spent $3,000 on an agency that didn\'t get my niche"', '"I can\'t justify another monthly bill right now"'] },
              { h: 'The reality', icon: Check, items: ['Just 15 minutes a day — less time than your morning coffee', 'Plain English tasks, no jargon. Open → do → done.', 'Every tactic comes from what real PMHNPs report working', 'Start free — upgrade only when you see results'] },
            ].map((col) => (
              <div key={col.h} className="md:px-10 first:md:pl-0 last:md:pr-0">
                <h3 className="font-display text-lg font-semibold tracking-tight text-[#181e25]">{col.h}</h3>
                <ul className="mt-5 divide-y divide-[#181e25]/10">
                  {col.items.map((it) => (
                    <li key={it} className="flex items-start gap-3 py-3 text-sm leading-relaxed text-[#181e25]/75">
                      <col.icon className={`mt-1 h-4 w-4 shrink-0 ${col.icon === X ? 'text-[#181e25]/35' : 'text-[#074469]'}`} />
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Academy */}
      <section id="academy" className="border-t border-[#181e25]/10">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-28">
                <Eyebrow>Free with every account</Eyebrow>
                <H2>Growth Academy</H2>
                <p className="mt-5 max-w-md text-base leading-relaxed text-[#181e25]/65">10 structured courses taught by people who&rsquo;ve actually filled caseloads &mdash; not marketing consultants who&rsquo;ve never seen a patient.</p>
                <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-[#181e25]/10 pt-6">
                  {[
                    { t: '42 practical lessons', d: 'No theory dumps. Each lesson gives you something to do today.' },
                    { t: '90+ quiz questions', d: 'Reinforce what you learned. Score 80% to earn your certificate.' },
                    { t: 'Shareable certificates', d: 'Professional PDFs with unique IDs. Share on LinkedIn.' },
                    { t: 'Points & progress', d: 'Earn points for every lesson. Track your journey visually.' },
                  ].map((p) => (
                    <div key={p.t}>
                      <dt className="font-display text-sm font-semibold tracking-tight text-[#181e25]">{p.t}</dt>
                      <dd className="mt-1 text-xs leading-relaxed text-[#181e25]/55">{p.d}</dd>
                    </div>
                  ))}
                </dl>
                <Button onClick={openAuth} className="mt-8 h-11 rounded-md bg-[#074469] px-6 text-sm text-white hover:bg-[#0a5a8a]">Start Learning Free <ArrowRight className="ml-2 h-4 w-4" /></Button>
                <p className="mt-3 text-xs text-[#181e25]/50">All 10 courses included with your free account. Free to start &middot; Cancel anytime &middot; Your data stays yours.</p>
              </div>
            </div>
            <ol className="lg:col-span-7">
              {COURSES.map((c, i) => (
                <li key={c.slug}>
                  <Link href={`/academy/${c.slug}`} className="group flex items-baseline gap-4 border-b border-[#181e25]/10 py-4 first:border-t">
                    <span className="w-6 shrink-0 font-display text-xs font-semibold tabular-nums text-[#181e25]/40">{String(i + 1).padStart(2, '0')}</span>
                    <div className="flex flex-1 flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      <div>
                        <p className="font-display text-base font-semibold tracking-tight text-[#181e25] group-hover:text-[#074469]">{c.title}</p>
                        <p className="text-xs text-[#181e25]/50">{c.lessons} lessons &middot; {c.minutes} min</p>
                      </div>
                      {c.tag && <span className={`text-[10px] font-medium uppercase tracking-[0.14em] ${c.tag === 'New' ? 'text-[#181e25]/45' : 'text-[#074469]'}`}>{c.tag}</span>}
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 self-center text-[#181e25]/25 transition-colors group-hover:text-[#074469]" />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-[#181e25]/10 bg-[#f6f3ee]">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 lg:py-28">
          <PricingPlans onSelectPlan={() => openAuth()} />
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-[#181e25]/10">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid items-end gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <h2 className="font-display text-4xl font-bold leading-[1.0] tracking-[-0.035em] text-[#181e25] sm:text-5xl lg:text-6xl">
                Your first daily moves <span className="font-serif font-normal italic text-[#074469]">are ready.</span>
              </h2>
              <p className="mt-6 max-w-xl text-lg text-[#181e25]/65">Start building real relationships with the providers who matter &mdash; one 15-minute day at a time.</p>
            </div>
            <div className="lg:col-span-4 lg:justify-self-end">
              <Button onClick={openAuth} size="lg" className="h-12 w-full rounded-md bg-[#074469] px-7 text-base text-white hover:bg-[#0a5a8a] sm:w-auto">Start Building Your Practice Free <ArrowRight className="ml-2 h-4 w-4" /></Button>
              <p className="mt-3 text-sm text-[#181e25]/55">No credit card required. Free plan available forever.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#181e25]/10 bg-[#fcfcfc]">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-6">
          <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xs">
              <div className="flex items-center">
                <BrandLogo className="h-7 w-auto" />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#181e25]/55">Helping PMHNPs build thriving practices through proven, simple daily actions.</p>
            </div>
            <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#181e25]/45">Product</span>
                <Link href="/#features" className="text-[#181e25]/65 hover:text-[#074469]">Features</Link>
                <Link href="/practice-websites" className="text-[#181e25]/65 hover:text-[#074469]">Website Builder</Link>
                <Link href="/directory-listings" className="text-[#181e25]/65 hover:text-[#074469]">Directory Listings</Link>
                <Link href="/#pricing" className="text-[#181e25]/65 hover:text-[#074469]">Pricing</Link>
                <Link href="/#testimonials" className="text-[#181e25]/65 hover:text-[#074469]">Testimonials</Link>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#181e25]/45">Learn</span>
                <Link href="/academy" className="text-[#181e25]/65 hover:text-[#074469]">Growth Academy</Link>
                <Link href="/#how-it-works" className="text-[#181e25]/65 hover:text-[#074469]">How It Works</Link>
                <Link href="/how-its-built" className="text-[#181e25]/65 hover:text-[#074469]">How It&apos;s Built</Link>
                <Link href="/academy/our-research" className="text-[#181e25]/65 hover:text-[#074469]">The Science Behind It</Link>
              </div>
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-[#181e25]/10 pt-6 text-xs text-[#181e25]/45 sm:flex-row sm:items-center sm:justify-between">
            <p>&copy; 2026 NP Sprout</p>
            <Link href="/privacy" className="inline-flex min-h-11 items-center text-sm text-[#181e25]/75 underline underline-offset-4 hover:text-[#074469] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Privacy Policy</Link>
            <p>Built specifically for PMHNPs.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
