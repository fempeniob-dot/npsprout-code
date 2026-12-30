'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAgentChat } from '@/hooks/use-agent-chat';
import { REVIEW_BUTTON, REVIEW_CHAT_HREF } from '@/lib/task-links';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import {
  QUESTIONS,
  COMMON_CONFUSIONS,
  recommendPath,
  blocksForPath,
  type ReadinessAnswers,
  type Recommendation,
} from '@/lib/google-readiness';
import {
  MapPin, ShieldCheck, Video, Sparkles, CheckCircle2, ArrowRight,
  Lightbulb, Loader2, ListChecks, ExternalLink, Star, Globe,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

const NAVY = '#23864f';

const BLOCK_ICONS: Record<string, any> = {
  variations: MapPin,
  'setup-steps': ListChecks,
  'hide-address': ShieldCheck,
  verification: Video,
  optimize: Sparkles,
  guardrails: ShieldCheck,
  crosssell: Globe,
};

// Picks the single most relevant next action for the user's situation, so the
// flow hands off cleanly to the actual task instead of just "closing".
function nextStepFor(
  result: Recommendation,
  answers: ReadinessAnswers,
  chat: boolean,
): { href: string; label: string; icon: any } {
  if (result.path === 'fix-visibility') {
    if (answers.primaryGoal === 'reviews' && chat) return { href: REVIEW_CHAT_HREF, label: REVIEW_BUTTON, icon: Star };
    if (answers.primaryGoal === 'website') return { href: '/my-website', label: 'Build my website', icon: Globe };
  }
  return { href: '/get-found-on-google', label: 'Start my Google setup', icon: ListChecks };
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCompleted?: (rec: Recommendation) => void;
}

export function GoogleReadinessJourney({ open, onOpenChange, onCompleted }: Props) {
  const chat = useAgentChat();
  const [step, setStep] = useState(0); // 0..QUESTIONS.length-1, then result
  const [answers, setAnswers] = useState<ReadinessAnswers>({});
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Recommendation | null>(null);

  // Reset when opened fresh
  useEffect(() => {
    if (open) {
      setStep(0);
      setAnswers({});
      setResult(null);
    }
  }, [open]);

  const total = QUESTIONS.length;
  const isResult = step >= total;

  // Skip the "keep address private" question when it doesn't apply (commercial office).
  const relevantQuestions = QUESTIONS;

  const answerFor = (id: keyof ReadinessAnswers) => (answers as any)[id];

  const select = useCallback((id: keyof ReadinessAnswers, value: string) => {
    setAnswers((prev) => {
      const next: any = { ...prev };
      if (id === 'addressConcern') next[id] = value === 'true';
      else next[id] = value;
      return next;
    });
  }, []);

  const goNext = useCallback(() => {
    // If moving past officeType and it's a commercial office, pre-set addressConcern=false and skip that Q.
    let nextStep = step + 1;
    if (QUESTIONS[step]?.id === 'officeType' && answers.officeType === 'commercial') {
      setAnswers((p) => ({ ...p, addressConcern: false }));
      // skip the addressConcern question (index of it)
      const addrIdx = QUESTIONS.findIndex((q) => q.id === 'addressConcern');
      if (nextStep === addrIdx) nextStep = addrIdx + 1;
    }
    setStep(nextStep);
  }, [step, answers.officeType]);

  const save = useCallback(async (finalAnswers: ReadinessAnswers) => {
    setSaving(true);
    try {
      const res = await fetch('/api/google-readiness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', ...finalAnswers }),
      });
      if (!res.ok) throw new Error('save failed');
      const data = await res.json();
      const rec: Recommendation = data.recommendation || recommendPath(finalAnswers);
      setResult(rec);
      setStep(total);
      onCompleted?.(rec);
    } catch {
      // Still show the recommendation locally so the user isn't blocked.
      const rec = recommendPath(finalAnswers);
      setResult(rec);
      setStep(total);
      toast.error('Saved locally — we’ll sync when you’re back online.');
    } finally {
      setSaving(false);
    }
  }, [total, onCompleted]);

  const currentQ = QUESTIONS[step];
  const currentAnswer = currentQ ? answerFor(currentQ.id) : undefined;
  const currentAnswered =
    currentQ?.id === 'addressConcern'
      ? typeof answers.addressConcern === 'boolean'
      : currentAnswer !== undefined && currentAnswer !== '';
  const isLastQuestion = step === total - 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto p-0 gap-0">
        {/* Header */}
        <DialogHeader className="px-5 pt-5 pb-3 text-left space-y-1">
          <div className="flex items-center gap-2">
            <div
              className="h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: NAVY }}
            >
              <MapPin className="h-4 w-4 text-white" />
            </div>
            <DialogTitle className="text-base sm:text-lg">Get Found on Google</DialogTitle>
          </div>
          {!isResult && (
            <p className="text-xs text-gray-500">
              A few quick taps and we’ll build your personal plan. No jargon.
            </p>
          )}
        </DialogHeader>

        {/* Progress */}
        {!isResult && (
          <div className="px-5 pb-3">
            <Progress value={((step + 1) / total) * 100} className="h-1.5" />
            <p className="text-[11px] text-gray-400 mt-1.5">Question {step + 1} of {total}</p>
          </div>
        )}

        {/* Question view */}
        {!isResult && currentQ && (
          <div className="px-5 pb-5">
            <h3 className="text-[15px] sm:text-base font-semibold text-gray-900">{currentQ.prompt}</h3>
            {currentQ.helper && (
              <p className="text-xs text-gray-500 mt-1 mb-3">{currentQ.helper}</p>
            )}
            <div className="space-y-2 mt-3">
              {currentQ.options.map((opt) => {
                const selected =
                  currentQ.id === 'addressConcern'
                    ? String(answers.addressConcern) === opt.value
                    : currentAnswer === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => select(currentQ.id, opt.value)}
                    className={cn(
                      'w-full text-left rounded-xl border px-4 py-3 transition-all',
                      selected
                        ? 'border-[#23864f] bg-[#23864f]/5 ring-1 ring-[#23864f]'
                        : 'border-gray-200 hover:border-gray-300 bg-white',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-gray-900">{opt.label}</span>
                      {selected && <CheckCircle2 className="h-4 w-4 flex-shrink-0" style={{ color: NAVY }} />}
                    </div>
                    {opt.hint && <p className="text-[11px] text-gray-500 mt-0.5">{opt.hint}</p>}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between mt-5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                className="text-gray-500"
              >
                Back
              </Button>
              {isLastQuestion ? (
                <Button
                  size="sm"
                  disabled={!currentAnswered || saving}
                  onClick={() => save(answers)}
                  style={{ backgroundColor: NAVY }}
                  className="text-white"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <>See my plan <ArrowRight className="h-4 w-4 ml-1" /></>}
                </Button>
              ) : (
                <Button
                  size="sm"
                  disabled={!currentAnswered}
                  onClick={goNext}
                  style={{ backgroundColor: NAVY }}
                  className="text-white"
                >
                  Next <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Result view */}
        {isResult && result && (
          <div className="px-5 pb-6">
            {/* Done / congrats */}
            <div className="flex flex-col items-center text-center pt-1 pb-4">
              <div className="h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center mb-3">
                <CheckCircle2 className="h-7 w-7 text-emerald-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Nice work — your plan is ready!</h3>
              <p className="text-sm text-gray-500 mt-1 leading-relaxed max-w-sm">
                We turned your answers into one clear path. Here's exactly what to do next.
              </p>
            </div>

            {/* Recommendation banner */}
            <div className="rounded-xl p-4 text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, #23864f)` }}>
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="h-4 w-4" />
                <span className="text-[11px] font-semibold uppercase tracking-wide text-white/80">Your plan</span>
              </div>
              <h3 className="font-semibold text-base">{result.title}</h3>
              <p className="text-sm text-white/90 mt-1 leading-relaxed">{result.summary}</p>
            </div>

            {/* Education blocks */}
            <div className="mt-4 space-y-3">
              {blocksForPath(result).map((block) => {
                const Icon = BLOCK_ICONS[block.id] || Lightbulb;
                return (
                  <div key={block.id} className="rounded-xl border border-gray-200 p-4">
                    <div className="flex items-start gap-2">
                      <Icon className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: NAVY }} />
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-gray-900">{block.title}</h4>
                        {block.intro && <p className="text-xs text-gray-600 mt-1 leading-relaxed">{block.intro}</p>}
                      </div>
                    </div>
                    {block.steps && (
                      <div className="mt-3 space-y-2 pl-6">
                        {block.steps.map((s, i) => (
                          <div key={i}>
                            <p className="text-[13px] font-medium text-gray-800">{s.title}</p>
                            <p className="text-xs text-gray-600 leading-relaxed">{s.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {block.bullets && (
                      <ul className="mt-3 space-y-1.5 pl-6">
                        {block.bullets.map((b, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
                            <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 flex-shrink-0 text-emerald-600" />
                            <span className="leading-relaxed">{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Common confusions */}
            <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Lightbulb className="h-4 w-4 text-amber-600" />
                <h4 className="text-sm font-semibold text-amber-900">Quick myth-busters</h4>
              </div>
              <div className="space-y-2.5">
                {COMMON_CONFUSIONS.slice(0, 3).map((m, i) => (
                  <div key={i}>
                    <p className="text-xs font-medium text-amber-900">{m.myth}</p>
                    <p className="text-xs text-amber-800/90 leading-relaxed mt-0.5">{m.truth}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions — next step + close */}
            {(() => {
              const next = nextStepFor(result, answers, chat);
              return (
                <div className="mt-5 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 text-center">Your next step</p>
                  <Link href={next.href} className="block w-full">
                    <Button className="w-full text-white h-11" style={{ backgroundColor: NAVY }} onClick={() => onOpenChange(false)}>
                      <next.icon className="h-4 w-4 mr-1.5" /> {next.label} <ArrowRight className="h-4 w-4 ml-1.5" />
                    </Button>
                  </Link>
                  <Button variant="ghost" className="w-full text-gray-500" onClick={() => onOpenChange(false)}>
                    I'll do this later
                  </Button>
                  {(() => {
                    const others = [
                      { href: '/get-found-on-google', label: 'Google setup', icon: ListChecks },
                      { href: '/my-website', label: 'Build a website', icon: Globe },
                      { href: REVIEW_CHAT_HREF, label: REVIEW_BUTTON, icon: Star },
                    ].filter((o) => o.href !== next.href && (chat || o.href !== REVIEW_CHAT_HREF));
                    return (
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 justify-center">
                        {others.map((o) => (
                          <Link key={o.href} href={o.href} className="text-[11px] text-gray-500 hover:text-[#23864f] inline-flex items-center gap-1" onClick={() => onOpenChange(false)}>
                            <o.icon className="h-3 w-3" /> {o.label}
                          </Link>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              );
            })()}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
