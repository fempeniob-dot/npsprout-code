'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { CheckCircle2, Circle, ExternalLink, ShieldCheck } from 'lucide-react';
import { fmtDate, type AuditRow, type ChecklistItem, type RegistryRow } from './shared';

export function ChecklistTab({ items, onSaved }: { items: ChecklistItem[]; onSaved: () => void }) {
  const done = items.filter((i) => i.done).length;
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#181e25]/10 bg-[#23864f] p-5 text-white">
        <div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck className="h-4 w-4" /> Must complete before assisted listings go live</div>
        <p className="mt-1 text-sm text-white/75">These are the one-time company-side tasks that unblock the assisted lane. {done}/{items.length} done. Items marked <span className="rounded bg-white/15 px-1.5 py-0.5 text-xs">auto</span> are detected from the environment and cannot be unchecked.</p>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/20"><div className="h-full bg-white" style={{ width: `${items.length ? Math.round((done / items.length) * 100) : 0}%` }} /></div>
      </div>
      {items.map((item) => <ChecklistCard key={item.id} item={item} onSaved={onSaved} />)}
    </div>
  );
}

function ChecklistCard({ item, onSaved }: { item: ChecklistItem; onSaved: () => void }) {
  const [note, setNote] = useState(item.note || '');
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(!item.done);
  useEffect(() => { setNote(item.note || ''); }, [item.note]);

  const patch = async (payload: { done?: boolean; note?: string }) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/listings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'checklist', itemId: item.id, done: payload.done ?? item.done, note: payload.note ?? note }) });
      if (!res.ok) throw new Error(await res.text());
      toast.success('Checklist updated');
      onSaved();
    } catch (e: any) { console.error('[admin/listings] checklist failed', e); toast.error('Update failed'); } finally { setSaving(false); }
  };

  return (
    <div className={`rounded-xl border bg-white ${item.done ? 'border-[#181e25]/10' : 'border-[#23864f]/30'}`}>
      <div className="flex items-start gap-3 p-4">
        <button
          type="button" disabled={item.auto || saving} onClick={() => patch({ done: !item.done })}
          className="mt-0.5 shrink-0 text-[#23864f] disabled:opacity-60" aria-label={item.done ? 'Mark not done' : 'Mark done'}
        >
          {item.done ? <CheckCircle2 className="h-6 w-6" /> : <Circle className="h-6 w-6" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setExpanded((e) => !e)} className={`text-left font-semibold ${item.done ? 'text-[#181e25]/60 line-through' : 'text-[#181e25]'}`}>{item.title}</button>
            {item.auto && <span className="rounded bg-[#23864f]/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#23864f]">auto</span>}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#181e25]/60">
            <span><span className="font-medium text-[#181e25]/80">Owner:</span> {item.owner}</span>
            <span><span className="font-medium text-[#181e25]/80">Estimate:</span> {item.estimate}</span>
            <span><span className="font-medium text-[#181e25]/80">Blocks:</span> {item.blocks}</span>
          </div>
          {item.done && (item.by || item.at) && <div className="mt-1 text-xs text-[#181e25]/50">Completed {item.by ? `by ${item.by} ` : ''}{item.at ? `on ${fmtDate(item.at)}` : ''}</div>}
          {item.tickedButMissing && <div className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">Ticked by hand{item.by ? ` by ${item.by}` : ''}{item.at ? ` on ${fmtDate(item.at)}` : ''}, but the key is missing — this stays "not done" until the key is set.</div>}
        </div>
        <button type="button" onClick={() => setExpanded((e) => !e)} className="text-xs text-[#23864f] underline-offset-2 hover:underline">{expanded ? 'Collapse' : 'Instructions'}</button>
      </div>
      {expanded && (
        <div className="border-t border-[#181e25]/10 bg-[#fcfcfc] p-4">
          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-[#181e25]/55">Step-by-step</div>
              <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-[#181e25]/85">{item.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              {item.links?.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.links.map((l) => <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-[#181e25]/15 bg-white px-2.5 py-1 text-xs text-[#23864f] hover:bg-[#f6f3ee]">{l.label} <ExternalLink className="h-3 w-3" /></a>)}
                </div>
              ) : null}
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-[#181e25]/55">Notes</div>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} className="mt-2 bg-white" placeholder="Account emails, org IDs, who owns the login, blockers…" />
              <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => patch({ note })} className="mt-2 border-[#181e25]/15">{saving ? 'Saving…' : 'Save note'}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Registry ---------------- */

export function RegistryTab({ rows, paused, onSaved }: { rows: RegistryRow[]; paused: string[]; onSaved: () => void }) {
  const [saving, setSaving] = useState<string | null>(null);
  const toggle = async (slug: string) => {
    const next = paused.includes(slug) ? paused.filter((s) => s !== slug) : [...paused, slug];
    setSaving(slug);
    try {
      const res = await fetch('/api/admin/listings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'paused', paused: next }) });
      if (!res.ok) throw new Error(await res.text());
      toast.success(next.includes(slug) ? 'Publisher paused for members' : 'Publisher re-enabled');
      onSaved();
    } catch (e: any) { console.error('[admin/listings] pause failed', e); toast.error('Update failed'); } finally { setSaving(null); }
  };
  return (
    <div className="overflow-hidden rounded-xl border border-[#181e25]/10 bg-white">
      <p className="border-b border-[#181e25]/10 px-4 py-3 text-sm text-[#181e25]/60">Pause a publisher if its terms change or a claim flow breaks; members see it as &ldquo;temporarily unavailable&rdquo;.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#f6f3ee] text-left text-xs uppercase tracking-wide text-[#181e25]/60">
            <tr>
              <th className="px-4 py-2 font-medium">Publisher</th><th className="px-4 py-2 font-medium">Tier</th><th className="px-4 py-2 font-medium">Lane</th><th className="px-4 py-2 font-medium">Min plan</th><th className="px-4 py-2 font-medium">Cost</th><th className="px-4 py-2 font-medium">Est.</th><th className="px-4 py-2 font-medium">Live</th><th className="px-4 py-2 font-medium">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#181e25]/10">
            {rows.map((r) => {
              const isPaused = paused.includes(r.slug);
              return (
                <tr key={r.slug} className={isPaused ? 'opacity-60' : ''}>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-[#181e25]">{r.name}</div>
                    {r.tosNote && <div className="text-[11px] text-[#181e25]/50">{r.tosNote}</div>}
                  </td>
                  <td className="px-4 py-2.5 capitalize text-[#181e25]/80">{r.tier}</td>
                  <td className="px-4 py-2.5 capitalize text-[#181e25]/80">{r.lane}</td>
                  <td className="px-4 py-2.5 capitalize text-[#181e25]/80">{r.minPlan}</td>
                  <td className="px-4 py-2.5 text-[#181e25]/80">{r.cost}</td>
                  <td className="px-4 py-2.5 text-[#181e25]/80">{r.estMinutes} min</td>
                  <td className="px-4 py-2.5 font-medium text-[#181e25]">{r.live}</td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button" role="switch" aria-checked={!isPaused} disabled={saving === r.slug} onClick={() => toggle(r.slug)}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${isPaused ? 'bg-[#181e25]/20' : 'bg-[#23864f]'}`}
                    >
                      <span className={`inline-block h-4 w-4 rounded-full bg-white transition ${isPaused ? 'translate-x-0.5' : 'translate-x-[18px]'}`} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Audits ---------------- */

export function AuditsTab({ rows }: { rows: AuditRow[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#181e25]/10 bg-white">
      <p className="border-b border-[#181e25]/10 px-4 py-3 text-sm text-[#181e25]/60">Latest 50 visibility audits. Public audits (from the marketing page) also create a lead on the admin account.</p>
      {rows.length === 0 ? <div className="p-10 text-center text-sm text-[#181e25]/60">No audits yet.</div> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#f6f3ee] text-left text-xs uppercase tracking-wide text-[#181e25]/60">
              <tr><th className="px-4 py-2 font-medium">Date</th><th className="px-4 py-2 font-medium">Name</th><th className="px-4 py-2 font-medium">Location</th><th className="px-4 py-2 font-medium">Score</th><th className="px-4 py-2 font-medium">Contact</th><th className="px-4 py-2 font-medium">Source</th></tr>
            </thead>
            <tbody className="divide-y divide-[#181e25]/10">
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 text-[#181e25]/80">{fmtDate(a.createdAt)}</td>
                  <td className="px-4 py-2.5 text-[#181e25]">{a.name}{a.credential ? <span className="text-[#181e25]/55">, {a.credential}</span> : null}</td>
                  <td className="px-4 py-2.5 text-[#181e25]/80">{[a.city, a.state].filter(Boolean).join(', ') || '—'}</td>
                  <td className="px-4 py-2.5 font-semibold text-[#181e25]">{a.score}</td>
                  <td className="px-4 py-2.5 text-[#181e25]/80">{a.user?.email || a.email || '—'}</td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-xs ${a.userId ? 'bg-[#23864f]/10 text-[#23864f]' : 'bg-[#f6f3ee] text-[#181e25]/70'}`}>{a.userId ? 'Member' : 'Public'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
