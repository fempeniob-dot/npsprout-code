/**
 * CSS-only illustration of the "We're handling it" listings tracker.
 * Fictional practice and fictional statuses; no real metrics.
 */
export function ListingsTrackerMock() {
  const rows: { name: string; state: 'live' | 'working' | 'you'; note: string }[] = [
    { name: 'Psychology Today', state: 'live', note: 'Live · tracked link active' },
    { name: 'Healthgrades', state: 'live', note: 'Live · syndicating to Sharecare' },
    { name: 'TherapyDen', state: 'live', note: 'Live' },
    { name: 'Google Business Profile', state: 'you', note: 'Enter the text code Google sent to your phone' },
    { name: 'WebMD Care & Vitals', state: 'working', note: 'Claim submitted · waiting on WebMD' },
    { name: 'Apple Business Connect', state: 'working', note: 'Being set up' },
  ];
  const style = {
    live: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
    working: 'bg-[#f6f3ee] text-[#181e25]/70 ring-[#181e25]/10',
    you: 'bg-amber-50 text-amber-800 ring-amber-600/15',
  } as const;
  const label = { live: 'Live', working: 'Being set up', you: 'Needs you' } as const;
  return (
    <div className="overflow-hidden rounded-xl border border-[#181e25]/10 bg-white shadow-[0_30px_60px_-30px_rgba(7,68,105,0.35)]">
      <div className="flex items-center justify-between border-b border-[#181e25]/[0.06] bg-[#f6f7f8] px-4 py-2.5">
        <span className="text-[11px] font-semibold tracking-tight text-[#181e25]">Directory Listings</span>
        <span className="rounded-full bg-[#074469] px-2 py-0.5 text-[9px] font-medium text-white">We&rsquo;re handling it</span>
      </div>
      <div className="px-4 pt-4">
        <p className="text-[13px] font-semibold text-[#181e25]">Your listings are being set up.</p>
        <p className="mt-0.5 text-[10px] text-[#181e25]/55">Maya Chen, PMHNP-BC · Massachusetts &amp; Rhode Island</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[{ n: '3 / 12', l: 'Live' }, { n: '8', l: 'Being set up' }, { n: '1', l: 'Needs you' }].map((s) => (
            <div key={s.l} className="rounded-lg border border-[#181e25]/[0.08] px-2.5 py-2">
              <p className="text-[15px] font-semibold tabular-nums tracking-tight text-[#181e25]">{s.n}</p>
              <p className="text-[9px] text-[#181e25]/55">{s.l}</p>
            </div>
          ))}
        </div>
      </div>
      <ul className="mt-4 divide-y divide-[#181e25]/[0.06] border-t border-[#181e25]/[0.06]">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between gap-3 px-4 py-2">
            <div className="min-w-0">
              <p className="truncate text-[10px] font-medium text-[#181e25]">{r.name}</p>
              <p className="truncate text-[9px] text-[#181e25]/50">{r.note}</p>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium ring-1 ${style[r.state]}`}>{label[r.state]}</span>
          </li>
        ))}
      </ul>
      <div className="border-t border-[#181e25]/[0.06] bg-[#fcfcfc] px-4 py-2 text-[9px] text-[#181e25]/50">Every account created in your name · directory fees paid to the directories, never marked up</div>
    </div>
  );
}
