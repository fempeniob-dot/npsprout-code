'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Search, Star, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ConversationReader, type AgentInfo, type Me } from '@/components/support/conversation-reader';
import { ageLabel, type ListRow } from '@/components/support/support-inbox-client';

type Row = ListRow & { ratingNote: string | null };

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
}

export function HistoryTab({ me, agents, snippets, slaMinutes }: { me: Me; agents: AgentInfo[]; snippets: string[]; slaMinutes: number }) {
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const [items, setItems] = useState<Row[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async (query: string) => {
    try {
      const res = await fetch(`/api/admin/support/history?q=${encodeURIComponent(query)}`, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not load history');
      setItems(j.items as Row[]);
    } catch (e) {
      console.error('[admin support] history failed', e);
      setItems([]);
    }
  }, []);

  useEffect(() => { void load(applied); }, [applied, load]);

  const openRow = items?.find((r) => r.id === openId) ?? null;

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }} className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#181e25]/40" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by member name, email or subject" className="pl-8" aria-label="Search closed conversations" />
        </div>
        <Button type="submit" size="sm" className="bg-[#23864f] text-white hover:bg-[#1c6d41]">Search</Button>
        {applied && <Button type="button" size="sm" variant="ghost" onClick={() => { setQ(''); setApplied(''); }}>Clear</Button>}
        <a
          href={`/api/admin/support/history?format=csv&q=${encodeURIComponent(applied)}`}
          download
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-md border border-[#181e25]/15 bg-white px-3 text-sm text-[#181e25] hover:bg-[#f6f3ee]"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </a>
      </form>

      {openId && (
        <div className="rounded-xl border border-[#23864f]/30 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-[#181e25]/10 px-3 py-2">
            <div className="text-xs font-medium text-[#181e25]/60">Closed conversation · read-only unless you reopen it</div>
            <button type="button" onClick={() => setOpenId(null)} className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-xs text-[#181e25]/60 hover:bg-[#f6f3ee]"><X className="h-3.5 w-3.5" /> Close panel</button>
          </div>
          <div className="h-[min(70vh,640px)]">
            <ConversationReader key={openId} id={openId} me={me} agents={agents} snippets={snippets} slaMinutes={slaMinutes} initialRow={openRow} onBack={() => setOpenId(null)} onChanged={() => load(applied)} embedded />
          </div>
        </div>
      )}

      {items === null ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#181e25]/15 bg-white px-4 py-8 text-center text-sm text-[#181e25]/60">
          {applied ? `Nothing closed matches “${applied}”.` : 'No closed conversations yet. Closed chats stay here for 180 days.'}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#181e25]/10 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-[#f6f3ee] text-left text-[11px] uppercase tracking-wide text-[#181e25]/55">
              <tr>
                <th className="px-3 py-2 font-medium">Member</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">Subject</th>
                <th className="hidden px-3 py-2 font-medium sm:table-cell">Teammate</th>
                <th className="px-3 py-2 font-medium">Closed</th>
                <th className="px-3 py-2 font-medium">Rating</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} onClick={() => setOpenId(r.id)} className={`cursor-pointer border-t border-[#181e25]/5 hover:bg-[#f3faf6] ${openId === r.id ? 'bg-[#f3faf6]' : ''}`}>
                  <td className="px-3 py-2">
                    <div className="font-medium text-[#181e25]">{r.member.name}</div>
                    <div className="truncate text-[11px] text-[#181e25]/50 md:hidden">{r.subject}</div>
                  </td>
                  <td className="hidden max-w-[320px] truncate px-3 py-2 text-[#181e25]/75 md:table-cell" title={r.subject}>{r.subject}</td>
                  <td className="hidden px-3 py-2 text-[#181e25]/75 sm:table-cell">{r.agentName ?? '—'}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-[#181e25]/75" title={r.closedAt ? fmtDate(r.closedAt) : ''}>{r.closedAt ? `${ageLabel(r.closedAt)} ago` : '—'}</td>
                  <td className="px-3 py-2">
                    {r.rating ? (
                      <span className="inline-flex items-center gap-1 text-amber-600" title={r.ratingNote ?? undefined}><Star className="h-3.5 w-3.5 fill-current" /> {r.rating}</span>
                    ) : <span className="text-[#181e25]/35">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
