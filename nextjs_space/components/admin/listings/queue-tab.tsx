'use client';

import { useEffect, useMemo, useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { CheckCircle2, ChevronRight, Copy, Check, Download, Inbox, KanbanSquare, List, Mail, Search, UserCircle2, X } from 'lucide-react';
import { downloadCsv } from '@/lib/admin/csv';
import { AgeChip, OPEN_STATUSES, PLAN_LABEL, STATUS_OPTIONS, StatusChip, ageBucket, fmtDate, patchListings, statusLabel, type QueueRow } from './shared';

export type QueuePreset = { status?: string; assignee?: string; publisher?: string; overdue?: boolean };
type Scope = 'open' | 'all';
type Sort = 'oldest' | 'newest' | 'np' | 'publisher';

const BOARD_COLUMNS = ['assist_requested', 'assist_in_progress', 'needs_np_action', 'submitted', 'live'];

export function QueueTab({ rows, sla, reps, preset, onOpen, onSaved }: { rows: QueueRow[]; sla: number; reps: string[]; preset: QueuePreset | null; onOpen: (row: QueueRow) => void; onSaved: () => void }) {
  const [view, setView] = useState<'list' | 'board'>('list');
  const [scope, setScope] = useState<Scope>(preset?.status === 'live' ? 'all' : 'open');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(preset?.status || '');
  const [assignee, setAssignee] = useState(preset?.assignee || '');
  const [publisher, setPublisher] = useState(preset?.publisher || '');
  const [overdueOnly, setOverdueOnly] = useState(!!preset?.overdue);
  const [sort, setSort] = useState<Sort>('oldest');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  // Re-apply a shortcut preset (e.g. the "N past SLA" header pill) even when the
  // tab is already mounted and the user has since cleared the filters.
  useEffect(() => {
    if (!preset) return;
    setStatus(preset.status || '');
    setAssignee(preset.assignee || '');
    setPublisher(preset.publisher || '');
    setOverdueOnly(!!preset.overdue);
    setScope(preset.status === 'live' ? 'all' : 'open');
  }, [preset]);

  const publishers = useMemo(() => [...new Map(rows.map((r) => [r.publisher, r.publisherName])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [rows]);
  const assignees = useMemo(() => { const set = new Set<string>(reps); rows.forEach((r) => { if (r.assistAssignee) set.add(r.assistAssignee); }); return [...set].sort(); }, [rows, reps]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = rows.filter((r) => {
      if (scope === 'open' && !OPEN_STATUSES.includes(r.status)) return false;
      if (status && r.status !== status) return false;
      if (assignee === 'Unassigned' ? !!r.assistAssignee : assignee && r.assistAssignee !== assignee) return false;
      if (publisher && r.publisher !== publisher) return false;
      if (overdueOnly && !r.overdue) return false;
      if (needle) {
        const hay = `${r.np.name} ${r.np.email} ${r.np.practiceName || ''} ${r.publisherName} ${r.assistAssignee || ''} ${r.np.city || ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const t = (d: string | null) => (d ? new Date(d).getTime() : 0);
    out = [...out].sort((a, b) => {
      if (sort === 'np') return a.np.name.localeCompare(b.np.name) || t(a.assistRequestedAt) - t(b.assistRequestedAt);
      if (sort === 'publisher') return a.publisherName.localeCompare(b.publisherName) || t(a.assistRequestedAt) - t(b.assistRequestedAt);
      if (sort === 'newest') return t(b.assistRequestedAt || b.updatedAt) - t(a.assistRequestedAt || a.updatedAt);
      // oldest first, overdue pinned to top
      return Number(b.overdue) - Number(a.overdue) || t(a.assistRequestedAt || a.updatedAt) - t(b.assistRequestedAt || b.updatedAt);
    });
    return out;
  }, [rows, scope, status, assignee, publisher, overdueOnly, q, sort]);

  const groups = useMemo(() => {
    const map = new Map<string, { np: QueueRow['np']; userId: string; rows: QueueRow[] }>();
    for (const r of filtered) {
      const g = map.get(r.userId) || { np: r.np, userId: r.userId, rows: [] };
      g.rows.push(r); map.set(r.userId, g);
    }
    return [...map.values()];
  }, [filtered]);

  const activeFilters = [status && statusLabel(status), assignee, publisher && publishers.find((p) => p[0] === publisher)?.[1], overdueOnly && 'Past SLA'].filter(Boolean) as string[];
  const clearFilters = () => { setStatus(''); setAssignee(''); setPublisher(''); setOverdueOnly(false); setQ(''); };

  const exportCsv = () => {
    if (!filtered.length) return;
    downloadCsv(
      `listing-queue-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Practice', 'NP name', 'Email', 'Plan', 'City', 'Directory', 'Status', 'Rep', 'Requested', 'Updated', 'Past SLA'],
      filtered.map((r) => [r.np.practiceName || '', r.np.name, r.np.email, PLAN_LABEL[r.np.plan] || r.np.plan, r.np.city || '', r.publisherName, statusLabel(r.status), r.assistAssignee || '', r.assistRequestedAt || '', r.updatedAt, r.overdue ? 'yes' : 'no']),
    );
    toast.success(`Exported ${filtered.length} request${filtered.length === 1 ? '' : 's'}`);
  };

  const toggleSel = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allVisibleSelected = filtered.length > 0 && filtered.every((r) => selected.has(r.id));

  const runBulk = async (patch: { status?: string; assistAssignee?: string }, label: string) => {
    if (!selected.size) return;
    setBusy(true);
    try {
      const j = await patchListings({ kind: 'bulk', ids: [...selected], ...patch });
      toast.success(`${label} · ${j.changed} request${j.changed === 1 ? '' : 's'} updated`);
      setSelected(new Set()); onSaved();
    } catch (e: any) { console.error('[admin/listings] bulk failed', e); toast.error(e?.message || 'Bulk update failed'); } finally { setBusy(false); }
  };

  const quick = async (row: QueueRow, body: Record<string, unknown>, label: string) => {
    setBusy(true);
    try { await patchListings(body); toast.success(label); onSaved(); } catch (e: any) { toast.error(e?.message || 'Update failed'); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-col gap-2 rounded-xl border border-[#181e25]/10 bg-white p-3 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#181e25]/40" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search practice, email, directory, rep…" className="h-9 pl-8" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-md border border-[#181e25]/15 bg-white px-2 text-sm text-[#181e25]" aria-label="Status">
            <option value="">Any status</option>
            {STATUS_OPTIONS.filter((o) => o.value !== 'not_started').map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="h-9 rounded-md border border-[#181e25]/15 bg-white px-2 text-sm text-[#181e25]" aria-label="Assignee">
            <option value="">Any rep</option>
            <option value="Unassigned">Unassigned</option>
            {assignees.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={publisher} onChange={(e) => setPublisher(e.target.value)} className="h-9 rounded-md border border-[#181e25]/15 bg-white px-2 text-sm text-[#181e25]" aria-label="Directory">
            <option value="">Any directory</option>
            {publishers.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-md border border-[#181e25]/15 bg-white px-2 text-sm text-[#181e25]" aria-label="Sort">
            <option value="oldest">Oldest first (FIFO)</option>
            <option value="newest">Newest first</option>
            <option value="np">By practice</option>
            <option value="publisher">By directory</option>
          </select>
          <button type="button" onClick={() => setOverdueOnly((v) => !v)} className={`h-9 rounded-md border px-3 text-sm font-medium ${overdueOnly ? 'border-red-300 bg-red-50 text-red-800' : 'border-[#181e25]/15 text-[#181e25]/70 hover:bg-[#f6f3ee]'}`}>Past SLA</button>
          <div className="flex rounded-md border border-[#181e25]/15 p-0.5 text-xs">
            {(['open', 'all'] as Scope[]).map((s) => <button key={s} type="button" onClick={() => setScope(s)} className={`rounded px-2.5 py-1 font-medium ${scope === s ? 'bg-[#f6f3ee] text-[#181e25]' : 'text-[#181e25]/60'}`}>{s === 'open' ? 'Open' : 'All'}</button>)}
          </div>
          <div className="flex rounded-md border border-[#181e25]/15 p-0.5">
            <button type="button" onClick={() => setView('list')} aria-label="List view" className={`rounded p-1.5 ${view === 'list' ? 'bg-[#23864f] text-white' : 'text-[#181e25]/60 hover:bg-[#f6f3ee]'}`}><List className="h-4 w-4" /></button>
            <button type="button" onClick={() => setView('board')} aria-label="Board view" className={`rounded p-1.5 ${view === 'board' ? 'bg-[#23864f] text-white' : 'text-[#181e25]/60 hover:bg-[#f6f3ee]'}`}><KanbanSquare className="h-4 w-4" /></button>
          </div>
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={exportCsv} disabled={!filtered.length} title="Export the filtered queue as CSV"><Download className="h-4 w-4" /><span className="ml-1.5 hidden sm:inline">CSV</span></Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#181e25]/60">
        <div className="flex flex-wrap items-center gap-1.5">
          <span>{filtered.length} request{filtered.length === 1 ? '' : 's'} · {groups.length} practice{groups.length === 1 ? '' : 's'}</span>
          {activeFilters.map((f) => <span key={f} className="rounded-full bg-[#f6f3ee] px-2 py-0.5 text-[#181e25]/70">{f}</span>)}
          {(activeFilters.length > 0 || q) && <button type="button" onClick={clearFilters} className="inline-flex items-center gap-0.5 text-[#23864f] hover:underline"><X className="h-3 w-3" /> Clear</button>}
        </div>
        {view === 'list' && filtered.length > 0 && (
          <label className="inline-flex items-center gap-1.5"><Checkbox checked={allVisibleSelected} onCheckedChange={(v) => setSelected(v ? new Set(filtered.map((r) => r.id)) : new Set())} /> Select all visible</label>
        )}
      </div>

      {/* Bulk bar */}
      {selected.size > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-[#23864f]/30 bg-[#23864f] px-3 py-2 text-sm text-white shadow-md">
          <span className="font-medium">{selected.size} selected</span>
          <span className="mx-1 h-4 w-px bg-white/30" />
          <select disabled={busy} defaultValue="" onChange={(e) => { if (e.target.value) { runBulk({ assistAssignee: e.target.value === '__none' ? '' : e.target.value }, 'Assigned'); e.target.value = ''; } }} className="h-8 appearance-auto rounded-md border-0 px-2 text-sm font-medium !text-[#181e25] !bg-white" style={{ color: '#181e25', backgroundColor: '#ffffff', colorScheme: 'light' }}>
            <option value="">Assign to…</option>
            <option value="__none">Unassigned</option>
            {assignees.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select disabled={busy} defaultValue="" onChange={(e) => { if (e.target.value) { runBulk({ status: e.target.value }, 'Status changed'); e.target.value = ''; } }} className="h-8 appearance-auto rounded-md border-0 px-2 text-sm font-medium !text-[#181e25] !bg-white" style={{ color: '#181e25', backgroundColor: '#ffffff', colorScheme: 'light' }}>
            <option value="">Set status…</option>
            {STATUS_OPTIONS.filter((o) => o.value !== 'live').map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto inline-flex items-center gap-1 text-xs text-white/80 hover:text-white"><X className="h-3.5 w-3.5" /> Clear</button>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyQueue scope={scope} hasFilters={activeFilters.length > 0 || !!q} onClear={clearFilters} onAll={() => setScope('all')} />
      ) : view === 'list' ? (
        <div className="space-y-3">
          {groups.map((g, gi) => (
            <section key={g.userId} className="overflow-hidden rounded-xl border border-[#181e25]/10 bg-white shadow-sm">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#181e25]/10 bg-[#fcfcfc] px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#23864f]/10 text-xs font-semibold text-[#23864f]">{initials(g.np.name)}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[#181e25]">{g.np.name}</span>
                      <span className="rounded-full border border-[#181e25]/15 px-1.5 py-px text-[10px] uppercase tracking-wide text-[#181e25]/60">{PLAN_LABEL[g.np.plan] || g.np.plan}</span>
                    </div>
                    <div className="truncate text-xs text-[#181e25]/55">{g.np.practiceName || 'No practice name yet'}{g.np.city ? ` · ${g.np.city}` : ''}{g.np.states?.length ? ` · ${g.np.states.join(', ')}` : ''} · {g.np.email}</div>
                    <ProvisionedEmailChip np={g.np} />
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#181e25]/55">
                  <span className={`font-medium ${g.np.completeness >= 75 ? 'text-emerald-700' : g.np.completeness >= 50 ? 'text-amber-700' : 'text-red-700'}`}>Profile {g.np.completeness}%</span>
                  <span>{g.rows.length} director{g.rows.length === 1 ? 'y' : 'ies'}</span>
                </div>
              </header>
              <ul className="divide-y divide-[#181e25]/5">
                {g.rows.map((r, ri) => (
                  <li key={r.id} className={`flex flex-wrap items-center gap-3 px-4 py-2.5 transition hover:bg-[#f6f3ee]/60 ${selected.has(r.id) ? 'bg-[#23864f]/5' : ''} ${ageBucket(r, sla) === 'overdue' ? 'border-l-2 border-l-red-400' : ''}`}>
                    <Checkbox checked={selected.has(r.id)} onCheckedChange={() => toggleSel(r.id)} aria-label={`Select ${r.publisherName}`} />
                    <button type="button" onClick={() => onOpen(r)} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-left sm:flex-nowrap">
                      <span className="w-full truncate text-sm font-medium text-[#181e25] sm:w-40 sm:shrink-0">{r.publisherName}</span>
                      <StatusChip status={r.status} />
                      <AgeChip row={r} sla={sla} />
                      <span className="hidden min-w-0 flex-1 truncate text-xs text-[#181e25]/55 md:inline">{r.npUpdate ? `“${r.npUpdate}”` : r.npNote ? `NP: ${r.npNote}` : r.status === 'live' ? `Live ${fmtDate(r.markedLiveAt)}` : 'No update sent yet'}</span>
                    </button>
                    <AssignSelect row={r} reps={assignees} busy={busy} onOpen={onOpen} onAssign={(rep) => quick(r, { kind: 'queue', id: r.id, assistAssignee: rep }, rep ? `Assigned to ${rep}` : 'Unassigned')} />
                    <div className="flex items-center gap-1">
                      {r.status === 'assist_in_progress' && <Button type="button" size="sm" variant="outline" disabled={busy} className="h-7 border-[#181e25]/15 text-xs" onClick={() => quick(r, { kind: 'queue', id: r.id, status: 'needs_np_action' }, 'Waiting on the practice')}>Needs NP</Button>}
                      {r.status === 'needs_np_action' && <Button type="button" size="sm" variant="outline" disabled={busy} className="h-7 border-[#181e25]/15 text-xs" onClick={() => quick(r, { kind: 'queue', id: r.id, status: 'assist_in_progress' }, 'Resumed')}>Resume</Button>}
                      {OPEN_STATUSES.includes(r.status) && <Button type="button" size="sm" variant="outline" className="h-7 gap-1 border-emerald-300 text-xs text-emerald-800 hover:bg-emerald-50" onClick={() => onOpen(r)}><CheckCircle2 className="h-3 w-3" /> Live</Button>}
                      <button type="button" onClick={() => onOpen(r)} aria-label="Open request" data-coach={gi === 0 && ri === 0 ? 'lo-row-open' : undefined} className="rounded p-1 text-[#181e25]/50 hover:bg-[#f6f3ee] hover:text-[#181e25]"><ChevronRight className="h-4 w-4" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <Board rows={filtered} sla={sla} onOpen={onOpen} onSaved={onSaved} />
      )}
    </div>
  );
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
}

// Highlighted provisioned practice email with click-to-copy — this is the address
// ops should register on directory platforms so replies land in the member's inbox.
function ProvisionedEmailChip({ np }: { np: QueueRow['np'] }) {
  const [copied, setCopied] = useState(false);
  if (!np.provisionedEmail) {
    return (
      <div className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-dashed border-[#181e25]/15 bg-[#fafafa] px-2 py-1 text-[11px] text-[#181e25]/45">
        <Mail className="h-3 w-3" /> Practice email not provisioned yet
      </div>
    );
  }
  const copy = () => {
    navigator.clipboard.writeText(np.provisionedEmail!);
    setCopied(true);
    toast.success('Registration email copied');
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={copy}
      title="Copy — use this email to register on directory platforms"
      className="group mt-1 inline-flex max-w-full items-center gap-1.5 rounded-md border border-[#0ea5a4]/30 bg-[#0ea5a4]/10 px-2 py-1 text-[11px] font-medium text-[#0b7c78] transition hover:bg-[#0ea5a4]/20"
    >
      <Mail className="h-3 w-3 shrink-0" />
      <span className="truncate font-mono">{np.provisionedEmail}</span>
      <span className="shrink-0 rounded bg-white/70 px-1 py-px text-[9px] uppercase tracking-wide">Register with this</span>
      {copied ? <Check className="h-3 w-3 shrink-0" /> : <Copy className="h-3 w-3 shrink-0 opacity-60 group-hover:opacity-100" />}
    </button>
  );
}

function EmptyQueue({ scope, hasFilters, onClear, onAll }: { scope: Scope; hasFilters: boolean; onClear: () => void; onAll: () => void }) {
  return (
    <div className="rounded-xl border border-dashed border-[#181e25]/15 bg-white px-6 py-12 text-center">
      <Inbox className="mx-auto h-8 w-8 text-[#23864f]" />
      <h3 className="mt-3 text-sm font-semibold text-[#181e25]">{hasFilters ? 'Nothing matches these filters' : scope === 'open' ? 'Queue is clear' : 'No requests yet'}</h3>
      <p className="mx-auto mt-1 max-w-sm text-xs text-[#181e25]/55">{hasFilters ? 'Try widening the search or clearing a filter.' : scope === 'open' ? 'Every assisted request is live or waiting. New requests land here the moment a practice asks for help.' : 'Requests appear when a member completes done-for-you intake or asks for help on a directory.'}</p>
      <div className="mt-4 flex justify-center gap-2">
        {hasFilters && <Button type="button" size="sm" variant="outline" className="border-[#181e25]/15" onClick={onClear}>Clear filters</Button>}
        {!hasFilters && scope === 'open' && <Button type="button" size="sm" variant="outline" className="border-[#181e25]/15" onClick={onAll}>Show completed too</Button>}
      </div>
    </div>
  );
}

/* ---------------- Board ---------------- */

function Board({ rows, sla, onOpen, onSaved }: { rows: QueueRow[]; sla: number; onOpen: (r: QueueRow) => void; onSaved: () => void }) {
  const [active, setActive] = useState<QueueRow | null>(null);
  const [pending, setPending] = useState<Record<string, string>>({});
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragStart = (e: DragStartEvent) => setActive(rows.find((r) => r.id === e.active.id) || null);
  const onDragEnd = async (e: DragEndEvent) => {
    setActive(null);
    const row = rows.find((r) => r.id === e.active.id);
    const target = e.over?.id ? String(e.over.id) : null;
    if (!row || !target || !BOARD_COLUMNS.includes(target) || target === row.status) return;
    if (target === 'live' && !row.profileUrl) { toast.error('Open the request and paste the live URL before marking it live'); onOpen(row); return; }
    setPending((p) => ({ ...p, [row.id]: target }));
    try { await patchListings({ kind: 'queue', id: row.id, status: target }); toast.success(`Moved to ${statusLabel(target)}`); onSaved(); }
    catch (err: any) { toast.error(err?.message || 'Move failed'); }
    finally { setPending((p) => { const n = { ...p }; delete n[row.id]; return n; }); }
  };

  const colRows = (col: string) => rows.filter((r) => (pending[r.id] || r.status) === col);

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {BOARD_COLUMNS.map((col) => <Column key={col} id={col} rows={colRows(col)} sla={sla} onOpen={onOpen} />)}
      </div>
      <DragOverlay>{active ? <Card row={active} sla={sla} overlay /> : null}</DragOverlay>
    </DndContext>
  );
}

function Column({ id, rows, sla, onOpen }: { id: string; rows: QueueRow[]; sla: number; onOpen: (r: QueueRow) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`flex min-h-[240px] flex-col rounded-xl border bg-[#fcfcfc] transition ${isOver ? 'border-[#23864f] bg-[#23864f]/5' : 'border-[#181e25]/10'}`}>
      <div className="flex items-center justify-between px-3 py-2.5">
        <StatusChip status={id} />
        <span className="text-xs tabular-nums text-[#181e25]/55">{rows.length}</span>
      </div>
      <div className="flex-1 space-y-2 px-2 pb-2">
        {rows.length === 0 && <div className="rounded-lg border border-dashed border-[#181e25]/15 px-3 py-6 text-center text-xs text-[#181e25]/45">{id === 'live' ? 'Drop here when the profile is live' : 'Nothing here'}</div>}
        {rows.map((r) => <DraggableCard key={r.id} row={r} sla={sla} onOpen={onOpen} />)}
      </div>
    </div>
  );
}

function DraggableCard({ row, sla, onOpen }: { row: QueueRow; sla: number; onOpen: (r: QueueRow) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: row.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform) }} {...listeners} {...attributes} className={isDragging ? 'opacity-40' : ''}>
      <Card row={row} sla={sla} onOpen={onOpen} />
    </div>
  );
}

function Card({ row, sla, onOpen, overlay }: { row: QueueRow; sla: number; onOpen?: (r: QueueRow) => void; overlay?: boolean }) {
  const bucket = ageBucket(row, sla);
  return (
    <div
      role={onOpen ? 'button' : undefined}
      onClick={() => onOpen?.(row)}
      className={`cursor-grab rounded-lg border bg-white p-3 text-left shadow-sm transition active:cursor-grabbing ${overlay ? 'rotate-1 shadow-lg' : 'hover:shadow-md'} ${bucket === 'overdue' ? 'border-red-200' : 'border-[#181e25]/10'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-[#181e25]">{row.publisherName}</span>
        <AgeChip row={row} sla={sla} />
      </div>
      <div className="mt-1 truncate text-xs text-[#181e25]/75">{row.np.name}</div>
      <div className="truncate text-[11px] text-[#181e25]/50">{row.np.practiceName || row.np.email}</div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-[#181e25]/55">
        <span className="inline-flex items-center gap-1"><UserCircle2 className="h-3 w-3" />{row.assistAssignee || 'Unassigned'}</span>
        <span>{row.status === 'live' ? fmtDate(row.markedLiveAt) : fmtDate(row.assistRequestedAt)}</span>
      </div>
    </div>
  );
}

/** Inline "assign to a representative" control for a queue row. Saves immediately; falls back to the drawer when no reps are configured yet. */
function AssignSelect({ row, reps, busy, onAssign, onOpen }: { row: QueueRow; reps: string[]; busy: boolean; onAssign: (rep: string) => void; onOpen: (r: QueueRow) => void }) {
  const options = useMemo(() => { const set = new Set(reps); if (row.assistAssignee) set.add(row.assistAssignee); return [...set].sort(); }, [reps, row.assistAssignee]);
  if (options.length === 0) {
    return (
      <button type="button" onClick={() => onOpen(row)} className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#181e25]/20 px-2 py-1 text-xs text-[#181e25]/60 hover:bg-[#f6f3ee] hover:text-[#181e25]" title="Add reps in Settings, or type a name in the request">
        <UserCircle2 className="h-3.5 w-3.5" /> Assign
      </button>
    );
  }
  const unassigned = !row.assistAssignee;
  return (
    <label className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs ${unassigned ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-[#181e25]/10 bg-white text-[#181e25]/70'}`} title="Assign to a representative">
      <UserCircle2 className="h-3.5 w-3.5" />
      <select
        value={row.assistAssignee || ''}
        disabled={busy}
        onChange={(e) => onAssign(e.target.value)}
        aria-label={`Assign ${row.publisherName} for ${row.np.name}`}
        className="max-w-[9rem] cursor-pointer truncate border-0 bg-transparent p-0 text-xs focus:outline-none focus:ring-0"
      >
        <option value="">Unassigned</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}
