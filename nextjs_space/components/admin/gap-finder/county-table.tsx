'use client';

import type { County, ScoreKey, SortKey, ViewId } from '@/lib/gap-finder/model';
import { RAMP, VIEWS, f1, fmt, money, quintile, valueOf } from '@/lib/gap-finder/model';
import { CARD, PaPill } from './ui';

const COLS: { k: SortKey; l: string; left?: boolean; txt?: boolean }[] = [
  { k: 'n', l: 'County', left: true, txt: true },
  { k: 'pa', l: 'Practice authority', left: true, txt: true },
  { k: 'SCORE', l: 'Score' },
  { k: 'p', l: 'Population' },
  { k: 'R1', l: '' },
  { k: 'R2', l: '' },
  { k: 'd', l: 'Distress %' },
  { k: 'G', l: '' },
  { k: 'u', l: 'Uninsured %' },
  { k: 'inc', l: 'Median income' },
];

export type SortState = { key: SortKey | null; dir: 1 | -1 };

export function sortRows(rows: County[], sort: SortState, view: ViewId): County[] {
  const k = sort.key ?? 'SCORE';
  return [...rows].sort((a, b) => {
    const x = valueOf(a, k, view);
    const y = valueOf(b, k, view);
    if (x == null) return 1;
    if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(String(y)) : x - (y as number)) * sort.dir;
  });
}

export function CountyTable({ rows, view, breaks, selF, onSelect, sort, onSort, shown, onMore }: {
  rows: County[];
  view: ViewId;
  breaks: Record<ScoreKey, number[]>;
  selF: string | null;
  onSelect: (f: string) => void;
  sort: SortState;
  onSort: (s: SortState) => void;
  shown: number;
  onMore: () => void;
}) {
  const V = VIEWS[view];
  const sk = V.score;
  const active = sort.key ?? 'SCORE';
  const label = (c: (typeof COLS)[number]) => (c.k === 'R1' ? V.cols[0] : c.k === 'R2' ? V.cols[1] : c.k === 'G' ? V.cols[2] : c.l);
  const go = (c: (typeof COLS)[number]) =>
    onSort(active === c.k ? { key: c.k, dir: (sort.dir * -1) as 1 | -1 } : { key: c.k, dir: c.txt ? 1 : -1 });

  return (
    <section className={`${CARD} overflow-hidden`} aria-label={V.table}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gray-100 px-5 py-4">
        <h2 className="text-base font-semibold text-gray-900">{V.table}</h2>
        <span className="text-sm text-gray-500">
          {rows.length.toLocaleString('en-US')} counties match · showing {Math.min(shown, rows.length).toLocaleString('en-US')}
        </span>
      </div>
      <div className="max-h-[620px] overflow-auto">
        <table className="w-full min-w-[940px] border-collapse text-[13.5px] tabular-nums">
          <thead className="sticky top-0 z-[1] bg-white shadow-[0_1px_0_#f3f4f6]">
            <tr>
              {COLS.map((c) => {
                const on = active === c.k;
                return (
                  <th
                    key={c.k}
                    scope="col"
                    aria-sort={on ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}
                    className={`px-3 py-2.5 align-bottom text-[11px] font-semibold uppercase tracking-wide text-gray-500 ${c.left ? 'text-left' : 'text-right'}`}
                  >
                    <button
                      type="button"
                      onClick={() => go(c)}
                      className={`inline-flex items-center gap-1 uppercase hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]/40 ${on ? 'text-[#1c6d41]' : ''}`}
                    >
                      {label(c)}
                      {on && <span aria-hidden>{sort.dir > 0 ? '▴' : '▾'}</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map((d) => {
              const on = d.f === selF;
              return (
                <tr
                  key={d.f}
                  tabIndex={0}
                  aria-selected={on}
                  onClick={() => onSelect(d.f)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(d.f); } }}
                  className={`cursor-pointer border-t border-gray-100 transition-colors focus:outline-none focus-visible:bg-violet-50 ${
                    on ? 'bg-violet-50/80 shadow-[inset_3px_0_0_#d9480f]' : 'hover:bg-gray-50'
                  }`}
                >
                  <td className="px-3 py-2.5 text-left align-top">
                    <div className="min-w-[190px] font-semibold text-gray-900">{d.n}, {d.s}</div>
                    <div className="max-w-[260px] truncate text-xs text-gray-500" title={d.t}>{d.t}</div>
                  </td>
                  <td className="px-3 py-2.5 text-left align-top"><PaPill pa={d.pa} /></td>
                  <td className="px-3 py-2.5 text-right align-top">
                    <span className="inline-flex items-center justify-end gap-2 font-semibold text-gray-900">
                      <i aria-hidden className="block h-2.5 w-2.5 rounded-sm" style={{ background: RAMP[quintile(d[sk], breaks[sk])] }} />
                      {f1(d[sk])}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right align-top">{fmt(d.p)}</td>
                  <td className="px-3 py-2.5 text-right align-top">{f1(valueOf(d, 'R1', view) as number)}</td>
                  <td className="px-3 py-2.5 text-right align-top">{view === 'ref' ? fmt(d.txe) : f1(valueOf(d, 'R2', view) as number)}</td>
                  <td className="px-3 py-2.5 text-right align-top">{f1(d.d)}</td>
                  <td className="px-3 py-2.5 text-right align-top">{view === 'ref' ? f1(d.tpr) : fmt(valueOf(d, 'G', view) as number)}</td>
                  <td className="px-3 py-2.5 text-right align-top">{f1(d.u)}</td>
                  <td className="px-3 py-2.5 text-right align-top">{money(d.inc)}</td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={10} className="px-6 py-10 text-center text-sm text-gray-500">
                  No counties match. Try a smaller population minimum or a different practice-authority filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {shown < rows.length && (
        <div className="flex justify-center border-t border-gray-100 p-3">
          <button
            type="button"
            onClick={onMore}
            className="min-h-[40px] rounded-lg px-4 text-sm font-medium text-[#1c6d41] ring-1 ring-inset ring-gray-200 transition-colors hover:bg-violet-50"
          >
            Show 50 more
          </button>
        </div>
      )}
    </section>
  );
}
