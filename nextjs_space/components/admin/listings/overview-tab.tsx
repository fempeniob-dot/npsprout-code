'use client';

import { useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, Tooltip as ChartTooltip, XAxis } from 'recharts';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, Inbox, Minus, PauseCircle, Sparkles, UserCircle2, Users } from 'lucide-react';
import { type Data, type PublisherStat, describeEvent, fmtDateTime, patchListings, STATUS_STYLE, statusLabel } from './shared';

function Delta({ now, prev }: { now: number; prev: number }) {
  if (now === prev) return <span className="inline-flex items-center gap-0.5 text-xs text-[#181e25]/50"><Minus className="h-3 w-3" /> same as last month</span>;
  const up = now > prev;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${up ? 'text-emerald-700' : 'text-red-700'}`}>
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {up ? '+' : ''}{now - prev} vs last month ({prev})
    </span>
  );
}

function Kpi({ label, value, hint, icon: Icon, tone = 'default', onClick }: { label: string; value: string | number; hint?: React.ReactNode; icon: React.ComponentType<{ className?: string }>; tone?: 'default' | 'alert' | 'good' | 'hero'; onClick?: () => void }) {
  const toneCls = tone === 'hero' ? 'bg-[#23864f] text-white border-transparent' : tone === 'alert' ? 'border-red-200 bg-red-50/60' : tone === 'good' ? 'border-emerald-200 bg-emerald-50/50' : 'border-[#181e25]/10 bg-white';
  const sub = tone === 'hero' ? 'text-white/75' : 'text-[#181e25]/60';
  const Comp: any = onClick ? 'button' : 'div';
  return (
    <Comp type={onClick ? 'button' : undefined} onClick={onClick} className={`rounded-xl border p-4 text-left shadow-sm transition ${toneCls} ${onClick ? 'hover:-translate-y-0.5 hover:shadow-md' : ''}`}>
      <div className={`flex items-center gap-2 text-xs ${sub}`}><Icon className={`h-3.5 w-3.5 ${tone === 'hero' ? 'text-white' : tone === 'alert' ? 'text-red-600' : tone === 'good' ? 'text-emerald-600' : 'text-[#23864f]'}`} />{label}</div>
      <div className={`mt-1 text-3xl font-semibold tracking-tight ${tone === 'hero' ? 'text-white' : 'text-[#181e25]'}`}>{value}</div>
      {hint ? <div className={`mt-1 text-xs ${sub}`}>{hint}</div> : null}
    </Comp>
  );
}

export function OverviewTab({ data, onGoQueue, onGoChecklist, onSaved }: { data: Data; onGoQueue: (preset?: { status?: string; assignee?: string; publisher?: string; overdue?: boolean }) => void; onGoChecklist: () => void; onSaved: () => void }) {
  const s = data.stats;
  const funnel = [
    { key: 'assist_requested', count: s.queued },
    { key: 'assist_in_progress', count: s.inProgress },
    { key: 'needs_np_action', count: s.needsNp },
    { key: 'submitted', count: s.submitted },
    { key: 'live', count: s.liveAssisted },
  ];
  const funnelMax = Math.max(1, ...funnel.map((f) => f.count));
  const activePubs = data.publisherStats
    .filter((p) => p.queued + p.inProgress + p.needsNp + p.submitted + p.live + p.overdue > 0)
    .sort((a, b) => (b.overdue - a.overdue) || (b.queued + b.inProgress + b.needsNp + b.submitted) - (a.queued + a.inProgress + a.needsNp + a.submitted) || b.live - a.live);
  const totalWeeks = data.series.reduce((n, w) => n + w.live, 0);

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi tone="hero" label="Median time to live" value={s.medianDaysToLive == null ? '—' : `${s.medianDaysToLive}d`} hint={s.medianDaysToLive == null ? 'No assisted listings went live in the last 30 days yet' : `Assisted requests, last 30 days · SLA ${data.sla}d`} icon={Clock} />
        <Kpi label="Open requests" value={s.open} hint={`${s.unassigned} unassigned · oldest ${s.oldestOpenDays == null ? '—' : `${Math.floor(s.oldestOpenDays)}d`}`} icon={Inbox} onClick={() => onGoQueue()} />
        <Kpi tone={s.overdue ? 'alert' : 'default'} label="Past SLA" value={s.overdue} hint={s.overdue ? 'Work these first — oldest at the top of the queue' : `Nothing older than ${data.sla} days`} icon={AlertTriangle} onClick={() => onGoQueue({ overdue: true })} />
        <Kpi label="Waiting on NP" value={s.needsNp} hint="Blocked until the practice replies" icon={UserCircle2} onClick={() => onGoQueue({ status: 'needs_np_action' })} />
        <Kpi tone="good" label="Live this month" value={s.liveThisMonth} hint={<Delta now={s.liveThisMonth} prev={s.liveLastMonth} />} icon={CheckCircle2} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        {/* Funnel */}
        <section className="rounded-xl border border-[#181e25]/10 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#181e25]">Request funnel</h2>
              <p className="mt-0.5 text-xs text-[#181e25]/55">Where every assisted request sits right now. Click a stage to open it in the queue.</p>
            </div>
            <span className="rounded-full bg-[#f6f3ee] px-2.5 py-0.5 text-xs text-[#181e25]/70">{s.npsServed} practices</span>
          </div>
          <div className="mt-4 space-y-2.5">
            {funnel.map((f) => (
              <button key={f.key} type="button" onClick={() => onGoQueue({ status: f.key })} className="group flex w-full items-center gap-3 text-left">
                <span className="w-28 shrink-0 text-xs font-medium text-[#181e25]/70">{statusLabel(f.key)}</span>
                <span className="relative h-8 flex-1 overflow-hidden rounded-md bg-[#f6f3ee]">
                  <span className={`absolute inset-y-0 left-0 rounded-md transition-all group-hover:opacity-90 ${STATUS_STYLE[f.key]}`} style={{ width: `${Math.max(f.count ? 6 : 0, (f.count / funnelMax) * 100)}%` }} />
                </span>
                <span className="w-8 text-right text-sm font-semibold tabular-nums text-[#181e25]">{f.count}</span>
              </button>
            ))}
          </div>
          <div className="mt-5 border-t border-[#181e25]/10 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Live per week · last 12 weeks</h3>
              <span className="text-xs text-[#181e25]/55">{totalWeeks} assisted listings live</span>
            </div>
            <div className="mt-2 h-24">
              {totalWeeks === 0 ? (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#181e25]/15 text-xs text-[#181e25]/50">The trend line appears after the first assisted listing goes live.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                    <defs>
                      <linearGradient id="liveFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#23864f" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#23864f" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="weekStart" hide />
                    <ChartTooltip cursor={{ stroke: '#23864f', strokeOpacity: 0.3 }} contentStyle={{ borderRadius: 8, border: '1px solid rgba(24,30,37,0.1)', fontSize: 12 }} formatter={(v: any) => [`${v} live`, '']} labelFormatter={(l: any) => `Week of ${l}`} />
                    <Area type="monotone" dataKey="live" stroke="#23864f" strokeWidth={2} fill="url(#liveFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </section>

        {/* Blockers + reps */}
        <div className="space-y-4">
          <section className="rounded-xl border border-[#181e25]/10 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#181e25]">Setup blockers</h2>
                <p className="mt-0.5 text-xs text-[#181e25]/55">Unfinished setup that is holding real requests.</p>
              </div>
              <button type="button" onClick={onGoChecklist} className="text-xs font-medium text-[#23864f] hover:underline">Open checklist</button>
            </div>
            {data.blockers.length === 0 ? (
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Every setup item is done. Nothing is blocking the team lane.</div>
            ) : (
              <ul className="mt-3 divide-y divide-[#181e25]/10">
                {data.blockers.slice(0, 5).map((b) => (
                  <li key={b.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#181e25]">{b.title}</div>
                      <div className="mt-0.5 text-xs text-[#181e25]/55">{b.affectedRequests > 0 ? `Holding ${b.affectedRequests} open request${b.affectedRequests === 1 ? '' : 's'} · ${b.affectedPublishers.length > 4 ? `${b.affectedPublishers.slice(0, 4).join(', ')} +${b.affectedPublishers.length - 4} more` : b.affectedPublishers.join(', ')}` : `Not blocking anything yet · ${b.publishers.length > 3 ? 'all assisted directories' : b.publishers.join(', ')}`}</div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${b.affectedRequests > 0 ? 'bg-red-100 text-red-800' : 'bg-[#f6f3ee] text-[#181e25]/60'}`}>{b.affectedRequests > 0 ? 'Blocking' : 'Pending'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-[#181e25]/10 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2"><Users className="h-4 w-4 text-[#23864f]" /><h2 className="text-sm font-semibold text-[#181e25]">Rep workload</h2></div>
            {data.repStats.length === 0 ? (
              <p className="mt-2 text-xs text-[#181e25]/55">No open requests and no reps configured yet. Add reps in Settings.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.repStats.map((r) => (
                  <li key={r.name}>
                    <button type="button" onClick={() => onGoQueue({ assignee: r.name })} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-[#f6f3ee]">
                      <span className={`text-sm ${r.name === 'Unassigned' ? 'italic text-[#181e25]/60' : 'font-medium text-[#181e25]'}`}>{r.name}</span>
                      <span className="flex items-center gap-2 text-xs tabular-nums">
                        {r.overdue > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 font-medium text-red-800">{r.overdue} overdue</span>}
                        {r.needsNp > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">{r.needsNp} on NP</span>}
                        <span className="w-14 text-right text-[#181e25]/70">{r.open} open</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <PublisherTable rows={activePubs} paused={data.paused} onGoQueue={onGoQueue} onSaved={onSaved} />
        <section className="rounded-xl border border-[#181e25]/10 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-[#23864f]" /><h2 className="text-sm font-semibold text-[#181e25]">Recent activity</h2></div>
          {data.events.length === 0 ? (
            <p className="mt-2 text-xs text-[#181e25]/55">Activity appears here as reps and practices act on requests.</p>
          ) : (
            <ol className="mt-3 max-h-[420px] space-y-3 overflow-y-auto pr-1">
              {data.events.slice(0, 25).map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${e.actorType === 'np' ? 'bg-amber-400' : e.kind === 'status' && e.toStatus === 'live' ? 'bg-emerald-500' : 'bg-[#23864f]'}`} />
                  <div className="min-w-0">
                    <div className="text-[#181e25]"><span className="font-medium">{e.actorType === 'np' ? e.npName : e.actor}</span> {describeEvent(e)} <span className="text-[#181e25]/55">· {e.publisherName}{e.actorType !== 'np' ? ` for ${e.npName}` : ''}</span></div>
                    {e.note && e.kind !== 'assigned' && <div className="mt-0.5 line-clamp-2 text-xs text-[#181e25]/60">“{e.note}”</div>}
                    <div className="mt-0.5 text-[11px] text-[#181e25]/45">{fmtDateTime(e.createdAt)}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function PublisherTable({ rows, paused, onGoQueue, onSaved }: { rows: PublisherStat[]; paused: string[]; onGoQueue: (p: { publisher?: string }) => void; onSaved: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, 8);
  const toggle = async (slug: string) => {
    const next = paused.includes(slug) ? paused.filter((s) => s !== slug) : [...paused, slug];
    setBusy(slug);
    try {
      await patchListings({ kind: 'paused', paused: next });
      toast.success(next.includes(slug) ? 'Directory paused for members' : 'Directory re-enabled');
      onSaved();
    } catch (e: any) { console.error('[admin/listings] pause toggle failed', e); toast.error(e?.message || 'Could not update'); } finally { setBusy(null); }
  };
  return (
    <section className="rounded-xl border border-[#181e25]/10 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-[#181e25]">Directory throughput</h2>
          <p className="mt-0.5 text-xs text-[#181e25]/55">Where requests pile up, per directory. Pause a directory to hide it from members while you fix a blocker.</p>
        </div>
        {rows.length > 8 && <button type="button" onClick={() => setShowAll((v) => !v)} className="shrink-0 text-xs font-medium text-[#23864f] hover:underline">{showAll ? 'Show top 8' : `Show all ${rows.length}`}</button>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-[#181e25]/10 bg-[#fcfcfc] text-left text-[11px] uppercase tracking-wide text-[#181e25]/55">
              <th className="px-5 py-2 font-medium">Directory</th>
              <th className="px-2 py-2 text-right font-medium">Queued</th>
              <th className="px-2 py-2 text-right font-medium">Working</th>
              <th className="px-2 py-2 text-right font-medium">On NP</th>
              <th className="px-2 py-2 text-right font-medium">Submitted</th>
              <th className="px-2 py-2 text-right font-medium">Live</th>
              <th className="px-2 py-2 text-right font-medium">Median</th>
              <th className="px-5 py-2 text-right font-medium">Active</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.slug} className={`border-b border-[#181e25]/5 last:border-0 ${p.paused ? 'opacity-60' : ''}`}>
                <td className="px-5 py-2.5">
                  <button type="button" onClick={() => onGoQueue({ publisher: p.slug })} className="text-left font-medium text-[#181e25] hover:text-[#23864f]">{p.name}</button>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#181e25]/50">
                    <span className="uppercase">{p.tier}</span>
                    {p.overdue > 0 && <span className="rounded-full bg-red-100 px-1.5 text-red-800">{p.overdue} overdue</span>}
                    {p.paused && <span className="inline-flex items-center gap-0.5"><PauseCircle className="h-3 w-3" /> paused</span>}
                  </div>
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">{p.queued || <span className="text-[#181e25]/30">0</span>}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{p.inProgress || <span className="text-[#181e25]/30">0</span>}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{p.needsNp || <span className="text-[#181e25]/30">0</span>}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{p.submitted}</td>
                <td className="px-2 py-2.5 text-right tabular-nums font-medium text-emerald-700">{p.live}</td>
                <td className="px-2 py-2.5 text-right tabular-nums text-[#181e25]/70">{p.medianDaysToLive == null ? '—' : `${p.medianDaysToLive}d`}</td>
                <td className="px-5 py-2.5 text-right"><Switch checked={!p.paused} disabled={busy === p.slug} onCheckedChange={() => toggle(p.slug)} aria-label={`${p.paused ? 'Enable' : 'Pause'} ${p.name}`} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="px-5 py-6 text-center text-xs text-[#181e25]/50">No directory has requests or live listings yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
