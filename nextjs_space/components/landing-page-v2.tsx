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
import { ArrowRight, Check, X, Menu } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { AccountSignInOptions } from './account-sign-in-options';
import { PracticeSiteMock } from './landing-v2/product-mocks';
import { HowItWorks } from './landing-v2/how-it-works';
import { PricingPlans } from '@/components/pricing/pricing-plans';

const NAV = [
  { label: 'How it works', href: '#how' },
  { label: 'Websites', href: '/practice-websites' },
  { label: 'Referrals', href: '/referral-network' },
  { label: 'Listings', href: '/directory-listings' },
  { label: 'Academy', href: '/academy' },
  { label: 'Pricing', href: '#pricing' },
];

const COURSES = [
  'Referral Relationships That Last',
  'Your Practice Website: What Actually Matters',
  'Psychology Today: Your Hidden Goldmine',
  'Getting Reviews Without Feeling Awkward',
  'Building a Brand That Attracts Patients',
  'Community Groups That Actually Convert',
  'Reading Your Numbers: Analytics for Clinicians',
  'Telehealth Marketing Mastery',
  'Insurance Credentialing as Marketing',
  'Patient Experience Optimization',
];

function FadeIn({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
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
}

type TierId = 'free' | 'starter' | 'pro';


export function LandingPageV2() {
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [loading, setLoading] = useState(false);
  const { showAuth, setShowAuth, authTab, setAuthTab, closeAuth } = useLandingAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [intent, setIntent] = useState<string | null>(null);
  const [chosenTier, setChosenTier] = useState<TierId | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const it = searchParams?.get('intent');
    if (it) setIntent(it);
  }, [searchParams]);

  const openAuth = (tab: 'signup' | 'login' = 'signup', tier: TierId | null = null) => {
    setAuthTab(tab);
    setChosenTier(tier);
    setShowAuth(true);
    setMobileMenuOpen(false);
  };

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
          landingVariant: 'ownership',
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
      else router.replace(chosenTier === 'starter' || chosenTier === 'pro' ? `/checkout?plan=${chosenTier}` : '/onboarding');
    } catch {
      toast.error('Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fcfcfc] text-[#181e25]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org', '@type': 'SoftwareApplication',
            name: 'NP Sprout', applicationCategory: 'BusinessApplication', operatingSystem: 'Web',
            description: 'Practice-growth platform for Psychiatric Mental Health Nurse Practitioners: a practice website live in minutes, a referral network, and a free Growth Academy.',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          }),
        }}
      />

      {/* Auth modal */}
      {showAuth && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <button onClick={closeAuth} aria-label="Close" className="absolute right-4 top-4 text-gray-400 hover:text-gray-600"><X className="h-5 w-5" /></button>
            <h2 className="font-display text-xl font-bold text-[#181e25] mb-1">
              {chosenTier === 'starter' ? 'Start with Starter' : chosenTier === 'pro' ? 'Start with Pro' : intent === 'website' ? 'Build your practice website' : intent === 'referrals' ? 'Start your referral network' : 'Create your free account'}
            </h2>
            <p className="text-sm text-gray-500 mb-3">
              {chosenTier && chosenTier !== 'free'
                ? 'Create your free account first — you can switch plans from Settings once you’re in.'
                : 'Create your free account. Your website can be live in minutes.'}
            </p>
            <div className="mb-4 flex flex-wrap gap-1.5">
              {['No credit card', 'Built for PMHNPs only', 'HIPAA-aware copy'].map((p) => (
                <span key={p} className="inline-flex items-center gap-1 rounded-full border border-gray-200 px-2.5 py-1 text-[11px] font-medium text-gray-600"><Check className="h-3 w-3 text-[#074469]" />{p}</span>
              ))}
            </div>
            <Tabs value={authTab} onValueChange={(v) => setAuthTab(v as 'signup' | 'login')}>
              <TabsList className="w-full bg-[#f3f5f7]">
                <TabsTrigger value="signup" className="flex-1">Sign Up</TabsTrigger>
                <TabsTrigger value="login" className="flex-1">Sign In</TabsTrigger>
              </TabsList>
              <TabsContent value="login">
                <AccountSignInOptions mode="signin" className="mt-4" />
                <form onSubmit={handleLogin} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="v2-login-email">Email</Label>
                    <Input id="v2-login-email" type="email" placeholder="your@email.com" value={loginEmail} onChange={(e: any) => setLoginEmail(e?.target?.value ?? '')} required className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="v2-login-password">Password</Label>
                    <Input id="v2-login-password" type="password" placeholder="••••••••" value={loginPassword} onChange={(e: any) => setLoginPassword(e?.target?.value ?? '')} required className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <Button type="submit" className="w-full bg-[#074469] text-white hover:bg-[#0a5a8a]" disabled={loading}>{loading ? 'Signing in…' : 'Sign In'}</Button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <AccountSignInOptions mode="signup" className="mt-4" />
                <form onSubmit={handleSignup} className="mt-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="v2-signup-name">Full name</Label>
                    <Input id="v2-signup-name" placeholder="Jane Smith, PMHNP-BC" value={signupName} onChange={(e: any) => setSignupName(e?.target?.value ?? '')} required className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="v2-signup-email">Email</Label>
                    <Input id="v2-signup-email" type="email" placeholder="your@email.com" value={signupEmail} onChange={(e: any) => setSignupEmail(e?.target?.value ?? '')} required className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="v2-signup-password">Password</Label>
                    <Input id="v2-signup-password" type="password" placeholder="Min 6 characters" value={signupPassword} onChange={(e: any) => setSignupPassword(e?.target?.value ?? '')} required minLength={6} className="border-0 bg-[#f3f5f7] text-gray-900" />
                  </div>
                  <Button type="submit" className="w-full bg-[#074469] text-white hover:bg-[#0a5a8a]" disabled={loading}>{loading ? 'Creating account…' : 'Create free account'}</Button>
                  <p className="text-center text-[11px] text-gray-500">No phone number. No sales call. Cancel anytime.</p>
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
            <button onClick={() => openAuth('login')} className="hidden text-sm font-medium text-gray-600 transition-colors hover:text-[#074469] sm:block">Log in</button>
            <Button onClick={() => openAuth('signup')} className="hidden rounded-md bg-[#074469] px-4 text-sm text-white hover:bg-[#0a5a8a] sm:inline-flex">Start free</Button>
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
                <Link href="/visibility-check" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm font-medium text-gray-700">Free Visibility Check</Link>
                <div className="flex flex-col gap-2 border-t border-gray-100 pt-3">
                  <button onClick={() => openAuth('login')} className="py-2 text-left text-sm font-medium text-gray-700">Log in</button>
                  <Button onClick={() => openAuth('signup')} className="w-full rounded-lg bg-[#074469] text-white hover:bg-[#0a5a8a]">Start free</Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-6 sm:pt-20 lg:pb-24 lg:pt-24">
          <div className="grid items-end gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="flex items-center gap-3 text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">
                <span className="h-px w-8 bg-[#074469]" /> For psychiatric nurse practitioners
              </p>
              <h1 className="mt-6 font-display text-[2.75rem] font-bold leading-[0.98] tracking-[-0.035em] text-[#181e25] sm:text-6xl lg:text-[5.25rem]">
                More patients.
                <br />
                <span className="font-serif font-normal italic tracking-[-0.02em] text-[#074469]">Less marketing.</span>
              </h1>
              <p className="mt-7 max-w-[34rem] text-lg leading-relaxed text-[#181e25]/70 sm:text-xl">
                A practice website that&rsquo;s live today, a list of the clinicians nearby who could refer to you, and a short plan for what to do each day. Nothing else.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button onClick={() => openAuth('signup')} size="lg" className="h-12 rounded-md bg-[#074469] px-7 text-base text-white shadow-sm hover:bg-[#0a5a8a]">
                  Start free <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <button onClick={() => scrollTo('#how')} className="group inline-flex h-12 items-center gap-2 px-2 text-base font-medium text-[#181e25]/75 hover:text-[#074469]">
                  See how it works <span className="inline-block transition-transform group-hover:translate-y-0.5">↓</span>
                </button>
              </div>
              <p className="mt-6 text-sm text-[#181e25]/50">Free plan, no card. Your website can be live before your next appointment.</p>
            </div>

            <div className="relative lg:col-span-5">
              <div aria-hidden className="absolute -right-3 -top-3 hidden h-full w-full rounded-xl border border-[#074469]/25 lg:block" />
              <div className="relative">
                <PracticeSiteMock />
                {/* warm human accent */}
                <motion.div
                  initial={{ opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.6, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute -bottom-8 -left-6 hidden w-40 overflow-hidden rounded-xl border-4 border-white bg-white shadow-[0_24px_50px_-20px_rgba(7,68,105,0.45)] lg:block"
                >
                  <div className="relative aspect-[4/5] w-full bg-[#f6f3ee]">
                    <Image src="/images/providers/provider-headshot-latina.png" alt="A psychiatric nurse practitioner" fill sizes="160px" className="object-cover" />
                  </div>
                  <p className="px-3 py-2 text-[10px] font-medium leading-tight text-[#181e25]/70">Built for nurse practitioners in independent practice.</p>
                </motion.div>
              </div>
              <p className="mt-3 text-right text-[11px] text-[#181e25]/45">A practice site built with NP Sprout. Fictional practice.</p>
            </div>
          </div>

          {/* what you get: hairline row */}
          <motion.dl
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mt-16 grid gap-6 border-t border-[#181e25]/10 pt-8 sm:grid-cols-2 sm:gap-8 lg:mt-24 lg:grid-cols-4">
            {[
              { t: 'A website you own', d: 'On your own address, with every section a psychiatric practice needs.' },
              { t: 'A list of who refers', d: 'Therapists, primary care and pediatric offices near you, with the intro already drafted.' },
              { t: 'Listed where patients search', d: 'One form. We claim and publish Psychology Today, Google and ten more in your name, and show which one sends patients.' },
              { t: 'One thing to do each day', d: 'Fifteen minutes. We tell you what; you decide whether.' },
            ].map((x) => (
              <div key={x.t}>
                <dt className="font-display text-base font-semibold tracking-tight text-[#181e25]">{x.t}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-[#181e25]/60">{x.d}</dd>
              </div>
            ))}
          </motion.dl>
        </div>
      </section>

      {/* How it works */}
      <HowItWorks />

      {/* Made for you — warm human band */}
      <section className="border-t border-[#181e25]/10 bg-[#fcfcfc]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <FadeIn className="lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">Made for you</p>
              <h2 className="mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-[#181e25] sm:text-4xl">
                Built around the way nurse practitioners <span className="font-serif font-normal italic text-[#074469]">actually work.</span>
              </h2>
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

      {/* First week */}
      <section className="border-t border-[#181e25]/10">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">Your first week</p>
            <h2 className="mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-[#181e25] sm:text-4xl">
              Small steps, in order.
            </h2>
          </div>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {[
              { day: 'Day 1', t: 'Your site goes live', d: 'Answer the questions, pick a look, publish. Share the link with anyone who asks what you do.' },
              { day: 'Day 2', t: 'Meet your neighbors', d: 'See the clinicians within a few miles who could send you patients. Pick three.' },
              { day: 'Days 3–5', t: 'Send three intros', d: 'One a day, already drafted. Short, specific, and signed by you.' },
              { day: 'Day 7', t: 'Follow up', d: 'We remind you who hasn’t replied and what to say. Then it becomes a habit.' },
            ].map((s, i) => (
              <li key={s.day} className="relative border-t-2 border-[#181e25]/10 pt-6">
                <span className="absolute -top-[5px] left-0 h-2 w-2 rounded-full bg-[#074469]" />
                <p className="font-display text-sm font-semibold tabular-nums text-[#074469]">{s.day}</p>
                <h3 className="mt-2 font-display text-lg font-semibold tracking-tight text-[#181e25]">{s.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#181e25]/60">{s.d}</p>
                {i === 3 && <span className="sr-only">End of first week</span>}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Academy */}
      <section className="border-t border-[#181e25]/10 bg-[#f6f3ee]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#181e25]/55">Growth Academy</p>
              <h2 className="mt-4 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-[#181e25] sm:text-4xl">
                Ten short courses on getting patients. Free, <span className="font-serif font-normal italic text-[#074469]">all of it.</span>
              </h2>
              <p className="mt-5 max-w-md text-base leading-relaxed text-[#181e25]/65">
                Written for PMHNPs, not for marketers. Each course ends with a certificate you can put on your site, and the tools do the parts the courses describe.
              </p>
              <Link href="/academy" className="mt-7 inline-flex items-center gap-2 text-base font-medium text-[#074469] hover:underline">
                Browse the Academy <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <ol className="grid gap-x-10 sm:grid-cols-2 lg:col-span-7">
              {COURSES.map((c, i) => (
                <li key={c} className="flex items-baseline gap-4 border-b border-[#181e25]/10 py-3.5 text-sm text-[#181e25]/80">
                  <span className="w-6 shrink-0 font-display text-xs font-semibold tabular-nums text-[#181e25]/40">{String(i + 1).padStart(2, '0')}</span>
                  <span className="leading-snug">{c}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-[#181e25]/10">
        <div className="py-20 lg:py-28">
          <PricingPlans onSelectPlan={(id) => openAuth('signup', id)} />
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-[#181e25]/10 bg-[#f6f3ee]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:py-28">
          <div className="grid items-end gap-10 lg:grid-cols-12">
            <h2 className="font-display text-4xl font-bold leading-[1.0] tracking-[-0.035em] text-[#181e25] sm:text-5xl lg:col-span-8 lg:text-6xl">
              Your website can be live <span className="font-serif font-normal italic text-[#074469]">before your next appointment.</span>
            </h2>
            <div className="lg:col-span-4 lg:justify-self-end">
              <Button onClick={() => openAuth('signup')} size="lg" className="h-12 w-full rounded-md bg-[#074469] px-7 text-base text-white hover:bg-[#0a5a8a] sm:w-auto">
                Start free <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <p className="mt-3 text-sm text-[#181e25]/55">No card. No phone number. No sales call.</p>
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
              <p className="mt-3 text-sm leading-relaxed text-[#181e25]/55">A website, a referral list, and a free Academy. Built only for psychiatric nurse practitioners.</p>
            </div>
            <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm sm:grid-cols-3">
              {[
                { label: 'Practice websites', href: '/practice-websites' },
                { label: 'Referral network', href: '/referral-network' },
                { label: 'Directory listings', href: '/directory-listings' },
                { label: 'Free visibility check', href: '/visibility-check' },
                { label: 'Growth Academy', href: '/academy' },
                { label: 'The research', href: '/academy/our-research' },
                { label: 'Release notes', href: '/release-notes' },
              ].map((l) => (
                <Link key={l.href} href={l.href} className="py-1 text-[#181e25]/65 transition-colors hover:text-[#074469]">{l.label}</Link>
              ))}
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-[#181e25]/10 pt-6 text-xs text-[#181e25]/45 sm:flex-row sm:items-center sm:justify-between">
            <p>&copy; 2026 NP Sprout</p>
            <Link href="/privacy" className="inline-flex min-h-11 items-center text-sm text-[#181e25]/75 underline underline-offset-4 hover:text-[#074469] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Privacy Policy</Link>
            <p>Made for PMHNPs in independent practice.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
