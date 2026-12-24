'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AI_AGENTS } from '@/lib/ai-team/agents';
import type { FeedItem } from '@/lib/ai-team/server';
export default function ExecutionHistory({ agentId }: { agentId?: string }) {
  const [agent, setAgent] = useState(agentId || 'all');
  const [search, setSearch] = useState('');
  const [run, setRun] = useState('');
  const [actor, setActor] = useState('');
  const [items, setItems] = useState<FeedItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const generation = useRef(0);
  const loadedOlder = useRef(false);
  const load = useCallback(async (before?: string) => {
    const token = ++generation.current;
    setLoading(true);
    try {
      const q = new URLSearchParams({ agent: agentId || agent, search, run, actor });
      if (before) q.set('before', before);
      const response = await fetch(`/api/ai-team/feed?${q}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('History could not be loaded. Please try again.');
      const result = await response.json();
      if (token !== generation.current) return;
      setItems(current => before ? [...current, ...result.items.filter((row: FeedItem) => !current.some(i => i.id === row.id))] : result.items);
      setCursor(result.nextCursor); setError('');
      loadedOlder.current = !!before;
    } catch (e) { if (token === generation.current) setError(e instanceof Error ? e.message : 'History unavailable'); }
    finally { if (token === generation.current) setLoading(false); }
  }, [agentId, agent, search, run, actor]);
  useEffect(() => {
    const delay = setTimeout(() => { loadedOlder.current = false; void load(); }, 250);
    const refresh = () => { if (!loadedOlder.current && !document.hidden) void load(); };
    const timer = setInterval(refresh, 10000);
    window.addEventListener('np:browser-activity', refresh);
    return () => { ++generation.current; clearTimeout(delay); clearInterval(timer); window.removeEventListener('np:browser-activity', refresh); };
  }, [load]);
  return <section data-execution-history aria-label={agentId ? 'Agent history' : 'Team history'} className="min-h-0 overflow-auto p-4 text-[#14362a]">
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <h3 className="mr-auto text-sm font-semibold">{agentId ? 'Agent history · across conversations' : 'Team history · across conversations'}</h3>
      {!agentId && <select aria-label="History agent" value={agent} onChange={e => setAgent(e.target.value)} className="min-h-10 rounded-lg border bg-white px-2 text-sm"><option value="all">Whole team</option>{AI_AGENTS.filter(a => a.available && !a.standby).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
      <select aria-label="History actor" value={actor} onChange={e => setActor(e.target.value)} className="min-h-10 rounded-lg border bg-white px-2 text-sm"><option value="">All actors</option><option value="agent">Agents</option><option value="user">You</option><option value="system">System</option></select>
      <input aria-label="Search history" placeholder="Search activity" value={search} onChange={e => setSearch(e.target.value)} className="min-h-10 min-w-0 rounded-lg border bg-white px-3 text-base" />
      {run && <button onClick={() => setRun('')} className="min-h-10 rounded-lg border px-3 text-sm">Clear run filter ×</button>}
      <button onClick={() => void load()} disabled={loading} className="min-h-10 rounded-lg border px-3 text-sm">Refresh</button>
    </div>
    {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
    {!loading && !items.length && !error && <p className="py-8 text-center text-sm text-[#4a5a52]">No recorded activity for these filters.</p>}
    <ol className="space-y-3">{items.map(item => <li key={item.id} data-event-id={item.id} className="rounded-xl bg-[#f5f7f3] p-3">
      <div className="flex flex-wrap items-start justify-between gap-2"><p className="text-sm font-semibold">{item.title}</p><time dateTime={item.at} className="text-xs text-[#4a5a52]">{new Date(item.at).toLocaleString('en-US', { timeZone: 'UTC' })} UTC</time></div>
      <p className="mt-1 text-xs text-[#4a5a52]">{item.status} · {item.actor}{item.provenance !== 'runtime' ? ' · Legacy record' : ''}{item.runSequence ? ` · Run event ${item.runSequence}` : ''}</p>
      {item.detail && <p className="mt-1 text-xs text-[#4a5a52]">{item.detail}</p>}
      {item.runId && <button onClick={() => setRun(item.runId!)} className="mt-1 min-h-9 text-xs font-semibold underline">View this run</button>}
    </li>)}</ol>
    {loading && <p role="status" className="py-3 text-sm">Loading history…</p>}
    {cursor && <button disabled={loading} onClick={() => void load(cursor)} className="mt-4 min-h-11 rounded-xl border px-4 text-sm font-semibold">Load earlier activity</button>}
  </section>;
}
