'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Activity, AlertTriangle, Clock, History, RefreshCw, Settings2, UserPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConversationReader, StatusPill, type AgentInfo, type Me } from '@/components/support/conversation-reader';
import { ageLabel, ageMinutes, pageLabel, type ListRow } from '@/components/support/support-inbox-client';
import type { SupportSettings } from '@/lib/support/settings';
import { SettingsTab } from './settings-tab';
import { HistoryTab } from './history-tab';

export type TeamMember = { id: string; name: string; email: string; isAdmin: boolean; supportAgent: boolean; state: 'online' | 'away' | 'offline' };
type Stats = { answered: number; medianFirstReplyMin: number | null; longestWaitMin: number; avgRating: number | null; ratedCount: number; waitingCount: number };
export type BoardData = { me: string; waiting: ListRow[]; active: ListRow[]; agents: AgentInfo[]; stats: Stats; settings: SupportSettings; team: TeamMember[] };

const API = '/api/admin/support';
const REFRESH_MS = 10_000;
type Tab = 'live' | 'settings' | 'history';
const TABS: Tab[] = ['live', 'settings', 'history'];

export function AdminSupportClient() {
  const router = useRouter();
  const params = useSearchParams();
  const [data, setData] = useState<BoardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const initialTab = params?.get('tab');
  const [tab, setTab] = useState<Tab>(TABS.includes(initialTab as Tab) ? (initialTab as Tab) : 'live');
  const [openId, setOpenId] = useState<string | null>(params?.get('c') || null);
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const seenWaiting = useRef<Set<string> | null>(null);

  const load = useCallback(async (manual = false) => {
    if (manual) setLoading(true);
    try {
      const res = await fetch(API, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) { window.location.reload(); return; }
        throw new Error(j?.error || 'Could not load the support board');
      }
      const d = j as BoardData;
      const ids = new Set(d.waiting.map((r) => r.id));
      if (seenWaiting.current) {
        const fresh = d.waiting.filter((r) => !seenWaiting.current!.has(r.id));
        if (fresh.length) {
          const r = fresh[0];
          toast(`${r.member.name} is waiting for support`, {
            description: r.subject.slice(0, 100),
            action: { label: 'Open', onClick: () => { setTab('live'); setOpenId(r.id); } },
          });
        }
      }
      seenWaiting.current = ids;
      setData(d);
      setError(null);
    } catch (e: any) {
      console.error('[admin support] load failed', e);
      setError(e?.message || 'Could not load the support board');
    } finally { if (manual) setLoading(false); }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const onVis = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); clearInterval(tick); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);

  // Keep the URL shareable (tab + open conversation) without triggering navigation.
  useEffect(() => {
    const q = new URLSearchParams();
    if (tab !== 'live') q.set('tab', tab);
    if (openId && tab === 'live') q.set('c', openId);
    const qs = q.toString();
    window.history.replaceState(null, '', `/admin/support${qs ? `?${qs}` : ''}`);
  }, [tab, openId]);

  const act = useCallback(async (body: Record<string, unknown>, okMsg?: string) => {
    const key = `${body.action}:${body.id ?? ''}`;
    setBusy(key);
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'That did not work');
      if (okMsg) toast.success(okMsg);
      await load();
      return j;
    } catch (e: any) {
      toast.error(e?.message || 'That did not work');
      return null;
    } finally { setBusy(null); }
  }, [load]);

  const me: Me | null = useMemo(() => {
    if (!data) return null;
    const t = data.team.find((m) => m.id === data.me);
    return { id: data.me, name: t?.name ?? 'Admin', email: t?.email ?? '', isAdmin: true };
  }, [data]);

  const openRow = data && openId ? [...data.waiting, ...data.active].find((r) => r.id === openId) ?? null : null;
  const pastSla = data ? data.waiting.filter((r) => ageMinutes(r.createdAt, now) > data.settings.slaMinutes).length : 0;
  const eligible = data ? data.team.filter((m) => m.supportAgent) : [];

  const tabs: { key: Tab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number; alert?: boolean }[] = [
    { key: 'live', label: 'Live board', icon: Activity, badge: data?.waiting.length, alert: pastSla > 0 },
    { key: 'settings', label: 'Settings', icon: Settings2 },
    { key: 'history', label: 'History', icon: History },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#181e25]">Chat Support</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#181e25]/60">
            Watch live chats, hand them to the right teammate, and grow the answers Ava gives on her own.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pastSla > 0 && (
            <button type="button" onClick={() => setTab('live')} className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-200">
              <AlertTriangle className="h-3.5 w-3.5" /> {pastSla} waiting past {data?.settings.slaMinutes} min
            </button>
          )}
          <Button variant="outline" size="sm" onClick={() => router.push('/support')} className="border-[#23864f]/30 text-[#23864f] hover:bg-[#23864f]/5">My Support Inbox</Button>
          <Button variant="outline" size="sm" onClick={() => load(true)} disabled={loading} className="gap-1.5 border-[#181e25]/15">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      <div className="-mx-1 overflow-x-auto px-1">
        <div className="inline-flex min-w-full gap-1 rounded-xl border border-[#181e25]/10 bg-white p-1 shadow-sm sm:min-w-0">
          {tabs.map((t) => (
            <button
              key={t.key} type="button" onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition ${tab === t.key ? 'bg-[#23864f] text-white' : 'text-[#181e25]/70 hover:bg-[#f6f3ee]'}`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              {t.badge != null && t.badge > 0 && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${tab === t.key ? 'bg-white/20 text-white' : t.alert ? 'bg-red-100 text-red-800' : 'bg-[#f6f3ee] text-[#181e25]/70'}`}>{t.badge}</span>}
            </button>
          ))}
        </div>
      </div>

      {!data && !error ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div>
          {[0, 1].map((i) => <Skeleton key={i} className="h-48 w-full rounded-xl" />)}
        </div>
      ) : error && !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-8 text-center">
          <AlertTriangle className="mx-auto h-7 w-7 text-red-600" />
          <h2 className="mt-2 text-sm font-semibold text-red-900">Could not load the support board</h2>
          <p className="mt-1 text-xs text-red-800/80">{error}</p>
          <Button type="button" size="sm" variant="outline" className="mt-4 border-red-300" onClick={() => load(true)}>Try again</Button>
        </div>
      ) : data && me ? (
        tab === 'live' ? (
          <LiveBoard data={data} me={me} now={now} busy={busy} act={act} openId={openId} openRow={openRow} setOpenId={setOpenId} eligible={eligible} onChanged={() => load()} />
        ) : tab === 'settings' ? (
          <SettingsTab settings={data.settings} team={data.team} onSaved={() => load()} />
        ) : (
          <HistoryTab me={me} agents={data.agents} snippets={data.settings.snippets} slaMinutes={data.settings.slaMinutes} />
        )
      ) : null}
    </div>
  );
}

function LiveBoard({ data, me, now, busy, act, openId, openRow, setOpenId, eligible, onChanged }: {
  data: BoardData; me: Me; now: number; busy: string | null;
  act: (body: Record<string, unknown>, okMsg?: string) => Promise<any>;
  openId: string | null; openRow: ListRow | null; setOpenId: (id: string | null) => void;
  eligible: TeamMember[]; onChanged: () => void;
}) {
  const s = data.stats;
  const pastSla = data.waiting.filter((r) => ageMinutes(r.createdAt, now) > data.settings.slaMinutes).length;
  const stats = [
    { label: 'Waiting', value: String(data.waiting.length), hint: data.waiting.length ? 'Nobody has picked these up' : 'Queue is clear', alert: pastSla > 0 },
    { label: 'Answered today', value: String(s.answered), hint: 'Closed since midnight' },
    { label: 'First reply', value: s.medianFirstReplyMin == null ? '—' : `${s.medianFirstReplyMin} min`, hint: 'Median today' },
    { label: 'Longest wait', value: s.longestWaitMin ? `${s.longestWaitMin} min` : '—', hint: 'Oldest open wait', alert: s.longestWaitMin > data.settings.slaMinutes },
    { label: 'Rating', value: s.avgRating == null ? '—' : `${s.avgRating} / 5`, hint: s.ratedCount ? `${s.ratedCount} rated today` : 'No ratings yet' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" role="group" aria-label="Today at a glance">
        {stats.map((k) => (
          <div key={k.label} className={`rounded-xl border px-3 py-2 shadow-sm ${k.alert ? 'border-red-200 bg-red-50' : 'border-[#181e25]/10 bg-white'}`}>
            <div className={`text-[11px] font-medium uppercase tracking-wide ${k.alert ? 'text-red-800' : 'text-[#181e25]/55'}`}>{k.label}</div>
            <div className={`text-xl font-semibold tabular-nums ${k.alert ? 'text-red-900' : 'text-[#181e25]'}`}>{k.value}</div>
            <div className={`text-[11px] ${k.alert ? 'text-red-800/80' : 'text-[#181e25]/50'}`}>{k.hint}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
        <div className="min-w-0 space-y-5">
          {openId && (
            <div className="rounded-xl border border-[#23864f]/30 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-[#181e25]/10 px-3 py-2">
                <div className="text-xs font-medium text-[#181e25]/60">Open conversation</div>
                <button type="button" onClick={() => setOpenId(null)} className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-xs text-[#181e25]/60 hover:bg-[#f6f3ee]" aria-label="Close conversation panel"><X className="h-3.5 w-3.5" /> Close panel</button>
              </div>
              <div className="h-[min(70vh,640px)]">
                <ConversationReader key={openId} id={openId} me={me} agents={data.agents} snippets={data.settings.snippets} slaMinutes={data.settings.slaMinutes} initialRow={openRow} onBack={() => setOpenId(null)} onChanged={onChanged} embedded />
              </div>
            </div>
          )}

          <section>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#181e25]"><Clock className="h-4 w-4 text-amber-600" /> Waiting <span className="text-[#181e25]/50">({data.waiting.length})</span></h2>
            {data.waiting.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#181e25]/15 bg-white px-4 py-6 text-center text-sm text-[#181e25]/60">Nobody is waiting. New requests land here the moment a member taps <strong>Talk to a human</strong>.</div>
            ) : (
              <ul className="space-y-2">
                {data.waiting.map((r) => {
                  const mins = ageMinutes(r.createdAt, now);
                  const late = mins > data.settings.slaMinutes;
                  return (
                    <li key={r.id} className={`rounded-xl border bg-white p-3 shadow-sm ${late ? 'border-red-200' : 'border-[#181e25]/10'}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <button type="button" onClick={() => setOpenId(r.id)} className="min-w-0 flex-1 text-left">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#23864f]/10 text-[11px] font-semibold text-[#23864f]">{r.member.initials}</span>
                            <span className="truncate text-sm font-medium text-[#181e25]">{r.member.name}</span>
                            {r.member.practice && <span className="hidden truncate text-xs text-[#181e25]/50 sm:inline">· {r.member.practice}</span>}
                            <span className={`ml-auto text-xs tabular-nums ${late ? 'font-semibold text-red-700' : 'text-[#181e25]/50'}`}>{late ? 'Waiting ' : ''}{ageLabel(r.createdAt)}</span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-sm text-[#181e25]/80">{r.subject}</p>
                          <div className="mt-1 text-[11px] text-[#181e25]/45">{pageLabel(r.pageUrl)} · {r.member.plan}</div>
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button size="sm" onClick={() => act({ action: 'join', id: r.id }, 'It is yours — reply below').then((ok) => { if (ok) setOpenId(r.id); })} disabled={busy === `join:${r.id}`} className="h-8 bg-[#23864f] text-white hover:bg-[#1c6d41]">
                          <UserPlus className="mr-1 h-3.5 w-3.5" /> Take it myself
                        </Button>
                        <AssignSelect eligible={eligible.filter((m) => m.id !== me.id)} disabled={busy === `reassign:${r.id}`} onPick={(toAgentId) => act({ action: 'reassign', id: r.id, toAgentId }, 'Assigned')} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#181e25]"><Activity className="h-4 w-4 text-emerald-600" /> Active <span className="text-[#181e25]/50">({data.active.length})</span></h2>
            {data.active.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#181e25]/15 bg-white px-4 py-6 text-center text-sm text-[#181e25]/60">No live chats right now.</div>
            ) : (
              <ul className="space-y-2">
                {data.active.map((r) => (
                  <li key={r.id} className={`rounded-xl border bg-white p-3 shadow-sm ${openId === r.id ? 'border-[#23864f]/50' : 'border-[#181e25]/10'}`}>
                    <button type="button" onClick={() => setOpenId(r.id)} className="block w-full text-left">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <span className="font-medium text-[#181e25]">{r.agentName ?? 'Unassigned'}</span>
                        <span className="text-[#181e25]/40">⇄</span>
                        <span className="font-medium text-[#181e25]">{r.member.name}</span>
                        {r.member.practice && <span className="text-xs text-[#181e25]/50">({r.member.practice})</span>}
                        {r.unread && <span className="rounded-full bg-amber-100 px-1.5 text-[11px] font-medium text-amber-800">member waiting on reply</span>}
                        {r.memberTyping && <span className="text-[11px] italic text-[#181e25]/50">typing…</span>}
                      </div>
                      <p className="mt-1 line-clamp-1 text-sm text-[#181e25]/75">{r.lastMessage ? `${r.lastMessage.senderType === 'member' ? r.member.name.split(' ')[0] : r.lastMessage.senderType === 'agent' ? 'Rep' : 'System'}: ${r.lastMessage.body}` : r.subject}</p>
                      <div className="mt-1 text-[11px] text-[#181e25]/45">started {ageLabel(r.createdAt)} ago · last message {ageLabel(r.lastMessageAt)} ago · {pageLabel(r.pageUrl)}</div>
                    </button>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => setOpenId(r.id)} className="h-8 border-[#181e25]/15">Open</Button>
                      {r.assigneeId !== me.id && (
                        <Button size="sm" variant="outline" onClick={() => act({ action: 'join', id: r.id }, 'You are on this chat now').then((ok) => { if (ok) setOpenId(r.id); })} disabled={busy === `join:${r.id}`} className="h-8 border-[#23864f]/30 text-[#23864f]">Join</Button>
                      )}
                      <AssignSelect label="Reassign to…" eligible={eligible.filter((m) => m.id !== r.assigneeId)} disabled={busy === `reassign:${r.id}`} onPick={(toAgentId) => act({ action: 'reassign', id: r.id, toAgentId }, 'Moved')} />
                      <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Close ${r.member.name}'s chat? They will be asked to rate it.`)) void act({ action: 'close', id: r.id }, 'Closed'); }} disabled={busy === `close:${r.id}`} className="h-8 text-[#181e25]/60">Close</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-3">
          <div className="rounded-xl border border-[#181e25]/10 bg-white p-3 shadow-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#181e25]/55">Agents</h3>
            <ul className="mt-2 space-y-2">
              {data.agents.length === 0 && <li className="text-xs text-[#181e25]/55">No reps have support switched on yet. Turn it on under Settings.</li>}
              {data.agents.map((a) => (
                <li key={a.id} className="flex items-center gap-2 text-sm">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${a.state === 'online' ? 'bg-emerald-500' : a.state === 'away' ? 'bg-amber-400' : 'bg-[#181e25]/20'}`} aria-label={a.state} />
                  <span className="min-w-0 flex-1 truncate text-[#181e25]">{a.name}{a.id === me.id ? ' (you)' : ''}</span>
                  <span className="text-xs tabular-nums text-[#181e25]/50">{a.activeCount} open</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-[#181e25]/45">Online = seen in the last 2 min · Away = under 10 min.</p>
          </div>
          <div className="rounded-xl border border-[#181e25]/10 bg-[#f6f3ee] p-3 text-xs text-[#181e25]/70">
            <StatusPill status="waiting" agentName={null} /> turns red after {data.settings.slaMinutes} min. Change that under Settings.
          </div>
        </aside>
      </div>
    </div>
  );
}

function AssignSelect({ eligible, onPick, disabled, label = 'Assign to…' }: { eligible: TeamMember[]; onPick: (id: string) => void; disabled?: boolean; label?: string }) {
  return (
    <select
      aria-label={label}
      value=""
      disabled={disabled || eligible.length === 0}
      onChange={(e) => { if (e.target.value) onPick(e.target.value); }}
      className="h-8 rounded-md border border-[#181e25]/15 bg-white px-2 text-xs text-[#181e25] disabled:opacity-50"
    >
      <option value="">{eligible.length ? label : 'No one else available — switch a rep on under Settings'}</option>
      {eligible.map((m) => <option key={m.id} value={m.id}>{m.name}{m.state === 'online' ? ' · online' : m.state === 'away' ? ' · away' : ''}</option>)}
    </select>
  );
}
