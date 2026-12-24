'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { toast } from 'sonner';
import { FileText, FileSpreadsheet, Image as ImageIcon, Film, FileType, RefreshCw, Trash2, UploadCloud, Eye, EyeOff, Loader2, Globe, ExternalLink, ThumbsUp, ThumbsDown, MessageSquareText, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { ageLabel } from '@/components/support/support-inbox-client';

const API = '/api/admin/support/sources';
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ACCEPT = '.pdf,.txt,.md,.docx,.xlsx,.xls,.csv,image/*,video/*';
const MAX_PAGES = 50;
const DEFAULT_PAGES = 25;
const POLL_MS = 3000;

function clampPages(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(MAX_PAGES, Math.max(1, n)) : DEFAULT_PAGES;
}

export type Source = {
  id: string; title: string; fileName: string; contentType: string; kind: string; sizeBytes: number;
  status: 'processing' | 'ready' | 'failed'; error: string | null; summary: string | null; chunkCount: number; createdAt: string; updatedAt: string;
  sourceUrl: string | null; crawlMode: string | null; pageCount: number; lastCrawledAt: string | null;
  maxPages: number; excludePaths: string[]; crawlStartedAt: string | null; crawlProgress: number;
  avaEnabled: boolean; autoRecrawl: boolean;
  usage?: { answers: number; up: number; down: number };
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function nextCrawlLabel(lastCrawledAt: string | null): string {
  if (!lastCrawledAt) return 'next run within the hour';
  const days = Math.ceil((new Date(lastCrawledAt).getTime() + WEEK_MS - Date.now()) / 86_400_000);
  return days <= 0 ? 'next run within the hour' : `next in ${days} day${days === 1 ? '' : 's'}`;
}

function kindIcon(kind: string) {
  const cls = 'h-4 w-4';
  if (kind === 'sheet') return <FileSpreadsheet className={cls} />;
  if (kind === 'image') return <ImageIcon className={cls} />;
  if (kind === 'video') return <Film className={cls} />;
  if (kind === 'pdf') return <FileType className={cls} />;
  if (kind === 'web') return <Globe className={cls} />;
  return <FileText className={cls} />;
}

function sizeLabel(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/** Lets other Knowledge Base sections jump straight to adding a source. */
export type SourcesPanelHandle = { focusWebsite: () => void; openUpload: () => void };

export const SourcesPanel = forwardRef<SourcesPanelHandle, { onChange?: () => void }>(function SourcesPanel({ onChange }, ref) {
  const [sources, setSources] = useState<Source[] | null>(null);
  const [flash, setFlash] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ id: string; text: string } | null>(null);
  const [siteUrl, setSiteUrl] = useState('');
  const [crawlMode, setCrawlMode] = useState<'page' | 'site'>('site');
  const [maxPages, setMaxPages] = useState<string>(String(DEFAULT_PAGES));
  const [excludeText, setExcludeText] = useState('');
  const [crawling, setCrawling] = useState<string[]>([]);
  const [editing, setEditing] = useState<{ id: string; maxPages: string; exclude: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wasCrawlingRef = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    try {
      const res = await fetch(API, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not load sources');
      setSources(j.sources as Source[]);
    } catch (e: any) {
      console.error('[admin support] sources failed', e);
      toast.error(e?.message || 'Could not load sources');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const refresh = async () => { await load(); onChange?.(); };

  // While any website is being crawled in the background, poll the list for progress and announce when each one finishes.
  const anyCrawling = !!sources?.some((s) => s.crawlStartedAt || s.status === 'processing');
  useEffect(() => {
    if (!anyCrawling) return;
    const t = window.setInterval(() => { void load(); }, POLL_MS);
    return () => window.clearInterval(t);
  }, [anyCrawling, load]);
  useEffect(() => {
    if (!sources) return;
    const now = new Set(sources.filter((s) => s.crawlStartedAt).map((s) => s.id));
    let finished = false;
    for (const id of wasCrawlingRef.current) {
      if (now.has(id)) continue;
      const s = sources.find((x) => x.id === id);
      if (!s) continue;
      finished = true;
      const passages = `${s.chunkCount} passage${s.chunkCount === 1 ? '' : 's'}`;
      if (s.status === 'ready' && !s.error) toast.success(s.kind === 'video' ? `${s.title} is transcribed — ${passages}` : `${s.title} is ready — ${s.pageCount} page${s.pageCount === 1 ? '' : 's'}, ${passages}`);
      else toast.error(`${s.title}: ${s.error || (s.kind === 'video' ? 'could not be transcribed' : 'could not be crawled')}`);
    }
    wasCrawlingRef.current = now;
    if (finished) onChange?.();
  }, [sources, onChange]);

  useImperativeHandle(ref, () => ({
    focusWebsite: () => {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      urlRef.current?.focus({ preventScroll: true });
      setFlash(true);
      window.setTimeout(() => setFlash(false), 1600);
    },
    openUpload: () => inputRef.current?.click(),
  }), []);

  const post = async (body: Record<string, unknown>) => {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j?.error || 'That did not work');
    return j;
  };

  const uploadOne = async (file: File) => {
    const isVideo = (file.type || '').startsWith('video/');
    if (isVideo ? file.size > MAX_VIDEO_BYTES : file.size > MAX_BYTES) { toast.error(`${file.name} is over ${isVideo ? '100' : '25'} MB.`); return; }
    const contentType = file.type || 'application/octet-stream';
    setUploading((u) => [...u, file.name]);
    try {
      const pre = await post({ action: 'presign', fileName: file.name, contentType, size: file.size });
      const put = await fetch(pre.uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file });
      if (!put.ok) throw new Error(`Upload failed (${put.status})`);
      const j = await post({ action: 'complete', cloud_storage_path: pre.cloud_storage_path, fileName: file.name, contentType, size: file.size });
      const src = j.source as Source;
      if (j.started) {
        wasCrawlingRef.current.add(src.id);
        toast.success(`${src.title} uploaded — transcribing the speech now. Progress shows in the list and you can leave this page.`);
        await load();
        return;
      }
      if (src.status === 'ready') toast.success(`${src.title} is ready — ${src.chunkCount} passage${src.chunkCount === 1 ? '' : 's'}`);
      else toast.error(`${src.title}: ${src.error || 'could not be read'}`);
      await refresh();
    } catch (e: any) {
      console.error('[admin support] upload failed', e);
      toast.error(e?.message || `Could not upload ${file.name}`);
    } finally {
      setUploading((u) => u.filter((n) => n !== file.name));
    }
  };

  const crawl = async () => {
    const url = siteUrl.trim();
    if (!url) { toast.error('Enter a website address.'); return; }
    setCrawling((c) => [...c, url]);
    setSiteUrl('');
    try {
      const j = await post({ action: 'crawl', url, mode: crawlMode, maxPages: clampPages(maxPages), excludePaths: excludeText });
      const src = j.source as Source;
      wasCrawlingRef.current.add(src.id);
      toast.success(`Crawl started for ${src.title} — progress shows in the list and you can leave this page.`);
      setExcludeText('');
      await load();
    } catch (e: any) {
      console.error('[admin support] crawl failed', e);
      toast.error(e?.message || `Could not crawl ${url}`);
      setSiteUrl((cur) => cur || url);
    } finally {
      setCrawling((c) => c.filter((u) => u !== url));
    }
  };

  const handleFiles = (list: FileList | File[] | null) => {
    if (!list) return;
    Array.from(list).forEach((f) => { void uploadOne(f); });
  };

  const reprocess = async (s: Source) => {
    setBusyId(s.id);
    try {
      const j = await post({ action: 'reprocess', id: s.id });
      const src = j.source as Source;
      if (j.started) {
        wasCrawlingRef.current.add(src.id);
        toast.success(s.kind === 'video' ? `Transcribing ${src.title} again.` : `Re-crawl started for ${src.title}.`);
        if (preview?.id === s.id) setPreview(null);
        await load();
        return;
      }
      if (src.status === 'ready' && !src.error) toast.success(`${src.title} ${s.kind === 'web' ? 're-crawled' : 're-read'} — ${src.chunkCount} passage${src.chunkCount === 1 ? '' : 's'}`); else toast.error(`${src.title}: ${src.error || 'could not be read'}`);
      if (preview?.id === s.id) setPreview(null);
      await refresh();
    } catch (e: any) { toast.error(e?.message); } finally { setBusyId(null); }
  };

  const remove = async (s: Source) => {
    if (!confirm(`Delete “${s.title}”? Ava will stop using it right away.`)) return;
    setBusyId(s.id);
    try { await post({ action: 'delete', id: s.id }); toast.success('Deleted'); if (preview?.id === s.id) setPreview(null); await refresh(); } catch (e: any) { toast.error(e?.message); } finally { setBusyId(null); }
  };

  const setFlag = async (s: Source, action: 'set_ava' | 'set_auto', enabled: boolean) => {
    const key = action === 'set_ava' ? 'avaEnabled' : 'autoRecrawl';
    setSources((list) => list?.map((x) => (x.id === s.id ? { ...x, [key]: enabled } : x)) ?? list);
    try {
      await post({ action, id: s.id, enabled });
      if (action === 'set_ava') onChange?.();
      toast.success(action === 'set_ava' ? (enabled ? 'Ava will use this source' : 'Ava will ignore this source') : enabled ? 'Weekly re-crawl on' : 'Weekly re-crawl off');
    } catch (e: any) {
      toast.error(e?.message);
      await load();
    }
  };

  const saveCrawlSettings = async () => {
    if (!editing) return;
    setBusyId(editing.id);
    try {
      await post({ action: 'crawl_settings', id: editing.id, maxPages: clampPages(editing.maxPages), excludePaths: editing.exclude });
      toast.success('Crawl settings saved — they apply on the next crawl.');
      setEditing(null);
      await load();
    } catch (e: any) { toast.error(e?.message); } finally { setBusyId(null); }
  };

  const togglePreview = async (s: Source) => {
    if (preview?.id === s.id) { setPreview(null); return; }
    try {
      const res = await fetch(`${API}?preview=${encodeURIComponent(s.id)}`, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error || 'Could not load preview');
      setPreview({ id: s.id, text: j.text || '' });
    } catch (e: any) { toast.error(e?.message); }
  };

  const ready = sources?.filter((s) => s.status === 'ready').length ?? 0;

  return (
    <section ref={sectionRef} className="scroll-mt-4 rounded-xl border border-[#181e25]/10 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#181e25]"><UploadCloud className="h-4 w-4 text-[#23864f]" /> Sources</h2>
          <p className="mt-0.5 text-xs text-[#181e25]/55">Upload guides, price sheets, policies or screenshots, or add a website. Each source is read and split into passages Ava can answer from.{sources ? ` ${ready} ready.` : ''}</p>
        </div>
        <Button size="sm" onClick={() => inputRef.current?.click()} className="bg-[#23864f] text-white hover:bg-[#1c6d41]"><UploadCloud className="mr-1 h-3.5 w-3.5" /> Upload files</Button>
        <input ref={inputRef} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }} aria-label="Upload knowledge sources" />
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
        className={`mt-3 rounded-lg border border-dashed px-4 py-4 text-center text-xs transition ${dragging ? 'border-[#23864f] bg-[#f3faf6] text-[#23864f]' : 'border-[#181e25]/15 text-[#181e25]/55'}`}
      >
        Drag files here — PDF, text, Word, Excel/CSV, images · up to 25 MB each · videos up to 100 MB / 30 min (speech is transcribed)
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); void crawl(); }}
        className={`mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-[#f3faf6] p-2 transition-shadow ${flash ? 'ring-2 ring-[#23864f]' : ''}`}
      >
        <Globe className="ml-1 h-4 w-4 shrink-0 text-[#23864f]" />
        <input
          ref={urlRef}
          type="text"
          inputMode="url"
          value={siteUrl}
          onChange={(e) => setSiteUrl(e.target.value)}
          placeholder="Add a website, e.g. npcollaborator.io/pricing"
          aria-label="Website address to crawl"
          className="h-8 min-w-[180px] flex-1 rounded-md border border-[#181e25]/10 bg-white px-2.5 text-xs text-[#181e25] placeholder:text-[#181e25]/40 focus:border-[#23864f] focus:outline-none"
        />
        <select
          value={crawlMode}
          onChange={(e) => setCrawlMode(e.target.value === 'page' ? 'page' : 'site')}
          aria-label="How much to crawl"
          className="h-8 rounded-md border border-[#181e25]/10 bg-white px-2 text-xs text-[#181e25] focus:border-[#23864f] focus:outline-none"
        >
          <option value="site">Whole site</option>
          <option value="page">This page only</option>
        </select>
        {crawlMode === 'site' && (
          <label className="inline-flex items-center gap-1 text-xs text-[#181e25]/70">
            up to
            <input
              type="number"
              min={1}
              max={MAX_PAGES}
              value={maxPages}
              onChange={(e) => setMaxPages(e.target.value)}
              onBlur={() => setMaxPages(String(clampPages(maxPages)))}
              aria-label="Page limit"
              className="h-8 w-14 rounded-md border border-[#181e25]/10 bg-white px-2 text-center text-xs text-[#181e25] focus:border-[#23864f] focus:outline-none"
            />
            pages
          </label>
        )}
        <Button type="submit" size="sm" variant="outline" disabled={!siteUrl.trim()} className="h-8 border-[#23864f]/40 text-[#23864f] hover:bg-white">Crawl</Button>
        {crawlMode === 'site' && (
          <input
            type="text"
            value={excludeText}
            onChange={(e) => setExcludeText(e.target.value)}
            placeholder="Skip sections (optional), e.g. /blog, /careers"
            aria-label="Paths to leave out of the crawl"
            className="h-8 w-full rounded-md border border-[#181e25]/10 bg-white px-2.5 text-xs text-[#181e25] placeholder:text-[#181e25]/40 focus:border-[#23864f] focus:outline-none"
          />
        )}
      </form>

      {crawling.length > 0 && (
        <ul className="mt-3 space-y-1">
          {crawling.map((u) => (
            <li key={u} className="flex items-center gap-2 rounded-lg bg-[#f3faf6] px-3 py-2 text-xs text-[#181e25]/70"><Loader2 className="h-3.5 w-3.5 animate-spin text-[#23864f]" /> Starting crawl of <span className="truncate font-medium text-[#181e25]">{u}</span>…</li>
          ))}
        </ul>
      )}

      {uploading.length > 0 && (
        <ul className="mt-3 space-y-1">
          {uploading.map((n) => (
            <li key={n} className="flex items-center gap-2 rounded-lg bg-[#f3faf6] px-3 py-2 text-xs text-[#181e25]/70"><Loader2 className="h-3.5 w-3.5 animate-spin text-[#23864f]" /> Uploading and reading <span className="truncate font-medium text-[#181e25]">{n}</span>…</li>
          ))}
        </ul>
      )}

      {sources && sources.length > 0 && (
        <ul className="mt-3 divide-y divide-[#181e25]/5 overflow-hidden rounded-xl border border-[#181e25]/10">
          {sources.map((s) => (
            <li key={s.id} className="px-3 py-2.5">
              <div className="flex items-center gap-3">
                <span className="text-[#23864f]">{kindIcon(s.kind)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate text-sm font-medium text-[#181e25]">{s.title}</span>
                    {s.crawlStartedAt && s.kind === 'video' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#23864f]/10 px-1.5 text-[10px] font-medium text-[#23864f]"><Loader2 className="h-3 w-3 animate-spin" /> {s.crawlProgress >= 2 ? 'Transcribing speech… (step 2 of 2)' : 'Extracting audio… (step 1 of 2)'}</span>
                    ) : s.crawlStartedAt ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#23864f]/10 px-1.5 text-[10px] font-medium text-[#23864f]"><Loader2 className="h-3 w-3 animate-spin" /> Crawling… {s.crawlProgress} of up to {s.crawlMode === 'site' ? s.maxPages || DEFAULT_PAGES : 1} page{(s.crawlMode === 'site' ? s.maxPages || DEFAULT_PAGES : 1) === 1 ? '' : 's'} read</span>
                    ) : (
                      <span className={`rounded-full px-1.5 text-[10px] font-medium ${s.status === 'ready' ? 'bg-emerald-100 text-emerald-800' : s.status === 'failed' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>{s.status === 'ready' ? 'Ready' : s.status === 'failed' ? 'Failed' : 'Processing'}</span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px] text-[#181e25]/50">
                    {s.kind === 'web' && s.sourceUrl ? (
                      <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1 truncate text-[#23864f] hover:underline">{s.sourceUrl}<ExternalLink className="h-3 w-3 shrink-0" /></a>
                    ) : (
                      <><span className="truncate">{s.fileName}</span><span>{sizeLabel(s.sizeBytes)}</span></>
                    )}
                    {s.kind === 'web' && <span>{s.crawlMode === 'site' ? `whole site, up to ${s.maxPages || DEFAULT_PAGES} pages` : 'single page'}</span>}
                    {s.kind === 'web' && s.excludePaths?.length > 0 && <span title={s.excludePaths.join(', ')}>skips {s.excludePaths.slice(0, 3).join(', ')}{s.excludePaths.length > 3 ? ` +${s.excludePaths.length - 3}` : ''}</span>}
                    {s.kind === 'web' && s.status === 'ready' && <span>{s.pageCount} page{s.pageCount === 1 ? '' : 's'}</span>}
                    {s.status === 'ready' && <span>{s.chunkCount} passage{s.chunkCount === 1 ? '' : 's'}</span>}
                    {s.kind === 'web' && s.lastCrawledAt ? <span>crawled {ageLabel(s.lastCrawledAt)} ago</span> : <span>added {ageLabel(s.createdAt)} ago</span>}
                  </div>
                  {s.status === 'ready' && s.summary && <p className="mt-1 text-xs text-[#181e25]/70">{s.summary}</p>}
                  {s.status === 'failed' && s.error && <p className="mt-1 text-xs text-red-700">{s.error}</p>}
                  {s.status === 'ready' && s.error && <p className="mt-1 text-xs text-amber-700">{s.error}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#181e25]/60">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <Switch checked={s.avaEnabled} onCheckedChange={(v) => setFlag(s, 'set_ava', v)} className="scale-75" aria-label={`Ava uses ${s.title}`} />
                      {s.avaEnabled ? 'Ava uses this' : 'Ava ignores this'}
                    </label>
                    {s.kind === 'web' && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5">
                        <Switch checked={s.autoRecrawl} onCheckedChange={(v) => setFlag(s, 'set_auto', v)} className="scale-75" aria-label={`Re-crawl ${s.title} weekly`} />
                        Re-crawl weekly{s.autoRecrawl && <span className="text-[#181e25]/45">· {nextCrawlLabel(s.lastCrawledAt)}</span>}
                      </label>
                    )}
                    {s.kind === 'web' && s.crawlMode === 'site' && !s.crawlStartedAt && (
                      <button
                        type="button"
                        onClick={() => setEditing(editing?.id === s.id ? null : { id: s.id, maxPages: String(s.maxPages || DEFAULT_PAGES), exclude: (s.excludePaths || []).join(', ') })}
                        className="inline-flex items-center gap-1 text-[#23864f] hover:underline"
                      >
                        <SlidersHorizontal className="h-3 w-3" /> {editing?.id === s.id ? 'Close settings' : 'Crawl settings'}
                      </button>
                    )}
                    {s.status === 'ready' && (
                      s.usage && s.usage.answers > 0 ? (
                        <span className="inline-flex items-center gap-2" title="Answers where Ava cited this source in the last 90 days, with member ratings">
                          <span className="inline-flex items-center gap-1"><MessageSquareText className="h-3 w-3 text-[#23864f]" /> Used in {s.usage.answers} answer{s.usage.answers === 1 ? '' : 's'}</span>
                          <span className="inline-flex items-center gap-0.5 text-emerald-700"><ThumbsUp className="h-3 w-3" /> {s.usage.up}</span>
                          <span className={`inline-flex items-center gap-0.5 ${s.usage.down > 0 ? 'text-red-700' : ''}`}><ThumbsDown className="h-3 w-3" /> {s.usage.down}</span>
                        </span>
                      ) : (
                        <span className="text-[#181e25]/45" title="Ava has not cited this source in the last 90 days">Not used in answers yet</span>
                      )
                    )}
                  </div>
                </div>
                {s.status === 'ready' && (
                  <button type="button" onClick={() => togglePreview(s)} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#181e25]/40 hover:bg-[#f6f3ee] hover:text-[#181e25]" aria-label={preview?.id === s.id ? 'Hide text' : 'Preview text'}>{preview?.id === s.id ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                )}
                <button type="button" onClick={() => reprocess(s)} disabled={busyId === s.id} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#181e25]/40 hover:bg-[#f6f3ee] hover:text-[#181e25] disabled:opacity-50" aria-label={`${s.kind === 'web' ? 'Re-crawl' : 'Re-read'} ${s.title}`} title={s.kind === 'web' ? 'Re-crawl' : 'Re-read'}><RefreshCw className={`h-4 w-4 ${busyId === s.id ? 'animate-spin' : ''}`} /></button>
                <button type="button" onClick={() => remove(s)} disabled={busyId === s.id} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#181e25]/40 hover:bg-red-50 hover:text-red-700 disabled:opacity-50" aria-label={`Delete ${s.title}`}><Trash2 className="h-4 w-4" /></button>
              </div>
              {editing?.id === s.id && (
                <form
                  onSubmit={(e) => { e.preventDefault(); void saveCrawlSettings(); }}
                  className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[#f3faf6] p-2 text-xs text-[#181e25]/70"
                >
                  <label className="inline-flex items-center gap-1">
                    up to
                    <input
                      type="number"
                      min={1}
                      max={MAX_PAGES}
                      value={editing.maxPages}
                      onChange={(e) => setEditing({ ...editing, maxPages: e.target.value })}
                      aria-label="Page limit"
                      className="h-8 w-14 rounded-md border border-[#181e25]/10 bg-white px-2 text-center text-xs text-[#181e25] focus:border-[#23864f] focus:outline-none"
                    />
                    pages
                  </label>
                  <input
                    type="text"
                    value={editing.exclude}
                    onChange={(e) => setEditing({ ...editing, exclude: e.target.value })}
                    placeholder="Skip sections, e.g. /blog, /careers"
                    aria-label="Paths to leave out of the crawl"
                    className="h-8 min-w-[200px] flex-1 rounded-md border border-[#181e25]/10 bg-white px-2.5 text-xs text-[#181e25] placeholder:text-[#181e25]/40 focus:border-[#23864f] focus:outline-none"
                  />
                  <Button type="submit" size="sm" disabled={busyId === s.id} className="h-8 bg-[#23864f] text-white hover:bg-[#1c6d41]">Save</Button>
                  <span className="w-full text-[11px] text-[#181e25]/50">Applies on the next crawl — press Re-crawl to use it now.</span>
                </form>
              )}
              {preview?.id === s.id && (
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-[#f3faf6] p-3 text-[11px] leading-relaxed text-[#181e25]/80">{preview.text || 'No text extracted.'}</pre>
              )}
            </li>
          ))}
        </ul>
      )}
      {sources && sources.length === 0 && uploading.length === 0 && crawling.length === 0 && (
        <p className="mt-3 text-xs text-[#181e25]/55">No sources yet. Add a file or website and Ava will answer from it, with links back to the page.</p>
      )}
    </section>
  );
});
