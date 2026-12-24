'use client';

// Shared building blocks for the Advanced tier previews (Go Live, Content
// Studio, Smart Rotation). Everything here is UI-only: sample data lives in
// localStorage, nothing is written to the account or sent anywhere.

import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { Crown, FlaskConical, RotateCcw, Lock, Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ADVANCED_FEATURES } from '@/lib/advanced/tier';
import { ALL_PREVIEW_KEYS, STORE_KEYS, emitPreviewChange } from '@/lib/advanced/store';
import { SAMPLE_PRACTICE, type PracticeFacts } from '@/lib/advanced/mock-data';
import { loadJson, saveJson } from '@/lib/advanced/store';

export type Tone = 'purple' | 'blue' | 'green' | 'amber' | 'red' | 'gray';

const TONE: Record<Tone, string> = {
  purple: 'bg-[#e3f4ea] text-[#1c6d41]',
  blue: 'bg-sky-50 text-sky-800',
  green: 'bg-emerald-50 text-emerald-800',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-700',
  gray: 'bg-slate-100 text-slate-700',
};

export function Chip({ tone = 'gray', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-semibold', TONE[tone], className)}>
      {children}
    </span>
  );
}

export function AdvancedTag({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-lg bg-[#14362a] px-2 py-0.5 text-xs font-semibold text-white', className)}>
      <Crown className="h-3 w-3" aria-hidden="true" />
      Feature preview
    </span>
  );
}

export function requestAdvanced() {
  toast.info('Not released yet', {
    description: 'This is a sample preview, not a separate paid tier. No request was sent and your plan is unchanged.',
  });
}

// ---------------------------------------------------------------------------
// "View as" — lets you see the page the way an Advanced vs a Pro member would.
// ---------------------------------------------------------------------------

export type ViewAs = 'advanced' | 'pro';

export function useViewAs(): [ViewAs, (v: ViewAs) => void] {
  const [viewAs, setViewAsState] = useState<ViewAs>('advanced');
  useEffect(() => {
    const v = loadJson<ViewAs>(STORE_KEYS.viewAs);
    if (v === 'pro' || v === 'advanced') setViewAsState(v);
  }, []);
  const setViewAs = useCallback((v: ViewAs) => {
    setViewAsState(v);
    saveJson(STORE_KEYS.viewAs, v);
  }, []);
  return [viewAs, setViewAs];
}

// Sample Practice Info shared across the three previews.
export function loadFacts(): PracticeFacts {
  return { ...SAMPLE_PRACTICE, ...(loadJson<Partial<PracticeFacts>>(STORE_KEYS.facts) ?? {}) };
}

export function saveFacts(f: PracticeFacts) {
  saveJson(STORE_KEYS.facts, f);
  emitPreviewChange();
}

export function resetAllPreviews() {
  try {
    for (const k of ALL_PREVIEW_KEYS) localStorage.removeItem(k);
  } catch {}
  emitPreviewChange();
}

export function PreviewBanner({
  viewAs,
  onViewAs,
  onReset,
  note,
}: {
  viewAs: ViewAs;
  onViewAs: (v: ViewAs) => void;
  onReset: () => void;
  note?: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-[#14362a] px-4 py-3 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-start gap-2.5">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-[#a7dfc1]" aria-hidden="true" />
        <p className="text-sm leading-snug">
          <span className="font-semibold">Preview with sample data.</span>{' '}
          <span className="text-white/80">{note ?? 'Nothing is saved to your account or sent anywhere yet.'}</span>
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg bg-white/10 p-0.5" role="group" aria-label="View this page as">
          {(['advanced', 'pro'] as ViewAs[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onViewAs(v)}
              aria-pressed={viewAs === v}
              className={cn(
                'min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors',
                viewAs === v ? 'bg-white text-[#14362a]' : 'text-white/80 hover:text-white',
              )}
            >
              {v === 'advanced' ? 'Explore sample' : 'Release status'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset sample
        </button>
      </div>
    </div>
  );
}

// What a Pro (or lower) member sees: a faded, non-interactive glimpse of the
// real screen with an opaque upgrade card on top.
export function LockedPreview({
  featureKey,
  children,
}: {
  featureKey: (typeof ADVANCED_FEATURES)[number]['key'];
  children: ReactNode;
}) {
  const feature = ADVANCED_FEATURES.find((f) => f.key === featureKey)!;
  const [showKeeps, setShowKeeps] = useState(false);
  return (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none max-h-[560px] select-none overflow-hidden opacity-40 blur-[1.5px]">
        {children}
      </div>
      <div className="absolute inset-0 flex items-start justify-center bg-gradient-to-b from-transparent via-[rgba(255,255,255,0.7)] to-white px-4 pt-10 sm:pt-16">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl ring-1 ring-black/5">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e3f4ea]">
              <Lock className="h-4 w-4 text-[#23864f]" aria-hidden="true" />
            </span>
            <AdvancedTag />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#181e25]">{feature.title} is not released yet</h2>
          <p className="mt-1 text-sm text-[#181e25]/70">{feature.line}</p>
          <ul className="mt-4 space-y-2">
            {ADVANCED_FEATURES.map((f) => (
              <li key={f.key} className="flex items-start gap-2 text-sm text-[#181e25]">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23864f]" aria-hidden="true" />
                <span>
                  <span className="font-semibold">{f.title}.</span> {f.line}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-[#181e25]/60">
            Free and Pro are the only public plans. These sample tools are previews, not an additional subscription or a promise of current availability.
          </p>
          <button
            type="button"
            onClick={requestAdvanced}
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white hover:bg-[#1c6d41]"
          >
            <Crown className="h-4 w-4" aria-hidden="true" />
            About availability
          </button>
          <button
            type="button"
            onClick={() => setShowKeeps((s) => !s)}
            aria-expanded={showKeeps}
            className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-1 text-xs font-semibold text-[#23864f] hover:text-[#1c6d41]"
          >
            About your saved work
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showKeeps && 'rotate-180')} aria-hidden="true" />
          </button>
          {showKeeps && (
            <ul className="space-y-1.5 rounded-xl bg-slate-50 p-3">
              {['Sample changes are stored only in this browser, not your account.', 'Reset sample clears the preview data. Your real account and subscription stay unchanged.'].map((k) => (
                <li key={k} className="text-xs text-[#181e25]/75">
                  {k}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function SectionCard({
  title,
  eyebrow,
  action,
  children,
  className,
  id,
  coach,
}: {
  title?: ReactNode;
  eyebrow?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  coach?: string;
}) {
  return (
    <section id={id} data-coach={coach} className={cn('rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5 sm:p-5', className)}>
      {(title || action || eyebrow) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {eyebrow && <p className="text-xs font-semibold uppercase tracking-wide text-[#23864f]">{eyebrow}</p>}
            {title && <h2 className="text-base font-bold text-[#181e25]">{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: ReactNode; coach?: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn('flex w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 sm:w-auto', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          data-coach={o.coach}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors',
            value === o.value ? 'bg-white text-[#181e25] shadow-sm' : 'text-[#181e25]/60 hover:text-[#181e25]',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Small helper so demo-only controls look clearly different from real ones.
export function DemoControls({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-dashed border-[#23864f]/40 bg-[#e3f4ea]/50 p-3 sm:p-4', className)}>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#1c6d41]">
        <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
        Preview controls · simulate what happens later
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function DemoButton({ onClick, children, disabled }: { onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-medium text-[#14362a] shadow-sm ring-1 ring-[#23864f]/20 hover:bg-[#e3f4ea] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}
