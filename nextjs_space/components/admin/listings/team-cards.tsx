'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ExternalLink, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { CopyButton, patchListings, type AutoAssign, type TeamRow } from './shared';

const TEAM_API = '/api/admin/fulfillment-team';

async function teamCall(method: 'POST' | 'PATCH', body: Record<string, unknown>) {
  const res = await fetch(TEAM_API, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.error || 'Request failed');
  return j as { tempPassword?: string };
}

/** Fulfillment-team logins: limited accounts that only see /fulfillment. */
export function TeamLoginsCard({ team, onSaved }: { team: TeamRow[]; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState<{ email: string; password: string } | null>(null);

  const add = async () => {
    if (!name.trim() || !email.trim()) { toast.error('Add a name and an email'); return; }
    setBusy('add');
    try {
      const j = await teamCall('POST', { name: name.trim(), email: email.trim() });
      setShown({ email: email.trim().toLowerCase(), password: j.tempPassword || '' });
      setName(''); setEmail('');
      toast.success('Login created');
      onSaved();
    } catch (e: any) { toast.error(e?.message || 'Could not create the login'); } finally { setBusy(null); }
  };

  const act = async (m: TeamRow, action: 'reset_password' | 'disable' | 'enable') => {
    if (action === 'disable' && !window.confirm(`Switch off ${m.name}'s login? Their open requests go back to the shared list.`)) return;
    setBusy(m.id + action);
    try {
      const j = await teamCall('PATCH', { id: m.id, action });
      if (j.tempPassword) setShown({ email: m.email, password: j.tempPassword });
      toast.success(action === 'reset_password' ? 'New password made' : action === 'disable' ? 'Login switched off' : 'Login switched on');
      onSaved();
    } catch (e: any) { toast.error(e?.message || 'Failed'); } finally { setBusy(null); }
  };

  const changeEmail = async (m: TeamRow) => {
    const next = window.prompt(`New email for ${m.name}. They will sign in with it, and task emails go there.`, /\.local$/i.test(m.email) ? '' : m.email);
    if (next === null || !next.trim() || next.trim().toLowerCase() === m.email) return;
    setBusy(m.id + 'set_email');
    try {
      await teamCall('PATCH', { id: m.id, action: 'set_email', email: next.trim() });
      toast.success(`${m.name} now signs in with ${next.trim().toLowerCase()}`);
      onSaved();
    } catch (e: any) { toast.error(e?.message || 'Could not change the email'); } finally { setBusy(null); }
  };

  return (
    <section className="rounded-xl border border-[#181e25]/10 bg-white p-5 shadow-sm lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#181e25]">Team logins</h2>
          <p className="mt-0.5 text-xs text-[#181e25]/55">People who do the directory leg work. They sign in on the normal login page and only see their fulfillment workspace — never the Admin Hub. They get an email when tasks are assigned to them.</p>
        </div>
        <a href="/fulfillment" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-[#1c6d41] hover:underline">See what they see <ExternalLink className="h-3 w-3" /></a>
      </div>

      {shown && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <div className="font-medium">Share these with them (shown once):</div>
          <div className="mt-1 flex flex-wrap items-center gap-2"><span>Email: <b>{shown.email}</b></span><CopyButton value={shown.email} /></div>
          <div className="mt-1 flex flex-wrap items-center gap-2"><span>Temporary password: <b className="font-mono">{shown.password}</b></span><CopyButton value={shown.password} /></div>
          <button type="button" onClick={() => setShown(null)} className="mt-2 text-xs underline">Done, hide it</button>
        </div>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="h-9" />
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email they will sign in with" className="h-9" />
        <Button type="button" size="sm" onClick={add} disabled={busy === 'add'} className="h-9 gap-1.5 bg-[#23864f] hover:bg-[#1c6d41]"><UserPlus className="h-3.5 w-3.5" /> {busy === 'add' ? 'Creating…' : 'Create login'}</Button>
      </div>

      {team.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-[#181e25]/15 px-3 py-4 text-center text-xs text-[#181e25]/50">No team logins yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#181e25]/10">
          {team.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#181e25]">{m.name} {!m.active && <span className="ml-1 rounded-full bg-[#181e25]/5 px-2 py-0.5 text-[11px] font-normal text-[#181e25]/60">switched off</span>}</div>
                <div className="text-xs text-[#181e25]/55">{m.email} · {m.open} open task{m.open === 1 ? '' : 's'}</div>
                {m.eligible === false && m.active && <div className="mt-0.5 text-[11px] text-amber-700">Placeholder email — auto-assign skips them and task emails can't reach them until you add a real one.</div>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" className="h-8 border-[#181e25]/15 text-xs" disabled={!!busy} onClick={() => changeEmail(m)}>Change email</Button>
                <Button type="button" size="sm" variant="outline" className="h-8 border-[#181e25]/15 text-xs" disabled={!!busy} onClick={() => act(m, 'reset_password')}>New password</Button>
                {m.active
                  ? <Button type="button" size="sm" variant="outline" className="h-8 border-red-200 text-xs text-red-700 hover:bg-red-50" disabled={!!busy} onClick={() => act(m, 'disable')}>Switch off</Button>
                  : <Button type="button" size="sm" variant="outline" className="h-8 border-[#181e25]/15 text-xs" disabled={!!busy} onClick={() => act(m, 'enable')}>Switch on</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Automatic delegation of requests nobody claimed. */
export function AutoAssignCard({ value, onSaved }: { value: AutoAssign; onSaved: () => void }) {
  const [enabled, setEnabled] = useState(value.enabled);
  const [hours, setHours] = useState(String(value.delayHours));
  const [busy, setBusy] = useState<'save' | 'now' | null>(null);
  const dirty = enabled !== value.enabled || hours !== String(value.delayHours);

  const save = async () => {
    const h = Number(hours);
    if (!Number.isFinite(h) || h < 0 || h > 168) { toast.error('Wait time must be between 0 and 168 hours'); return; }
    setBusy('save');
    try { await patchListings({ kind: 'settings', autoAssign: { enabled, delayHours: h } }); toast.success('Auto-assign saved'); onSaved(); }
    catch (e: any) { toast.error(e?.message || 'Save failed'); } finally { setBusy(null); }
  };
  const runNow = async () => {
    setBusy('now');
    try {
      const j = await patchListings({ kind: 'auto_assign_now' }) as { assigned?: number };
      toast.success(j.assigned ? `Assigned ${j.assigned} waiting request${j.assigned === 1 ? '' : 's'}` : 'Nothing waiting to assign');
      onSaved();
    } catch (e: any) { toast.error(e?.message || 'Failed'); } finally { setBusy(null); }
  };

  return (
    <section className="rounded-xl border border-[#181e25]/10 bg-white p-5 shadow-sm lg:col-span-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#181e25]">Auto-assign</h2>
          <p className="mt-0.5 text-xs text-[#181e25]/55">One shared list. Delegate a request yourself with the Assignee field; anything nobody has after the wait time goes to the team member with the fewest open tasks.</p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Auto-assign on or off" />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-[#181e25]/70">Wait</span>
        <Input type="number" min={0} max={168} value={hours} onChange={(e) => setHours(e.target.value)} className="h-9 w-20" disabled={!enabled} />
        <span className="text-sm text-[#181e25]/70">hours before assigning</span>
        <div className="ml-auto flex gap-2">
          <Button type="button" size="sm" variant="outline" className="border-[#181e25]/15" onClick={runNow} disabled={!!busy}>{busy === 'now' ? 'Assigning…' : 'Assign waiting requests now'}</Button>
          <Button type="button" size="sm" onClick={save} disabled={!!busy || !dirty} className="bg-[#23864f] hover:bg-[#1c6d41]">{busy === 'save' ? 'Saving…' : 'Save'}</Button>
        </div>
      </div>
    </section>
  );
}
