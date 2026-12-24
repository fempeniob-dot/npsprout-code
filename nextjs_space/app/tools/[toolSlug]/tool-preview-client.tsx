'use client';

import { useState, useRef, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useSession, signIn } from 'next-auth/react';
import Link from 'next/link';
import { motion, useInView, AnimatePresence } from 'framer-motion';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  ArrowRight, ArrowLeft, CheckCircle2, ChevronDown, Lock, Unlock,
  Zap, GraduationCap, Shield, BookOpen, ExternalLink, Sparkles, Eye
} from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { getToolBySlug, TOOL_MARKETING } from '@/lib/tool-marketing-data';

/* ── Animated Wrapper ── */
function FadeIn({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 20 }} animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }} transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }} className={className}>
      {children}
    </motion.div>
  );
}

function ToolPreviewContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession() || {};
  const slug = params.toolSlug as string;
  const tool = getToolBySlug(slug);
  const returnTo = searchParams.get('returnTo');

  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [showSignup, setShowSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, signupSource: 'tool_preview' }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Signup failed');
        setLoading(false);
        return;
      }
      const result = await signIn('credentials', { email, password, redirect: false });
      if (result?.ok) {
        router.push(tool?.courseSlug ? `/learning/${tool.courseSlug}` : '/learning');
      } else {
        toast.error('Account created — please log in.');
      }
    } catch {
      toast.error('Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (!tool) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Tool Not Found</h1>
        <p className="text-gray-500 mb-6">The tool you&apos;re looking for doesn&apos;t exist.</p>
        <Link href="/academy" className="text-[#23864f] hover:underline font-medium">← Back to Academy</Link>
      </div>
    );
  }

  const Icon = tool.icon;

  // Find adjacent tools for navigation
  const idx = TOOL_MARKETING.findIndex(t => t.slug === slug);
  const prevTool = idx > 0 ? TOOL_MARKETING[idx - 1] : null;
  const nextTool = idx < TOOL_MARKETING.length - 1 ? TOOL_MARKETING[idx + 1] : null;

  const isLoggedIn = !!session?.user;

  return (
    <div className="min-h-screen bg-white">
      {/* ── Sticky Nav ── */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <Link href="/" aria-label="NP Sprout home" className="brand-hover flex items-center">
            <BrandLogo animated className="h-7 w-auto" />
          </Link>
          <div className="flex items-center gap-3">
            {returnTo && (
              <Link href={returnTo} className="text-xs text-gray-400 hover:text-[#23864f] transition-colors flex items-center gap-1">
                <ArrowLeft className="w-3 h-3" /> Back to Lesson
              </Link>
            )}
            <Link href="/academy" className="text-xs text-gray-500 hover:text-[#23864f] transition-colors hidden sm:block">Academy</Link>
            {isLoggedIn ? (
              <Link href={tool.appRoute}>
                <Button size="sm" className="bg-[#23864f] hover:bg-[#1c6d41] text-white text-xs h-8">
                  Open {tool.name} <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </Link>
            ) : (
              <Button size="sm" onClick={() => setShowSignup(true)} className="bg-[#23864f] hover:bg-[#1c6d41] text-white text-xs h-8">
                Get Started Free
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* ── Return to Lesson Banner ── */}
      {returnTo && (
        <div className="bg-[#23864f]/5 border-b border-[#23864f]/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#23864f]" />
              <span className="text-sm text-[#23864f] font-medium">You&apos;re previewing this tool from a lesson</span>
            </div>
            <Link href={returnTo} className="text-sm text-[#23864f] hover:underline font-semibold flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Return to Lesson
            </Link>
          </div>
        </div>
      )}

      {/* ── Hero ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.04]" style={{ background: `linear-gradient(to bottom right, ${tool.gradientFrom}, ${tool.gradientTo})` }} />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-12">
          <FadeIn>
            <div className="max-w-3xl">
              {/* Breadcrumb */}
              <div className="flex items-center gap-2 text-xs text-gray-400 mb-6">
                <Link href="/academy" className="hover:text-[#23864f] transition-colors">Academy</Link>
                <span>/</span>
                {tool.courseSlug && (
                  <>
                    <Link href={`/academy/${tool.courseSlug}`} className="hover:text-[#23864f] transition-colors">{tool.courseTitle}</Link>
                    <span>/</span>
                  </>
                )}
                <span className="text-gray-600 font-medium">{tool.name}</span>
              </div>

              {/* Icon + Badge */}
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: `linear-gradient(to bottom right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Companion Tool</span>
                  {tool.unlockMethod === 'milestone' && (
                    <span className="ml-2 text-[10px] font-bold uppercase tracking-widest text-amber-500">Milestone Unlock</span>
                  )}
                </div>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#181e25] leading-tight tracking-tight mb-4">
                {tool.name}
              </h1>
              <p className="text-lg sm:text-xl text-gray-500 leading-relaxed mb-8 max-w-2xl">
                {tool.tagline}
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                {isLoggedIn ? (
                  <Link href={tool.appRoute}>
                    <Button size="lg" className={`hover:opacity-90 text-white text-[15px] px-7 h-12 shadow-lg group font-medium`} style={{ background: `linear-gradient(to right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                      Open {tool.name}
                      <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-0.5 transition-transform" />
                    </Button>
                  </Link>
                ) : (
                  <Button size="lg" onClick={() => setShowSignup(true)} className={`hover:opacity-90 text-white text-[15px] px-7 h-12 shadow-lg group font-medium`} style={{ background: `linear-gradient(to right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                    Start the Course to Unlock
                    <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-0.5 transition-transform" />
                  </Button>
                )}
                {tool.courseSlug && (
                  <Link href={`/academy/${tool.courseSlug}`}>
                    <Button size="lg" variant="outline" className="border-gray-200 text-gray-600 hover:bg-gray-50 h-12 font-medium">
                      <GraduationCap className="w-4 h-4 mr-2" /> View the Course
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── What It Does ── */}
      <section className="py-14 sm:py-20 bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">What It Does</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25] mb-4">Everything you need, nothing you don&apos;t</h2>
              <p className="text-gray-500 max-w-2xl mx-auto">{tool.description}</p>
            </div>
          </FadeIn>

          <div className="grid sm:grid-cols-2 gap-5 max-w-4xl mx-auto">
            {tool.highlights.map((h, i) => (
              <FadeIn key={i} delay={i * 0.08}>
                <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow h-full">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: `linear-gradient(to bottom right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                      <CheckCircle2 className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#181e25] text-sm mb-1">{h.title}</h3>
                      <p className="text-xs text-gray-500 leading-relaxed">{h.description}</p>
                    </div>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works (Walkthrough) ── */}
      <section className="py-14 sm:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-12">
              <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">How It Works</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">Three steps to get started</h2>
            </div>
          </FadeIn>

          <div className="space-y-6">
            {tool.walkthrough.map((step, i) => (
              <FadeIn key={i} delay={i * 0.1}>
                <div className="flex gap-5">
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm" style={{ background: `linear-gradient(to bottom right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                      {step.step}
                    </div>
                    {i < tool.walkthrough.length - 1 && (
                      <div className="w-px h-8 mx-auto mt-2" style={{ backgroundColor: tool.accentColor + '20' }} />
                    )}
                  </div>
                  <div className="pt-1.5">
                    <h3 className="font-semibold text-[#181e25] mb-1">{step.title}</h3>
                    <p className="text-sm text-gray-500 leading-relaxed">{step.description}</p>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ── Course Connection ── */}
      <section className="py-14 sm:py-20 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className={`rounded-2xl border-2 overflow-hidden`} style={{ borderColor: tool.accentColor + '20' }}>
              <div className={`p-6 sm:p-8`} style={{ background: `linear-gradient(to right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                <div className="flex items-center gap-3 mb-3">
                  <GraduationCap className="w-6 h-6 text-white" />
                  <h2 className="text-xl sm:text-2xl font-bold text-white">
                    {tool.unlockMethod === 'milestone'
                      ? `Unlocks after completing ${tool.milestoneCourses} courses`
                      : 'The strategy behind the tool'
                    }
                  </h2>
                </div>
                {tool.courseSlug ? (
                  <p className="text-white/80 leading-relaxed max-w-xl">
                    <strong>{tool.name}</strong> is the companion tool for <strong>{tool.courseTitle}</strong>. The course teaches you the strategy; this tool helps you execute it daily. Complete the course and {tool.name} unlocks automatically.
                  </p>
                ) : (
                  <p className="text-white/80 leading-relaxed max-w-xl">
                    <strong>{tool.name}</strong> unlocks after you complete any {tool.milestoneCourses} courses in the Growth Academy. You need the strategy foundation before the daily action plan makes sense.
                  </p>
                )}
              </div>
              <div className="bg-white p-6 sm:p-8">
                <div className="flex flex-wrap gap-6 mb-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-sm text-gray-700">{tool.unlockMethod === 'milestone' ? `Complete any ${tool.milestoneCourses} courses` : `Complete all lessons in the course`}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-sm text-gray-700">Free forever — included with every account</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <span className="text-sm text-gray-700">Earn a shareable certificate too</span>
                  </div>
                </div>
                {tool.courseSlug ? (
                  <Link href={`/academy/${tool.courseSlug}`}>
                    <Button className={`hover:opacity-90 text-white font-medium`} style={{ background: `linear-gradient(to right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                      <BookOpen className="w-4 h-4 mr-2" /> View {tool.courseTitle}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                ) : (
                  <Link href="/academy">
                    <Button className={`hover:opacity-90 text-white font-medium`} style={{ background: `linear-gradient(to right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                      <GraduationCap className="w-4 h-4 mr-2" /> Browse All Courses
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── Social Proof ── */}
      <section className="py-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <FadeIn>
            <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 text-sm font-medium px-5 py-2.5 rounded-full border border-emerald-100">
              <Sparkles className="w-4 h-4" />
              {tool.socialProof}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="py-14 sm:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="text-center mb-10">
              <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">Questions</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#181e25]">Common questions</h2>
            </div>
          </FadeIn>

          <FadeIn delay={0.1}>
            <div className="space-y-2">
              {tool.faq.map((item, i) => (
                <div key={i} className="border border-gray-100 rounded-xl overflow-hidden">
                  <button
                    onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                    className="w-full flex items-center justify-between p-5 text-left hover:bg-gray-50/50 transition-colors"
                  >
                    <h3 className="font-semibold text-[#181e25] text-sm sm:text-base pr-4">{item.q}</h3>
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

      {/* ── CTA ── */}
      <section className="py-14 sm:py-20" style={{ background: `linear-gradient(to right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <FadeIn>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">
              {isLoggedIn ? `Ready to use ${tool.name}?` : `Start with the strategy, unlock the tool`}
            </h2>
            <p className="text-white/70 text-lg max-w-2xl mx-auto mb-8">
              {isLoggedIn
                ? 'You have access. Jump in and start making progress.'
                : tool.courseSlug
                  ? `Complete "${tool.courseTitle}" and ${tool.name} unlocks automatically. Education first, tools second.`
                  : `Complete any ${tool.milestoneCourses} courses in the Growth Academy and ${tool.name} unlocks automatically.`
              }
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              {isLoggedIn ? (
                <Link href={tool.appRoute}>
                  <Button size="lg" className="bg-white text-gray-900 hover:bg-gray-100 text-base px-8 py-6 rounded-xl font-semibold shadow-lg">
                    Open {tool.name} <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                </Link>
              ) : (
                <>
                  {tool.courseSlug && (
                    <Link href={`/academy/${tool.courseSlug}`}>
                      <Button size="lg" className="bg-white text-gray-900 hover:bg-gray-100 text-base px-8 py-6 rounded-xl font-semibold shadow-lg">
                        <GraduationCap className="w-5 h-5 mr-2" /> Take the Course — Free
                      </Button>
                    </Link>
                  )}
                  {!tool.courseSlug && (
                    <Link href="/academy">
                      <Button size="lg" className="bg-white text-gray-900 hover:bg-gray-100 text-base px-8 py-6 rounded-xl font-semibold shadow-lg">
                        <GraduationCap className="w-5 h-5 mr-2" /> Browse Courses
                      </Button>
                    </Link>
                  )}
                </>
              )}
              {returnTo && (
                <Link href={returnTo}>
                  <Button size="lg" variant="outline" className="border-white/30 text-white hover:bg-white/10 text-base px-8 py-6 rounded-xl font-semibold">
                    <ArrowLeft className="w-5 h-5 mr-2" /> Back to Lesson
                  </Button>
                </Link>
              )}
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── Browse Other Tools ── */}
      <section className="py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <FadeIn>
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold text-[#181e25]">Explore Other Tools</h3>
              <Link href="/academy" className="text-sm text-[#23864f] hover:underline font-medium">View all courses →</Link>
            </div>
          </FadeIn>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {TOOL_MARKETING.filter(t => t.slug !== slug).slice(0, 3).map((t, i) => {
              const TIcon = t.icon;
              return (
                <FadeIn key={t.slug} delay={i * 0.05}>
                  <Link href={`/tools/${t.slug}`} className="block bg-white rounded-xl p-4 border border-gray-100 hover:border-gray-200 hover:shadow-md transition-all group">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `linear-gradient(to bottom right, ${t.gradientFrom}, ${t.gradientTo})` }}>
                        <TIcon className="w-4 h-4 text-white" />
                      </div>
                      <h4 className="font-semibold text-sm text-[#181e25] group-hover:text-[#23864f] transition-colors">{t.name}</h4>
                    </div>
                    <p className="text-xs text-gray-500 line-clamp-2">{t.tagline}</p>
                  </Link>
                </FadeIn>
              );
            })}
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
            <div className="flex items-center gap-5 text-xs text-gray-400">
              <Link href="/" className="hover:text-white transition-colors">Home</Link>
              <Link href="/academy" className="hover:text-white transition-colors">Academy</Link>
              <Link href="/how-its-built" className="hover:text-white transition-colors">How It&apos;s Built</Link>
            </div>
            <p className="text-xs text-gray-500">&copy; 2026 NP Sprout</p>
          </div>
        </div>
      </footer>

      {/* ── Signup Modal ── */}
      <AnimatePresence>
        {showSignup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setShowSignup(false); }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 sm:p-8"
            >
              <div className="text-center mb-6">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3" style={{ background: `linear-gradient(to bottom right, ${tool.gradientFrom}, ${tool.gradientTo})` }}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold text-[#181e25]">Create your free account</h3>
                <p className="text-sm text-gray-400 mt-1">Start the course and unlock {tool.name}</p>
              </div>
              <form onSubmit={handleSignup} className="space-y-3">
                <Input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required className="h-11" />
                <Input type="password" placeholder="Password (6+ characters)" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} className="h-11" />
                <Button type="submit" className="w-full h-11 hover:opacity-90 text-white font-medium" style={{ background: `linear-gradient(to right, ${tool.gradientFrom}, ${tool.gradientTo})` }} disabled={loading}>
                  {loading ? 'Creating account...' : 'Create Account & Start Course'}
                </Button>
                <p className="text-[11px] text-center text-gray-500">Free forever. No credit card needed.</p>
              </form>
              <div className="mt-4 pt-4 border-t border-gray-100 text-center">
                <button onClick={() => setShowSignup(false)} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ToolPreviewClient() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-6 h-6 border-2 border-[#23864f] border-t-transparent rounded-full animate-spin" /></div>}>
      <ToolPreviewContent />
    </Suspense>
  );
}
