'use client';

import type { ReactNode } from 'react';
import { PA_STYLE } from '@/lib/gap-finder/model';

export const CARD = 'rounded-2xl bg-white shadow-sm ring-1 ring-gray-200/70';
export const SELECT =
  'h-9 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]/40';

export function Eyebrow({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <div id={id} className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">
      {children}
    </div>
  );
}

export function PaPill({ pa }: { pa: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${PA_STYLE[pa] ?? 'bg-gray-50 text-gray-700 ring-gray-200'}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {pa}
    </span>
  );
}

export function Seg<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Eyebrow>{label}</Eyebrow>
      <div role="group" aria-label={label} className="inline-flex flex-wrap gap-0.5 rounded-lg bg-gray-100 p-0.5">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]/40 ${
                on ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Horizontal comparison bar used in the county panel. */
export function CmpRow({ label, value, max, muted, fmtValue }: { label: string; value: number; max: number; muted?: boolean; fmtValue: string }) {
  const pct = Math.min(100, (value / (max || 1)) * 100);
  return (
    <div className="grid grid-cols-[78px_1fr_48px] items-center gap-2 text-[12.5px] text-gray-600">
      <span>{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-gray-100">
        <span className={`block h-full rounded-full transition-[width] duration-500 ${muted ? 'bg-gray-400' : 'bg-[#256abf]'}`} style={{ width: `${pct.toFixed(1)}%` }} />
      </span>
      <span className="text-right font-medium tabular-nums text-gray-900">{fmtValue}</span>
    </div>
  );
}
