'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAgentChat } from '@/hooks/use-agent-chat';
import { REVIEW_BUTTON, REVIEW_CHAT_HREF } from '@/lib/task-links';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import {
  stepsForPath,
  type SetupStep,
  type Recommendation,
} from '@/lib/google-readiness';
import { GoogleReadinessJourney } from '@/components/google-readiness-journey';
import { emitCoachEvent } from '@/components/coach-tour';
import {
  MapPin, CheckCircle2, Circle, ChevronDown, ExternalLink, ArrowRight,
  Sparkles, Loader2, Copy, Wand2, Clapperboard, Trophy, RotateCcw, ListChecks, Clock,
} from 'lucide-react';

const NAVY = '#23864f';

interface ProfileAreas {
  states: string[];
  zips: string[];
}

export function GoogleSetupTracker({ className }: { className?: string }) {
  const chat = useAgentChat();
  const [loading, setLoading] = useState(true);
  const [checkDone, setCheckDone] = useState(false); // has taken the 4-question check
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [savingStep, setSavingStep] = useState<string | null>(null);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [areas, setAreas] = useState<ProfileAreas>({ states: [], zips: [] });

  // Assist state (per active step, keyed by step id)
  const [assistLoading, setAssistLoading] = useState<string | null>(null);
  const [descResult, setDescResult] = useState<{ description: string; charCount?: number; tips?: string[] } | null>(null);
  const [videoResult, setVideoResult] = useState<{ script: string; shotList?: string[]; avoid?: string[] } | null>(null);

  const steps: SetupStep[] = useMemo(() => (rec ? stepsForPath(rec.path) : []), [rec]);
  const total = steps.length;
  const doneCount = steps.filter((s) => done.has(s.id)).length;
  const allDone = total > 0 && doneCount === total;
  const firstIncomplete = steps.find((s) => !done.has(s.id));

  const loadReadiness = useCallback(async () => {
    try {
      const res = await fetch('/api/google-readiness');
      if (res.ok) {
        const data = await res.json();
        setCheckDone(!!data?.readiness?.completed);
        setRec(data?.recommendation || null);
        setDone(new Set<string>(data?.readiness?.completedSteps ?? []));
      }
    } catch { /* silent */ }
  }, []);

  const loadProfile = useCallback(async () => {
    try {
      const res = await fetch('/api/profile');
      if (res.ok) {
        const d = await res.json();
        const pp = d?.practiceProfile ?? d ?? {};
        const rawZips = [pp?.officeZip, pp?.listingArea1Zip, pp?.listingArea2Zip].filter(Boolean) as string[];
        const zips = Array.from(new Set(rawZips));
        const states = Array.from(new Set((pp?.states ?? []) as string[]));
        setAreas({ states, zips });
      }
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    (async () => {
      await Promise.all([loadReadiness(), loadProfile()]);
      setLoading(false);
    })();
  }, [loadReadiness, loadProfile]);

  // Default the open step to the first incomplete one, once loaded.
  useEffect(() => {
    if (!loading && rec && openId === null && firstIncomplete) {
      setOpenId(firstIncomplete.id);
    }
  }, [loading, rec, openId, firstIncomplete]);

  const toggleStep = useCallback(async (stepId: string, nextDone: boolean) => {
    setSavingStep(stepId);
    // optimistic
    setDone((prev) => {
      const n = new Set(prev);
      if (nextDone) n.add(stepId); else n.delete(stepId);
      return n;
    });
    try {
      const res = await fetch('/api/google-readiness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'step', stepId, done: nextDone }),
      });
      if (!res.ok) throw new Error('save failed');
      if (nextDone) {
        emitCoachEvent('google-step-done');
        // advance to the next incomplete step
        const idx = steps.findIndex((s) => s.id === stepId);
        const nextStep = steps.slice(idx + 1).find((s) => !done.has(s.id) && s.id !== stepId);
        setOpenId(nextStep ? nextStep.id : null);
      }
    } catch {
      // revert
      setDone((prev) => {
        const n = new Set(prev);
        if (nextDone) n.delete(stepId); else n.add(stepId);
        return n;
      });
      toast.error('Could not save that just now — try again.');
    } finally {
      setSavingStep(null);
    }
  }, [steps, done]);

  const runAssist = useCallback(async (stepId: string, type: 'description' | 'video-script') => {
    setAssistLoading(stepId);
    try {
      const res = await fetch('/api/google-readiness/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      if (!res.ok) throw new Error('assist failed');
      const data = await res.json();
      if (type === 'description') setDescResult(data?.result ?? null);
      else setVideoResult(data?.result ?? null);
    } catch {
      toast.error('The draft could not be generated just now — please try again.');
    } finally {
      setAssistLoading(null);
    }
  }, []);

  const copy = useCallback((text: string, label = 'Copied') => {
    try {
      navigator.clipboard.writeText(text);
      toast.success(`${label} to clipboard`);
    } catch {
      toast.error('Copy failed');
    }
  }, []);

  if (loading) {
    return (
      <Card className={cn('border-gray-200', className)}>
        <CardContent className="p-6 flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your setup plan...
        </CardContent>
      </Card>
    );
  }

  // Not taken the 4-question check yet → prompt to build the plan.
  if (!checkDone || !rec) {
    return (
      <>
        <Card className={cn('border-primary/25 overflow-hidden', className)}>
          <div className="p-5 sm:p-6 text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, #23864f)` }}>
            <div className="flex items-center gap-2 mb-1.5">
              <MapPin className="h-5 w-5" />
              <span className="text-[11px] font-semibold uppercase tracking-wide text-white/80">Your guided setup</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
              Let’s build your step-by-step Google plan
            </h2>
            <p className="text-sm text-white/90 mt-2 leading-relaxed max-w-lg">
              Answer 4 quick questions and we’ll turn this into a short checklist made for your practice — one step at a time, with the hard parts done for you.
            </p>
            <Button
              onClick={() => setJourneyOpen(true)}
              className="mt-4 bg-white text-[#23864f] hover:bg-white/90"
            >
              <ListChecks className="h-4 w-4 mr-1.5" /> Build my plan
            </Button>
          </div>
        </Card>
        <GoogleReadinessJourney open={journeyOpen} onOpenChange={setJourneyOpen} onCompleted={() => { loadReadiness(); }} />
      </>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Plan header + progress */}
      <Card className="border-gray-200 overflow-hidden">
        <div className="p-5 sm:p-6" style={{ background: `linear-gradient(135deg, ${NAVY}, #23864f)` }}>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="h-4 w-4 text-white" />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-white/80">Your plan</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">{rec.title}</h2>
          <p className="text-xs sm:text-sm text-white/85 mt-1 leading-relaxed">{rec.summary}</p>
          <div className="mt-4">
            <div className="flex items-center justify-between text-[11px] text-white/90 mb-1.5">
              <span>{doneCount} of {total} done</span>
              <button
                onClick={() => setJourneyOpen(true)}
                className="inline-flex items-center gap-1 text-white/80 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" /> Redo check
              </button>
            </div>
            <Progress value={total ? (doneCount / total) * 100 : 0} className="h-2 bg-white/25" />
          </div>
        </div>
      </Card>

      {/* Celebration when all steps complete */}
      <AnimatePresence>
        {allDone && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Card className="border-emerald-200 bg-emerald-50">
              <CardContent className="p-5 flex items-start gap-3">
                <div className="h-10 w-10 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
                  <Trophy className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-emerald-900">You’re set up on Google 🎉</p>
                  <p className="text-xs text-emerald-800/90 mt-1 leading-relaxed">
                    Every step is done. Keep your momentum with a weekly post, and keep asking every patient for a review the same way.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link href="/content-calendar"><Button size="sm" variant="outline" className="h-8">Plan a post <ArrowRight className="h-3.5 w-3.5 ml-1" /></Button></Link>
                    {chat && <Link href={REVIEW_CHAT_HREF}><Button size="sm" variant="outline" className="h-8">{REVIEW_BUTTON} <ArrowRight className="h-3.5 w-3.5 ml-1" /></Button></Link>}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Steps */}
      <div className="space-y-2.5">
        {steps.map((step, i) => {
          const isDone = done.has(step.id);
          const isOpen = openId === step.id;
          const isCurrent = firstIncomplete?.id === step.id;
          return (
            <Card
              key={step.id}
              className={cn(
                'border transition-colors',
                isDone ? 'border-emerald-200 bg-emerald-50/40' : isCurrent ? 'border-primary/40' : 'border-gray-200',
              )}
            >
              {/* Row header */}
              <button
                type="button"
                data-coach={step.id === firstIncomplete?.id ? 'gs-first-step' : undefined}
                onClick={() => setOpenId(isOpen ? null : step.id)}
                className="w-full text-left px-4 py-3.5 flex items-center gap-3"
              >
                <span className="flex-shrink-0">
                  {isDone
                    ? <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    : <Circle className="h-5 w-5" style={{ color: isCurrent ? NAVY : '#cbd5e1' }} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm font-semibold', isDone ? 'text-emerald-900/80' : 'text-gray-900')}>
                    <span className="text-gray-400 font-medium mr-1.5">{i + 1}.</span>{step.title}
                  </span>
                  {!isOpen && !isDone && (
                    <span className="flex items-center gap-1 text-[11px] text-gray-400 mt-0.5">
                      {step.estMin ? (<><Clock className="h-3 w-3" /> ~{step.estMin} min</>) : null}
                      {isCurrent && <span className="ml-1 text-primary font-medium">· Start here</span>}
                    </span>
                  )}
                </span>
                <ChevronDown className={cn('h-4 w-4 text-gray-400 flex-shrink-0 transition-transform', isOpen && 'rotate-180')} />
              </button>

              {/* Body */}
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 pt-0 sm:pl-12">
                      <p className="text-sm text-gray-700 leading-relaxed">{step.what}</p>
                      {step.detail && (
                        <ul className="mt-2 space-y-1.5">
                          {step.detail.map((d, di) => (
                            <li key={di} className="flex items-start gap-2 text-xs text-gray-600 leading-relaxed">
                              <span className="mt-1 h-1 w-1 rounded-full bg-gray-400 flex-shrink-0" />
                              <span>{d}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Assist: service areas */}
                      {step.assist === 'service-areas' && (
                        <div className="mt-3 rounded-lg border border-primary/20 bg-primary/[0.03] p-3">
                          <p className="text-xs font-semibold text-gray-800 flex items-center gap-1.5">
                            <Wand2 className="h-3.5 w-3.5 text-primary" /> Your service areas (paste these into Google)
                          </p>
                          {(areas.states.length > 0 || areas.zips.length > 0) ? (
                            <>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {[...areas.states, ...areas.zips].map((a) => (
                                  <span key={a} className="inline-flex items-center rounded-full bg-white border border-primary/20 px-2.5 py-1 text-xs font-medium text-gray-700">{a}</span>
                                ))}
                              </div>
                              <Button size="sm" variant="outline" className="mt-2.5 h-8" onClick={() => copy([...areas.states, ...areas.zips].join(', '), 'Service areas copied')}>
                                <Copy className="h-3.5 w-3.5 mr-1" /> Copy areas
                              </Button>
                            </>
                          ) : (
                            <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">
                              We don’t have your areas yet. Add the states and ZIPs you serve in{' '}
                              <Link href="/market-intelligence" className="text-primary underline">Market Intelligence</Link>{' '}and they’ll show up here automatically.
                            </p>
                          )}
                        </div>
                      )}

                      {/* Assist: description generator */}
                      {step.assist === 'description' && (
                        <div className="mt-3">
                          {!descResult ? (
                            <Button size="sm" onClick={() => runAssist(step.id, 'description')} disabled={assistLoading === step.id} style={{ backgroundColor: NAVY }} className="text-white h-8">
                              {assistLoading === step.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Wand2 className="h-3.5 w-3.5 mr-1" /> Draft my description</>}
                            </Button>
                          ) : (
                            <div className="rounded-lg border border-primary/20 bg-primary/[0.03] p-3">
                              <Textarea value={descResult.description} onChange={(e) => setDescResult({ ...descResult, description: e.target.value })} rows={6} className="text-sm bg-white" />
                              <div className="flex items-center justify-between mt-2">
                                <span className="text-[11px] text-gray-500">{descResult.description.length}/750 characters</span>
                                <div className="flex gap-2">
                                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => runAssist(step.id, 'description')} disabled={assistLoading === step.id}>
                                    {assistLoading === step.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><RotateCcw className="h-3 w-3 mr-1" /> Redo</>}
                                  </Button>
                                  <Button size="sm" className="h-7 text-xs" style={{ backgroundColor: NAVY }} onClick={() => copy(descResult.description, 'Description copied')}>
                                    <Copy className="h-3 w-3 mr-1" /> Copy
                                  </Button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Assist: video verification script */}
                      {step.assist === 'video-script' && (
                        <div className="mt-3">
                          {!videoResult ? (
                            <Button size="sm" onClick={() => runAssist(step.id, 'video-script')} disabled={assistLoading === step.id} style={{ backgroundColor: NAVY }} className="text-white h-8">
                              {assistLoading === step.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Clapperboard className="h-3.5 w-3.5 mr-1" /> Generate my video script</>}
                            </Button>
                          ) : (
                            <div className="space-y-2.5">
                              <div className="rounded-lg border border-primary/20 bg-primary/[0.03] p-3">
                                <div className="flex items-center justify-between">
                                  <p className="text-xs font-semibold text-gray-800">Your 45–60 sec narration</p>
                                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => copy(videoResult.script, 'Script copied')}><Copy className="h-3 w-3 mr-1" /> Copy</Button>
                                </div>
                                <p className="text-sm text-gray-700 mt-1.5 leading-relaxed whitespace-pre-wrap">{videoResult.script}</p>
                              </div>
                              {videoResult.shotList && videoResult.shotList.length > 0 && (
                                <div className="rounded-lg border border-gray-200 p-3">
                                  <p className="text-xs font-semibold text-gray-800 mb-1.5">What to film (in order)</p>
                                  <ul className="space-y-1.5">
                                    {videoResult.shotList.map((s, si) => (
                                      <li key={si} className="flex items-start gap-2 text-xs text-gray-600 leading-relaxed">
                                        <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 flex-shrink-0 text-emerald-600" /><span>{s}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {videoResult.avoid && videoResult.avoid.length > 0 && (
                                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                                  <p className="text-xs font-semibold text-amber-900 mb-1.5">Don’t show</p>
                                  <ul className="space-y-1">
                                    {videoResult.avoid.map((s, si) => (
                                      <li key={si} className="text-xs text-amber-800/90 leading-relaxed">• {s}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* CTA + mark done */}
                      <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2">
                        {step.cta && (chat || step.cta.href !== REVIEW_CHAT_HREF) && (
                          step.cta.handoff ? (
                            <Link href={step.cta.href} className="w-full sm:w-auto">
                              <Button variant="outline" size="sm" className="w-full sm:w-auto h-9">
                                {step.cta.label} <ArrowRight className="h-3.5 w-3.5 ml-1" />
                              </Button>
                            </Link>
                          ) : (
                            <a href={step.cta.href} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
                              <Button variant="outline" size="sm" className="w-full sm:w-auto h-9">
                                {step.cta.label} <ExternalLink className="h-3.5 w-3.5 ml-1" />
                              </Button>
                            </a>
                          )
                        )}
                        <Button
                          size="sm"
                          data-coach={!isDone ? 'gs-mark-done' : undefined}
                          onClick={() => toggleStep(step.id, !isDone)}
                          disabled={savingStep === step.id}
                          className={cn('w-full sm:w-auto h-9 sm:ml-auto', isDone ? 'bg-gray-100 text-gray-700 hover:bg-gray-200' : 'text-white')}
                          style={!isDone ? { backgroundColor: NAVY } : undefined}
                          variant={isDone ? 'ghost' : 'default'}
                        >
                          {savingStep === step.id
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : isDone
                              ? <><RotateCcw className="h-3.5 w-3.5 mr-1" /> Mark not done</>
                              : <><CheckCircle2 className="h-4 w-4 mr-1" /> Mark done</>}
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          );
        })}
      </div>

      <GoogleReadinessJourney open={journeyOpen} onOpenChange={setJourneyOpen} onCompleted={() => { setDescResult(null); setVideoResult(null); setOpenId(null); loadReadiness(); }} />
    </div>
  );
}
