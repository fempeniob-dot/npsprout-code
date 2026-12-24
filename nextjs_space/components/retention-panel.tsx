'use client';

import { useEffect, useState } from 'react';
import {
  Flame,
  Users,
  Brain,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface KnowledgeCheck {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface RetentionData {
  weeklyStreak: number;
  cohort: { size: number; activeThisWeek: number; broadened: boolean; label: string };
  refresher: { slug: string; toolName: string; check: KnowledgeCheck } | null;
}

/**
 * Phase 4 — Retention layer.
 * A single "Keep it going" card on the dashboard that turns the learn → act →
 * master loop into a weekly habit: weekly streak, anonymized cohort momentum,
 * and a spaced-repetition refresher.
 */
export function RetentionPanel() {
  const [data, setData] = useState<RetentionData | null>(null);
  const [loading, setLoading] = useState(true);

  // Refresher interaction state
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/retention')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d && !d.error) setData(d);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading || !data) return null;

  const { weeklyStreak, cohort, refresher } = data;

  const handleAnswer = (index: number) => {
    if (done || !refresher) return;
    setSelected(index);
    const isCorrect = index === refresher.check.correctIndex;
    if (isCorrect) {
      setDone(true);
      try {
        fetch('/api/tool-knowledge-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: refresher.slug, correct: true, refresher: true }),
        }).catch(() => {});
      } catch {}
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-[#23864f]" />
        <h3 className="text-base font-bold text-gray-900">Keep it going</h3>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {/* Weekly streak */}
        <div className="flex items-center gap-3 rounded-xl border border-orange-100 bg-orange-50/60 p-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
            <Flame className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-black leading-none text-gray-900">
              {weeklyStreak} {weeklyStreak === 1 ? 'week' : 'weeks'}
            </p>
            <p className="mt-1 text-xs text-gray-600">
              {weeklyStreak > 0
                ? 'Active-week streak — show up once this week to keep it alive.'
                : 'Complete one action this week to start a streak.'}
            </p>
          </div>
        </div>

        {/* Cohort momentum */}
        <div className="flex items-center gap-3 rounded-xl border border-[#23864f]/15 bg-[#23864f]/5 p-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[#23864f]/10 text-[#23864f]">
            <Users className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            {cohort.size > 1 ? (
              <>
                <p className="text-lg font-black leading-none text-gray-900">
                  {cohort.activeThisWeek} active this week
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  You&apos;re part of a cohort of {cohort.size} practitioners who started around the same time. Keep pace with your peers.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold leading-tight text-gray-900">You&apos;re an early starter</p>
                <p className="mt-1 text-xs text-gray-600">
                  As more practitioners join your cohort, you&apos;ll see how the group is doing here.
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Spaced-repetition refresher */}
      {refresher ? (
        <div className="mt-4 rounded-xl border border-[#23864f]/15 bg-white p-4">
          <div className="mb-2 flex items-center gap-2">
            <RefreshCw className="h-3.5 w-3.5 text-[#23864f]" />
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#23864f]">
              Refresher · {refresher.toolName}
            </p>
          </div>
          <p className="mb-3 text-sm font-medium leading-snug text-gray-900">
            {refresher.check.question}
          </p>
          <div className="space-y-1.5">
            {refresher.check.options.map((opt, i) => {
              const isCorrectOption = i === refresher.check.correctIndex;
              const isChosen = selected === i;
              const revealed = done || selected !== null;
              const showCorrect = revealed && isCorrectOption;
              const showWrong = revealed && isChosen && !isCorrectOption;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={done}
                  onClick={() => handleAnswer(i)}
                  className={cn(
                    'flex w-full items-start gap-2 rounded-md border px-2.5 py-2 text-left text-[13px] leading-snug transition-colors',
                    showCorrect && 'border-emerald-300 bg-emerald-50 text-emerald-800',
                    showWrong && 'border-red-300 bg-red-50 text-red-800',
                    !showCorrect && !showWrong && 'border-gray-200 bg-white hover:border-[#23864f]/40 hover:bg-[#23864f]/[0.03]',
                    done && !isCorrectOption && 'opacity-60'
                  )}
                >
                  <span className="mt-0.5 flex-shrink-0">
                    {showCorrect ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : showWrong ? (
                      <XCircle className="h-4 w-4 text-red-500" />
                    ) : (
                      <span className="flex h-4 w-4 items-center justify-center rounded-full border border-gray-400 text-[9px] font-bold text-gray-500">
                        {String.fromCharCode(65 + i)}
                      </span>
                    )}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div
              className={cn(
                'mt-3 rounded-md px-3 py-2 text-[13px] leading-snug',
                done ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
              )}
            >
              {done ? (
                <>
                  <span className="font-semibold">Still sharp. +5 points.</span> {refresher.check.explanation}
                </>
              ) : (
                <>Not quite — try again. {refresher.check.explanation}</>
              )}
            </div>
          )}

          {done && (
            <div className="mt-3">
              <Link
                href={`/tools/${refresher.slug}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#23864f] hover:underline"
              >
                Put it into practice <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
          <Brain className="h-5 w-5 flex-shrink-0 text-emerald-600" />
          <p className="text-sm text-emerald-800">
            No refreshers due right now. Pass a tool&apos;s knowledge check and it&apos;ll return here in about a week to keep it fresh.
          </p>
        </div>
      )}
    </div>
  );
}
