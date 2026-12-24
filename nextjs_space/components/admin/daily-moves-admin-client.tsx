'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  CalendarCheck, Plus, Pencil, Trash2, RefreshCw, BarChart3, Library, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface MoveTemplate {
  id: string;
  category: string;
  title: string;
  description: string;
  whyItAppears: string | null;
  actionType: string;
  points: number;
  difficulty: string;
  duration: string;
  proOnly: boolean;
  sortOrder: number;
  isActive: boolean;
}

interface Analytics {
  days: number;
  overall: {
    shown: number; do_now: number; later: number; not_relevant: number; completed: number;
    completionRate: number; actedRate: number;
  };
  perMove: Array<{
    actionType: string; title: string; category: string; isActive: boolean;
    shown: number; do_now: number; later: number; not_relevant: number; completed: number;
    completionRate: number;
  }>;
}

const CATEGORY_OPTIONS = [
  'Referral Building', 'Networking & Relationship', 'Community Engagement',
  'Content & Visibility', 'Bio & Profile Updates', 'Website & Digital Presence',
  'Reviews & Reputation', 'Other',
];

const emptyDraft = (): MoveTemplate => ({
  id: '', category: 'Referral Building', title: '', description: '', whyItAppears: '',
  actionType: '', points: 10, difficulty: 'easy', duration: '5 min', proOnly: false,
  sortOrder: 0, isActive: true,
});

function Header() {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#23864f]">Member engagement · Daily Moves</div>
      <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-gray-900">
        <CalendarCheck className="h-6 w-6 text-[#2c7d5b]" /> Daily Moves
      </h1>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-gray-500">
        Manage the library of daily marketing tasks members see, and track how each one performs
        through the suggestion pipeline — shown, acted on, snoozed, dismissed, and completed.
      </p>
    </div>
  );
}

export function DailyMovesAdminClient() {
  const [tab, setTab] = useState<'library' | 'analytics'>('library');
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-1">
      <Header />
      <div className="flex gap-1 border-b border-gray-200">
        <TabButton active={tab === 'library'} onClick={() => setTab('library')} icon={Library} label="Library" />
        <TabButton active={tab === 'analytics'} onClick={() => setTab('analytics')} icon={BarChart3} label="Analytics" />
      </div>
      {tab === 'library' ? <LibraryTab /> : <AnalyticsTab />}
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: typeof Library; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`-mb-px flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
        active ? 'border-[#2c7d5b] text-[#2c7d5b]' : 'border-transparent text-gray-500 hover:text-gray-800'
      }`}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
}

/* ------------------------------- Library tab ------------------------------- */

function LibraryTab() {
  const [templates, setTemplates] = useState<MoveTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<MoveTemplate | null>(null);
  const [deleting, setDeleting] = useState<MoveTemplate | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/daily-moves');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setTemplates(data.templates ?? []);
    } catch {
      toast.error('Could not load the Daily Moves library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleActive = async (t: MoveTemplate) => {
    setSavingId(t.id);
    try {
      const res = await fetch(`/api/admin/daily-moves/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !t.isActive }),
      });
      if (!res.ok) throw new Error();
      setTemplates((prev) => prev.map((x) => (x.id === t.id ? { ...x, isActive: !t.isActive } : x)));
      toast.success(`“${t.title}” ${!t.isActive ? 'activated' : 'deactivated'}.`);
    } catch {
      toast.error('Could not update the move.');
    } finally {
      setSavingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      const res = await fetch(`/api/admin/daily-moves/${deleting.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setTemplates((prev) => prev.filter((x) => x.id !== deleting.id));
      toast.success(`Deleted “${deleting.title}”.`);
    } catch {
      toast.error('Could not delete the move.');
    } finally {
      setDeleting(null);
    }
  };

  const activeCount = templates.filter((t) => t.isActive).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-500">
          {loading ? 'Loading…' : <><span className="font-semibold text-gray-800">{activeCount}</span> active · {templates.length} total</>}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" className="bg-[#2c7d5b] hover:bg-[#246b4d]" onClick={() => setEditing(emptyDraft())}>
            <Plus className="mr-1.5 h-4 w-4" /> Add move
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">Move</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Effort</th>
              <th className="px-4 py-3 font-semibold">Points</th>
              <th className="px-4 py-3 font-semibold">Plan</th>
              <th className="px-4 py-3 font-semibold">Active</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-400"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
            ) : templates.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-400">No moves yet. Click “Add move” to create one.</td></tr>
            ) : (
              templates.map((t) => (
                <tr key={t.id} className={`border-b border-gray-100 last:border-0 ${t.isActive ? '' : 'bg-gray-50/60'}`}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{t.title || <span className="text-gray-400">(untitled)</span>}</div>
                    <div className="mt-0.5 max-w-sm truncate text-xs text-gray-400">{t.actionType}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{t.category}</td>
                  <td className="px-4 py-3 text-gray-600">{t.duration} · {t.difficulty}</td>
                  <td className="px-4 py-3 text-gray-600">{t.points}</td>
                  <td className="px-4 py-3">
                    {t.proOnly
                      ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">Pro</span>
                      : <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">All</span>}
                  </td>
                  <td className="px-4 py-3">
                    <Switch checked={t.isActive} disabled={savingId === t.id} onCheckedChange={() => toggleActive(t)} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(t)} aria-label="Edit">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:text-red-600" onClick={() => setDeleting(t)} aria-label="Delete">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <MoveEditor
          draft={editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setTemplates((prev) => {
              const exists = prev.some((x) => x.id === saved.id);
              return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev];
            });
            setEditing(null);
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this move?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleting?.title}” will be removed from the library. Members’ past completions are kept.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MoveEditor({ draft, onClose, onSaved }: { draft: MoveTemplate; onClose: () => void; onSaved: (t: MoveTemplate) => void }) {
  const isNew = !draft.id;
  const [form, setForm] = useState<MoveTemplate>(draft);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof MoveTemplate>(k: K, v: MoveTemplate[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.title.trim() || !form.actionType.trim() || !form.category.trim()) {
      toast.error('Title, category and action type are required.');
      return;
    }
    setSaving(true);
    try {
      const url = isNew ? '/api/admin/daily-moves' : `/api/admin/daily-moves/${form.id}`;
      const res = await fetch(url, {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: form.category, title: form.title, description: form.description,
          whyItAppears: form.whyItAppears, actionType: form.actionType, points: Number(form.points),
          difficulty: form.difficulty, duration: form.duration, proOnly: form.proOnly,
          sortOrder: Number(form.sortOrder), isActive: form.isActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(data?.error || 'Could not save the move.'); return; }
      toast.success(isNew ? 'Move created.' : 'Move updated.');
      onSaved(data.template);
    } catch {
      toast.error('Could not save the move.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add a Daily Move' : 'Edit Daily Move'}</DialogTitle>
          <DialogDescription>
            Members see the title, the “why this appears” line, and the effort. Keep each move to one clear action.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Email one therapist for referrals" />
          </div>
          <div className="space-y-1.5">
            <Label>Action / description</Label>
            <Textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={2} placeholder="The single step the member takes." />
          </div>
          <div className="space-y-1.5">
            <Label>Why this appears</Label>
            <Textarea value={form.whyItAppears ?? ''} onChange={(e) => set('whyItAppears', e.target.value)} rows={2} placeholder="The reason shown to the member for seeing this move." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <select className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm" value={form.category} onChange={(e) => set('category', e.target.value)}>
                {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Action type (unique id)</Label>
              <Input value={form.actionType} onChange={(e) => set('actionType', e.target.value.replace(/\s+/g, '_').toLowerCase())} placeholder="referral_research" disabled={!isNew} />
              {!isNew && <p className="text-[11px] text-gray-400">Locked — it links members’ completions.</p>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Duration</Label>
              <Input value={form.duration} onChange={(e) => set('duration', e.target.value)} placeholder="5 min" />
            </div>
            <div className="space-y-1.5">
              <Label>Difficulty</Label>
              <select className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm" value={form.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
                <option value="easy">easy</option>
                <option value="medium">medium</option>
                <option value="hard">hard</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Points</Label>
              <Input type="number" value={form.points} onChange={(e) => set('points', Number(e.target.value))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Sort order</Label>
              <Input type="number" value={form.sortOrder} onChange={(e) => set('sortOrder', Number(e.target.value))} />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2.5">
            <div>
              <Label className="cursor-pointer">Pro only</Label>
              <p className="text-[11px] text-gray-400">Show this move only to Pro members.</p>
            </div>
            <Switch checked={form.proOnly} onCheckedChange={(v) => set('proOnly', v)} />
          </div>
          <div className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2.5">
            <div>
              <Label className="cursor-pointer">Active</Label>
              <p className="text-[11px] text-gray-400">Active moves are eligible to appear for members.</p>
            </div>
            <Switch checked={form.isActive} onCheckedChange={(v) => set('isActive', v)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button className="bg-[#2c7d5b] hover:bg-[#246b4d]" onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            {isNew ? 'Create move' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------ Analytics tab ------------------------------ */

const RANGES = [
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
];

function AnalyticsTab() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (d: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/daily-moves/analytics?days=${d}`);
      if (!res.ok) throw new Error();
      setData(await res.json());
    } catch {
      toast.error('Could not load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(days); }, [days, load]);

  const o = data?.overall;
  const funnel = useMemo(() => {
    if (!o) return [];
    return [
      { label: 'Shown', value: o.shown, color: 'bg-gray-400' },
      { label: 'Acted (Do now + Completed)', value: o.do_now + o.completed, color: 'bg-blue-500' },
      { label: 'Completed', value: o.completed, color: 'bg-[#2c7d5b]' },
      { label: 'Later (snoozed)', value: o.later, color: 'bg-amber-400' },
      { label: 'Not relevant (dismissed)', value: o.not_relevant, color: 'bg-rose-400' },
    ];
  }, [o]);
  const max = Math.max(1, ...funnel.map((f) => f.value));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.days}
              onClick={() => setDays(r.days)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                days === r.days ? 'bg-[#2c7d5b] text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => load(days)} disabled={loading}>
          <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {loading ? (
        <div className="py-16 text-center text-gray-400"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div>
      ) : !data || !o ? (
        <div className="py-16 text-center text-gray-400">No data yet.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <StatCard label="Shown" value={o.shown} />
            <StatCard label="Do now" value={o.do_now} />
            <StatCard label="Completed" value={o.completed} accent />
            <StatCard label="Acted rate" value={`${o.actedRate}%`} />
            <StatCard label="Completion rate" value={`${o.completionRate}%`} accent />
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-gray-800">Pipeline (last {data.days} days)</h3>
            <div className="space-y-3">
              {funnel.map((f) => (
                <div key={f.label} className="flex items-center gap-3">
                  <div className="w-56 flex-shrink-0 text-sm text-gray-600">{f.label}</div>
                  <div className="h-6 flex-1 overflow-hidden rounded bg-gray-100">
                    <div className={`h-full ${f.color} transition-all`} style={{ width: `${(f.value / max) * 100}%` }} />
                  </div>
                  <div className="w-12 flex-shrink-0 text-right text-sm font-semibold text-gray-800">{f.value}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3 font-semibold">Move</th>
                  <th className="px-4 py-3 text-right font-semibold">Shown</th>
                  <th className="px-4 py-3 text-right font-semibold">Do now</th>
                  <th className="px-4 py-3 text-right font-semibold">Completed</th>
                  <th className="px-4 py-3 text-right font-semibold">Later</th>
                  <th className="px-4 py-3 text-right font-semibold">Not relevant</th>
                  <th className="px-4 py-3 text-right font-semibold">Completion</th>
                </tr>
              </thead>
              <tbody>
                {data.perMove.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-gray-400">No interactions recorded in this window yet.</td></tr>
                ) : (
                  data.perMove.map((m) => (
                    <tr key={m.actionType} className="border-b border-gray-100 last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-medium text-gray-900">
                          {m.title}
                          {!m.isActive && <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">inactive</span>}
                        </div>
                        <div className="text-xs text-gray-400">{m.category}</div>
                      </td>
                      <td className="px-4 py-3 text-right text-gray-600">{m.shown}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{m.do_now}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#2c7d5b]">{m.completed}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{m.later}</td>
                      <td className="px-4 py-3 text-right text-gray-600">{m.not_relevant}</td>
                      <td className="px-4 py-3 text-right font-semibold text-gray-800">{m.completionRate}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number | string; accent?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${accent ? 'border-[#46b486]/40 bg-[#eef8f3]' : 'border-gray-200 bg-white'}`}>
      <div className={`text-2xl font-bold ${accent ? 'text-[#2c7d5b]' : 'text-gray-900'}`}>{value}</div>
      <div className="mt-0.5 text-xs text-gray-500">{label}</div>
    </div>
  );
}
