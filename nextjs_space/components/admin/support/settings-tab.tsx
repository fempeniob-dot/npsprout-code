'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import type { SupportSettings } from '@/lib/support/settings';
import type { TeamMember } from './admin-support-client';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const API = '/api/admin/support';

function Card({ title, hint, children, onSave, saving, dirty }: { title: string; hint?: string; children: React.ReactNode; onSave?: () => void; saving?: boolean; dirty?: boolean }) {
  return (
    <section className="rounded-xl border border-[#181e25]/10 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#181e25]">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-[#181e25]/55">{hint}</p>}
        </div>
        {onSave && <Button size="sm" onClick={onSave} disabled={saving || !dirty} className="bg-[#23864f] text-white hover:bg-[#1c6d41]">{saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}</Button>}
      </div>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export function SettingsTab({ settings, team, onSaved }: { settings: SupportSettings; team: TeamMember[]; onSaved: () => void }) {
  const [form, setForm] = useState<SupportSettings>(settings);
  const [saving, setSaving] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [base, setBase] = useState(JSON.stringify(settings));

  useEffect(() => { setForm(settings); setBase(JSON.stringify(settings)); }, [settings]);

  const dirty = (keys: (keyof SupportSettings)[]) => {
    const b = JSON.parse(base) as SupportSettings;
    return keys.some((k) => JSON.stringify(b[k]) !== JSON.stringify(form[k]));
  };

  const save = async (section: string, keys: (keyof SupportSettings)[]) => {
    setSaving(section);
    try {
      const patch: Partial<SupportSettings> = {};
      for (const k of keys) (patch as any)[k] = form[k];
      if (patch.snippets) patch.snippets = patch.snippets.map((s) => s.trim()).filter(Boolean);
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'settings', patch }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not save');
      setForm(j.settings);
      setBase(JSON.stringify(j.settings));
      toast.success('Saved');
      onSaved();
    } catch (e: any) {
      toast.error(e?.message || 'Could not save');
    } finally { setSaving(null); }
  };

  const toggleAgent = async (m: TeamMember, enabled: boolean) => {
    setToggling(m.id);
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'set_agent', userId: m.id, enabled }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not update');
      toast.success(enabled ? `${m.name} can now answer support chats` : `${m.name} no longer sees support chats`);
      onSaved();
    } catch (e: any) {
      toast.error(e?.message || 'Could not update');
    } finally { setToggling(null); }
  };

  const oh = form.officeHours;
  const setOh = (p: Partial<SupportSettings['officeHours']>) => setForm({ ...form, officeHours: { ...oh, ...p } });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Support agents" hint="Only teammates switched on here see the Support Inbox and get new chats. Admins are always on.">
        <ul className="divide-y divide-[#181e25]/5">
          {team.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${m.state === 'online' ? 'bg-emerald-500' : m.state === 'away' ? 'bg-amber-400' : 'bg-[#181e25]/20'}`} aria-label={m.state} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-[#181e25]">{m.name} {m.isAdmin && <span className="ml-1 rounded-full bg-[#23864f]/10 px-1.5 text-[10px] font-medium text-[#23864f]">admin</span>}</div>
                <div className="truncate text-xs text-[#181e25]/50">{m.email}</div>
              </div>
              <Switch checked={m.supportAgent} disabled={m.isAdmin || toggling === m.id} onCheckedChange={(v) => toggleAgent(m, v)} aria-label={`Support chat for ${m.name}`} />
            </li>
          ))}
          {team.length === 0 && <li className="py-2 text-xs text-[#181e25]/55">No team logins yet. Add reps under People first.</li>}
        </ul>
        <div className="mt-3 flex items-center gap-3 border-t border-[#181e25]/5 pt-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-[#181e25]">Auto-assign new chats</div>
            <div className="text-xs text-[#181e25]/50">New chats go straight to the rep who is online with the fewest open chats (admins only if no rep is switched on). Off = chats wait in the queue until someone claims them.</div>
          </div>
          <Switch
            checked={form.autoAssign}
            disabled={saving === 'auto'}
            onCheckedChange={async (v) => {
              setForm({ ...form, autoAssign: v });
              setSaving('auto');
              try {
                const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'settings', patch: { autoAssign: v } }) });
                const j = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(j?.error || 'Could not save');
                setBase(JSON.stringify(j.settings));
                toast.success(v ? 'New chats will be auto-assigned' : 'Auto-assign is off');
                onSaved();
              } catch (e: any) {
                setForm({ ...form, autoAssign: !v });
                toast.error(e?.message || 'Could not save');
              } finally { setSaving(null); }
            }}
            aria-label="Auto-assign new chats"
          />
        </div>
      </Card>

      <Card title="Office hours & waiting time" hint="Outside these hours members see the away message instead of a live wait." onSave={() => save('hours', ['officeHours', 'slaMinutes', 'awayMessage'])} saving={saving === 'hours'} dirty={dirty(['officeHours', 'slaMinutes', 'awayMessage'])}>
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((d, i) => {
            const on = oh.days.includes(i);
            return (
              <button key={d} type="button" aria-pressed={on} onClick={() => setOh({ days: on ? oh.days.filter((x) => x !== i) : [...oh.days, i].sort() })} className={`min-h-[36px] rounded-md border px-3 text-xs font-medium ${on ? 'border-[#23864f] bg-[#23864f] text-white' : 'border-[#181e25]/15 bg-white text-[#181e25]/70'}`}>{d}</button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="text-xs text-[#181e25]/70">From<Input type="time" value={oh.start} onChange={(e) => setOh({ start: e.target.value })} className="mt-1" /></label>
          <label className="text-xs text-[#181e25]/70">To<Input type="time" value={oh.end} onChange={(e) => setOh({ end: e.target.value })} className="mt-1" /></label>
          <label className="col-span-2 text-xs text-[#181e25]/70 sm:col-span-1">Time zone<Input value={oh.tz} onChange={(e) => setOh({ tz: e.target.value })} className="mt-1" placeholder="Asia/Manila" /></label>
        </div>
        <label className="block text-xs text-[#181e25]/70">Mark a chat as late after (minutes)
          <Input type="number" min={1} max={240} value={form.slaMinutes} onChange={(e) => setForm({ ...form, slaMinutes: Math.max(1, Math.min(240, Number(e.target.value) || 1)) })} className="mt-1 w-32" />
        </label>
        <label className="block text-xs text-[#181e25]/70">Away message
          <Textarea value={form.awayMessage} onChange={(e) => setForm({ ...form, awayMessage: e.target.value })} rows={3} className="mt-1" />
        </label>
      </Card>

      <Card title="Quick replies" hint="Reps pick these from the reply box with one tap." onSave={() => save('snippets', ['snippets'])} saving={saving === 'snippets'} dirty={dirty(['snippets'])}>
        {form.snippets.map((s, i) => (
          <div key={i} className="flex items-start gap-2">
            <Textarea value={s} rows={2} onChange={(e) => setForm({ ...form, snippets: form.snippets.map((x, j) => (j === i ? e.target.value : x)) })} className="flex-1" aria-label={`Quick reply ${i + 1}`} />
            <button type="button" onClick={() => setForm({ ...form, snippets: form.snippets.filter((_, j) => j !== i) })} className="mt-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#181e25]/50 hover:bg-red-50 hover:text-red-700" aria-label="Remove quick reply"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        <Button type="button" size="sm" variant="outline" disabled={form.snippets.length >= 12} onClick={() => setForm({ ...form, snippets: [...form.snippets, ''] })} className="border-[#181e25]/15"><Plus className="mr-1 h-3.5 w-3.5" /> Add a quick reply</Button>
      </Card>

      <Card title="Ava's intro" hint="The first line members see when they open chat support." onSave={() => save('ava', ['avaIntro'])} saving={saving === 'ava'} dirty={dirty(['avaIntro'])}>
        <Textarea value={form.avaIntro} onChange={(e) => setForm({ ...form, avaIntro: e.target.value })} rows={3} />
      </Card>
    </div>
  );
}
