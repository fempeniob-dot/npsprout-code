'use client';

import { useState, useRef, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { motion, useInView } from 'framer-motion';
import { Input } from '@/components/ui/input';
import { AccreditationBanner } from '@/components/accreditation-banner';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  CheckCircle2, Clock, BookOpen, ArrowRight, ChevronDown,
  ChevronUp, Award, Lock, Unlock, Play, Users, Target, Zap,
  ArrowLeft, Star as StarIcon, Shield, Sparkles, Quote
} from 'lucide-react';
import { BrandLogo, BrandMark } from '@/components/brand-logo';
import { COURSE_MARKETING, getCourseBySlug } from '@/lib/course-marketing-data';
import { getToolByCourseSlug } from '@/lib/tool-marketing-data';

/* ── Animated Wrapper ── */
function FadeIn({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div ref={ref} initial={{ opacity: 1, y: 20 }} animate={inView ? { opacity: 1, y: 0 } : { opacity: 1, y: 20 }} transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }} className={className}>
      {children}
    </motion.div>
  );
}

function CourseLandingContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = params.courseSlug as string;
  const course = getCourseBySlug(slug);
  const refCode = searchParams.get('ref') || '';

  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) return;
    setLoginLoading(true);
    try {
      const result = await signIn('credentials', { email: loginEmail, password: loginPassword, redirect: false });
      if (result?.ok) {
        router.push(`/learning/${slug}`);
      } else {
        toast.error('Invalid email or password');
      }
    } catch {
      toast.error('Login failed');
    } finally {
      setLoginLoading(false);
    }
  };

  if (!course) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Course Not Found</h1>
        <p className="text-gray-500 mb-6">The course you&apos;re looking for doesn&apos;t exist.</p>
        <Link href="/academy" className="text-[#23864f] hover:underline font-medium">← Back to Academy</Link>
      </div>
    );
  }

  const Icon = course.icon;

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, refCode }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Signup failed');
        setLoading(false);
        return;
      }
      const result = await signIn('credentials', { email, password, redirect: false });
      if (result?.ok) {
        router.push(`/learning/${slug}`);
      } else {
        toast.error('Account created — please log in.');
        router.push('/academy');
      }
    } catch {
      toast.error('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  // Find adjacent courses for navigation
  const idx = COURSE_MARKETING.findIndex(c => c.slug === slug);
  const prevCourse = idx > 0 ? COURSE_MARKETING[idx - 1] : null;
  const nextCourse = idx < COURSE_MARKETING.length - 1 ? COURSE_MARKETING[idx + 1] : null;

  return (
    <div className="min-h-screen bg-white">
      {/* ── Sticky Nav ── */}
      <nav className="sticky top-0 z-50 bg-[#0c1a24]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link href="/academy" className="brand-hover flex min-h-11 items-center gap-2">
            <BrandMark animated tone="white" className="h-7 w-7" title="NP Sprout" />
            <span className="font-display font-semibold text-white text-sm">Growth Academy</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/academy" className="text-xs text-gray-400 hover:text-white transition-colors hidden sm:inline">All Courses</Link>
            <Button size="sm" className="bg-white text-[#23864f] hover:bg-gray-100 text-xs h-8 px-4 font-semibold" onClick={() => document.getElementById('enroll')?.scrollIntoView({ behavior: 'smooth' })}>
              Start Free
            </Button>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className={`relative bg-gradient-to-br ${course.gradient} overflow-hidden`} style={{ backgroundColor: course.accentColor }}>
        <div className="absolute inset-0">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-black/5 rounded-full translate-y-1/2 -translate-x-1/3" />
        </div>
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24">
          <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-center">
            <div>
              <Link href="/academy" className="inline-flex items-center gap-1.5 text-white/90 hover:text-white text-sm mb-6 transition-colors">
                <ArrowLeft className="w-4 h-4" /> All Courses
              </Link>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/20 text-white uppercase tracking-wider">{course.lessonCount} Lessons</span>
                <span className="text-xs text-white/90 flex items-center gap-1"><Clock className="w-3 h-3" /> {course.duration}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white leading-tight mb-4">
                {course.title}
              </h1>
              <p className="text-lg text-white/85 leading-relaxed mb-8">{course.heroHook}</p>
              <div className="flex flex-wrap items-center gap-4">
                <Button size="lg" className="bg-white text-gray-900 hover:bg-gray-100 font-bold px-8 shadow-lg" onClick={() => document.getElementById('enroll')?.scrollIntoView({ behavior: 'smooth' })}>
                  Start This Course Free →
                </Button>
                <div className="flex items-center gap-2 text-white/90 text-sm">
                  <Shield className="w-4 h-4" /> Free forever · No credit card
                </div>
              </div>
            </div>
            {/* Hero stat card */}
            <div className="hidden md:flex justify-center">
              <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-8 text-center max-w-xs">
                <div className="text-6xl font-black text-white mb-2">{course.bigStat}</div>
                <p className="text-white text-sm leading-relaxed">{course.bigStatLabel}</p>
                <div className="mt-6 flex items-center justify-center gap-4">
                  {course.proofStats.map((s, i) => (
                    <div key={i} className="text-center">
                      <div className="text-lg font-bold text-white">{s.value}</div>
                      <div className="text-[10px] text-white/90 uppercase">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          {/* Mobile stat bar */}
          <div className="md:hidden mt-8 grid grid-cols-3 gap-3">
            {course.proofStats.map((s, i) => (
              <div key={i} className="bg-white/10 rounded-xl p-3 text-center">
                <div className="text-lg font-bold text-white">{s.value}</div>
                <div className="text-[10px] text-white/90 uppercase">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pain Points ── */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <h2 className="text-2xl font-bold text-gray-900 text-center mb-3">Sound Familiar?</h2>
            <p className="text-gray-500 text-center mb-10 max-w-2xl mx-auto">If any of these describe your situation, this course was designed for you.</p>
          </FadeIn>
          <div className="grid sm:grid-cols-2 gap-4">
            {course.painPoints.map((point, i) => (
              <FadeIn key={i} delay={i * 0.08}>
                <div className="flex items-start gap-3 bg-white rounded-xl p-5 border border-gray-200 shadow-sm">
                  <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Target className="w-4 h-4 text-red-400" />
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed">{point}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── What You'll Learn ── */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <h2 className="text-2xl font-bold text-gray-900 text-center mb-3">What You&apos;ll Learn</h2>
            <p className="text-gray-500 text-center mb-10">Practical, actionable skills you can use the same day.</p>
          </FadeIn>
          <div className="space-y-3">
            {course.whatYouLearn.map((item, i) => (
              <FadeIn key={i} delay={i * 0.06}>
                <div className="flex items-start gap-3 p-4 rounded-xl hover:bg-gray-50 transition-colors">
                  <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: course.accentColor }} />
                  <p className="text-gray-800 leading-relaxed">{item}</p>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── Curriculum ── */}
      <section id="curriculum" className="py-16 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="flex items-center gap-3 mb-8">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${course.gradient} flex items-center justify-center`}>
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Course Curriculum</h2>
                <p className="text-sm text-gray-500">{course.lessonCount} lessons · {course.duration} total</p>
              </div>
            </div>
          </FadeIn>
          <div className="space-y-3">
            {course.lessons.map((lesson, i) => (
              <FadeIn key={i} delay={i * 0.06}>
                <div className="bg-white rounded-xl border border-gray-200 p-5 hover:border-gray-300 hover:shadow-sm transition-all">
                  <div className="flex items-start gap-4">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${course.lightBg}`}>
                      <span className={`text-sm font-bold ${course.lightText}`}>{i + 1}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-gray-900">{lesson.title}</h3>
                        <span className="text-xs text-gray-400 flex items-center gap-1"><Clock className="w-3 h-3" /> {lesson.duration}</span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">{lesson.teaser}</p>
                    </div>
                    {i === 0 ? (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700 flex items-center gap-1 flex-shrink-0"><Unlock className="w-3 h-3" /> Free Preview</span>
                    ) : (
                      <Lock className="w-4 h-4 text-gray-300 flex-shrink-0 mt-1" />
                    )}
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── Tool Unlock ── */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className={`rounded-2xl border-2 overflow-hidden`} style={{ borderColor: course.accentColor + '30' }}>
              <div className={`bg-gradient-to-r ${course.gradient} p-6 sm:p-8`}>
                <div className="flex items-center gap-3 mb-3">
                  <Zap className="w-6 h-6 text-white" />
                  <h2 className="text-xl sm:text-2xl font-bold text-white">Complete This Course & Unlock</h2>
                </div>
                {(() => { const tool = getToolByCourseSlug(slug); return tool ? (
                  <Link href={`/tools/${tool.slug}`} className="text-2xl sm:text-3xl font-black text-white mb-2 hover:underline inline-block">{course.unlocks}</Link>
                ) : (
                  <h3 className="text-2xl sm:text-3xl font-black text-white mb-2">{course.unlocks}</h3>
                ); })()}
                <p className="text-white leading-relaxed max-w-xl">{course.unlockDescription}</p>
                {(() => { const tool = getToolByCourseSlug(slug); return tool ? (
                  <Link href={`/tools/${tool.slug}`} className="inline-flex items-center gap-2 mt-4 bg-white/20 hover:bg-white/30 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
                    Preview Tool <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : null; })()}
              </div>
              <div className="bg-white p-6 sm:p-8">
                <div className="flex flex-wrap gap-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-sm text-gray-700">Unlocked after completing all {course.lessonCount} lessons</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-sm text-gray-700">Earn a shareable completion certificate</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-sm text-gray-700">Free forever — included in every plan</span>
                  </div>
                </div>
                <div className="mt-6">
                  <AccreditationBanner variant="full" title="Recognition on your certificate" />
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── Testimonial ── */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="relative bg-white rounded-2xl border border-gray-200 shadow-sm p-8 sm:p-10">
              <Quote className="w-10 h-10 absolute -top-4 left-8 text-gray-200" />
              <blockquote className="text-lg sm:text-xl text-gray-800 leading-relaxed mb-6 italic">
                &ldquo;{course.testimonial.quote}&rdquo;
              </blockquote>
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${course.gradient} flex items-center justify-center`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{course.testimonial.name}</p>
                  <p className="text-sm text-gray-500">{course.testimonial.role}</p>
                </div>
                <div className="ml-auto hidden sm:block">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-green-50 text-green-700 text-xs font-semibold">
                    <Award className="w-3.5 h-3.5" /> {course.testimonial.result}
                  </span>
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── Enrollment CTA ── */}
      <section id="enroll" className="py-20">
        <div className="max-w-xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-8">
              <div className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br ${course.gradient} shadow-lg mb-4`}>
                <Icon className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Start {course.title}</h2>
              <p className="text-gray-500">Free forever — no credit card required</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 shadow-lg p-6 sm:p-8">
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label htmlFor="email" className="text-sm font-medium text-gray-700 mb-1 block">Email</label>
                  <Input id="email" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required className="h-11" />
                </div>
                <div>
                  <label htmlFor="password" className="text-sm font-medium text-gray-700 mb-1 block">Create password</label>
                  <Input id="password" type="password" placeholder="6+ characters" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} className="h-11" />
                </div>
                <Button type="submit" className={`w-full h-12 font-bold text-white bg-gradient-to-r ${course.gradient} hover:opacity-90`} disabled={loading}>
                  {loading ? 'Creating account...' : `Start ${course.title} →`}
                </Button>
                <p className="text-[11px] text-center text-gray-400">Free forever. Upgrade to Pro anytime.</p>
              </form>
              <div className="mt-6 pt-4 border-t border-gray-100 text-center">
                <p className="text-sm text-gray-500">Already have an account? <button onClick={() => setShowLogin(true)} className="text-[#23864f] font-medium hover:underline">Log in</button></p>
              </div>
              {showLogin && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-4 p-4 bg-gray-50 rounded-xl border border-gray-200">
                  <h4 className="font-semibold text-gray-900 text-sm mb-3">Welcome back</h4>
                  <form onSubmit={handleLogin} className="space-y-3">
                    <Input type="email" placeholder="Email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required className="h-10" />
                    <Input type="password" placeholder="Password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required className="h-10" />
                    <Button type="submit" className="w-full h-10 bg-[#23864f] hover:bg-[#1c6d41] text-white font-medium" disabled={loginLoading}>
                      {loginLoading ? 'Logging in...' : 'Log In & Start Learning'}
                    </Button>
                    <button type="button" onClick={() => setShowLogin(false)} className="text-xs text-gray-400 hover:text-gray-600 w-full text-center">Back to signup</button>
                  </form>
                </motion.div>
              )}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <h2 className="text-2xl font-bold text-gray-900 text-center mb-8">Frequently Asked Questions</h2>
          </FadeIn>
          <div className="space-y-3">
            {course.faq.map((item, i) => (
              <FadeIn key={i} delay={i * 0.06}>
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center justify-between p-5 text-left">
                    <span className="font-medium text-gray-900 pr-4">{item.q}</span>
                    {openFaq === i ? <ChevronUp className="w-4 h-4 text-gray-400 flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />}
                  </button>
                  {openFaq === i && (
                    <div className="px-5 pb-5">
                      <p className="text-sm text-gray-600 leading-relaxed">{item.a}</p>
                    </div>
                  )}
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── Browse Other Courses ── */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <h2 className="text-xl font-bold text-gray-900 text-center mb-8">Explore More Courses</h2>
          </FadeIn>
          <div className="flex items-center justify-center gap-4 flex-wrap">
            {prevCourse && (
              <Link href={`/academy/${prevCourse.slug}`} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-medium text-gray-700 transition-colors">
                <ArrowLeft className="w-4 h-4" /> {prevCourse.title}
              </Link>
            )}
            {nextCourse && (
              <Link href={`/academy/${nextCourse.slug}`} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-medium text-gray-700 transition-colors">
                {nextCourse.title} <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
          <div className="text-center mt-6">
            <Link href="/academy" className="text-sm text-[#23864f] hover:underline font-medium">View all courses →</Link>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="bg-[#181e25] py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center">
              <BrandLogo variant="white" className="h-7 w-auto" />
            </div>
            <div className="flex items-center gap-6">
              <Link href="/academy" className="text-xs text-gray-400 hover:text-white transition-colors">All Courses</Link>
              <Link href="/how-its-built" className="text-xs text-gray-400 hover:text-white transition-colors">How It&apos;s Built</Link>
              <Link href="/" className="text-xs text-gray-400 hover:text-white transition-colors">Main Site</Link>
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

export function CourseMarketingPageClient() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <CourseLandingContent />
    </Suspense>
  );
}
