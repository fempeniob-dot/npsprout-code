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
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Users, TrendingUp, Sparkles, Globe, ArrowRight, CheckCircle2,
  Zap, Shield, Star,
  Play, X, Check, GraduationCap, BarChart3, MessageSquare, Award,
  BookOpen, Palette, Search, ThumbsUp, Layout, Menu, PenTool, Mail, Crown, Clock, MapPin
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { ProductDemo } from './product-demo';
import { PricingPlans } from '@/components/pricing/pricing-plans';
import { AccountSignInOptions } from './account-sign-in-options';

const fadeUp = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0 } };

export function LandingPage() {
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await signIn('credentials', { email: loginEmail, password: loginPassword, redirect: false });
      if (result?.error) { toast.error('Invalid email or password'); } else { router.replace('/dashboard'); }
    } catch { toast.error('Login failed'); } finally { setLoading(false); }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/signup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: signupEmail, password: signupPassword, name: signupName, signupSource: isWebsiteIntent ? 'website' : isReferralIntent ? 'referrals' : undefined, landingVariant: 'original' }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data?.error ?? 'Signup failed'); return; }
      const result = await signIn('credentials', { email: signupEmail, password: signupPassword, redirect: false });
      if (result?.error) { toast.error('Account created but login failed. Please sign in.'); } else { router.replace('/onboarding'); }
    } catch { toast.error('Signup failed'); } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#fcfcfc]">
      {/* JSON-LD Schema */}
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

      {/* Product Demo Modal */}
      <AnimatePresence>
        {showDemo && (
          <ProductDemo
            onClose={() => setShowDemo(false)}
            onSignUp={() => { setShowDemo(false); setShowAuth(true); }}
          />
        )}
      </AnimatePresence>

      {/* Auth Modal */}
      {showAuth && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 relative max-h-[90dvh] overflow-y-auto">
            <button onClick={closeAuth} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            <h2 className="text-xl font-bold text-[#181e25] mb-1">{isWebsiteIntent ? 'Build your practice website' : isReferralIntent ? 'Start your referral network' : 'Welcome to NP Sprout'}</h2>
            <p className="text-sm text-gray-500 mb-5">{isWebsiteIntent ? 'Create your free account — your site is ready in about 5 minutes.' : isReferralIntent ? 'Create your free account — we will find the providers near you who should know your name.' : 'Start building your practice today.'}</p>
            <Tabs value={authTab} onValueChange={(v) => setAuthTab(v as 'signup' | 'login')}>
              <TabsList className="w-full bg-[#f3f5f7]">
                <TabsTrigger value="signup" className="flex-1">Sign Up</TabsTrigger>
                <TabsTrigger value="login" className="flex-1">Sign In</TabsTrigger>
              </TabsList>
              <TabsContent value="login">
                <AccountSignInOptions mode="signin" className="mt-4" />
                <form onSubmit={handleLogin} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email">Email</Label>
                    <Input id="login-email" type="email" placeholder="your@email.com" value={loginEmail} onChange={(e: any) => setLoginEmail(e?.target?.value ?? '')} required className="bg-[#f3f5f7] border-0 text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-password">Password</Label>
                    <Input id="login-password" type="password" placeholder="••••••••" value={loginPassword} onChange={(e: any) => setLoginPassword(e?.target?.value ?? '')} required className="bg-[#f3f5f7] border-0 text-gray-900" />
                  </div>
                  <Button type="submit" className="w-full bg-[#074469] hover:bg-[#0a5a8a] text-white" disabled={loading}>
                    {loading ? 'Signing in…' : 'Sign In'}
                  </Button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <AccountSignInOptions mode="signup" className="mt-4" />
                <form onSubmit={handleSignup} className="space-y-4 mt-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-name">Full Name</Label>
                    <Input id="signup-name" placeholder="Dr. Jane Smith, PMHNP-BC" value={signupName} onChange={(e: any) => setSignupName(e?.target?.value ?? '')} required className="bg-[#f3f5f7] border-0 text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input id="signup-email" type="email" placeholder="your@email.com" value={signupEmail} onChange={(e: any) => setSignupEmail(e?.target?.value ?? '')} required className="bg-[#f3f5f7] border-0 text-gray-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input id="signup-password" type="password" placeholder="Min 6 characters" value={signupPassword} onChange={(e: any) => setSignupPassword(e?.target?.value ?? '')} required minLength={6} className="bg-[#f3f5f7] border-0 text-gray-900" />
                  </div>
                  <Button type="submit" className="w-full bg-[#074469] hover:bg-[#0a5a8a] text-white" disabled={loading}>
                    {loading ? 'Creating account…' : 'Create Free Account'}
                  </Button>
                  <p className="text-[11px] text-center text-gray-500">No credit card required. Setup takes 60 seconds.</p>
                </form>
              </TabsContent>
            </Tabs>
          </motion.div>
        </div>
      )}

      {/* Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="brand-hover flex items-center">
            <BrandLogo animated className="h-8 w-auto" />
          </div>
          <div className="flex items-center gap-4">
            <nav className="hidden md:flex items-center gap-6">
              {[{ label: 'Features', target: 'features' }, { label: 'Academy', target: 'academy' }, { label: 'Pricing', target: 'pricing' }].map(link => (
                <button key={link.label} onClick={() => { const el = document.getElementById(link.target); if (el) el.scrollIntoView({ behavior: 'smooth' }); }} className="text-sm text-gray-600 hover:text-[#074469] font-medium transition-colors">
                  {link.label}
                </button>
              ))}
              <Link href="/practice-websites" className="text-sm text-gray-600 hover:text-[#074469] font-medium transition-colors">
                Websites
              </Link>
              <Link href="/referral-network" className="text-sm text-gray-600 hover:text-[#074469] font-medium transition-colors">
                Referrals
              </Link>
              <Link href="/directory-listings" className="text-sm text-gray-600 hover:text-[#074469] font-medium transition-colors">
                Listings
              </Link>
            </nav>
            <button onClick={() => setShowAuth(true)} className="text-sm text-gray-600 hover:text-[#074469] font-medium transition-colors hidden sm:block">
              Log In
            </button>
            <Button onClick={() => setShowAuth(true)} className="bg-[#074469] hover:bg-[#0a5a8a] text-white text-xs sm:text-sm rounded-lg px-3 sm:px-5 hidden sm:inline-flex">
              Start Building Your Practice Free
            </Button>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="sm:hidden p-2 text-gray-600 hover:text-[#074469]">
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        {/* Mobile menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="sm:hidden border-t border-gray-100 bg-white overflow-hidden"
            >
              <div className="px-6 py-4 space-y-3">
                {[{ label: 'Features', target: 'features' }, { label: 'Academy', target: 'academy' }, { label: 'Pricing', target: 'pricing' }].map(link => (
                  <button
                    key={link.label}
                    onClick={() => { const el = document.getElementById(link.target); if (el) el.scrollIntoView({ behavior: 'smooth' }); setMobileMenuOpen(false); }}
                    className="block w-full text-left text-sm text-gray-600 hover:text-[#074469] font-medium py-2"
                  >
                    {link.label}
                  </button>
                ))}
                <Link href="/practice-websites" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-gray-600 hover:text-[#074469] font-medium py-2">
                  Website Builder →
                </Link>
                <Link href="/referral-network" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-gray-600 hover:text-[#074469] font-medium py-2">
                  Referral Network →
                </Link>
                <Link href="/directory-listings" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-gray-600 hover:text-[#074469] font-medium py-2">
                  Directory Listings →
                </Link>
                <Link href="/academy" onClick={() => setMobileMenuOpen(false)} className="block text-sm text-gray-600 hover:text-[#074469] font-medium py-2">
                  Growth Academy →
                </Link>
                <div className="pt-3 border-t border-gray-100 flex flex-col gap-2">
                  <button onClick={() => { setShowAuth(true); setMobileMenuOpen(false); }} className="text-sm text-gray-600 hover:text-[#074469] font-medium py-2 text-left">
                    Log In
                  </button>
                  <Button onClick={() => { setShowAuth(true); setMobileMenuOpen(false); }} className="bg-[#074469] hover:bg-[#0a5a8a] text-white text-sm rounded-lg w-full">
                    Get Started Free
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Mobile: image peek at top with solid content area below */}
        <div className="absolute inset-0 lg:hidden">
          <div className="absolute top-0 left-0 right-0 h-[180px]">
            <Image
              src="/images/hero-doctor.jpg"
              alt="PMHNP healthcare professional building their practice"
              fill
              className="object-cover object-top"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#074469]/40 via-[#074469]/20 to-white" />
          </div>
          <div className="absolute top-[160px] inset-x-0 bottom-0 bg-white" />
        </div>
        {/* Desktop: subtle gradient background */}
        <div className="absolute inset-0 hidden lg:block bg-gradient-to-br from-white via-[#fcfcfc] to-[#f6f3ee]" />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-6 pt-[190px] sm:pt-16 pb-10 sm:pb-20 lg:pt-16">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            <motion.div initial="hidden" animate="visible" variants={fadeUp} transition={{ duration: 0.5 }}>
              {/* Social proof pill */}
              <div className="flex items-center gap-3 mb-5">
                <div className="flex -space-x-2">
                  {['bg-[#074469]', 'bg-[#0a5a8a]', 'bg-[#3f6b86]', 'bg-[#5a7a92]'].map((c, i) => (
                    <div key={i} className={`w-7 h-7 rounded-full ${c} border-2 border-white flex items-center justify-center`}>
                      <span className="text-[9px] font-bold text-white">{['NP', 'RN', 'MD', 'NP'][i]}</span>
                    </div>
                  ))}
                </div>
                <span className="text-xs sm:text-sm font-medium text-gray-600">Built <strong className="text-[#074469]">with practicing PMHNPs</strong> — free to start</span>
              </div>
              <h1 className="text-[28px] sm:text-4xl md:text-[52px] font-bold text-[#181e25] leading-[1.1] tracking-tight">
                You Didn't Go to School for Marketing —{' '}
                <span className="text-[#074469]">We Get It</span>
              </h1>
              <p className="mt-4 sm:mt-5 text-base sm:text-lg text-gray-600 leading-relaxed max-w-lg">
                Two things this week: a practice website that&rsquo;s actually live, and a referral network you&rsquo;re actively building &mdash; with a free Growth Academy that teaches you the why behind every move. 15 minutes a day. No jargon.
              </p>
              <div className="mt-5 sm:mt-8 flex flex-col sm:flex-row gap-3 sm:gap-4">
                <Button onClick={() => setShowAuth(true)} size="lg" className="bg-[#074469] hover:bg-[#0a5a8a] text-white text-sm sm:text-base px-6 sm:px-8 py-5 sm:py-6 rounded-xl shadow-lg shadow-[#074469]/20 w-full sm:w-auto">
                  Start Building Your Practice Free
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
                <Button variant="outline" size="lg" className="text-sm sm:text-base px-6 py-5 sm:py-6 rounded-xl border-gray-200 bg-white/80 text-gray-700 hover:bg-white w-full sm:w-auto" onClick={() => setShowDemo(true)}>
                  <Play className="w-4 h-4 mr-2 fill-current" />
                  See How It Works
                </Button>
              </div>
              <div className="mt-5 sm:mt-8 flex flex-wrap gap-4 sm:gap-6 text-xs sm:text-sm text-gray-600">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#074469]" /> No credit card</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#074469]" /> Ready in 60 seconds</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#074469]" /> Built by PMHNPs</span>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.2 }} className="hidden lg:block">
              <div className="relative aspect-[4/3] max-w-lg mx-auto rounded-2xl overflow-hidden shadow-2xl shadow-[#074469]/10">
                <Image
                  src="/images/hero-doctor.jpg"
                  alt="PMHNP healthcare professional at desk with laptop, building their practice"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Stats / Problem Section */}
      <section className="bg-[#f3f5f7] py-12 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-6">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-8 sm:mb-14">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#181e25] tracking-tight">
              The Marketing Problem Nobody Warned You About
            </h2>
          </motion.div>

          <div className="grid grid-cols-3 gap-3 sm:gap-8 mb-8 sm:mb-14">
            {[
              { stat: '73%', label: 'struggle to find patients consistently', color: 'text-[#181e25]', border: 'border-[#181e25]/10' },
              { stat: '89%', label: 'overwhelmed by marketing technology', color: 'text-[#181e25]', border: 'border-[#181e25]/10' },
              { stat: '$2.4K', label: 'lost monthly from empty slots', color: 'text-[#074469]', border: 'border-[#074469]/20' },
            ].map((item, i) => (
              <motion.div key={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ delay: i * 0.1 }}>
                <div className={`bg-white rounded-xl sm:rounded-2xl p-4 sm:p-8 text-center shadow-sm border ${item.border}`}>
                  <p className={`text-2xl sm:text-5xl md:text-6xl font-bold ${item.color} mb-1 sm:mb-3`}>{item.stat}</p>
                  <p className="text-gray-600 text-[11px] sm:text-sm leading-relaxed">{item.label}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.p initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center text-base sm:text-lg font-semibold text-[#181e25] max-w-3xl mx-auto">
            It's not your fault — NP programs don't teach marketing. That's why we built this.
          </motion.p>
        </div>
      </section>

      {/* Social Proof / Testimonials */}
      <section id="testimonials" className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-[#181e25] tracking-tight">What PMHNPs Are Saying in the Forums</h2>
            <p className="mt-3 text-gray-500 text-lg">Real quotes from real practitioners — these are the tactics we built into the platform</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {[
              { quote: '$200 in letters and cards brought so many referrals — then word-of-mouth did the rest. Best marketing investment I ever made.', name: 'PMHNP', location: 'Private Practice Startup Group' },
              { quote: 'Switching up my Psychology Today ZIP every few weeks was the best strategy I found. Way more profile views than I expected.', name: 'Provider', location: 'PMHNP Community Forum' },
              { quote: 'Google Business brought me more clients than anything else I tried. I just wish I\'d set it up sooner.', name: 'Provider', location: 'Headway Community' },
            ].map((t, i) => (
              <motion.div key={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ delay: i * 0.15 }}>
                <Card className="h-full border-0 shadow-md bg-white rounded-2xl">
                  <CardContent className="p-8">
                    <div className="flex gap-0.5 mb-4">
                      {[1, 2, 3, 4, 5].map(n => <Star key={n} className="w-5 h-5 fill-amber-400 text-amber-400" />)}
                    </div>
                    <p className="text-[#181e25] text-base leading-relaxed mb-6">&ldquo;{t.quote}&rdquo;</p>
                    <div>
                      <p className="font-semibold text-sm text-[#181e25]">{t.name}</p>
                      <p className="text-xs text-gray-500">{t.location}</p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Made for you — warm human band */}
      <section className="py-12 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-6">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ duration: 0.6 }} className="lg:col-span-5">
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
            </motion.div>
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ duration: 0.6, delay: 0.15 }} className="lg:col-span-7">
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
            </motion.div>
          </div>
        </div>
      </section>

      {/* How It Works — 30-Day Timeline */}
      <section id="how-it-works" className="bg-[#f3f5f7] py-12 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-6">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#181e25] tracking-tight">Your First Handwritten Letter Goes Out Tomorrow</h2>
            <p className="mt-2 sm:mt-3 text-gray-500 text-base sm:text-lg max-w-2xl mx-auto">
              Concrete steps, real outcomes, no marketing jargon.
            </p>
            <p className="mt-2 text-[11px] sm:text-xs text-gray-400">Illustrative timeline &mdash; every practice grows at its own pace.</p>
          </motion.div>

          {/* 30-Day Transformation */}
          <div className="grid grid-cols-3 gap-3 sm:gap-6 max-w-4xl mx-auto mb-10 sm:mb-16">
            {[
              { day: 'Day 7', title: 'Foundation Set', desc: 'Website drafted, first handwritten letters mailed, 5+ providers identified.', icon: Zap, color: 'bg-white border-[#181e25]/10', iconBg: 'bg-[#074469]', iconColor: 'text-white' },
              { day: 'Day 14', title: 'Pipeline Growing', desc: 'Website live, 3+ providers responding, first handwritten cards delivered.', icon: TrendingUp, color: 'bg-white border-[#181e25]/10', iconBg: 'bg-[#074469]', iconColor: 'text-white' },
              { day: 'Day 30', title: 'Referrals Flowing', desc: 'Active referral relationships, consistent patient inquiries coming in.', icon: Star, color: 'bg-white border-[#181e25]/10', iconBg: 'bg-[#074469]', iconColor: 'text-white' },
            ].map((milestone, i) => (
              <motion.div key={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ delay: i * 0.1 }}>
                <div className={`rounded-xl sm:rounded-2xl p-3 sm:p-6 border ${milestone.color}`}>
                  <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl ${milestone.iconBg} flex items-center justify-center mb-2 sm:mb-4`}>
                    <milestone.icon className={`w-4 h-4 sm:w-5 sm:h-5 ${milestone.iconColor}`} />
                  </div>
                  <p className="text-[10px] sm:text-xs font-bold text-[#074469] uppercase tracking-wider mb-0.5 sm:mb-1">{milestone.day}</p>
                  <p className="font-semibold text-[#181e25] text-xs sm:text-base mb-1 sm:mb-2">{milestone.title}</p>
                  <p className="text-[11px] sm:text-sm text-gray-600 leading-relaxed hidden sm:block">{milestone.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* First Week Preview */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
            <div className="bg-[#074469] rounded-2xl p-6 sm:p-10 max-w-4xl mx-auto">
              <h3 className="text-lg sm:text-2xl font-bold text-white text-center mb-6 sm:mb-8">What Your First Week Looks Like</h3>
              <div className="grid sm:grid-cols-3 gap-4 sm:gap-6">
                {[
                  { day: 'Day 1–2', action: 'Pick a website look and personalize it. Find the therapists and PCPs near you who should know your name.', accent: 'bg-white/50' },
                  { day: 'Day 3–4', action: 'Publish your practice website. Send warm intros to the providers you found — we draft them, you approve.', accent: 'bg-white/50' },
                  { day: 'Day 5–7', action: 'Follow up on responses, mail your first handwritten cards, and review your pipeline in one place.', accent: 'bg-white/50' },
                ].map((step, i) => (
                  <div key={i} className="bg-white/10 rounded-xl p-4 sm:p-5">
                    <div className={`w-2 h-2 rounded-full ${step.accent} mb-2`} />
                    <p className="text-white font-semibold text-sm mb-1.5">{step.day}</p>
                    <p className="text-white/70 text-xs sm:text-sm leading-relaxed">{step.action}</p>
                  </div>
                ))}
              </div>
              <div className="text-center mt-6 sm:mt-8">
                <Button size="lg" onClick={() => setShowAuth(true)} className="bg-white text-[#074469] hover:bg-gray-100 text-sm sm:text-base px-6 sm:px-8 py-5 sm:py-6 rounded-xl font-semibold">
                  Start Your First Week Free
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section — Colorful Cards */}
      <section id="features" className="py-12 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-6">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-8 sm:mb-14">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#074469]/10 text-[#074469] text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" /> Everything You Need
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#181e25] tracking-tight">Every Tool a PMHNP Needs to Grow</h2>
            <p className="mt-2 sm:mt-3 text-gray-500 text-base sm:text-lg max-w-2xl mx-auto">No fluff, no generic marketing advice. Built for the specific challenges psychiatric providers face.</p>
            <p className="mt-3 text-xs sm:text-sm text-gray-500 max-w-2xl mx-auto">We&rsquo;re launching with the three tools that move the needle fastest &mdash; your website, your referral network and your directory listings. Everything else is in the Academy today and arrives as a tool soon.</p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 max-w-6xl mx-auto">
            {[
              { icon: Globe, title: 'Practice Website', desc: 'Designer-grade websites built for psychiatry — six distinct looks, live in minutes. Zero design skills. See the templates →', accent: '#0d9488', bg: 'bg-teal-50', border: 'border-teal-200', iconBg: 'bg-teal-500', href: '/practice-websites', status: 'live' as const },
              { icon: Users, title: 'Referral Builder', desc: 'AI finds therapists and PCPs near you. Track every relationship in a Kanban pipeline.', accent: '#059669', bg: 'bg-emerald-50', border: 'border-emerald-200', iconBg: 'bg-emerald-500', href: '/referral-network', status: 'live' as const },
              { icon: PenTool, title: 'Handwritten Card Studio', desc: 'Send real handwritten cards via mail. Real pen & ink or AI-realistic — 99% open rate vs 21% for email.', accent: '#e11d48', bg: 'bg-rose-50', border: 'border-rose-200', iconBg: 'bg-rose-500', href: '/referral-network#cards', status: 'live' as const },
              { icon: MapPin, title: 'Directory Listings', desc: 'One form. We write, claim and publish Psychology Today, Google, Healthgrades and 9 more — in your name — and show you which one sends patients.', accent: '#074469', bg: 'bg-sky-50', border: 'border-sky-200', iconBg: 'bg-[#074469]', href: '/directory-listings', status: 'live' as const },
              { icon: Layout, title: 'Daily Moves', desc: 'Open your dashboard, see exactly what to do today. 3–5 tasks, 15 minutes. Done.', accent: '#2563eb', bg: 'bg-blue-50', border: 'border-blue-200', iconBg: 'bg-blue-500', href: '#how-it-works', status: 'live' as const },
              { icon: Star, title: 'PT Optimizer', desc: 'ZIP rotation, competitor analysis, AI headlines that convert browsers to patients.', accent: '#d97706', bg: 'bg-amber-50', border: 'border-amber-200', iconBg: 'bg-amber-500', href: '/academy/psychology-today', status: 'soon' as const },
              { icon: ThumbsUp, title: 'Review Booster', desc: 'HIPAA-safe review requests. Track ratings across Google and Healthgrades.', accent: '#e11d48', bg: 'bg-rose-50', border: 'border-rose-200', iconBg: 'bg-rose-500', href: '/academy/getting-reviews', status: 'soon' as const },
              { icon: MessageSquare, title: 'Community Groups', desc: 'Find Facebook & LinkedIn groups where patients hang out. AI writes intro posts.', accent: '#23864f', bg: 'bg-violet-50', border: 'border-violet-200', iconBg: 'bg-violet-500', href: '/academy/community-groups', status: 'soon' as const },
              { icon: Search, title: 'Market Intelligence', desc: 'Analyze any ZIP for demand, competition, and opportunity before you invest time.', accent: '#0891b2', bg: 'bg-cyan-50', border: 'border-cyan-200', iconBg: 'bg-cyan-500', href: '/academy/analytics-for-clinicians', status: 'soon' as const },
              { icon: Palette, title: 'AI Bio Generator', desc: 'Bios optimized for PT, your website, or social. Written in your voice, not AI slop.', accent: '#db2777', bg: 'bg-pink-50', border: 'border-pink-200', iconBg: 'bg-pink-500', href: '/academy/building-your-brand', status: 'soon' as const },
              { icon: BarChart3, title: 'Analytics & AI Coach', desc: 'Your pipeline, activity streak, growth trajectory — plus AI insights on what to do next.', accent: '#6366f1', bg: 'bg-indigo-50', border: 'border-indigo-200', iconBg: 'bg-indigo-500', href: '/academy/analytics-for-clinicians', status: 'soon' as const },
            ].map((feature, i) => {
              const live = feature.status === 'live';
              const inner = (
                <div className={`relative bg-white border border-[#181e25]/10 rounded-xl sm:rounded-2xl p-5 sm:p-6 h-full hover:shadow-lg hover:border-[#074469]/30 transition-all group cursor-pointer hover:-translate-y-0.5 ${live ? '' : 'opacity-95'}`}>
                  <span className={`absolute top-4 right-4 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${live ? 'bg-[#074469] text-white' : 'bg-[#f6f3ee] text-[#181e25]/60 ring-1 ring-[#181e25]/10'}`}>
                    {live ? <><CheckCircle2 className="w-3 h-3" /> Available now</> : <><Clock className="w-3 h-3" /> Coming soon</>}
                  </span>
                  <div className={`w-10 h-10 rounded-xl bg-[#074469] flex items-center justify-center mb-3`}>
                    <feature.icon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="font-semibold text-[#181e25] text-sm sm:text-base mb-1.5 pr-24">{feature.title}</h3>
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{feature.desc}</p>
                  {!live && (
                    <p className="mt-3 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-[#074469]">
                      <GraduationCap className="w-3.5 h-3.5" /> Learn it now in the Academy <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                    </p>
                  )}
                </div>
              );
              return (
                <motion.div key={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ delay: i * 0.04 }}>
                  {feature.href.startsWith('#') ? (
                    <a href={feature.href} onClick={(e) => { e.preventDefault(); const el = document.getElementById(feature.href.slice(1)); if (el) el.scrollIntoView({ behavior: 'smooth' }); }}>{inner}</a>
                  ) : (
                    <Link href={feature.href}>{inner}</Link>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Website Builder Marketing Band */}
      <section className="py-12 sm:py-20 bg-[#074469] relative overflow-hidden">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 relative">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 text-white text-xs font-semibold mb-4 backdrop-blur">
                <Globe className="w-3.5 h-3.5" /> Practice Website Builder
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white tracking-tight">
                A website that looks like a designer built it — for psychiatry
              </h2>
              <p className="mt-3 text-white/70 text-base sm:text-lg max-w-xl">
                Six distinct, conversion-focused designs — each with its own personality, not just a recolored template. Pick a look, personalize it, and go live in minutes. No code, no designer, no monthly agency fees.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <Link href="/practice-websites">
                  <Button className="bg-white text-[#074469] hover:bg-white/90 rounded-lg px-6 w-full sm:w-auto">
                    Explore the Templates <ArrowRight className="w-4 h-4 ml-1.5" />
                  </Button>
                </Link>
                <button onClick={() => setShowAuth(true)} className="text-sm text-white/90 hover:text-white font-medium px-2">
                  Start building free →
                </button>
              </div>
            </motion.div>
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ delay: 0.1 }} className="grid grid-cols-2 gap-3">
              {[
                { t: 'Calm Clinical', d: 'Editorial, evidence-forward' },
                { t: 'Warm & Human', d: 'Organic, approachable' },
                { t: 'Modern Telehealth', d: 'Clean, tech-forward' },
                { t: 'Elevated Slate', d: 'Executive, premium' },
              ].map((k, i) => (
                <div key={i} className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/15">
                  <div className="text-white font-semibold text-sm">{k.t}</div>
                  <div className="text-white/60 text-xs mt-0.5">{k.d}</div>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Handwritten Cards Feature Spotlight */}
      <section className="py-12 sm:py-20 bg-[#f6f3ee]">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#074469]/10 text-[#074469] text-xs font-semibold mb-4">
              <PenTool className="w-3.5 h-3.5" /> Included with Pro Plan
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#181e25] tracking-tight">
              Send Real Handwritten Letters That<br className="hidden sm:block" /> Get Opened <span className="text-[#074469]">99% of the Time</span>
            </h2>
            <p className="mt-3 text-gray-500 text-base sm:text-lg max-w-2xl mx-auto">
              The average American receives only 4–10 handwritten pieces per year. Your referral partners will remember the one that came from you.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-6 sm:gap-8 max-w-5xl mx-auto">
            {/* Handwritten Card Image with Stats Overlay */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
              <div className="relative rounded-2xl overflow-hidden shadow-lg h-full min-h-[320px]">
                <Image
                  src="/images/handwritten-card.jpg"
                  alt="Real handwritten thank-you letter on premium card stock with elegant cursive penmanship"
                  fill
                  className="object-cover"
                />
                {/* Stats overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/95 backdrop-blur-sm rounded-xl p-3 text-center shadow-md">
                      <div className="text-2xl sm:text-3xl font-bold text-[#074469]">99%</div>
                      <div className="text-[10px] sm:text-xs text-gray-600 font-medium">Open Rate</div>
                      <div className="text-[9px] text-gray-400">vs 21% email</div>
                    </div>
                    <div className="bg-white/95 backdrop-blur-sm rounded-xl p-3 text-center shadow-md">
                      <div className="text-2xl sm:text-3xl font-bold text-[#074469]">37×</div>
                      <div className="text-[10px] sm:text-xs text-gray-600 font-medium">Response Rate</div>
                      <div className="text-[9px] text-gray-400">vs email marketing</div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Why It Works + Included in Plan */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ delay: 0.1 }}>
              <div className="space-y-5 h-full flex flex-col">
                <Card className="border-0 shadow-lg bg-white flex-1">
                  <CardContent className="p-6 sm:p-8">
                    <h3 className="font-bold text-lg text-[#181e25] mb-4">Why Handwritten Letters Win</h3>
                    <div className="space-y-3">
                      {[
                        { stat: '4.09%', label: 'Healthcare mail response rate', color: 'text-[#181e25]' },
                        { stat: '135%', label: 'Lift when personalized with name', color: 'text-[#181e25]' },
                        { stat: '509%', label: 'More revenue from direct mail leads', color: 'text-[#074469]' },
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-3">
                          <div className={`text-lg font-bold ${item.color} w-14 text-right flex-shrink-0`}>{item.stat}</div>
                          <div className="text-sm text-gray-600">{item.label}</div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-2 border-[#074469]/20 bg-[#074469]/5">
                  <CardContent className="p-5">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#074469] flex items-center justify-center flex-shrink-0">
                        <Crown className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-[#074469] text-sm">Included with the $99/mo Pro Plan</h4>
                        <p className="text-xs text-gray-600 mt-1">
                          Two tiers of handwritten mail — Premium (real pen & ink) and Smart (hyper-realistic AI) — plus free PDF downloads. Credits included monthly.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Objection Handling */}
      <section className="py-12 sm:py-20">
        <div className="max-w-5xl mx-auto px-5 sm:px-6">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
            <h2 className="text-3xl md:text-4xl font-bold text-[#181e25] text-center tracking-tight mb-12">
              &ldquo;But I Don't Have Time to Learn Another System…&rdquo;
            </h2>
            <div className="grid md:grid-cols-2 gap-8">
              {/* What You're Thinking */}
              <div className="bg-[#f6f3ee] rounded-2xl p-8 border border-[#181e25]/10">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
                    <X className="w-4 h-4 text-[#181e25]/50" />
                  </div>
                  <h3 className="font-semibold text-[#181e25]">What You're Thinking</h3>
                </div>
                <ul className="space-y-4">
                  {[
                    '"I barely have time to chart, let alone market myself"',
                    '"Every tool I\'ve tried is way too complicated"',
                    '"I spent $3,000 on an agency that didn\'t get my niche"',
                    '"I can\'t justify another monthly bill right now"',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-gray-700">
                      <X className="w-4 h-4 text-[#181e25]/30 mt-0.5 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              {/* The Reality */}
              <div className="bg-[#074469]/5 rounded-2xl p-8 border border-[#074469]/15">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 rounded-full bg-[#074469]/10 flex items-center justify-center">
                    <Check className="w-4 h-4 text-[#074469]" />
                  </div>
                  <h3 className="font-semibold text-[#181e25]">The Reality</h3>
                </div>
                <ul className="space-y-4">
                  {[
                    'Just 15 minutes a day — less time than your morning coffee',
                    'Plain English tasks, no jargon. Open → do → done.',
                    'Every tactic comes from what real PMHNPs report working',
                    'Start free — upgrade only when you see results',
                  ].map((item, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-gray-700">
                      <Check className="w-4 h-4 text-[#074469] mt-0.5 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        </div>
      </section>



      {/* Growth Academy Showcase */}
      <section id="academy" className="py-12 sm:py-20 bg-[#f3f5f7]">
        <div className="max-w-7xl mx-auto px-5 sm:px-6">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#074469]/10 text-[#074469] text-xs font-semibold mb-4">
              <GraduationCap className="w-3.5 h-3.5" /> Free With Every Account
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#181e25] tracking-tight">Growth Academy</h2>
            <p className="mt-2 sm:mt-3 text-gray-500 text-base sm:text-lg max-w-2xl mx-auto">10 structured courses taught by people who've actually filled caseloads — not marketing consultants who've never seen a patient.</p>
          </motion.div>

          <div className="grid lg:grid-cols-2 gap-6 sm:gap-8 max-w-6xl mx-auto items-start">
            {/* Left: Course Preview Cards */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="space-y-2 sm:space-y-3">
              {[
                { icon: Users, title: 'Referral Relationships That Last', slug: 'referral-relationships', lessons: 6, minutes: 30, tag: 'Tool available now', iconBg: 'bg-blue-500' },
                { icon: Star, title: 'Psychology Today Mastery', slug: 'psychology-today', lessons: 5, minutes: 25, tag: '', iconBg: 'bg-amber-500' },
                { icon: ThumbsUp, title: 'Getting Reviews That Convert', slug: 'getting-reviews', lessons: 4, minutes: 20, tag: '', iconBg: 'bg-rose-500' },
                { icon: MessageSquare, title: 'Community Groups Strategy', slug: 'community-groups', lessons: 4, minutes: 20, tag: '', iconBg: 'bg-violet-500' },
                { icon: Palette, title: 'Building Your Professional Brand', slug: 'building-your-brand', lessons: 5, minutes: 25, tag: '', iconBg: 'bg-pink-500' },
                { icon: Globe, title: 'Your Practice Website Blueprint', slug: 'practice-website', lessons: 5, minutes: 25, tag: 'Tool available now', iconBg: 'bg-teal-500' },
                { icon: BarChart3, title: 'Analytics for Clinicians', slug: 'analytics-for-clinicians', lessons: 4, minutes: 20, tag: '', iconBg: 'bg-indigo-500' },
                { icon: Globe, title: 'Telehealth Marketing Mastery', slug: 'telehealth-marketing', lessons: 3, minutes: 15, tag: 'New', iconBg: 'bg-sky-500' },
                { icon: Shield, title: 'Insurance Credentialing as Growth', slug: 'insurance-credentialing', lessons: 3, minutes: 15, tag: 'New', iconBg: 'bg-emerald-600' },
                { icon: Star, title: 'Patient Experience ROI', slug: 'patient-experience', lessons: 3, minutes: 15, tag: 'New', iconBg: 'bg-fuchsia-500' },
              ].map((course, i) => (
                <Link key={i} href={`/academy/${course.slug}`} className="bg-white rounded-lg sm:rounded-xl px-4 sm:px-5 py-3 sm:py-3.5 flex items-center gap-3 sm:gap-4 shadow-sm border border-gray-100 hover:border-[#074469]/30 hover:shadow-md transition-all group">
                  <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#074469] flex items-center justify-center flex-shrink-0`}>
                    <course.icon className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#181e25] text-xs sm:text-sm truncate group-hover:text-[#074469] transition-colors">{course.title}</p>
                    <p className="text-[10px] sm:text-xs text-gray-400">{course.lessons} lessons · {course.minutes} min</p>
                  </div>
                  {course.tag && <span className={`text-[9px] sm:text-[10px] font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full flex-shrink-0 ${course.tag === 'Tool available now' ? 'text-white bg-[#074469]' : 'text-[#074469] bg-[#074469]/10'}`}>{course.tag}</span>}
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gray-300 group-hover:text-[#074469] transition-colors flex-shrink-0" />
                </Link>
              ))}
            </motion.div>

            {/* Right: Value Props */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ delay: 0.15 }}>
              <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-lg border border-gray-100">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-xl bg-[#074469] flex items-center justify-center">
                    <GraduationCap className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#181e25] text-base sm:text-lg">Not Another Generic Marketing Course</h3>
                    <p className="text-xs sm:text-sm text-gray-500">Every lesson built for psychiatric providers</p>
                  </div>
                </div>

                <div className="space-y-4 sm:space-y-5 mb-6 sm:mb-8">
                  {[
                    { icon: BookOpen, title: '42 Practical Lessons', desc: 'No theory dumps. Each lesson gives you something to do today.', iconBg: 'bg-blue-500' },
                    { icon: CheckCircle2, title: '90+ Quiz Questions', desc: 'Reinforce what you learned. Score 80% to earn your certificate.', iconBg: 'bg-emerald-500' },
                    { icon: Award, title: 'Shareable Certificates', desc: 'Professional PDFs with unique IDs. Share on LinkedIn.', iconBg: 'bg-amber-500' },
                    { icon: Zap, title: 'Points & Progress', desc: 'Earn points for every lesson. Track your journey visually.', iconBg: 'bg-violet-500' },
                  ].map((prop, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <div className={`w-8 h-8 rounded-lg bg-[#074469] flex items-center justify-center flex-shrink-0 mt-0.5`}>
                        <prop.icon className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <p className="font-medium text-[#181e25] text-sm">{prop.title}</p>
                        <p className="text-xs text-gray-500 leading-relaxed">{prop.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* No-pressure badges */}
                <div className="flex flex-wrap gap-2 mb-5">
                  {['Free to start', 'Cancel anytime', 'Your data stays yours'].map((badge, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gray-50 text-[11px] sm:text-xs font-medium text-gray-600">
                      <CheckCircle2 className="w-3 h-3 text-[#074469]" />
                      {badge}
                    </span>
                  ))}
                </div>

                <Button onClick={() => setShowAuth(true)} className="w-full bg-[#074469] hover:bg-[#0a5a8a] text-white rounded-xl py-5 text-sm font-semibold">
                  Start Learning Free <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
                <p className="text-[11px] text-center text-gray-400 mt-2">All 10 courses included with your free account</p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-12 sm:py-20 border-t border-[#181e25]/10">
        <div className="max-w-6xl mx-auto px-5 sm:px-6">
          <PricingPlans onSelectPlan={() => setShowAuth(true)} />
        </div>
      </section>

      {/* Final CTA — Dark */}
      <section className="bg-[#074469] py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
            <h2 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
              Your First Daily Moves Are Ready
            </h2>
            <p className="text-white/70 text-lg max-w-2xl mx-auto mb-8">
              Start building real relationships with the providers who matter — one 15-minute day at a time.
            </p>
            <Button onClick={() => setShowAuth(true)} size="lg" className="bg-white text-[#074469] hover:bg-gray-100 text-base px-8 py-6 rounded-xl font-semibold shadow-lg">
              Start Building Your Practice Free
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
            <p className="mt-4 text-white/50 text-xs">No credit card required. Free plan available forever.</p>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#181e25] py-14">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-10">
            <div>
              <div className="mb-4 flex items-center">
                <BrandLogo variant="white" className="h-8 w-auto" />
              </div>
              <p className="text-sm text-gray-400 leading-relaxed">
                Helping PMHNPs build thriving practices through proven, simple daily actions.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-white text-sm mb-4">Product</h4>
              <ul className="space-y-2.5">
                <li><Link href="/#features" className="text-sm text-gray-400 hover:text-white transition-colors">Features</Link></li>
                <li><a href="/practice-websites" className="text-sm text-gray-400 hover:text-white transition-colors">Website Builder</a></li>
                <li><a href="/directory-listings" className="text-sm text-gray-400 hover:text-white transition-colors">Directory Listings</a></li>
                <li><Link href="/#pricing" className="text-sm text-gray-400 hover:text-white transition-colors">Pricing</Link></li>
                <li><Link href="/#testimonials" className="text-sm text-gray-400 hover:text-white transition-colors">Testimonials</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-white text-sm mb-4">Learn</h4>
              <ul className="space-y-2.5">
                <li><Link href="/academy" className="text-sm text-gray-400 hover:text-white transition-colors">Growth Academy</Link></li>
                <li><Link href="/#how-it-works" className="text-sm text-gray-400 hover:text-white transition-colors">How It Works</Link></li>
                <li><a href="/how-its-built" className="text-sm text-gray-400 hover:text-white transition-colors">How It&apos;s Built</a></li>
                <li><Link href="/academy/our-research" className="text-sm text-gray-400 hover:text-white transition-colors">The Science Behind It</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-10 pt-6 text-center">
            <p className="text-sm text-gray-500">© 2026 NP Sprout. Built specifically for PMHNPs.</p>
            <Link href="/privacy" className="mt-3 inline-flex min-h-11 items-center text-sm text-gray-300 underline underline-offset-4 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">Privacy Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
