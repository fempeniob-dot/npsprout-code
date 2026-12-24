'use client';

import { RotateCcw, Search } from 'lucide-react';
import type { Filters, PracticeAuthority, ViewId } from '@/lib/gap-finder/model';
import { STATE_NAMES } from '@/lib/gap-finder/model';
import { CARD, SELECT, Seg } from './ui';

const LBL = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500';

export function GapFilters({ filters, states, qInput, onQInput, onChange, onReset, dirty }: {
  filters: Filters;
  states: string[];
  qInput: string;
  onQInput: (v: string) => void;
  onChange: (patch: Partial<Filters>) => void;
  onReset: () => void;
  dirty: boolean;
}) {
  return (
    <div role="group" aria-label="Filters" className={`${CARD} flex flex-wrap items-end gap-x-6 gap-y-4 p-4 sm:p-5`}>
      <Seg<ViewId>
        label="Looking to place"
        value={filters.view}
        onChange={(v) => onChange({ view: v })}
        options={[
          { value: 'rx', label: 'PMHNP / prescriber' },
          { value: 'tx', label: 'LCSW / therapist' },
          { value: 'ref', label: 'PMHNP referral pool' },
        ]}
      />
      <Seg<'all' | PracticeAuthority>
        label="PMHNP practice authority"
        value={filters.pa}
        onChange={(v) => onChange({ pa: v })}
        options={[
          { value: 'all', label: 'All states' },
          { value: 'Independent', label: 'Independent' },
          { value: 'Partial', label: 'Partial' },
          { value: 'Physician required', label: 'Physician required' },
        ]}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="gf-st" className={LBL}>State</label>
        <select id="gf-st" className={SELECT} value={filters.st} onChange={(e) => onChange({ st: e.target.value })}>
          <option value="">All states</option>
          {states.map((s) => <option key={s} value={s}>{STATE_NAMES[s] ?? s}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="gf-pop" className={LBL}>County population</label>
        <select id="gf-pop" className={SELECT} value={filters.minpop} onChange={(e) => onChange({ minpop: Number(e.target.value) })}>
          <option value={0}>Any size</option>
          <option value={25000}>25,000+</option>
          <option value={50000}>50,000+</option>
          <option value={100000}>100,000+</option>
          <option value={250000}>250,000+</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="gf-rur" className={LBL}>Setting</label>
        <select id="gf-rur" className={SELECT} value={filters.rur} onChange={(e) => onChange({ rur: e.target.value as Filters['rur'] })}>
          <option value="">Metro &amp; rural</option>
          <option value="metro">Metro only</option>
          <option value="non">Non-metro only</option>
        </select>
      </div>
      <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
        <label htmlFor="gf-q" className={LBL}>Find county or town</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
          <input
            id="gf-q"
            type="search"
            value={qInput}
            onChange={(e) => onQInput(e.target.value)}
            placeholder="e.g. Pasco, Ogden"
            className={`${SELECT} w-full pl-8`}
          />
        </div>
      </div>
      {dirty && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          Reset
        </button>
      )}
    </div>
  );
}
