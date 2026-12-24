'use client';

import { memo, useCallback, useMemo, useRef, useState } from 'react';
import type { County, GapGeo, GapMeta, ViewId } from '@/lib/gap-finder/model';
import { OFF, RAMP, SEL, VIEWS, f1, fmt } from '@/lib/gap-finder/model';
import { CARD } from './ui';

// ~3,100 county paths: rendered once, only fills change between filter updates.
const PathsLayer = memo(function PathsLayer({ geo, fills }: { geo: GapGeo; fills: string[] }) {
  return (
    <g>
      {geo.counties.map(([id, d], i) => (
        <path
          key={id}
          data-i={i}
          d={d}
          fill={fills[i]}
          stroke="#ffffff"
          strokeWidth={0.25}
          className="cursor-pointer transition-[fill] duration-300 motion-reduce:transition-none"
        />
      ))}
    </g>
  );
});

type Props = {
  geo: GapGeo;
  rows: (County | undefined)[];
  fills: string[];
  selF: string | null;
  view: ViewId;
  meta: GapMeta;
  onSelect: (f: string) => void;
};

export function CountyMap({ geo, rows, fills, selF, view, meta, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ i: number; x: number; y: number; w: number } | null>(null);
  const V = VIEWS[view];

  const selD = useMemo(
    () => (selF ? geo.counties.filter((_, i) => rows[i]?.f === selF).map(([, d]) => d).join('') : ''),
    [geo, rows, selF],
  );

  const indexOf = (t: EventTarget | null) => {
    const v = t instanceof Element ? t.getAttribute('data-i') : null;
    return v == null ? -1 : Number(v);
  };

  const onMove = useCallback((e: React.MouseEvent) => {
    const i = indexOf(e.target);
    const el = box.current;
    if (i < 0 || !rows[i] || !el) { setHover(null); return; }
    const r = el.getBoundingClientRect();
    setHover({ i, x: e.clientX - r.left, y: e.clientY - r.top, w: r.width });
  }, [rows]);

  const onClick = useCallback((e: React.MouseEvent) => {
    const d = rows[indexOf(e.target)];
    if (d) onSelect(d.f);
  }, [rows, onSelect]);

  const hd = hover ? rows[hover.i] : undefined;
  const k = V.score;

  return (
    <div className={`${CARD} relative p-4 sm:p-5`} ref={box}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-gray-900">{V.map}</h2>
        <div aria-hidden className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <span>Lower</span>
          <span className="flex gap-0.5">
            {RAMP.map((c) => <i key={c} className="block h-2.5 w-7 rounded-sm" style={{ background: c }} />)}
          </span>
          <span>Higher (top 20%)</span>
          <i className="ml-2 block h-2.5 w-3.5 rounded-sm" style={{ background: OFF }} />
          <span>Filtered out</span>
        </div>
      </div>

      <svg
        viewBox={geo.viewBox.join(' ')}
        role="img"
        aria-label="U.S. county map colored by opportunity score. Click a county to select it."
        className="block h-auto w-full select-none"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        onClick={onClick}
      >
        <PathsLayer geo={geo} fills={fills} />
        <path d={geo.stateMesh} fill="none" stroke="#ffffff" strokeWidth={1} pointerEvents="none" />
        {hover && <path d={geo.counties[hover.i][1]} fill="none" stroke="#14202b" strokeWidth={1} pointerEvents="none" />}
        {selD && <path d={selD} fill="none" stroke={SEL} strokeWidth={2.2} pointerEvents="none" />}
      </svg>

      {hover && hd && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 max-w-[250px] rounded-lg bg-gray-900 px-3 py-2 text-[12.5px] leading-snug text-white shadow-lg"
          style={{ left: Math.max(4, hover.x + 264 > hover.w ? hover.x - 262 : hover.x + 14), top: hover.y + 14 }}
        >
          <div className="font-semibold">{hd.n}, {hd.s}</div>
          <div>{V.short}: <b>{f1(hd[k])}</b></div>
          {view === 'rx' && <div>Prescribers/100k: {f1(hd.rx)} county · {f1(hd.rxc)} catchment<br />Distress {f1(hd.d)}%</div>}
          {view === 'tx' && <div>Therapists/100k: {f1(hd.tx)} county · {f1(hd.txc)} catchment<br />Distress {f1(hd.d)}%</div>}
          {view === 'ref' && (
            <div>Therapists per prescriber: <b>{f1(hd.tpr)}</b> (U.S. {f1(meta.nat.tpr)})<br />Per 100k: {f1(hd.rxe)} prescribers · {fmt(hd.txe)} therapists</div>
          )}
          <div className="text-white/70">Pop {fmt(hd.p)}</div>
        </div>
      )}
    </div>
  );
}
