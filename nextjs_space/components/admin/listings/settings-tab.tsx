'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Plus, X } from 'lucide-react';
import { patchListings, type AutoAssign, type TeamRow } from './shared';
import { AutoAssignCard, TeamLoginsCard } from './team-cards';

export function SettingsTab({ sla, reps, team = [], autoAssign, onSaved }: { sla: number; reps: string[]; team?: TeamRow[]; autoAssign?: AutoAssign; onSaved: () => void }) {
  const [slaDays, setSlaDays] = useState(String(sla));
  const [list, setList] = useState<string[]>(reps);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const dirty = slaDays !== String(sla) || JSON.stringify(list) !== JSON.stringify(reps);

  const addRep = () => {
    const v = draft.trim();
    if (!v) return;
    if (list.some((r) => r.toLowerCase() === v.toLowerCase())) { toast.error('That rep is already listed'); return; }
    setList((l) => [...l, v]); setDraft('');
  };

  const save = async () => {
    const n = Number(slaDays);
    if (!Number.isFinite(n) || n < 1 || n > 60) { toast.error('SLA must be between 1 and 60 days'); return; }
    setSaving(true);
    try { await patchListings({ kind: 'settings', slaDays: n, reps: list }); toast.success('Settings saved'); onSaved(); }
    catch (e: any) { console.error('[admin/listings] settings failed', e); toast.error(e?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TeamLoginsCard team={team} onSaved={onSaved} />
      {autoAssign && <AutoAssignCard key={`${autoAssign.enabled}|${autoAssign.delayHours}`} value={autoAssign} onSaved={onSaved} />}
      <section className="rounded-xl border border-[#181e25]/10 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-[#181e25]">Service-level target</h2>
        <p className="mt-0.5 text-xs text-[#181e25]/55">Requests open longer than this are flagged “Past SLA”, pinned to the top of the queue and counted on the Overview.</p>
        <label className="mt-4 block text-xs text-[#181e25]/60">
          Days from request to live
          <div className="mt-1 flex items-center gap-2">
            <Input type="number" min={1} max={60} value={slaDays} onChange={(e) => setSlaDays(e.target.value)} className="h-9 w-24" />
            <span className="text-sm text-[#181e25]/70">days</span>
          </div>
        </label>
        <p className="mt-3 text-[11px] text-[#181e25]/50">Rule of thumb: most directories approve within 1–3 business days once submitted, so 5 days leaves room for one round-trip with the practice.</p>
      </section>

      <section className="rounded-xl border border-[#181e25]/10 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-[#181e25]">Extra assignee names (no login)</h2>
        <p className="mt-0.5 text-xs text-[#181e25]/55">Team logins above appear in the Assignee dropdown automatically. Add names here only for people who don’t sign in.</p>
        <div className="mt-4 flex gap-2">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRep(); } }} placeholder="Add a rep name" className="h-9" />
          <Button type="button" variant="outline" size="sm" className="h-9 gap-1 border-[#181e25]/15" onClick={addRep}><Plus className="h-3.5 w-3.5" /> Add</Button>
        </div>
        {list.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-[#181e25]/15 px-3 py-4 text-center text-xs text-[#181e25]/50">No reps yet. Until you add some, the Assignee field accepts free text.</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {list.map((r) => (
              <li key={r} className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f3ee] px-3 py-1 text-sm text-[#181e25]">
                {r}
                <button type="button" aria-label={`Remove ${r}`} onClick={() => setList((l) => l.filter((x) => x !== r))} className="rounded-full p-0.5 text-[#181e25]/50 hover:bg-[#181e25]/10 hover:text-[#181e25]"><X className="h-3 w-3" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex items-center justify-end gap-3 lg:col-span-2">
        <span className="text-xs text-[#181e25]/55">{dirty ? 'Unsaved changes' : 'Everything is saved'}</span>
        <Button type="button" onClick={save} disabled={saving || !dirty} className="bg-[#23864f] hover:bg-[#063a5a]">{saving ? 'Saving…' : 'Save settings'}</Button>
      </div>
    </div>
  );
}
