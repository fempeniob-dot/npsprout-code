'use client';
import StandbyCard from './standby-card';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Calendar, Check, ChevronRight, FileText, GraduationCap, HardDrive, Layers, Link2, LockKeyhole, Loader2, Mail, MessageSquare, Pause, Play, Plug, Plus, RotateCcw, Search, Settings, Table, Upload, X, Zap } from 'lucide-react';
import { AI_AGENTS, getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { KB_MAX_BYTES, KB_STATUS } from '@/lib/ai-team/knowledge-policy';
import { AgentAvatar } from './primitives';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const button = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#e7e1d6] bg-white px-3 text-sm font-semibold text-[#14362a] hover:bg-[#f2f6f2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23864f] disabled:opacity-50';
const primary = `${button} !bg-[#14362a] !text-white`;
const input = 'min-h-[44px] w-full rounded-xl border border-[#deded5] bg-white px-3 text-sm text-[#14362a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#23864f]';
const card = 'min-w-0 rounded-[22px] border border-[#e7e1d6]/80 bg-white p-5 shadow-[0_5px_20px_-15px_rgba(20,54,42,0.3)]';

type Source = { id: string; title: string; kind: string; origin: string; status: string; revision: number; attempts: number; error: string | null; warnings: string[]; chunkCount: number; updatedAt: string; chunks?: { id: string; location: string; text: string }[] };
type KBData = { sources: Source[]; events: { id: string; sourceId: string; action: string; createdAt: string }[] };
type Hit = { id: string; sourceId: string; location: string; text: string; source: { title: string } };

type Skill = { id: string; title: string; kind: string; latestVersion: number; activeVersion: number | null; updatedAt: string; versions: { id: string; version: number; status: string; evaluation: any; spec: any }[] };
type Memory = { id: string; taskId: string; outcome: string; summary: string; tools: string[]; createdAt: string };
type LearningData = { skills: Skill[]; memories: Memory[] };

type Connection = { id: string; kind: string; name: string; description: string; endpoint: string; status: string; statusError: string | null; tools: string[]; config: string; createdAt: string; updatedAt: string };
type Assignment = { id: string; agentId: string; connectionId: string; toolName: string; status: string; connection: { id: string; kind: string; name: string; description: string; tools: string[]; status: string } };
type IntData = { connections: Connection[]; assignments: Assignment[] };

const CONNECTOR_ICONS: Record<string, React.ElementType> = { Gmail: Mail, 'Google Calendar': Calendar, 'Google Drive': HardDrive, Slack: MessageSquare, 'Google Sheets': Table };

async function api(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, cache: 'no-store' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'The request could not finish.');
  return data;
}

export default function KnowledgeBase(props: { selectedId: AiAgent['id']; onSelect: (id: AiAgent['id']) => void }) {
  if (getAiAgent(props.selectedId).standby) return <StandbyCard onSwitchAgent={props.onSelect} />;
  return <ActiveKnowledgeBase {...props} />;
}

function ActiveKnowledgeBase({ selectedId, onSelect }: { selectedId: AiAgent['id']; onSelect: (id: AiAgent['id']) => void }) {
  const agent = getAiAgent(selectedId);
  const kbBase = `/api/ai-team/knowledge/${selectedId}`;
  const intBase = `/api/ai-team/integrations/${selectedId}`;
  const learnBase = `/api/ai-team/learning/${selectedId}`;

  // Knowledge state
  const [data, setData] = useState<KBData | null>(null);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [flow, setFlow] = useState<'text' | 'url' | 'file' | null>(null);
  const [detail, setDetail] = useState<Source | null>(null);
  const [title, setTitle] = useState('');
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState<File | null>(null);

  // Integration state
  const [intData, setIntData] = useState<IntData | null>(null);
  const [addIntKind, setAddIntKind] = useState<'connector' | 'mcp' | 'plugin' | null>(null);
  const [intName, setIntName] = useState('');
  const [intDesc, setIntDesc] = useState('');
  const [intEndpoint, setIntEndpoint] = useState('');
  const [configConn, setConfigConn] = useState<Connection | null>(null);

  // Learning state
  const [learnData, setLearnData] = useState<LearningData | null>(null);
  const [skillDetail, setSkillDetail] = useState<Skill | null>(null);

  const scope = useRef(selectedId);
  scope.current = selectedId;

  const reload = useCallback(async () => {
    const id = selectedId;
    const next = await api(kbBase);
    if (scope.current === id) setData(next);
  }, [kbBase, selectedId]);

  const reloadInt = useCallback(async () => {
    const id = selectedId;
    const next = await api(intBase);
    if (scope.current === id) setIntData(next);
  }, [intBase, selectedId]);

  const reloadLearn = useCallback(async () => {
    const id = selectedId;
    const next = await api(learnBase);
    if (scope.current === id) setLearnData(next);
  }, [learnBase, selectedId]);

  useEffect(() => {
    let disposed = false;
    setData(null); setIntData(null); setLearnData(null); setHits([]); setQuery(''); setError(''); setNotice(''); setFlow(null); setDetail(null); setAddIntKind(null); setConfigConn(null); setSkillDetail(null);
    Promise.all([
      api(kbBase).then(d => { if (!disposed) setData(d); }),
      api(intBase).then(d => { if (!disposed) setIntData(d); }).catch(() => {}),
      api(learnBase).then(d => { if (!disposed) setLearnData(d); }).catch(() => {}),
    ]).catch(e => { if (!disposed) setError(e.message); });
    return () => { disposed = true; };
  }, [kbBase, intBase, learnBase]);

  // Auto-refresh for processing sources
  useEffect(() => {
    if (!data?.sources.some(s => ['queued', 'processing'].includes(s.status))) return;
    const t = setInterval(() => void reload().catch(e => setError(e.message)), 3000);
    return () => clearInterval(t);
  }, [kbBase, data, reload]);

  // Search
  useEffect(() => {
    let cancelled = false;
    if (!query.trim()) { setHits([]); return; }
    const t = setTimeout(() => api(`${kbBase}?q=${encodeURIComponent(query)}`).then(d => { if (!cancelled) setHits(d.results); }).catch(e => { if (!cancelled) setError(e.message); }), 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [kbBase, query]);

  const show = async (id: string) => {
    setBusy(true); setError('');
    const owner = selectedId;
    try { const d = await api(`${kbBase}?id=${encodeURIComponent(id)}`); if (scope.current === owner) setDetail(d); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const open = (kind: 'text' | 'url' | 'file') => { setFlow(kind); setTitle(''); setDraft(''); setFile(null); setError(''); };

  const create = async () => {
    setBusy(true); setError('');
    try {
      let body: BodyInit; let headers: HeadersInit | undefined;
      if (flow === 'file') {
        if (!file) throw new Error('Choose a file.');
        if (file.size > KB_MAX_BYTES) throw new Error('Choose a file up to 8 MB.');
        const form = new FormData(); form.set('file', file); form.set('title', title || file.name); body = form;
      } else {
        headers = { 'Content-Type': 'application/json' };
        body = JSON.stringify({ kind: flow, title, text: flow === 'text' ? draft : undefined, url: flow === 'url' ? draft : undefined });
      }
      await api(kbBase, { method: 'POST', headers, body });
      setFlow(null); setNotice('Source received. Review the extracted content before your agent can use it.');
      await reload();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const act = async (source: Source, action: string) => {
    setBusy(true); setError('');
    try {
      await api(kbBase, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: source.id, revision: source.revision, action }) });
      setDetail(null);
      setNotice(action === 'approve' ? 'Reference approved for this agent. No tools or reusable skills were activated.' : action === 'disable' ? 'Reference disabled for new retrievals. Active tasks may already have read it.' : 'Import status updated.');
      await reload();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  // Integration actions
  const intAct = async (body: Record<string, unknown>) => {
    setBusy(true); setError('');
    try {
      await api(intBase, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      await reloadInt();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const connectInt = async () => {
    if (!addIntKind || !intName.trim()) return;
    setBusy(true); setError('');
    try {
      await api(intBase, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'connect', kind: addIntKind, name: intName.trim(), description: intDesc.trim(), endpoint: intEndpoint.trim() }),
      });
      setAddIntKind(null); setIntName(''); setIntDesc(''); setIntEndpoint('');
      setNotice('Connection added. Assign tools to this agent in Configure.');
      await reloadInt();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const sources = data?.sources || [];
  const connections = intData?.connections || [];
  const assignments = intData?.assignments || [];
  const connectors = connections.filter(c => c.kind === 'connector');
  const mcpServers = connections.filter(c => c.kind === 'mcp');
  const plugins = connections.filter(c => c.kind === 'plugin');
  const activeAssignments = assignments.filter(a => a.status === 'active');

  // Connection assignment helpers
  const getAssignmentsForConn = (connId: string) => assignments.filter(a => a.connectionId === connId);
  const isAssignedToAgent = (connId: string) => assignments.some(a => a.connectionId === connId && a.status === 'active');

  const renderConnectionGroup = (label: string, items: Connection[], kind: string) => {
    return (
      <div className="mt-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#14362a]">
          {kind === 'connector' && <Plug className="h-4 w-4" />}
          {kind === 'mcp' && <Settings className="h-4 w-4" />}
          {kind === 'plugin' && <Layers className="h-4 w-4" />}
          {label}
        </h3>
        {items.length === 0 && (
          <p className="mt-2 text-xs text-[#58655d]">No {label.toLowerCase()} connected yet.</p>
        )}
        <div className="mt-2 space-y-2">
          {items.map(conn => {
            const Icon = CONNECTOR_ICONS[conn.name] || Plug;
            const assigned = isAssignedToAgent(conn.id);
            return (
              <div key={conn.id} className="flex items-center gap-3 rounded-xl border border-[#e7e1d6] bg-[#faf8f4] p-3">
                <Icon className="h-5 w-5 shrink-0 text-[#477457]" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{conn.name}</p>
                  <p className="text-xs text-[#58655d]">{conn.description || conn.kind}</p>
                </div>
                <span className={`flex items-center gap-1.5 text-xs font-medium ${conn.status === 'connected' ? 'text-[#23864f]' : 'text-[#9a4f4a]'}`}>
                  <span className={`inline-block h-2 w-2 rounded-full ${conn.status === 'connected' ? 'bg-[#23864f]' : 'bg-[#9a4f4a]'}`} />
                  {conn.status === 'connected' ? 'Connected' : conn.status === 'error' ? 'Error' : 'Disconnected'}
                </span>
                <button disabled={busy} className={`${button} !min-h-[36px] !px-3 !text-xs`} onClick={() => setConfigConn(conn)}>Configure</button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <>
    <section data-knowledge-base className="mt-4 text-[#14362a]">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[185px_minmax(0,1fr)_280px]">
        {/* Mobile agent selector */}
        <label className="block text-sm font-semibold xl:hidden">
          Selected agent
          <select className={`${input} mt-2`} value={selectedId} disabled={busy} onChange={e => onSelect(e.target.value as AiAgent['id'])}>
            {AI_AGENTS.map(a => <option key={a.id} value={a.id}>{a.name} — {a.role}</option>)}
          </select>
        </label>

        {/* Left agent rail */}
        <aside className={`${card} hidden !p-3 xl:block`} aria-label="Knowledge by agent">
          <h2 className="px-2 pt-2 font-semibold">Your agents</h2>
          <p className="px-2 pb-4 pt-1 text-xs text-[#58655d]">Private references. Clear boundaries.</p>
          <div className="flex gap-1 overflow-x-auto xl:flex-col">
            {AI_AGENTS.map(a => (
              <button disabled={busy} key={a.id} onClick={() => onSelect(a.id)} aria-pressed={a.id === selectedId}
                className={`flex min-h-[64px] min-w-[144px] items-center gap-2 rounded-xl p-2 text-left ${a.id === selectedId ? 'bg-[#edf3ed]' : 'hover:bg-[#faf8f4]'}`}>
                <AgentAvatar agent={a} size={34} />
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{a.name}</span>
                  <span className="block text-xs text-[#58655d]">{a.role}</span>
                </span>
                {a.id === selectedId && <ChevronRight className="h-3 w-3" />}
              </button>
            ))}
          </div>
        </aside>

        {/* Main content */}
        <main className="min-w-0 space-y-4">
          {/* Header */}
          <header className={card}>
            <div className="flex items-center gap-3">
              <AgentAvatar agent={agent} size={52} />
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: agent.ink }}>A workspace for what {agent.name} knows</p>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{agent.name} Knowledge Base</h1>
                <p className="mt-1 text-xs text-[#58655d]">Knowledge, skills and tools this agent can use.</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { label: 'Approved references', n: sources.filter(s => s.status === 'approved').length },
                { label: 'Awaiting review', n: sources.filter(s => s.status === 'review').length },
                { label: 'Connected tools', n: activeAssignments.length },
              ].map(x => (
                <div key={x.label} className="rounded-xl bg-[#f5f7f3] p-3">
                  <p className="text-xs text-[#58655d]">{x.label}</p>
                  <p className="mt-1 text-2xl font-semibold">{data || intData ? x.n : '—'}</p>
                </div>
              ))}
            </div>
          </header>

          {error && (
            <div role="alert" className="rounded-xl border border-[#e2c3b6] bg-[#fff6ef] p-4 text-sm text-[#85472e]">
              {error}
              <button className={`${button} ml-3`} onClick={() => void Promise.all([reload(), reloadInt()]).then(() => setError('')).catch(e => setError(e.message))}>Refresh</button>
            </div>
          )}
          {notice && <p role="status" className="rounded-xl bg-[#edf3ed] p-4 text-sm">{notice}</p>}

          {/* Search */}
          <label className="relative block">
            <Search className="absolute left-3 top-3.5 h-4 w-4" />
            <span className="sr-only">Search {agent.name} knowledge</span>
            <input className={`${input} !pl-10`} placeholder={`Search ${agent.name}'s approved references…`} value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          {query.trim() && (
            <section className={card}>
              <h2 className="font-semibold">Reference matches</h2>
              {hits.map(h => (
                <button key={h.id} className="mt-3 block w-full rounded-xl border border-[#e7e1d6] p-3 text-left" onClick={() => void show(h.sourceId)}>
                  <strong className="text-sm">{h.source.title}</strong>
                  <span className="mt-1 block text-xs text-[#58655d]">{h.location}</span>
                  <span className="mt-2 block text-sm">{h.text.slice(0, 240)}</span>
                </button>
              ))}
              {!hits.length && <p className="mt-3 text-sm text-[#58655d]">No approved reference matches.</p>}
            </section>
          )}

          {/* Two-column: Skills & Workflows | Tools & Integrations */}
          <div className="grid gap-4 2xl:grid-cols-2">
            <section className={card}>
              <h2 className="flex items-center gap-2 font-semibold"><Layers className="h-5 w-5" />Skills & workflows</h2>
              <p className="mt-1 text-xs text-[#58655d]">Reusable, approved playbooks this agent can execute.</p>

              {learnData?.skills.length ? (
                <ul className="mt-4 space-y-2">
                  {learnData.skills.map(sk => {
                    const latest = sk.versions[0];
                    const active = sk.activeVersion != null;
                    return (
                      <li key={sk.id} className="flex items-center gap-2 rounded-xl border border-[#e7e1d6] px-3 py-2">
                        <span className={`flex h-6 w-6 items-center justify-center rounded-full text-white text-xs ${active ? 'bg-[#23864f]' : 'bg-[#aab3a5]'}`}>
                          {active ? <Zap className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{sk.title}</p>
                          <p className="text-xs text-[#58655d]">
                            {sk.kind} · v{sk.latestVersion}{active ? ` · active v${sk.activeVersion}` : ''}
                            {latest && ` · ${latest.status}`}
                          </p>
                        </div>
                        <button className="shrink-0 text-xs text-[#23864f] hover:underline" onClick={async () => {
                          setBusy(true); setError('');
                          try {
                            const d = await api(learnBase, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'detail', id: sk.id }) });
                            setSkillDetail(d);
                          } catch (e) { setError((e as Error).message); }
                          finally { setBusy(false); }
                        }}>View</button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-3 text-xs leading-5 text-[#58655d]">No procedures yet. Agents learn from task executions and approved knowledge sources.</p>
              )}

              {learnData?.memories.length ? (
                <div className="mt-4 border-t border-[#e7e1d6] pt-4">
                  <h3 className="text-xs font-semibold text-[#58655d] uppercase tracking-wider">Task memories</h3>
                  <ul className="mt-2 space-y-1">
                    {learnData.memories.slice(0, 5).map(m => (
                      <li key={m.id} className="text-xs text-[#58655d]">
                        <span className={`inline-block w-2 h-2 rounded-full mr-1.5 ${m.outcome === 'completed' ? 'bg-[#23864f]' : m.outcome === 'partial' ? 'bg-amber-500' : 'bg-red-400'}`} />
                        {m.summary.slice(0, 100)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>

            {/* Tools & Integrations — the real section */}
            <section className={card}>
              <h2 className="flex items-center gap-2 font-semibold"><Plug className="h-5 w-5" />Tools & integrations</h2>
              <p className="mt-1 text-xs text-[#58655d]">Connectors, MCP servers, and plugins the agent can learn and use.</p>

              {renderConnectionGroup('Connectors', connectors, 'connector')}
              {renderConnectionGroup('MCP Servers', mcpServers, 'mcp')}
              {renderConnectionGroup('Plugins', plugins, 'plugin')}

              <button disabled={busy} className={`${button} mt-4 w-full justify-start gap-2`} onClick={() => { setAddIntKind('connector'); setIntName(''); setIntDesc(''); setIntEndpoint(''); setError(''); }}>
                <Plus className="h-4 w-4" /> Add connector, MCP, or plugin
                <ChevronRight className="ml-auto h-4 w-4" />
              </button>
            </section>
          </div>

          {/* Learning activity */}
          <section className={card}>
            <h2 className="flex items-center gap-2 font-semibold"><BookOpen className="h-5 w-5" />Learning activity</h2>
            {data?.events.length ? (
              <ol className="mt-4 space-y-4">
                {(showAllActivity ? data.events : data.events.slice(0, 4)).map(e => (
                  <li key={e.id} className="text-sm">
                    <span>{e.action}</span>
                    <span className="mt-1 block text-xs text-[#58655d]">
                      {sources.find(s => s.id === e.sourceId)?.title || 'Source'} · {new Date(e.createdAt).toLocaleString('en-US', { timeZone: 'UTC' })} UTC
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-[#58655d]">Source imports and review decisions will appear here.</p>
            )}
            {(data?.events.length || 0) > 4 && (
              <button className={`${button} mt-4`} onClick={() => setShowAllActivity(v => !v)}>
                {showAllActivity ? 'Show recent activity' : 'View more activity'}
              </button>
            )}
          </section>
        </main>

        {/* Right sidebar: Train Agent + Knowledge Sources */}
        <aside className="space-y-4">
          <section className={card}>
            <h2 className="flex items-center gap-2 font-semibold"><GraduationCap className="h-6 w-6" />Train {agent.name}</h2>
            <p className="mt-2 text-xs leading-5 text-[#58655d]">Add reference material, not patient records or secrets. Uploads do not fine-tune the model.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {([{ kind: 'file', label: 'Upload files', Icon: Upload }, { kind: 'url', label: 'Add URL', Icon: Link2 }, { kind: 'text', label: 'Add text', Icon: FileText }] as const).map(({ kind, label, Icon }) => (
                <button key={kind} disabled={busy || !agent.available} className={`${button} min-h-[96px] flex-col text-xs`}
                  onClick={() => open(kind)}>
                  <Icon className="h-5 w-5" />{label}
                </button>
              ))}
            </div>
            {!agent.available && <p className="mt-3 text-xs">This agent is coming soon. Imports are not enabled.</p>}
            <p className="mt-3 text-xs leading-5 text-[#58655d]">GitHub repository training is a later phase; no repository access is connected here.</p>
          </section>

          <section className={card}>
            <div className="flex items-center gap-2"><BookOpen className="h-5 w-5" /><h2 className="font-semibold">Knowledge sources</h2></div>
            {!data && !error && <p role="status" className="mt-5 text-sm">Loading your sources…</p>}
            {data && !sources.length && <p className="py-8 text-sm text-[#58655d]">No sources yet. Add a trusted reference to teach {agent.name}.</p>}
            <div className="mt-3 divide-y divide-[#eeeae2]">
              {sources.map(s => (
                <button disabled={busy} key={s.id} onClick={() => void show(s.id)} className="flex min-h-[72px] w-full items-center gap-3 py-3 text-left">
                  <FileText className="h-5 w-5 shrink-0 text-[#477457]" />
                  <span className="min-w-0 flex-1">
                    <strong className="block break-words text-sm">{s.title}</strong>
                    <span className="mt-1 block text-xs text-[#58655d]">{KB_STATUS[s.status] || s.status}{s.warnings.length ? ' · Review extraction notes' : ''}</span>
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ))}
            </div>
          </section>
          <p className="flex gap-2 px-2 text-xs leading-5 text-[#58655d]"><LockKeyhole className="h-4 w-4 shrink-0" />Sources belong to your account and selected agent. No automatic sharing.</p>
        </aside>
      </div>

      {/* Source detail / training flow dialog */}
      <Dialog open={!!flow || !!detail} onOpenChange={open => { if (!open && !busy) { setFlow(null); setDetail(null); } }}>
        <DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto bg-[#faf8f4] text-[#14362a]">
          <DialogHeader>
            <DialogTitle>{detail ? detail.title : `Teach ${agent.name}`}</DialogTitle>
            <DialogDescription>{detail ? 'Review the extracted content and source locations before approval.' : `Private reference import for ${agent.name} only.`}</DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="rounded-xl bg-[#fff0e8] p-3 text-sm text-[#85472e]">{error}</p>}
          {flow && (
            <form className="space-y-4" onSubmit={e => { e.preventDefault(); void create(); }}>
              <label className="block text-sm font-semibold">Reference title<input required={flow !== 'file'} maxLength={160} className={`${input} mt-2`} value={title} onChange={e => setTitle(e.target.value)} /></label>
              {flow === 'file' ? (
                <label className="block text-sm font-semibold">Choose a file<input required type="file" className="mt-3 block w-full text-sm" onChange={e => setFile(e.target.files?.[0] || null)} />
                  <span className="mt-2 block text-xs font-normal text-[#58655d]">Up to 8 MB per import.</span>
                </label>
              ) : flow === 'url' ? (
                <label className="block text-sm font-semibold">Public page URL<input required type="url" className={`${input} mt-2`} value={draft} onChange={e => setDraft(e.target.value)} placeholder="https://example.com/guide" />
                  <span className="mt-2 block text-xs font-normal">One public page. Private pages require an authorized export.</span>
                </label>
              ) : (
                <label className="block text-sm font-semibold">Reference text<textarea required maxLength={120000} className={`${input} mt-2 min-h-[160px] py-3`} value={draft} onChange={e => setDraft(e.target.value)} /></label>
              )}
              <p className="text-xs leading-5 text-[#58655d]">Sources remain unavailable to your agent until you review and approve them.</p>
              <button disabled={busy} className={primary}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Import for review</button>
            </form>
          )}
          {detail && (
            <div className="space-y-4">
              <dl className="rounded-xl bg-white p-4 text-sm">
                <dt className="font-semibold">{KB_STATUS[detail.status]}</dt>
                <dd className="mt-2 break-words text-[#58655d]">{detail.origin}</dd>
                <dd className="mt-2 text-xs">{detail.chunkCount} extracted sections · revision {detail.revision}</dd>
              </dl>
              {detail.error && <p className="text-sm text-[#85472e]">{detail.error}</p>}
              {detail.warnings.length > 0 && (
                <div className="rounded-xl bg-[#faf0e2] p-4 text-xs leading-5">
                  <strong>Extraction notes</strong>
                  <ul className="mt-2 list-disc pl-4">{detail.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
                </div>
              )}
              <div className="max-h-[35vh] space-y-3 overflow-auto">
                {detail.chunks?.map(c => (
                  <section key={c.id} className="rounded-xl bg-white p-4">
                    <h3 className="text-xs font-semibold text-[#477457]">{c.location}</h3>
                    <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm">{c.text}</pre>
                  </section>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {['review', 'disabled'].includes(detail.status) && <button disabled={busy} className={primary} onClick={() => void act(detail, 'approve')}>Approve reference</button>}
                {detail.status === 'approved' && <button disabled={busy} className={button} onClick={() => void act(detail, 'disable')}>Disable reference</button>}
                {detail.status === 'failed' && detail.attempts < 3 && <button disabled={busy} className={button} onClick={() => void act(detail, 'retry')}>Retry extraction</button>}
                {['queued', 'processing'].includes(detail.status) && (
                  <>
                    <button disabled={busy} className={button} onClick={() => void act(detail, 'process')}>Resume interrupted import</button>
                    <button disabled={busy} className={button} onClick={() => void act(detail, 'cancel')}>Cancel import</button>
                  </>
                )}
                <button disabled={busy} className={button} onClick={() => void show(detail.id)}>Refresh details</button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add connector/MCP/plugin dialog */}
      <Dialog open={!!addIntKind} onOpenChange={open => { if (!open && !busy) setAddIntKind(null); }}>
        <DialogContent className="max-h-[85dvh] max-w-lg overflow-y-auto bg-[#faf8f4] text-[#14362a]">
          <DialogHeader>
            <DialogTitle>Add a {addIntKind === 'mcp' ? 'MCP server' : addIntKind || 'connection'}</DialogTitle>
            <DialogDescription>Connect a tool integration for {agent.name} to discover and use.</DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="rounded-xl bg-[#fff0e8] p-3 text-sm text-[#85472e]">{error}</p>}
          <form className="space-y-4" onSubmit={e => { e.preventDefault(); void connectInt(); }}>
            <div className="flex gap-2">
              {(['connector', 'mcp', 'plugin'] as const).map(k => (
                <button key={k} type="button" className={`${addIntKind === k ? primary : button} !min-h-[36px] flex-1 !text-xs`} onClick={() => setAddIntKind(k)}>
                  {k === 'mcp' ? 'MCP Server' : k === 'connector' ? 'Connector' : 'Plugin'}
                </button>
              ))}
            </div>
            <label className="block text-sm font-semibold">
              Name
              <input required maxLength={120} className={`${input} mt-2`} value={intName} onChange={e => setIntName(e.target.value)} placeholder={addIntKind === 'mcp' ? 'e.g. GitHub MCP' : addIntKind === 'plugin' ? 'e.g. Internal CRM' : 'e.g. Gmail'} />
            </label>
            <label className="block text-sm font-semibold">
              Description <span className="font-normal text-[#58655d]">(optional)</span>
              <input maxLength={500} className={`${input} mt-2`} value={intDesc} onChange={e => setIntDesc(e.target.value)} />
            </label>
            {(addIntKind === 'mcp' || addIntKind === 'plugin') && (
              <label className="block text-sm font-semibold">
                {addIntKind === 'mcp' ? 'Server URL' : 'Package identifier'} <span className="font-normal text-[#58655d]">(optional)</span>
                <input maxLength={2000} className={`${input} mt-2`} value={intEndpoint} onChange={e => setIntEndpoint(e.target.value)} placeholder={addIntKind === 'mcp' ? 'https://mcp.example.com' : 'com.example.plugin'} />
              </label>
            )}
            <p className="text-xs leading-5 text-[#58655d]">Connection credentials are stored securely. Tool access is not granted until you assign specific tools to an agent.</p>
            <button disabled={busy || !intName.trim()} className={primary}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Connect</button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Configure connection dialog — assign tools to agent */}
      <Dialog open={!!configConn} onOpenChange={open => { if (!open && !busy) setConfigConn(null); }}>
        <DialogContent className="max-h-[85dvh] max-w-lg overflow-y-auto bg-[#faf8f4] text-[#14362a]">
          <DialogHeader>
            <DialogTitle>Configure {configConn?.name}</DialogTitle>
            <DialogDescription>Assign tools from this {configConn?.kind === 'mcp' ? 'MCP server' : configConn?.kind || 'connection'} to {agent.name}.</DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="rounded-xl bg-[#fff0e8] p-3 text-sm text-[#85472e]">{error}</p>}
          {configConn && (
            <div className="space-y-4">
              <dl className="rounded-xl bg-white p-4 text-sm">
                <dt className="font-semibold">Status</dt>
                <dd className={`mt-1 flex items-center gap-1.5 ${configConn.status === 'connected' ? 'text-[#23864f]' : 'text-[#9a4f4a]'}`}>
                  <span className={`inline-block h-2 w-2 rounded-full ${configConn.status === 'connected' ? 'bg-[#23864f]' : 'bg-[#9a4f4a]'}`} />
                  {configConn.status === 'connected' ? 'Connected' : configConn.status === 'error' ? 'Error' : 'Disconnected'}
                </dd>
                {configConn.statusError && <dd className="mt-1 text-xs text-[#9a4f4a]">{configConn.statusError}</dd>}
                {configConn.description && <dd className="mt-2 text-xs text-[#58655d]">{configConn.description}</dd>}
              </dl>

              {/* Available tools */}
              <div>
                <h3 className="text-sm font-semibold">Available tools</h3>
                {configConn.tools.length === 0 ? (
                  <p className="mt-2 text-xs text-[#58655d]">No tools discovered yet. Tools will be listed after the connection is active.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {configConn.tools.map(tool => {
                      const existing = getAssignmentsForConn(configConn.id).find(a => a.toolName === tool || a.toolName === '*');
                      const isActive = existing?.status === 'active';
                      return (
                        <div key={tool} className="flex items-center gap-3 rounded-xl border border-[#e7e1d6] p-3">
                          <span className="min-w-0 flex-1 text-sm">{tool.replace(/_/g, ' ')}</span>
                          {isActive ? (
                            <span className="flex items-center gap-1 text-xs font-medium text-[#23864f]">
                              <span className="inline-block h-2 w-2 rounded-full bg-[#23864f]" />Assigned
                            </span>
                          ) : (
                            <button disabled={busy} className={`${button} !min-h-[32px] !px-2 !text-xs`}
                              onClick={() => void intAct({ action: 'assign', connectionId: configConn.id, toolNames: [tool] })}>
                              Assign to {agent.name}
                            </button>
                          )}
                          {existing && (
                            <button disabled={busy} className={`${button} !min-h-[32px] !px-2 !text-xs`}
                              onClick={() => void intAct({ action: 'remove_assignment', assignmentId: existing.id }).then(() => reloadInt())}>
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {/* Assign all shortcut */}
                {configConn.tools.length > 0 && (
                  <button disabled={busy} className={`${button} mt-3`}
                    onClick={() => void intAct({ action: 'assign', connectionId: configConn.id, toolNames: configConn.tools })}>
                    Assign all tools to {agent.name}
                  </button>
                )}
              </div>

              {/* Connection actions */}
              <div className="flex flex-wrap gap-2 border-t border-[#e7e1d6] pt-4">
                {configConn.status === 'connected' && (
                  <button disabled={busy} className={button}
                    onClick={() => { void intAct({ action: 'disconnect', connectionId: configConn.id }); setConfigConn(null); }}>
                    Disconnect
                  </button>
                )}
                {configConn.status === 'disconnected' && (
                  <button disabled={busy} className={primary}
                    onClick={() => { void intAct({ action: 'connect', kind: configConn.kind, name: configConn.name }); setConfigConn(null); }}>
                    Reconnect
                  </button>
                )}
                <button disabled={busy} className={`${button} !text-[#9a4f4a]`}
                  onClick={() => { void intAct({ action: 'remove', connectionId: configConn.id }); setConfigConn(null); }}>
                  Remove permanently
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>

    {/* Skill detail dialog */}
    <Dialog open={!!skillDetail} onOpenChange={(o) => { if (!o) setSkillDetail(null); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{skillDetail?.title}</DialogTitle>
          <DialogDescription>
            {skillDetail?.kind} · v{skillDetail?.latestVersion}
            {skillDetail?.activeVersion != null ? ` · active v${skillDetail.activeVersion}` : ' · not active'}
          </DialogDescription>
        </DialogHeader>
        {skillDetail?.versions.map(v => {
          const spec = v.spec as any;
          const eval_ = v.evaluation as any;
          return (
            <div key={v.id} className="mt-3 rounded-xl border border-[#e7e1d6] p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">Version {v.version}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  v.status === 'approved' ? 'bg-[#23864f]/10 text-[#23864f]' :
                  v.status === 'review' ? 'bg-amber-100 text-amber-700' :
                  'bg-gray-100 text-[#58655d]'
                }`}>{v.status}</span>
              </div>
              {spec && (
                <div className="mt-2 space-y-1 text-xs text-[#58655d]">
                  <p><strong>Purpose:</strong> {spec.purpose}</p>
                  <p><strong>Trigger:</strong> {spec.trigger}</p>
                  <p><strong>Steps:</strong> {spec.steps?.length || 0}</p>
                  <p><strong>Outcome:</strong> {spec.expectedOutcome}</p>
                </div>
              )}
              {eval_?.checks && (
                <div className="mt-2 space-y-0.5">
                  {eval_.checks.map((c: any, i: number) => (
                    <p key={i} className={`text-xs ${c.pass ? 'text-[#23864f]' : 'text-red-500'}`}>
                      {c.pass ? '✓' : '✗'} {c.name}
                    </p>
                  ))}
                </div>
              )}
              {v.status === 'draft' && (
                <button disabled={busy} className={`${button} mt-2 text-xs`} onClick={async () => {
                  setBusy(true); setError('');
                  try {
                    await api(learnBase, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'evaluate', id: skillDetail!.id, version: v.version }) });
                    const d = await api(learnBase, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'detail', id: skillDetail!.id }) });
                    setSkillDetail(d);
                    await reloadLearn();
                  } catch (e) { setError((e as Error).message); }
                  finally { setBusy(false); }
                }}><Check className="h-3.5 w-3.5" /> Evaluate</button>
              )}
              {v.status === 'approved' && skillDetail?.activeVersion === v.version && (
                <button disabled={busy} className={`${button} mt-2 text-xs`} onClick={async () => {
                  setBusy(true); setError('');
                  try {
                    await api(learnBase, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'control', id: skillDetail!.id, version: v.version, controlAction: 'disable' }) });
                    const d = await api(learnBase, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'detail', id: skillDetail!.id }) });
                    setSkillDetail(d);
                    await reloadLearn();
                  } catch (e) { setError((e as Error).message); }
                  finally { setBusy(false); }
                }}><Pause className="h-3.5 w-3.5" /> Disable</button>
              )}
            </div>
          );
        })}
      </DialogContent>
    </Dialog>
    </>
  );
}
