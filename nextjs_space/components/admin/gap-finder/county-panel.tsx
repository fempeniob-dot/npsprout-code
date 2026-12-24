'use client';

import { Radio, ExternalLink } from 'lucide-react';
import type { County, GapMeta, ViewId } from '@/lib/gap-finder/model';
import { VIEWS, f1, fmt, money, quadrant, townsOf } from '@/lib/gap-finder/model';
import { CARD, CmpRow, Eyebrow, PaPill } from './ui';

const TONE = {
  good: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  mid: 'bg-amber-50 text-amber-700 ring-amber-200',
  low: 'bg-rose-50 text-rose-700 ring-rose-200',
} as const;

function KV({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-[13.5px]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-gray-600">{k}</dt>
          <dd className="text-right font-medium tabular-nums text-gray-900">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const Us = ({ children }: { children: React.ReactNode }) => <span className="font-normal text-gray-400"> (U.S. {children})</span>;

export function CountyPanel({ d, view, meta, onOpenLive }: {
  d: County | null;
  view: ViewId;
  meta: GapMeta;
  onOpenLive: () => void;
}) {
  if (!d) {
    return (
      <aside className={`${CARD} p-6 text-center text-sm text-gray-500`} aria-live="polite">
        No county matches these filters. Try a smaller population minimum or another practice-authority filter.
      </aside>
    );
  }

  const N = meta.nat;
  const pa = meta.pa[d.s] ?? ['', ''];
  const town = townsOf(d)[0] ?? d.n;
  const rx = view === 'rx';
  const ref = view === 'ref';
  const k = VIEWS[view].score;
  const raw = `https://npiregistry.cms.hhs.gov/api/?version=2.1&taxonomy_description=${encodeURIComponent(rx ? 'Psych/Mental Health' : 'Clinical')}&state=${d.s}&city=${encodeURIComponent(town)}&limit=200`;

  let body: React.ReactNode;
  if (ref) {
    const q = quadrant(d, N);
    const mx = Math.max(d.tpr, N.tpr) * 1.1 || 1;
    body = (
      <>
        <div className="flex items-baseline gap-3">
          <span className="font-serif text-5xl font-semibold leading-none text-gray-900">{f1(d.orf)}</span>
          <span className="text-[13px] leading-snug text-gray-500">referral opportunity score<br />of 100</span>
        </div>
        <div>
          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${TONE[q.tone]}`}>{q.label}</span>
          <p className="mt-1.5 text-[12.5px] text-gray-600">Compared with U.S. rates, using the county blended with its ~30-mile catchment.</p>
        </div>
        <div className="space-y-2">
          <Eyebrow>Therapists per prescriber</Eyebrow>
          <CmpRow label="This area" value={d.tpr} max={mx} fmtValue={f1(d.tpr)} />
          <CmpRow label="U.S." value={N.tpr} max={mx} muted fmtValue={f1(N.tpr)} />
        </div>
        <KV rows={[
          ['Prescribers per 100k', <>{f1(d.rxe)}<Us>{f1(N.rx)}</Us></>],
          ['Therapists per 100k', <>{fmt(d.txe)}<Us>{fmt(N.tx)}</Us></>],
          ['PMHNPs · psychiatrists in county', `${fmt(d.np)} · ${fmt(d.md)}`],
          ['LCSWs in county', fmt(d.sw)],
          ['Psychologists · counselors/MFTs', `${fmt(d.phd)} · ${fmt(d.co)}`],
          ['Frequent mental distress', `${f1(d.d)}%`],
          ['Population · catchment', `${fmt(d.p)} · ${fmt(d.cp)}`],
          ['Uninsured (under 65)', d.u == null ? '–' : `${f1(d.u)}%`],
          ['Median household income', money(d.inc)],
        ]} />
        <p className="text-[12.5px] text-gray-600">Tip: therapists employed by prisons, state hospitals or schools count here but may not refer out. Call a few local group practices to confirm who they send medication patients to today.</p>
      </>
    );
  } else {
    const a = rx ? d.rx : d.tx;
    const c = rx ? d.rxc : d.txc;
    const us = rx ? N.rx : N.tx;
    const mx = Math.max(a, c, us) * 1.1 || 1;
    body = (
      <>
        <div className="flex items-baseline gap-3">
          <span className="font-serif text-5xl font-semibold leading-none text-gray-900">{f1(d[k])}</span>
          <span className="text-[13px] leading-snug text-gray-500">{rx ? 'office' : 'LCSW'} opportunity score<br />of 100 · {rx ? 'prescriber' : 'therapist'} gap percentile {fmt(rx ? d.gr : d.gt)}</span>
        </div>
        <div className="space-y-2">
          <Eyebrow>{rx ? 'Prescribers' : 'Therapists'} per 100k residents</Eyebrow>
          <CmpRow label="In county" value={a} max={mx} fmtValue={f1(a)} />
          <CmpRow label="Catchment" value={c} max={mx} fmtValue={f1(c)} />
          <CmpRow label="U.S." value={us} max={mx} muted fmtValue={f1(us)} />
        </div>
        <KV rows={[
          ...(rx
            ? ([['PMHNPs in county', fmt(d.np)], ['Psychiatrists in county', fmt(d.md)]] as [string, React.ReactNode][])
            : ([['LCSWs in county', fmt(d.sw)], ['Psychologists', fmt(d.phd)], ['Counselors / MFTs', fmt(d.co)]] as [string, React.ReactNode][])),
          [`Distressed adults per ${rx ? 'prescriber' : 'therapist'}`, <>{fmt(rx ? d.dpr : d.dpt)}<Us>{fmt(rx ? N.dpr : N.dpt)}</Us></>],
          ['Frequent mental distress', `${f1(d.d)}%`],
          ['Depression diagnosis', d.dep == null ? '–' : `${f1(d.dep)}%`],
          ['Population · catchment', `${fmt(d.p)} · ${fmt(d.cp)}`],
          ['Uninsured (under 65)', d.u == null ? '–' : `${f1(d.u)}%`],
          ['Median household income', money(d.inc)],
        ]} />
        {d.nf && <div className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">Need data: {d.nf}</div>}
      </>
    );
  }

  return (
    <aside className={`${CARD} flex flex-col gap-4 p-5`} aria-live="polite">
      <div>
        <Eyebrow>Selected county</Eyebrow>
        <h3 className="mt-1.5 font-serif text-[21px] font-semibold leading-tight text-gray-900">{d.n}, {d.s}</h3>
        <p className="mt-0.5 text-[13px] text-gray-600">{d.t ? `${d.t} · ` : ''}{d.r}</p>
      </div>
      <div>
        <PaPill pa={d.pa} />
        {pa[1] && <p className="mt-1.5 text-[12.5px] text-gray-600">{pa[1]}</p>}
      </div>
      {body}
      <div className="space-y-2 border-t border-gray-100 pt-4">
        <button
          type="button"
          onClick={onOpenLive}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#23864f] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1c6d41] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f]/40 focus-visible:ring-offset-2"
        >
          <Radio className="h-4 w-4" aria-hidden />
          Live NPI feed for {town}
        </button>
        <p className="text-center text-xs text-gray-500">
          Counts above are from {meta.vintage}.{' '}
          <a href={raw} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-[#1c6d41] underline-offset-2 hover:underline">
            Raw registry data <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </p>
      </div>
    </aside>
  );
}
