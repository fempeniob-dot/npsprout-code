'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, PenSquare, RefreshCw, Loader2, Download, Archive, History } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';
import { QueueRow, ReviewPanel } from './content-studio-client';
import { SectionCard } from './preview-kit';
import { EngineBadge, EnginePanel } from './engine-review';
import { CHANNEL_META, STATUS_META, type ContentItem, type Flag } from '@/lib/advanced/content';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import { channels, ptVariants } from '@/lib/content-studio/contracts';
import { rewriteVariant } from '@/components/studio/plain';

type Item = ContentItem & { archived: boolean; flags: Flag[]; factsChanged: boolean };
type Tab = 'queue' | 'create' | 'planner' | 'library' | 'setup';
type Prefs = { tone: string; audience: string; avoidWords: string };
type Revision = { version: number; payload: ContentItem; createdAt: string };
const tabs: { id: Tab; label: string }[] = [{ id: 'queue', label: 'Review queue' }, { id: 'create', label: 'Create' }, { id: 'planner', label: 'Planner' }, { id: 'library', label: 'Library' }, { id: 'setup', label: 'Settings' }];
const selectClass = 'min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm';
async function api(path: string, body?: unknown, signal?: AbortSignal) {
  const response = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal, cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed. Your saved drafts are unchanged.');
  return data;
}

export function ContentStudioLive() {
  const [items, setItems] = useState<Item[]>([]);
  const [facts, setFacts] = useState<PracticeFacts | null>(null);
  const [prefs, setPrefs] = useState<Prefs>({ tone: 'warm', audience: 'Adults seeking general mental health education', avoidWords: '' });
  const [tab, setTab] = useState<Tab>('queue');
  const tabHistory = useRef<Tab[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [postingItem, setPostingItem] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [generationEnabled, setGenerationEnabled] = useState(false);
  const [generating, setGenerating] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const request = useRef<{ signature: string; id: string } | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [topic, setTopic] = useState('');
  const [channel, setChannel] = useState<(typeof channels)[number]>('facebook');
  const [variant, setVariant] = useState<(typeof ptVariants)[number]>('profile');
  const [count, setCount] = useState(1);
  const [revisions, setRevisions] = useState<Revision[] | null>(null);
  const [before, setBefore] = useState<number | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [legacy, setLegacy] = useState<{ id: string; platform: string; content: string; status: string }[]>([]);
  const [legacyCursor, setLegacyCursor] = useState<string | null>(null);

  const load = useCallback(async (cursor?: string) => {
    const data = await api(`/api/content-studio${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
    setItems(current => cursor ? [...current, ...data.items] : data.items);
    setNextCursor(data.nextCursor); setFacts(data.facts); setGenerationEnabled(data.generationEnabled);
    if (data.preferences) setPrefs(data.preferences);
    setLoading(false);
  }, []);
  useEffect(() => { load().catch(e => { console.error(e); setError(e.message); setLoading(false); }); return () => controller.current?.abort(); }, [load]);
  const reviewing = items.some(i => !i.archived && i.engine?.status === 'reviewing');
  useEffect(() => {
    if (!reviewing) return;
    const timer = setInterval(() => { if (!busy && !generating) load().catch(e => console.error(e)); }, 8000);
    return () => clearInterval(timer);
  }, [reviewing, busy, generating, load]);
  const rerunReview = async (item: Item) => {
    if (busy) return;
    setBusy(true); setError('');
    try { const result = await api('/api/content-studio/generate', { action: 'review', id: item.id, expectedVersion: item.version }); await load(); toast.success(result.engine?.blocking ? 'Review finished: issues remain. See the editorial review panel.' : 'Review finished.'); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const go = (next: Tab) => { if (next !== tab) { tabHistory.current.push(tab); setTab(next); } };
  const back = () => { const prior = tabHistory.current.pop(); if (prior) setTab(prior); else window.history.back(); };
  const fail = (e: unknown) => { console.error(e); const message = e instanceof Error ? e.message : 'Request failed'; setError(message); toast.error(message); };
  const refresh = async () => { setBusy(true); setError(''); try { await load(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const command = async (item: Item, action: string, extra: Record<string, unknown> = {}) => {
    if (busy) return null;
    setBusy(true); setError('');
    try {
      const result = await api('/api/content-studio', { action, id: item.id, expectedVersion: item.version, ...extra });
      await load();
      if (action === 'approve') emitCoachEvent('content-approved');
      return result;
    } catch (e) { fail(e); return null; } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true); setError('');
    try { await api('/api/content-studio', { action: 'create', draft: { title, body, channel } }); await load(); setTitle(''); setBody(''); go('queue'); toast.success('Draft saved for review'); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const generate = async (rewrite?: Item, note?: string) => {
    if (generating) return;
    setGenerating(true); setError(''); controller.current = new AbortController();
    const briefChannel = rewrite?.channel || channel;
    const brief = { topic: note || topic, channel: briefChannel, count: rewrite ? 1 : count, ...(briefChannel === 'psychology_today' ? { variant: rewrite ? rewriteVariant(rewrite) : variant } : {}), ...(rewrite ? { rewriteId: rewrite.id, expectedVersion: rewrite.version } : {}) };
    const signature = JSON.stringify(brief);
    if (request.current?.signature !== signature) request.current = { signature, id: crypto.randomUUID() };
    try {
      const result = await api('/api/content-studio/generate', { ...brief, requestId: request.current.id }, controller.current.signal);
      if (result.state !== 'completed') { setError('This request is still running. Reload drafts before retrying the same brief.'); return; }
      request.current = null; await load(); go('queue'); toast.success(rewrite ? 'New revision saved. The original remains in history.' : 'Drafts saved for review');
    } catch (e) { if (e instanceof Error && e.name === 'AbortError') setError('Stopped waiting. Reload drafts to check whether the server saved a completed result.'); else fail(e); }
    finally { setGenerating(false); controller.current = null; }
  };
  const cancelGeneration = async () => {
    if (!request.current) return;
    try {
      const result = await api('/api/content-studio/generate', { action: 'cancel', requestId: request.current.id });
      controller.current?.abort();
      setError(result.state === 'cancelled' ? 'Generation cancelled. Its output will not be saved.' : 'The request already finished. Reloading saved drafts.');
      await load();
    } catch (e) { fail(e); }
  };
  const copy = async (item: Item) => {
    const result = await command(item, 'copy'); if (!result) return;
    try { await navigator.clipboard.writeText(result.item.body); toast.success('Copied approved text. Post it yourself in your chosen channel.'); } catch (e) { console.error(e); toast.error('Clipboard access was blocked. Select and copy the approved text manually.'); }
  };
  const exportDraft = async (item: Item) => {
    const result = await command(item, 'export'); if (!result) return;
    const text = `${result.item.title}\n${CHANNEL_META[item.channel].label}\nApproved by ${result.item.approval.by}\nManual posting only — not provider-confirmed\n\n${result.item.body}`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `approved-content-${item.id}.txt`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const showHistory = async (id: string, cursor?: number) => {
    setBusy(true); try { const data = await api(`/api/content-studio/history?id=${encodeURIComponent(id)}${cursor ? `&before=${cursor}` : ''}`); setHistoryId(id); setRevisions(old => cursor ? [...(old || []), ...data.revisions] : data.revisions); setBefore(data.nextBefore); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const loadLegacy = async (cursor?: string) => {
    setBusy(true); try { const data = await api(`/api/content-studio/legacy${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`); setLegacy(old => cursor ? [...old, ...data.items] : data.items); setLegacyCursor(data.nextCursor); } catch (e) { fail(e); } finally { setBusy(false); }
  };
  const open = items.find(i => i.id === openId && !i.archived);
  const queue = items.filter(i => !i.archived && i.status === 'needs_review');
  const ready = items.filter(i => !i.archived && i.status === 'ready_to_post');

  return <div className="space-y-5 text-foreground [&_button]:min-h-11" data-coach="cs-live-workspace">
    <header className="rounded-2xl bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3"><Button variant="ghost" onClick={back}><ArrowLeft className="mr-2 h-4 w-4"/>Back</Button><GuideMeButton tourId="content-studio-live"/></div>
      <h1 className="mt-3 flex items-center gap-3 font-display text-3xl font-bold"><PenSquare className="text-primary"/>Content Studio</h1>
      <p className="mt-2 text-muted-foreground">Create → review → approve → post manually. Your existing review workspace, now with saved drafts and version history.</p>
      <p className="mt-3 rounded-xl bg-primary/10 p-3 text-sm text-primary">Admin pilot · Real saved data · No social connections, automatic posts or reminders. Safety checks assist clinician review; they are not a compliance certification.</p>
    </header>
    <div className="flex flex-wrap items-center gap-2" data-coach="cs-live-tabs"><nav aria-label="Content Studio sections" className="flex flex-1 gap-1 overflow-x-auto rounded-xl bg-muted p-1">{tabs.map(t => <Button key={t.id} variant={tab === t.id ? 'default' : 'ghost'} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)} data-coach={t.id === 'queue' ? 'cs-tab-queue' : undefined}>{t.label}</Button>)}</nav><Button variant="outline" disabled={busy} onClick={refresh}><RefreshCw className="mr-2 h-4 w-4"/>Reload</Button></div>
    {error && <div role="alert" className="rounded-xl bg-destructive/10 p-4 text-destructive">{error}<p className="mt-1 text-sm">Unsaved text stays in the editor. Copy it before reloading a conflicting draft.</p>{!generating && <Button variant="outline" className="mt-2" onClick={() => { request.current = null; setError(''); toast.info('A new generation request will be used next time you click Generate.'); }}>Clear message / start a new request</Button>}</div>}
    {(loading || busy || generating) && <p role="status" className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin"/>{generating ? (channel === 'psychology_today' && variant === 'blog' ? 'Researching, drafting and scrubbing the blog… the editorial review continues after the draft is saved.' : 'Drafting and validating…') : loading ? 'Loading saved drafts…' : 'Saving or loading…'}</p>}
    {tab === 'create' && <SectionCard title="Create a draft" coach="cs-live-create">
      <p className="mb-4 text-sm text-muted-foreground">Use general educational topics only. Do not enter patient details. AI output always needs review.</p>
      <div className="grid gap-4 md:grid-cols-2"><label className="space-y-2 text-sm">Channel<select className={selectClass} value={channel} onChange={e => setChannel(e.target.value as typeof channel)}>{channels.map(c => <option key={c} value={c}>{CHANNEL_META[c].label}</option>)}</select></label><label className="space-y-2 text-sm">AI batch size<select className={selectClass} value={count} onChange={e => setCount(Number(e.target.value))}>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n} draft{n > 1 ? 's' : ''}</option>)}</select></label></div>
      {channel === 'psychology_today' && <div className="mt-4 space-y-2"><label className="space-y-2 text-sm">Psychology Today output<select className={selectClass} value={variant} onChange={e => setVariant(e.target.value as typeof variant)}><option value="profile">Directory profile (150–220 words)</option><option value="blog">Blog post (700–1,100 words)</option></select></label><p className="rounded-lg bg-primary/5 p-2 text-xs text-muted-foreground">Follows your Psychiatry Post Workflow: hook engine, the 6-block profile (or blog framework), NP access emphasis, banned-phrase filter and a 10-point self-score. Missing required facts are left as [TBD: …] for you to fill before approval.</p></div>}
      <label className="mt-4 block space-y-2 text-sm">Topic or brief{channel === 'psychology_today' && <span className="text-muted-foreground"> — for a blog, include the topic, the reader question it answers, and any sources</span>}<Textarea value={topic} onChange={e => setTopic(e.target.value)} maxLength={1000}/></label>
      <div className="my-3 flex flex-wrap gap-2"><Button disabled={!generationEnabled || generating || busy || topic.trim().length < 3} onClick={() => generate()}>Generate {count} draft{count > 1 ? 's' : ''}</Button>{generating && <Button variant="outline" onClick={cancelGeneration}>Cancel generation</Button>}<GuideMeButton tourId="content-studio-live"/></div>
      <details className="mt-5 rounded-xl bg-muted p-4" open><summary className="min-h-11 cursor-pointer font-semibold">Or write your own</summary><label className="block space-y-2 text-sm">Internal title<Input value={title} onChange={e => setTitle(e.target.value)} maxLength={180}/></label><label className="mt-3 block space-y-2 text-sm">Draft text<Textarea value={body} onChange={e => setBody(e.target.value)} rows={7} maxLength={20000}/></label><Button className="mt-3" disabled={busy || !title.trim() || !body.trim()} onClick={save}>Save for review</Button></details>
    </SectionCard>}
    {tab === 'queue' && <><SectionCard title={`Waiting for review · ${queue.length}`} action={queue.length ? <GuideMeButton tourId="content-review-guide"/> : <Button onClick={() => go('create')}>Create a draft</Button>}>
      {!queue.length ? <p className="text-sm text-muted-foreground">No drafts waiting in the loaded records. Write or generate your first draft. No sample drafts are added.</p> : <ul className="space-y-2">{queue.map((i,k) => <li key={i.id} className="space-y-1"><ul>{<QueueRow item={i} flags={i.flags} manualOnly onOpen={() => setOpenId(i.id)} coach={k === 0 ? 'cs-row-open' : undefined}/>}</ul>{i.engine && <div className="pl-3"><EngineBadge report={i.engine}/></div>}</li>)}</ul>}
    </SectionCard><SectionCard title={`Ready to post manually · ${ready.length}`}><p className="mb-3 text-sm text-muted-foreground">Approval does not publish. Open a draft to copy the caption, post it in your account, then confirm that you posted it.</p><ul className="space-y-2">{ready.map(i => <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted p-3"><span>{i.title}</span><div className="flex gap-2"><Button variant="outline" onClick={() => setOpenId(i.id)}>Open approved draft</Button><Button variant="outline" disabled={busy} onClick={() => exportDraft(i)}><Download className="mr-2 h-4 w-4"/>Export text</Button></div></li>)}</ul></SectionCard></>}
    {tab === 'planner' && <SectionCard title="Existing calendar · preserved separately"><p className="mb-4 text-sm text-muted-foreground">Your existing calendar records remain unchanged. Their old statuses are historical labels, not evidence of approval or publishing. Copy a supported item into review without altering the original. New studio scheduling and reminders are not enabled yet.</p><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => loadLegacy()}>Load existing calendar records</Button><Button variant="outline" asChild><Link href="/content-calendar">Open existing calendar</Link></Button><GuideMeButton tourId="content-studio-live"/></div><ul className="mt-4 space-y-3">{legacy.map(i => <li className="rounded-xl bg-muted p-4" key={i.id}><p className="text-sm font-semibold">{i.platform} · Legacy status: {i.status}</p><p className="my-2 whitespace-pre-wrap text-sm">{i.content}</p><Button disabled={busy || !['facebook','instagram','linkedin','gbp','google_business'].includes(i.platform)} onClick={async () => { setBusy(true); try { await api('/api/content-studio', { action: 'import', calendarId: i.id }); await load(); toast.success('Copied into review; original retained'); } catch(e) { fail(e); } finally { setBusy(false); } }}>Copy into review</Button></li>)}</ul>{legacyCursor && <Button disabled={busy} onClick={() => loadLegacy(legacyCursor)}>Load more calendar records</Button>}</SectionCard>}
    {tab === 'library' && <SectionCard title="Library and revision history" coach="cs-live-library"><p className="mb-3 text-sm text-muted-foreground">Manual-post assertions are not provider-confirmed delivery. Archived drafts can be restored, but need a new review.</p><div className="space-y-3">{items.map(i => <div key={i.id} className="rounded-xl bg-muted p-4"><p className="font-semibold">{i.title}</p><p className="mt-1 text-sm text-muted-foreground">{i.archived ? 'Archived' : i.status === 'posted' ? 'Marked posted by you · not provider-confirmed' : STATUS_META[i.status].label} · v{i.version}</p><div className="mt-3 flex flex-wrap gap-2">{!i.archived && <Button variant="outline" onClick={() => setOpenId(i.id)}>Open</Button>}<Button variant="outline" disabled={busy} onClick={() => showHistory(i.id)}><History className="mr-2 h-4 w-4"/>Revision history</Button><Button variant="outline" disabled={busy} onClick={() => command(i, i.archived ? 'restore' : 'archive')}><Archive className="mr-2 h-4 w-4"/>{i.archived ? 'Restore for review' : 'Archive'}</Button></div></div>)}</div>{!items.length && <p>No saved drafts yet.</p>}</SectionCard>}
    {tab === 'setup' && <SectionCard title="Voice and practice context" coach="cs-live-settings"><p className="mb-4 text-sm text-muted-foreground">Practice information is read from your existing profile. Changing it invalidates approvals before copy/export/manual-post commands. Missing facts are never filled with sample data.</p><p className="mb-3">Practice: {facts?.practiceName || 'Not set'} · Clinician: {facts?.clinicianName || 'Not set'}</p><Button asChild variant="outline"><Link href="/practice-info">Edit practice information</Link></Button><label className="mt-4 block space-y-2 text-sm">Voice<select className={selectClass} value={prefs.tone} onChange={e => setPrefs({...prefs, tone: e.target.value})}>{['warm','calm','professional','approachable','clinical'].map(t => <option key={t}>{t}</option>)}</select></label><label className="mt-3 block space-y-2 text-sm">Audience<Input value={prefs.audience} maxLength={300} onChange={e => setPrefs({...prefs, audience: e.target.value})}/></label><label className="mt-3 block space-y-2 text-sm">Words to avoid<Input value={prefs.avoidWords} maxLength={500} onChange={e => setPrefs({...prefs, avoidWords: e.target.value})}/></label><Button className="mt-3" disabled={busy} onClick={async () => { setBusy(true); try { await api('/api/content-studio', {action:'preferences', preferences:prefs}); toast.success('Voice preferences saved'); } catch(e) { fail(e); } finally { setBusy(false); } }}>Save voice preferences</Button></SectionCard>}
    {nextCursor && <Button disabled={busy} variant="outline" onClick={async () => { setBusy(true); try { await load(nextCursor); } catch(e) { fail(e); } finally { setBusy(false); } }}>Load more saved drafts</Button>}
    {revisions && <SectionCard title="Immutable revision history" action={<Button variant="ghost" onClick={() => setRevisions(null)}>Close history</Button>}><div className="grid gap-4 md:grid-cols-2">{revisions.map(r => <article key={r.version} className="rounded-xl bg-muted p-4"><h3 className="font-semibold">Version {r.version}</h3><p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleString('en-US', {timeZone:'UTC'})} UTC</p><p className="mt-3 whitespace-pre-wrap text-sm">{r.payload.body}</p></article>)}</div>{before && historyId && <Button onClick={() => showHistory(historyId, before)} disabled={busy}>Older revisions</Button>}</SectionCard>}
    <Sheet open={!!open} onOpenChange={value => { if (!value && !busy && !generating) setOpenId(null); }}><SheetContent side="right" className="flex w-full flex-col gap-0 overflow-hidden bg-white p-0 sm:max-w-2xl" onInteractOutside={e => { if ((e.target as HTMLElement)?.closest?.('[data-coach-tour-root]')) e.preventDefault(); }}>
      {open && facts && <fieldset disabled={busy || generating} className="flex min-h-0 flex-1 flex-col">{open.engine && <div className="border-b bg-white p-3"><EnginePanel report={open.engine} busy={busy} onRerun={() => rerunReview(open)}/></div>}<ReviewPanel key={`${open.id}-${open.version}-${open.status}`} manualOnly item={open} facts={facts} flags={open.flags} onApprove={() => command(open,'approve',{attested:true})} onDismiss={(f,reason) => command(open,'dismiss',{rule:f.rule,reason})} onEdit={async text => !!(await command(open,'edit',{body:text}))} onReject={reason => command(open,'reject',{reason})} onRequestChanges={note => generate(open,note)} onCopy={() => copy(open)} onMarkPosted={() => setPostingItem(open)} onPublish={() => toast.info('Connected publishing is not enabled.')}/></fieldset>}
    </SheetContent></Sheet>
    <AlertDialog open={!!postingItem} onOpenChange={value => { if (!value && !busy) setPostingItem(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Record a manual post?</AlertDialogTitle><AlertDialogDescription>Confirm that you already posted this exact approved text in your own account. This records your assertion only — it does not send content or verify delivery with a provider.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={async e => { e.preventDefault(); if (postingItem && await command(postingItem, 'mark_posted', { attested: true })) setPostingItem(null); }}>I posted it myself</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <CoachTour tourId="content-studio-live"/><CoachTour tourId="content-review-guide"/>
  </div>;
}
