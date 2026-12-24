'use client';

/**
 * Ask-once primitives.
 *
 * Practice facts (insurance, licensed states, location, phone, hours, booking link …)
 * are answered ONCE and live in Practice Information. Every later surface that needs
 * one of them should show the saved answer collapsed, with a "Change" affordance,
 * instead of re-asking with an open input.
 *
 *   const facts = useSavedFacts(!loading, { phone, states: statesText });
 *   <SavedAnswerField label="Phone" saved={facts.has('phone')} summary={phone}>
 *     <PhoneInput … />
 *   </SavedAnswerField>
 *
 * `useSavedFacts` snapshots the values ONCE when `ready` first turns true, so a field
 * that was empty on load stays open while the member types, and a field that was
 * already answered stays collapsed until they explicitly click Change.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { Pencil, Check } from 'lucide-react';
import { PrefilledAnswer } from '@/components/prefilled-answer';

export function factFilled(v: unknown): boolean {
  if (v == null) return false;
  if (typeof v === 'string') return v.trim().length > 0;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.some(factFilled);
  return true;
}

export function useSavedFacts<T extends Record<string, unknown>>(ready: boolean, facts: T) {
  const [snap, setSnap] = useState<T | null>(null);
  useEffect(() => {
    if (ready && snap === null) setSnap(facts);
  }, [ready, facts, snap]);
  return {
    ready: snap !== null,
    has: (key: keyof T) => factFilled(snap?.[key]),
    value: <K extends keyof T>(key: K): T[K] | undefined => snap?.[key],
    /** True when at least one of the given keys was already answered. */
    any: (...keys: (keyof T)[]) => keys.some(k => factFilled(snap?.[k])),
  };
}

export function SavedAnswerField({
  label,
  saved,
  summary,
  source = 'Saved answer',
  hint,
  children,
  className,
  compact,
}: {
  label: ReactNode;
  /** Whether this fact was already answered when the screen loaded. */
  saved: boolean;
  /** Human-readable version of the saved value. */
  summary?: ReactNode;
  source?: string;
  /** Optional "where this came from" note shown under the collapsed value. */
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  if (!saved) return <div className={className}>{children}</div>;
  const shown = factFilled(summary) ? summary : <span className="text-muted-foreground">Not set</span>;
  return (
    <div className={className} data-saved-answer={editing ? 'editing' : 'collapsed'}>
      {editing ? (
        <div className="space-y-1.5">
          {children}
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#23864f] underline underline-offset-2"
          >
            <Check className="h-3 w-3" aria-hidden /> Done
          </button>
        </div>
      ) : (
        <div className={`flex items-start justify-between gap-3 rounded-lg border border-dashed border-[#23864f]/30 bg-[#23864f08] ${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'}`}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-[#0b102e]">{label}</span>
              <PrefilledAnswer source={source} />
            </div>
            <div className="mt-0.5 break-words text-sm text-[#0b102e]">{shown}</div>
            {hint ? <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div> : null}
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#23864f] underline underline-offset-2"
            aria-label={`Change ${typeof label === 'string' ? label : 'answer'}`}
          >
            <Pencil className="h-3 w-3" aria-hidden /> Change
          </button>
        </div>
      )}
    </div>
  );
}
