'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  RefreshCw, AlertTriangle, Plus, Archive, Save, Sparkles, CheckCircle2, ShieldCheck, ShieldAlert,
  Image as ImageIcon, ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { EngineBadge, EnginePanel } from '@/components/advanced/engine-review';
import type { EngineReport } from '@/lib/content-engine/types';

const ACCENT = '#23864f';

type Destination = { channel: string; label: string; status: string; canPublish: boolean; enabled: boolean; connected: boolean };
type Draft = { channel: string; body: string; status: string; complianceFlags: any[]; publishedUrl: string | null; reviewToken: string; reviewRequired?: boolean; revisions?: { action: string; body: string; at: string }[]; engine?: EngineReport | null };
type Campaign = {
  id: string; name: string; title: string; bodyHtml: string; sourceUrl: string; author: string;
  publishedAt: string | null; images: string[]; status: string; publishMode: string;
  scheduledFor: string | null; timezone: string; drafts: Draft[]; updatedAt: string; sourceToken: string;
  practice?: { name: string; source?: { verification: string } };
};
type NetworkData = { network: { id: string; name: string; archived: boolean }; destinations: Destination[]; campaigns: Campaign[] };

export function ContentNetworkEditorClient({ networkId }: { networkId: string }) {
  const { toast } = useToast();
  const [data, setData] = useState<NetworkData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [tab, setTab] = useState<string>('original');

  // editable Original Article form (mirrors active campaign)
  const [form, setForm] = useState<Partial<Campaign>>({});
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [railStatus, setRailStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [generating, setGenerating] = useState(false);
  const [draftBusy, setDraftBusy] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameVal, setRenameVal] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/content-network/networks/${networkId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const d: NetworkData = await res.json();
      setData(d);
      setRenameVal(d.network.name);
      setActiveCampaignId((prev) => prev || d.campaigns[0]?.id || null);
    } catch (e: any) {
      setError(e?.message || 'Could not load this network.');
    } finally {
      setLoading(false);
    }
  }, [networkId]);

  useEffect(() => { load(); }, [load]);

  const activeCampaign = useMemo(
    () => data?.campaigns.find((c) => c.id === activeCampaignId) || null,
    [data, activeCampaignId],
  );

  useEffect(() => {
    if (activeCampaign) {
      setForm({
        title: activeCampaign.title, bodyHtml: activeCampaign.bodyHtml, sourceUrl: activeCampaign.sourceUrl,
        author: activeCampaign.author, publishedAt: activeCampaign.publishedAt, images: activeCampaign.images,
      });
    }
  }, [activeCampaign?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const enabledDestinations = data?.destinations.filter((d) => d.enabled) || [];
  const draftByChannel = useMemo(() => {
    const m: Record<string, Draft> = {};
    (activeCampaign?.drafts || []).forEach((d) => { m[d.channel] = d; });
    return m;
  }, [activeCampaign]);

  const sourceDirty = !!activeCampaign && Object.entries(form).some(([key, value]) => JSON.stringify(value) !== JSON.stringify(activeCampaign[key as keyof Campaign]));
  const canGenerate = !!activeCampaign && !!form.title?.trim() && !!form.bodyHtml?.trim() && enabledDestinations.length > 0;

  async function createCampaign() {
    const n = (data?.campaigns.length || 0) + 1;
    try {
      const res = await fetch(`/api/admin/content-network/networks/${networkId}/campaigns`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: `Campaign ${n}` }),
      });
      if (!res.ok) throw new Error('Could not create campaign');
      const { campaign } = await res.json();
      await load();
      setActiveCampaignId(campaign.id);
      setTab('original');
      toast({ title: 'Campaign created' });
    } catch (e: any) {
      toast({ title: 'Failed', description: e?.message, variant: 'destructive' });
    }
  }

  async function saveCampaign(reload = true): Promise<Campaign | null> {
    if (!activeCampaign) return null;
    setSavingCampaign(true);
    try {
      const res = await fetch(`/api/admin/content-network/campaigns/${activeCampaign.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, expectedUpdatedAt: activeCampaign.updatedAt }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error || 'Save failed');
      const saved = (await res.json()).campaign as Campaign;
      setData(prev => prev && { ...prev, campaigns: prev.campaigns.map(c => c.id === saved.id ? saved : c) });
      if (reload) await load();
      toast({ title: 'Campaign saved' });
      return saved;
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Save failed', description: e?.message, variant: 'destructive' });
      return null;
    } finally {
      setSavingCampaign(false);
    }
  }

  async function toggleDestination(channel: string, enabled: boolean) {
    setRailStatus('saving');
    // optimistic
    setData((prev) => prev && { ...prev, destinations: prev.destinations.map((d) => d.channel === channel ? { ...d, enabled } : d) });
    try {
      const res = await fetch(`/api/admin/content-network/networks/${networkId}/destinations`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, enabled }),
      });
      if (!res.ok) throw new Error('Toggle failed');
      setRailStatus('saved');
      setTimeout(() => setRailStatus('idle'), 1200);
    } catch (e: any) {
      setRailStatus('idle');
      await load();
      toast({ title: 'Could not save', description: e?.message, variant: 'destructive' });
    }
  }

  async function savePublishing(patch: Partial<Campaign>) {
    if (!activeCampaign) return;
    setRailStatus('saving');
    try {
      const res = await fetch(`/api/admin/content-network/campaigns/${activeCampaign.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...patch, expectedUpdatedAt: activeCampaign.updatedAt }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Save failed');
      setData((prev) => prev && { ...prev, campaigns: prev.campaigns.map((c) => c.id === activeCampaign.id ? payload.campaign : c) });
      setRailStatus('saved');
      setTimeout(() => setRailStatus('idle'), 1200);
    } catch (e) {
      console.error(e); setRailStatus('idle');
      toast({ title: 'Planning date not saved', description: e instanceof Error ? e.message : 'Reload and retry.', variant: 'destructive' });
    }
  }

  async function generateDrafts() {
    if (!activeCampaign) return;
    setGenerating(true);
    try {
      const saved = await saveCampaign(false);
      if (!saved) return;
      const res = await fetch(`/api/admin/content-network/campaigns/${activeCampaign.id}/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: crypto.randomUUID(), sourceToken: saved.sourceToken }) });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error || 'Generation failed');
      await load();
      setTab('breakdown');
      const results = payload.results || [];
      const made = results.filter((r: any) => r.ok && !r.skipped).length;
      const kept = results.filter((r: any) => r.skipped).length;
      const failed = results.filter((r: any) => !r.ok).length;
      toast({ title: failed ? 'Generation partially completed' : made ? 'New drafts saved for review' : 'Existing drafts retained', description: `${made} created; ${kept} saved drafts skipped; ${failed} failed. Every new draft requires clinician review.`, ...(failed ? { variant: 'destructive' as const } : {}) });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Could not generate', description: e?.message, variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  }

  async function draftAction(channel: string, action: string, extra: Record<string, unknown> = {}) {
    if (!activeCampaign || draftBusy || sourceDirty) return;
    setDraftBusy(true);
    try {
      const res = await fetch(`/api/admin/content-network/campaigns/${activeCampaign.id}/drafts/${channel}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, expectedToken: draftByChannel[channel]?.reviewToken, ...extra }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error || 'Action failed');
      if (action === 'copy') {
        try { await navigator.clipboard.writeText(payload.draft.body); }
        catch (error) { console.error(error); await load(); throw new Error('Clipboard access was blocked. The review record was saved; try Export approved text instead.'); }
      }
      if (action === 'export') {
        const url = URL.createObjectURL(new Blob([`Approved text — manual posting only; not provider-confirmed\n\n${payload.draft.body}`], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a'); a.href = url; a.download = `approved-${channel}.txt`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      await load();
      toast({ title: action === 'approve' ? 'Draft approved for manual use' : action === 'record_manual' ? 'Manual post recorded — not provider-confirmed' : action === 'copy' ? 'Approved text copied' : action === 'export' ? 'Approved text exported' : 'Saved for review' });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Action failed', description: e?.message, variant: 'destructive' });
    } finally { setDraftBusy(false); }
  }

  async function renameNetwork() {
    if (!renameVal.trim()) return;
    setRenaming(true);
    try {
      const res = await fetch(`/api/admin/content-network/networks/${networkId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: renameVal.trim() }),
      });
      if (!res.ok) throw new Error('Rename failed');
      await load();
      toast({ title: 'Renamed' });
    } catch (e: any) {
      toast({ title: 'Rename failed', description: e?.message, variant: 'destructive' });
    } finally {
      setRenaming(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Skeleton className="h-8 w-64" />
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-96 lg:col-span-2" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertTriangle className="mx-auto h-7 w-7 text-red-500" />
        <p className="mt-3 text-sm text-red-700">{error || 'Not found.'}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={load}><RefreshCw className="mr-1.5 h-4 w-4" /> Retry</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link href="/admin/future-roadmaps/content-network/networks" className="text-xs font-medium" style={{ color: ACCENT }}>
        &larr; Content Network
      </Link>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">{data.network.name}</h1>
        <Button size="sm" onClick={createCampaign} style={{ background: ACCENT }}>
          <Plus className="mr-1.5 h-4 w-4" /> New campaign
        </Button>
      </div>

      <div className="mt-3 rounded-lg border p-3 text-xs text-gray-600" style={{ borderColor: `${ACCENT}22`, background: `${ACCENT}0a` }}>
        Admin-only manual pilot. No connected posting, automatic schedules or provider-confirmed delivery. Safety checks assist review; they are not a compliance certification. Practice context: {activeCampaign?.practice?.name || 'Not set'} (network creator’s saved profile; self-reported).
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Input value={renameVal} onChange={(e) => setRenameVal(e.target.value)} className="h-9 max-w-xs" />
        <Button variant="outline" size="sm" onClick={renameNetwork} disabled={renaming}>Rename</Button>
      </div>

      {data.campaigns.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed p-10 text-center">
          <p className="text-sm text-gray-500">No campaigns yet.</p>
          <Button className="mt-3" onClick={createCampaign} style={{ background: ACCENT }}><Plus className="mr-1.5 h-4 w-4" /> Create your first campaign</Button>
        </div>
      ) : (
        <>
          {data.campaigns.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {data.campaigns.map((c) => (
                <button key={c.id} onClick={() => { setActiveCampaignId(c.id); setTab('original'); }}
                  className={`rounded-full border px-3 py-1 text-xs ${c.id === activeCampaignId ? 'text-white' : 'text-gray-700'}`}
                  style={c.id === activeCampaignId ? { background: ACCENT, borderColor: ACCENT } : {}}>
                  {c.name}
                </button>
              ))}
            </div>
          )}

          <div className="mt-5 grid gap-6 lg:grid-cols-3">
            {/* Main column */}
            <div className="lg:col-span-2">
              {/* Channel pills */}
              <div className="flex flex-wrap gap-2">
                <ChannelPill label="Original Article" active={tab === 'original'} onClick={() => setTab('original')} />
                {data.destinations.map((d) => (
                  <ChannelPill key={d.channel} label={d.label} suffix={d.enabled ? undefined : 'Off'}
                    badge={draftByChannel[d.channel] ? draftByChannel[d.channel].status : undefined}
                    active={tab === d.channel} onClick={() => setTab(d.channel)} />
                ))}
                <ChannelPill label="Generated Breakdown" active={tab === 'breakdown'} onClick={() => setTab('breakdown')} />
              </div>

              {/* Action strip */}
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 p-3">
                <Button size="sm" onClick={() => saveCampaign()} disabled={savingCampaign || generating} style={{ background: ACCENT }}>
                  {savingCampaign ? <RefreshCw className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />} Save campaign
                </Button>
                <Button size="sm" variant="outline" onClick={generateDrafts} disabled={!canGenerate || generating}>
                  {generating ? <RefreshCw className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />} Generate drafts
                </Button>
                <span className="text-xs text-gray-500">
                  Generation saves the current article first and creates only missing channel drafts. Saved drafts are never replaced.
                </span>
              </div>

              {sourceDirty && tab !== 'original' && <p role="alert" className="mt-3 text-sm text-amber-800">Save the changed Original Article before reviewing or using a channel draft.</p>}
              {/* Panel */}
              <div className="mt-4">
                {tab === 'original' && <OriginalArticlePanel form={form} setForm={setForm} />}
                {tab === 'breakdown' && <BreakdownPanel drafts={activeCampaign?.drafts || []} destinations={data.destinations} onAction={draftAction} />}
                {tab !== 'original' && tab !== 'breakdown' && (
                  <DestinationPanel
                    dest={data.destinations.find((d) => d.channel === tab)!}
                    draft={draftByChannel[tab]}
                    onAction={draftAction}
                    busy={draftBusy || sourceDirty}
                  />
                )}
              </div>
            </div>

            {/* Right rail */}
            <div className="space-y-4">
              <div className="rounded-xl border bg-white" style={{ borderColor: `${ACCENT}22` }}>
                <div className="flex items-center justify-between rounded-t-xl px-4 py-2.5" style={{ background: `${ACCENT}0f` }}>
                  <h3 className="text-sm font-semibold" style={{ color: ACCENT }}>Distribute to</h3>
                  <span className="text-xs text-gray-500">{railStatus === 'saving' ? 'Saving…' : railStatus === 'saved' ? 'Saved' : ''}</span>
                </div>
                <div className="divide-y">
                  {data.destinations.map((d) => (
                    <label key={d.channel} className="flex cursor-pointer items-start justify-between gap-3 px-4 py-2.5">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{d.label}</div>
                        <div className="text-xs text-gray-500">{d.status}</div>
                      </div>
                      <Checkbox checked={d.enabled} onCheckedChange={(v) => toggleDestination(d.channel, Boolean(v))} />
                    </label>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border bg-white" style={{ borderColor: `${ACCENT}22` }}>
                <div className="rounded-t-xl px-4 py-2.5" style={{ background: `${ACCENT}0f` }}>
                  <h3 className="text-sm font-semibold" style={{ color: ACCENT }}>Manual-post planning</h3>
                </div>
                <div className="space-y-3 p-4">
                  <p className="text-xs text-gray-500">Planning notes only. No dispatcher or reminders run. Approve, copy/export, then post in your own account.</p>
                  <div>
                    <Label className="text-xs text-gray-600">Your intended timing</Label>
                    <RadioGroup
                      value={activeCampaign?.publishMode || 'schedule'}
                      onValueChange={(v) => savePublishing({ publishMode: v })}
                      className="mt-1.5 flex gap-4"
                    >
                      <div className="flex items-center gap-1.5"><RadioGroupItem value="schedule" id="pm-sch" /><Label htmlFor="pm-sch" className="text-sm font-normal">Plan a date</Label></div>
                      <div className="flex items-center gap-1.5"><RadioGroupItem value="now" id="pm-now" /><Label htmlFor="pm-now" className="text-sm font-normal">Manual / no date</Label></div>
                    </RadioGroup>
                  </div>
                  {activeCampaign?.publishMode === 'schedule' && (
                    <div>
                      <Label className="text-xs text-gray-600">Planning date (not queued)</Label>
                      <Input type="datetime-local"
                        defaultValue={activeCampaign?.scheduledFor ? new Date(activeCampaign.scheduledFor).toISOString().slice(0, 16) : ''}
                        onBlur={(e) => savePublishing({ scheduledFor: e.target.value ? new Date(e.target.value).toISOString() : null })}
                        className="mt-1 h-9" />
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    Timezone: {activeCampaign?.timezone || 'America/New_York'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function ChannelPill({ label, suffix, badge, active, onClick }: { label: string; suffix?: string; badge?: string; active: boolean; onClick: () => void }) {
  const badgeText = badge === 'needs_review' ? 'REVIEW' : badge === 'approved' ? 'APPROVED' : ['published', 'manually_posted'].includes(badge || '') ? 'MANUAL RECORD' : undefined;
  return (
    <button onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs transition ${active ? 'text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
      style={active ? { background: ACCENT, borderColor: ACCENT } : {}}>
      {label}
      {suffix && <span className={active ? 'opacity-80' : 'text-gray-400'}> &middot; {suffix}</span>}
      {badgeText && <span className="ml-1.5 rounded px-1 py-0.5 text-[10px] font-semibold" style={{ background: active ? 'rgba(255,255,255,.2)' : `${ACCENT}1a`, color: active ? '#fff' : ACCENT }}>{badgeText}</span>}
    </button>
  );
}

function OriginalArticlePanel({ form, setForm }: { form: Partial<Campaign>; setForm: (f: Partial<Campaign>) => void }) {
  const images = form.images || [];
  function setImage(i: number, v: string) {
    const next = [...images];
    next[i] = v;
    setForm({ ...form, images: next });
  }
  return (
    <div className="rounded-xl border bg-white" style={{ borderColor: `${ACCENT}22` }}>
      <div className="rounded-t-xl px-4 py-2.5" style={{ background: `${ACCENT}0f` }}>
        <h3 className="text-sm font-semibold" style={{ color: ACCENT }}>Original Article</h3>
      </div>
      <div className="space-y-4 p-4">
        <div>
          <Label className="text-xs text-gray-600">Title</Label>
          <Input value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Article title" className="mt-1" />
        </div>
        <div>
          <Label className="text-xs text-gray-600">Article</Label>
          <Textarea value={form.bodyHtml || ''} onChange={(e) => setForm({ ...form, bodyHtml: e.target.value })}
            placeholder="Paste general educational content only. Do not include patient details. HTML is stored as text, never rendered."
            className="mt-1 min-h-[200px] font-mono text-xs" />
          <p className="mt-1 text-xs text-gray-400">Stored as text. Source links and claims require human verification; author names do not prove clinical review.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="text-xs text-gray-600">Source URL</Label>
            <Input value={form.sourceUrl || ''} onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })} placeholder="https://…" className="mt-1" />
          </div>
          <div>
            <Label className="text-xs text-gray-600">Author</Label>
            <Input value={form.author || ''} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="Jane Doe, PMHNP-BC" className="mt-1" />
          </div>
        </div>
        <div>
          <Label className="text-xs text-gray-600">Publication date</Label>
          <Input type="date" value={form.publishedAt ? String(form.publishedAt).slice(0, 10) : ''}
            onChange={(e) => setForm({ ...form, publishedAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
            className="mt-1 h-9 max-w-xs" />
        </div>
        <div>
          <div className="flex items-center gap-1.5"><ImageIcon className="h-4 w-4 text-gray-400" /><Label className="text-xs text-gray-600">Images</Label></div>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Input key={i} value={images[i] || ''} onChange={(e) => setImage(i, e.target.value)} placeholder={`Image ${i + 1} URL`} />
            ))}
          </div>
          <p className="mt-1 text-xs text-gray-400">Optional reference URLs only. Images are not fetched, assigned or published. Verify rights before using them manually.</p>
        </div>
      </div>
    </div>
  );
}

function DestinationPanel({ dest, draft, onAction, busy }: { dest: Destination; draft?: Draft; onAction: (channel: string, action: string, extra?: Record<string, unknown>) => void; busy: boolean }) {
  const [body, setBody] = useState(draft?.body || '');
  const [url, setUrl] = useState(draft?.publishedUrl || '');
  const [attested, setAttested] = useState(false);
  const [manualAttested, setManualAttested] = useState(false);
  const [reason, setReason] = useState('');
  useEffect(() => { setBody(draft?.body || ''); setUrl(draft?.publishedUrl || ''); setAttested(false); setManualAttested(false); setReason(''); }, [draft?.channel, draft?.reviewToken]);
  const flags = draft?.complianceFlags || [];
  const blocks = flags.filter(f => f?.severity === 'block');
  const warnings = flags.filter(f => f?.severity === 'warn');
  const dirty = body !== draft?.body;
  const manual = ['published', 'manually_posted'].includes(draft?.status || '');
  return <div className="rounded-xl border bg-white" style={{ borderColor: `${ACCENT}22` }}>
    <div className="flex items-center justify-between rounded-t-xl px-4 py-2.5" style={{ background: `${ACCENT}0f` }}><h3 className="text-sm font-semibold" style={{ color: ACCENT }}>{dest.label}</h3><Badge variant="outline">{manual ? 'MANUAL RECORD' : draft?.status === 'approved' ? 'APPROVED' : draft ? 'REVIEW' : 'NO DRAFT'}</Badge></div>
    <fieldset disabled={busy} className="space-y-3 p-4">
      <p className="text-xs text-gray-600">Draft/export only. External publishing is disabled. A manual-post record is your assertion, not a provider receipt.</p>
      {!draft ? <p className="text-sm text-gray-500">Enable this destination and generate a draft from the Original Article.</p> : <>
        {draft.reviewRequired && <p role="alert" className="text-sm text-amber-800">Review again: the previous approval does not cover the current text, source or practice facts.</p>}
        {draft.engine && <EnginePanel report={draft.engine}/>}
        {flags.length ? <div className="rounded-md bg-amber-50 p-3 text-xs text-amber-900"><strong>Checks require review:</strong><ul>{flags.map(f => <li key={f.code}>{f.severity === 'block' ? 'Blocker' : 'Warning'}: {f.message}</li>)}</ul></div> : <p className="text-xs text-emerald-800">No automated flags in the saved text. Clinician review is still required; this is not a compliance certification.</p>}
        <Textarea aria-label="Channel draft text" value={body} readOnly={manual} onChange={e => { setBody(e.target.value); setAttested(false); }} className="min-h-[160px] text-sm" />
        {dirty && <p className="text-xs text-amber-800">Unsaved edits. Save before approval, copy/export or recording a manual post.</p>}
        {!manual && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={!dirty} onClick={() => onAction(dest.channel, 'edit', { body })}>Save edits</Button></div>}
        {!manual && draft.status !== 'approved' && <div className="space-y-3">
          {warnings.length > 0 && <label className="block text-sm">Reason for accepting the warnings (at least 10 characters)<Textarea value={reason} onChange={e => setReason(e.target.value)} /></label>}
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={attested} onCheckedChange={v => setAttested(v === true)} />I am authorized to record clinician review of this exact text, practice facts, source links and media rights. No patient details or unsupported claims remain.</label>
          <Button size="sm" disabled={dirty || blocks.length > 0 || !attested || (warnings.length > 0 && reason.trim().length < 10)} onClick={() => onAction(dest.channel, 'approve', { attested: true, warningReason: reason })}>Approve for manual use</Button>
        </div>}
        {draft.status === 'approved' && !manual && <div className="space-y-3">
          <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={dirty} onClick={() => onAction(dest.channel, 'copy')}>Copy approved text</Button><Button variant="outline" disabled={dirty} onClick={() => onAction(dest.channel, 'export')}>Export approved text</Button></div>
          <Input aria-label="Manual post URL" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://… (your manual post link)" />
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={manualAttested} onCheckedChange={v => setManualAttested(v === true)} />I already posted this exact approved text myself. This is not provider-confirmed.</label>
          <Button disabled={dirty || !manualAttested || !url.trim()} onClick={() => onAction(dest.channel, 'record_manual', { publishedUrl: url, attested: true })}>Record manual post</Button>
        </div>}
        {manual && <p className="text-sm">Manually recorded — not provider-confirmed. {draft.publishedUrl && <a href={draft.publishedUrl} target="_blank" rel="noreferrer" className="underline">Open recorded link</a>}</p>}
        {!!draft.revisions?.length && <details><summary className="cursor-pointer text-sm font-medium">Revision history</summary>{draft.revisions.map((r, i) => <article key={i} className="my-2 rounded bg-gray-50 p-3"><p className="text-xs">{r.action} · {r.at}</p><p className="whitespace-pre-wrap text-sm">{r.body}</p></article>)}</details>}
      </>}
    </fieldset>
  </div>;
}
function BreakdownPanel({ drafts, destinations, onAction }: { drafts: Draft[]; destinations: Destination[]; onAction: (channel: string, action: string, extra?: Record<string, unknown>) => void }) {
  if (!drafts.length) return <div className="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">No drafts yet. Enable channels and click &ldquo;Generate drafts&rdquo;.</div>;
  const labelFor = (ch: string) => destinations.find((d) => d.channel === ch)?.label || ch;
  return (
    <div className="space-y-3">
      {drafts.map((d) => {
        const flags = (d.complianceFlags || []) as any[];
        const blocks = flags.filter((f) => f?.severity === 'block');
        return (
          <div key={d.channel} className="rounded-lg border bg-white p-3" style={{ borderColor: `${ACCENT}22` }}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-900">{labelFor(d.channel)}</span>
              <div className="flex items-center gap-2">
                {d.engine && <EngineBadge report={d.engine}/>}
                {blocks.length > 0 ? <ShieldAlert className="h-4 w-4 text-amber-500" /> : <ShieldCheck className="h-4 w-4 text-emerald-600" />}
                <Badge variant="outline" className="text-[10px]">{['published', 'manually_posted'].includes(d.status) ? 'MANUAL RECORD · UNVERIFIED' : d.status.replace('_', ' ').toUpperCase()}</Badge>
              </div>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{d.body}</p>
          </div>
        );
      })}
    </div>
  );
}
