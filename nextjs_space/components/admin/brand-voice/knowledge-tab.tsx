'use client';

import { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ACCENT, api, errorText, when, type AgentDetail, type Source } from './api';
import { ConfirmButton } from './confirm-button';

type Kind = 'faq' | 'text' | 'url' | 'site' | 'file';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'faq', label: 'FAQ' }, { value: 'text', label: 'Paste text' }, { value: 'url', label: 'One web page' },
  { value: 'site', label: 'Whole website' }, { value: 'file', label: 'Upload file' },
];
const KIND_LABEL: Record<string, string> = { faq: 'FAQ', text: 'Text', url: 'Web page', site: 'Website', file: 'File' };

export function KnowledgeTab({ agent, onChanged }: { agent: AgentDetail; onChanged: () => Promise<void> }) {
  const base = `/api/admin/brand-voice/agents/${agent.id}`;
  const processing = agent.sources.some((s) => s.status === 'processing');
  const refreshRef = useRef(onChanged);
  refreshRef.current = onChanged;

  // Web crawls run in the background; poll until every source settles.
  useEffect(() => {
    if (!processing) return;
    const timer = window.setInterval(() => { refreshRef.current(); }, 4000);
    return () => window.clearInterval(timer);
  }, [processing]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900">
        The agent answers <strong>only</strong> from these sources. If a price, hour or service isn&apos;t written here, it says it doesn&apos;t know and hands off.
      </div>
      <AddSource base={base} onChanged={onChanged} />
      <SourceList base={base} sources={agent.sources} onChanged={onChanged} />
      <Examples base={base} agent={agent} onChanged={onChanged} />
    </div>
  );
}

function AddSource({ base, onChanged }: { base: string; onChanged: () => Promise<void> }) {
  const [kind, setKind] = useState<Kind>('faq');
  const [pairs, setPairs] = useState([{ question: '', answer: '' }]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function submit() {
    setBusy(true);
    try {
      let res: { status?: string; chunkCount?: number };
      if (kind === 'file') {
        if (!file) throw new Error('Choose a file first.');
        const form = new FormData();
        form.append('file', file);
        res = await api(`${base}/sources`, { body: form });
      } else if (kind === 'faq') {
        res = await api(`${base}/sources`, { json: { kind, title: title || undefined, pairs: pairs.filter((p) => p.question.trim() && p.answer.trim()) } });
      } else if (kind === 'text') {
        res = await api(`${base}/sources`, { json: { kind, title, content } });
      } else {
        res = await api(`${base}/sources`, { json: { kind, url } });
      }
      toast.success(res.status === 'processing' ? 'Reading the site in the background…' : `Added (${res.chunkCount ?? 0} passages)`);
      setPairs([{ question: '', answer: '' }]); setTitle(''); setContent(''); setUrl(''); setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      await onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  const ready = kind === 'faq' ? pairs.some((p) => p.question.trim() && p.answer.trim())
    : kind === 'text' ? title.trim() && content.trim().length >= 20
      : kind === 'file' ? Boolean(file) : url.trim().length > 3;

  return (
    <section className="space-y-4 rounded-xl border bg-white p-6 shadow-sm">
      <h2 className="text-base font-semibold">Add knowledge</h2>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Knowledge type">
        {KINDS.map((k) => (
          <button key={k.value} type="button" role="radio" aria-checked={kind === k.value} onClick={() => setKind(k.value)}
            className={`rounded-lg border px-3 py-1.5 text-sm ${kind === k.value ? 'bg-emerald-50 font-medium' : 'bg-white'}`}
            style={kind === k.value ? { borderColor: ACCENT } : undefined}>{k.label}</button>
        ))}
      </div>

      {kind === 'faq' && (
        <div className="space-y-3">
          <Input value={title} maxLength={160} placeholder="Title (optional), e.g. Front desk FAQ" onChange={(e) => setTitle(e.target.value)} aria-label="FAQ title" />
          {pairs.map((p, i) => (
            <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_1.5fr_auto]">
              <Input value={p.question} placeholder="Question" aria-label={`Question ${i + 1}`} onChange={(e) => setPairs(pairs.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))} />
              <Textarea rows={2} value={p.answer} placeholder="Answer" aria-label={`Answer ${i + 1}`} onChange={(e) => setPairs(pairs.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} />
              <Button type="button" variant="ghost" size="icon" aria-label="Remove question" disabled={pairs.length === 1} onClick={() => setPairs(pairs.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setPairs([...pairs, { question: '', answer: '' }])}><Plus className="mr-1 h-4 w-4" />Add question</Button>
        </div>
      )}
      {kind === 'text' && (
        <div className="space-y-3">
          <Input value={title} maxLength={160} placeholder="Title, e.g. Insurance we accept" onChange={(e) => setTitle(e.target.value)} aria-label="Text title" />
          <Textarea rows={8} value={content} placeholder="Paste policies, services, hours, parking directions…" onChange={(e) => setContent(e.target.value)} aria-label="Text content" />
        </div>
      )}
      {(kind === 'url' || kind === 'site') && (
        <div className="space-y-1.5">
          <Label htmlFor="bv-src-url">{kind === 'url' ? 'Page address' : 'Website address (up to 25 pages on the same site)'}</Label>
          <Input id="bv-src-url" value={url} placeholder="https://www.practice.com" onChange={(e) => setUrl(e.target.value)} />
        </div>
      )}
      {kind === 'file' && (
        <div className="space-y-1.5">
          <Label htmlFor="bv-src-file">PDF, Word (.docx), .txt, .md or .csv — up to 10 MB</Label>
          <Input id="bv-src-file" ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
      )}
      <Button type="button" loading={busy} disabled={!ready} onClick={submit} className="text-white" style={{ backgroundColor: ACCENT }}>Add to knowledge</Button>
    </section>
  );
}

function SourceList({ base, sources, onChanged }: { base: string; sources: Source[]; onChanged: () => Promise<void> }) {
  const [viewing, setViewing] = useState<{ title: string; content: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function view(s: Source) {
    try {
      const { source } = await api<{ source: { title: string; content: string } }>(`${base}/sources/${s.id}`);
      setViewing(source);
    } catch (error) { toast.error(errorText(error)); }
  }
  async function reprocess(s: Source) {
    setBusyId(s.id);
    try { await api(`${base}/sources/${s.id}`, { method: 'POST' }); toast.success('Re-reading source'); await onChanged(); } catch (error) { toast.error(errorText(error)); } finally { setBusyId(null); }
  }

  return (
    <section className="rounded-xl border bg-white shadow-sm">
      <h2 className="border-b px-6 py-4 text-base font-semibold">Sources ({sources.length})</h2>
      {sources.length === 0 ? (
        <p className="px-6 py-5 text-sm text-slate-500">No knowledge yet. Without it, every question is handed to a person.</p>
      ) : (
        <ul className="divide-y">
          {sources.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  <span className="truncate font-medium">{s.title}</span>
                  <Badge variant="outline">{KIND_LABEL[s.kind] || s.kind}</Badge>
                  {s.status === 'processing' ? (
                    <span className="flex items-center gap-1 text-xs text-slate-500"><Loader2 className="h-3 w-3 animate-spin" />Reading…</span>
                  ) : s.status === 'error' ? <Badge variant="destructive">Error</Badge> : <span className="text-xs text-slate-500">{s.chunkCount} passages</span>}
                </div>
                {s.error && <p className="mt-1 text-xs text-red-600">{s.error}</p>}
                <p className="mt-0.5 truncate text-xs text-slate-400">{s.origin ? `${s.origin} · ` : ''}Updated {when(s.updatedAt)}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => view(s)} disabled={s.status === 'processing'}>View</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => reprocess(s)} disabled={busyId === s.id || s.status === 'processing'} aria-label={`Re-read ${s.title}`}><RefreshCw className="h-4 w-4" /></Button>
                <ConfirmButton title={`Remove “${s.title}”?`} description="The agent stops using this knowledge immediately." confirmLabel="Remove"
                  onConfirm={async () => { try { await api(`${base}/sources/${s.id}`, { method: 'DELETE' }); toast.success('Removed'); await onChanged(); } catch (error) { toast.error(errorText(error)); } }}>
                  <Trash2 className="h-4 w-4" />
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={Boolean(viewing)} onOpenChange={(open) => { if (!open) setViewing(null); }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>{viewing?.title}</DialogTitle></DialogHeader>
          <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-md bg-slate-50 p-4 text-xs text-slate-800">{viewing?.content || '(empty)'}</pre>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Examples({ base, agent, onChanged }: { base: string; agent: AgentDetail; onChanged: () => Promise<void> }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      await api(`${base}/examples`, { json: { question, answer } });
      setQuestion(''); setAnswer('');
      toast.success('Example saved');
      await onChanged();
    } catch (error) { toast.error(errorText(error)); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-4 rounded-xl border bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-base font-semibold">Approved example replies ({agent.examples.length})</h2>
        <p className="mt-1 text-sm text-slate-600">Real replies the practice likes. They teach the voice and are used as answers when a question matches.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
        <Input value={question} maxLength={1000} placeholder="Someone asks…" onChange={(e) => setQuestion(e.target.value)} aria-label="Example question" />
        <Textarea rows={2} value={answer} maxLength={4000} placeholder="The practice replies…" onChange={(e) => setAnswer(e.target.value)} aria-label="Example answer" />
        <Button type="button" loading={busy} disabled={!question.trim() || !answer.trim()} onClick={add} variant="outline">Save</Button>
      </div>
      {agent.examples.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {agent.examples.map((ex) => (
            <li key={ex.id} className="flex items-start justify-between gap-3 p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-slate-800">{ex.question}</p>
                <p className="mt-0.5 whitespace-pre-wrap text-slate-600">{ex.answer}</p>
              </div>
              <ConfirmButton title="Remove this example?" description="It will no longer guide replies." confirmLabel="Remove" variant="ghost"
                onConfirm={async () => { try { await api(`${base}/examples/${ex.id}`, { method: 'DELETE' }); await onChanged(); } catch (error) { toast.error(errorText(error)); } }}>
                <Trash2 className="h-4 w-4" />
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
