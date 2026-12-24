'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { GraduationCap, ChevronDown, X, ListChecks, Sparkles, ArrowRight, Brain, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { getToolBySlug } from '@/lib/tool-marketing-data';
import { getKnowledgeCheck } from '@/lib/tool-knowledge-checks';
import { cn } from '@/lib/utils';

/**
 * Tool Education Panel — "learn in the flow of work" microlearning.
 *
 * A slim, collapsed-by-default, dismissible panel that lives at the top of a
 * tool page. It answers three questions in a few seconds — How this works,
 * Key takeaways, and The impact — then routes deeper into the Academy for the
 * NP who wants the full lesson. Content is sourced entirely from the existing
 * TOOL_MARKETING data so there is a single source of truth.
 *
 * Framing stays conservative and HIPAA-safe (no guarantees, no invented
 * testimonials) — it mirrors the Academy copy the tool is paired with.
 */

interface ToolEducationPanelProps {
  /** TOOL_MARKETING slug, e.g. 'bio-generator', 'referral-builder'. */
  slug: string;
  className?: string;
  /**
   * Embedded mode: renders the education body inline (no card chrome, no
   * dismiss/collapse) — used inside the ToolHeader "How it works" side-sheet
   * so each tool page has ONE place to learn instead of stacked panels.
   */
  embedded?: boolean;
}

export function ToolEducationPanel({ slug, className, embedded = false }: ToolEducationPanelProps) {
  const tool = getToolBySlug(slug);
  const knowledgeCheck = getKnowledgeCheck(slug);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(true); // default hidden until we read storage (avoids flash / hydration mismatch)
  const [ready, setReady] = useState(false);

  // Knowledge-check state (Phase 2 — learn in the flow of work)
  const [selected, setSelected] = useState<number | null>(null);
  const [answeredCorrectly, setAnsweredCorrectly] = useState(false);

  const storageKey = `tool-edu-dismissed:${slug}`;
  const checkStorageKey = `tool-edu-check:${slug}`;

  useEffect(() => {
    try {
      const isDismissed = localStorage.getItem(storageKey) === '1';
      setDismissed(isDismissed);
    } catch {
      setDismissed(false);
    }
    // Restore whether this tool's knowledge check was already passed
    try {
      if (localStorage.getItem(checkStorageKey) === '1') {
        setAnsweredCorrectly(true);
      }
    } catch {}
    setReady(true);
  }, [storageKey, checkStorageKey]);

  const handleAnswer = (index: number) => {
    if (answeredCorrectly) return;
    setSelected(index);
    if (!knowledgeCheck) return;
    const isCorrect = index === knowledgeCheck.correctIndex;
    // Record the attempt (correct answers are rewarded once, server-side).
    try {
      fetch('/api/tool-knowledge-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, correct: isCorrect }),
      }).catch(() => {});
    } catch {}
    if (isCorrect) {
      setAnsweredCorrectly(true);
      try {
        localStorage.setItem(checkStorageKey, '1');
      } catch {}
    }
  };

  const resetCheck = () => {
    setSelected(null);
  };

  // Close the loop: send the NP straight into the tool's primary action.
  // Works generically across tool pages by targeting an explicit [data-tool-action]
  // anchor first, then falling back to the first form field / button on the page.
  const handleApplyNow = () => {
    try {
      fetch('/api/tool-knowledge-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, correct: true, applied: true }),
      }).catch(() => {});
    } catch {}
    setOpen(false);
    if (typeof window === 'undefined') return;
    setTimeout(() => {
      const target =
        (document.querySelector('[data-tool-action]') as HTMLElement | null) ||
        (document.querySelector('main form, form') as HTMLElement | null) ||
        (document.querySelector('main input, main textarea, main select, input, textarea, select') as HTMLElement | null) ||
        (document.querySelector('main button:not([aria-hidden="true"])') as HTMLElement | null);
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Brief focus + highlight for a satisfying "you're here, do it now" cue.
      const focusable = target.matches('input, textarea, select, button')
        ? target
        : (target.querySelector('input, textarea, select, button') as HTMLElement | null);
      if (focusable) {
        setTimeout(() => {
          try { (focusable as HTMLElement).focus({ preventScroll: true }); } catch {}
        }, 450);
      }
      target.classList.add('tool-action-pulse');
      setTimeout(() => target.classList.remove('tool-action-pulse'), 2200);
    }, 120);
  };

  if (!tool) return null;
  if (!embedded && (!ready || dismissed)) return null;

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      localStorage.setItem(storageKey, '1');
    } catch {}
    setDismissed(true);
  };

  const academyHref = tool.courseSlug ? `/academy/${tool.courseSlug}` : `/tools/${tool.slug}`;
  // Keep the panel brief: 3 walkthrough steps, up to 2 takeaways.
  const steps = tool.walkthrough.slice(0, 3);
  const takeaways = tool.highlights.slice(0, 2);

  // Shared body — rendered inline (embedded, inside the side-sheet) or within
  // the collapsible card below.
  const body = (
    <div className={cn('space-y-3', !embedded && 'px-3.5 pb-3.5 pt-1')}>
              {/* How this works */}
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#23864f]">
                  <Sparkles className="h-3 w-3" /> How this works
                </p>
                <ol className="space-y-1.5">
                  {steps.map((s) => (
                    <li key={s.step} className="flex gap-2 text-[12px] leading-snug text-muted-foreground">
                      <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-[#23864f]/10 text-[10px] font-bold text-[#23864f]">
                        {s.step}
                      </span>
                      <span>
                        <span className="font-medium text-foreground">{s.title}.</span> {s.description}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Key takeaways */}
              {takeaways.length > 0 && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#23864f]">
                    <ListChecks className="h-3 w-3" /> Key takeaways
                  </p>
                  <ul className="grid gap-1.5 sm:grid-cols-2">
                    {takeaways.map((h) => (
                      <li key={h.title} className="text-[12px] leading-snug text-muted-foreground">
                        <span className="font-medium text-foreground">{h.title}:</span> {h.description}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* The impact */}
              {tool.socialProof && (
                <p className="rounded-lg bg-[#23864f]/[0.05] px-3 py-2 text-[12px] leading-snug text-[#23864f]">
                  <span className="font-semibold">The impact: </span>
                  {tool.socialProof}
                </p>
              )}

              {/* Quick knowledge check — retrieval practice in the flow of work */}
              {knowledgeCheck && (
                <div className="rounded-lg border border-[#23864f]/15 bg-white/60 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#23864f]">
                    <Brain className="h-3 w-3" /> Quick knowledge check
                  </p>
                  <p className="mb-2 text-[12px] font-medium leading-snug text-foreground">
                    {knowledgeCheck.question}
                  </p>
                  <div className="space-y-1.5">
                    {knowledgeCheck.options.map((opt, i) => {
                      const isCorrectOption = i === knowledgeCheck.correctIndex;
                      const isChosen = selected === i;
                      const revealed = answeredCorrectly || selected !== null;
                      const showCorrect = revealed && isCorrectOption;
                      const showWrong = revealed && isChosen && !isCorrectOption;
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={answeredCorrectly}
                          onClick={() => handleAnswer(i)}
                          className={cn(
                            'flex w-full items-start gap-2 rounded-md border px-2.5 py-1.5 text-left text-[12px] leading-snug transition-colors',
                            showCorrect && 'border-emerald-300 bg-emerald-50 text-emerald-800',
                            showWrong && 'border-red-300 bg-red-50 text-red-800',
                            !showCorrect && !showWrong && 'border-border bg-white hover:border-[#23864f]/40 hover:bg-[#23864f]/[0.03]',
                            answeredCorrectly && !isCorrectOption && 'opacity-60'
                          )}
                        >
                          <span className="mt-0.5 flex-shrink-0">
                            {showCorrect ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            ) : showWrong ? (
                              <XCircle className="h-3.5 w-3.5 text-red-500" />
                            ) : (
                              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-muted-foreground/40 text-[9px] font-bold text-muted-foreground">
                                {String.fromCharCode(65 + i)}
                              </span>
                            )}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Feedback */}
                  {selected !== null && (
                    <div
                      className={cn(
                        'mt-2 rounded-md px-2.5 py-2 text-[12px] leading-snug',
                        answeredCorrectly ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                      )}
                    >
                      <span className="font-semibold">
                        {answeredCorrectly ? 'Correct — ' : 'Not quite. '}
                      </span>
                      {answeredCorrectly ? (
                        knowledgeCheck.explanation
                      ) : (
                        <button type="button" onClick={resetCheck} className="inline-flex items-center gap-1 font-semibold underline">
                          <RotateCcw className="h-3 w-3" /> Try again
                        </button>
                      )}
                    </div>
                  )}

                  {/* Apply-it-now nudge after a correct answer (learn → act loop) */}
                  {answeredCorrectly && (
                    <button
                      type="button"
                      onClick={handleApplyNow}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#23864f] px-3 py-2 text-[12px] font-semibold text-white hover:bg-[#1c6d41] transition-colors min-h-[40px] touch-manipulation"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Got it — apply it now
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Go deeper */}
              <Link
                href={academyHref}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#23864f] hover:underline"
              >
                Go deeper in the Academy
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
    </div>
  );

  if (embedded) {
    return <div className={className}>{body}</div>;
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-[#23864f]/15 bg-gradient-to-r from-[#23864f]/[0.04] to-transparent',
        className
      )}
    >
      {/* Header / trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left"
        aria-expanded={open}
      >
        <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-[#23864f]/10 text-[#23864f]">
          <GraduationCap className="h-4 w-4" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-xs sm:text-sm font-semibold text-foreground truncate">
            How {tool.name} works
          </span>
          <span className="block text-[11px] text-muted-foreground truncate">
            {tool.tagline}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180'
          )}
        />
        <span
          onClick={handleDismiss}
          role="button"
          tabIndex={0}
          aria-label="Dismiss"
          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground/60 hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </span>
      </button>

      {/* Expandable body */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {body}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
