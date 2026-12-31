'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Archive, Loader2, RefreshCw, RotateCcw, Globe, Search, Trash2 } from 'lucide-react';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type ArchiveItem = {
  id: string;
  label: string;
  slug: string;
  wasPublished: boolean;
  archivedAt: string;
  restoredAt: string | null;
  restoredBy: string | null;
  ownerEmail: string;
  ownerName: string;
  servicePageCount: number;
};
/** `replace` is the second question. Only the server's answer to `restore` opens it. */
type Question = { kind: 'restore' | 'replace' | 'delete'; item: ArchiveItem };
type Message = { tone: 'good' | 'warning' | 'bad'; lines: string[] };
type Answer = { ok?: boolean; error?: unknown; needsConfirm?: boolean; slug?: string; addressChanged?: boolean; domainLeftOut?: boolean; photosFailed?: number };

const URL = '/api/admin/website-archives';
const RESTORE_FAILED = 'This website could not be restored. Try again.';
const DELETE_FAILED = 'This copy could not be deleted. Try again.';
const GONE = 'This copy is no longer here.';
const REFRESHED = 'The list has been refreshed.';
const UNKNOWN = 'We could not tell if this worked. Refresh the list to check.';
const TONES = { good: 'bg-primary/10', warning: 'bg-amber-100 text-amber-950', bad: 'bg-destructive/10 text-destructive' };

const fmt = (iso: string) => new Date(iso).toLocaleString('en-US', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }) + ' UTC';

function wording({ kind, item }: Question) {
  const who = `${[item.label, item.ownerEmail].filter(Boolean).join(', ')}.`;
  if (kind === 'restore') return {
    title: 'Restore this website?', safe: 'Cancel', go: 'Restore',
    lines: [
      `${who} Everything in this copy comes back: the website, its service pages and, if the copy has them, its earlier versions. Phone, email and booking link also go back to what they were in this copy.`,
      item.wasPublished ? 'It was live, so visitors can open it again right away.' : 'It was not live, so it comes back as a draft.',
    ],
  };
  if (kind === 'replace') return {
    title: 'Replace the website this member has now?', safe: 'Keep their website', go: 'Replace it',
    lines: [
      'Nothing has been restored yet. This member has a website now. If you go on, this copy takes its place. A safety copy of the website they have now is kept in this list. Go on only if the member has said yes.',
      'If the website they have now uses its own domain, that domain may be disconnected. Check this with the member first.',
      item.wasPublished ? 'This copy was live, so visitors will see it right away.' : 'This copy was not live. If the website they have now is live, it goes offline.',
    ],
  };
  return {
    title: 'Delete this safety copy for good?', safe: 'Keep copy', go: 'Delete for good',
    lines: [`${who} Only do this when the member asks. This copy cannot be restored afterwards. Photos that nothing else uses are deleted too. The website the member has now does not change.`],
  };
}

/** Null when no answer came back, or one we can't read. Then the change may or may not have happened. */
async function send(method: 'POST' | 'DELETE', body: { id: string; confirm?: true }): Promise<{ status: number; data: Answer } | null> {
  try {
    const res = await fetch(URL, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data: Answer | null = await res.json();
    if (res.ok ? data?.ok === true : res.status <= 500 && typeof data?.error === 'string') return { status: res.status, data: data! };
  } catch { /* falls through to "we could not tell" */ }
  return null;
}

export function WebsiteArchivesClient() {
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [question, setQuestion] = useState<Question | null>(null);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  // Refs, because a second press can come before React has drawn the first one.
  const busy = useRef(false), lastLoad = useRef(0);
  const opener = useRef<HTMLButtonElement | null>(null), messageBox = useRef<HTMLDivElement>(null);
  /** Where the focus goes when a dialog closes. Null when the second question takes its place. */
  const focusNext = useRef<'opener' | 'message' | null>(null);

  const load = useCallback(async (query = '') => {
    // An older, slower answer must not bring back a row that is gone.
    const mine = ++lastLoad.current;
    setLoading(true); setError('');
    try {
      const res = await fetch(`${URL}${query ? `?q=${encodeURIComponent(query)}` : ''}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load archives');
      if (mine === lastLoad.current) setItems(data.items || []);
      return true;
    } catch (e) {
      if (mine === lastLoad.current) setError(e instanceof Error ? e.message : 'Failed to load archives');
      return false;
    } finally { if (mine === lastLoad.current) setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const refresh = () => { setMessage(null); load(q); };

  const ask = (kind: 'restore' | 'delete', item: ArchiveItem) => (event: MouseEvent<HTMLButtonElement>) => {
    opener.current = event.currentTarget;
    setMessage(null); setProblem(''); setQuestion({ kind, item });
  };
  const close = () => {
    if (busy.current) return;
    focusNext.current = 'opener'; setQuestion(null);
  };
  const finish = (tone: Message['tone'], ...lines: string[]) => {
    focusNext.current = 'message'; setMessage({ tone, lines }); setQuestion(null);
  };

  const goOn = async ({ kind, item }: Question) => {
    if (busy.current) return;
    busy.current = true; setWorking(true); setProblem('');
    const deleting = kind === 'delete';
    const answer = await send(deleting ? 'DELETE' : 'POST', kind === 'replace' ? { id: item.id, confirm: true } : { id: item.id });
    if (!answer) finish('bad', UNKNOWN);
    else if (answer.status === 404) finish('warning', (await load(q)) ? `${GONE} ${REFRESHED}` : GONE);
    else if (answer.status === 409 && answer.data.needsConfirm && kind === 'restore') { focusNext.current = null; setQuestion({ kind: 'replace', item }); }
    else if (!answer.data.ok) setProblem(deleting ? DELETE_FAILED : RESTORE_FAILED);
    else if (deleting) {
      lastLoad.current += 1; setLoading(false);
      setItems(list => list.filter(row => row.id !== item.id));
      if (answer.data.photosFailed === 0) finish('good', 'Safety copy deleted.');
      else finish('warning', 'Safety copy deleted, but some photos may still be stored. Tell the developer, and do not tell the member that everything is deleted yet.');
    } else {
      const { slug, addressChanged, domainLeftOut } = answer.data, lines: string[] = [];
      if (addressChanged) lines.push(`Website restored. Its web address is now /${slug}, not /${item.slug}.`);
      if (domainLeftOut) lines.push('Website restored, but not its own domain. Another member uses that domain now.');
      finish(domainLeftOut ? 'warning' : 'good', ...(lines.length ? lines : ['Website restored.']));
      load(q);
    }
    busy.current = false; setWorking(false);
  };

  const words = question && wording(question);
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 text-foreground">
      <header className="rounded-2xl bg-card p-5 shadow-sm">
        <h1 className="flex items-center gap-3 font-display text-2xl font-bold"><Archive className="text-primary" />Website Archives</h1>
        <p className="mt-2 text-sm text-muted-foreground">When a member deletes their website, or our team replaces it, a safety copy is kept here. You can restore a copy, or delete it when the member asks.</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-11 pl-9" aria-label="Search by practice, owner email or address" placeholder="Search by practice, owner email or address" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') refresh(); }} />
        </div>
        <Button variant="outline" className="h-11" onClick={refresh} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Reload</Button>
      </div>

      {message && (
        <div ref={messageBox} tabIndex={-1} role={message.tone === 'good' ? 'status' : 'alert'} className={`scroll-mt-24 space-y-1 rounded-xl p-4 [overflow-wrap:anywhere] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${TONES[message.tone]}`}>
          {message.lines.map(line => <p key={line}>{line}</p>)}
        </div>
      )}
      {error && <div role="alert" className="rounded-xl bg-destructive/10 p-4 text-destructive">{error}</div>}
      {loading && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Loading archives…</p>}

      {!loading && !error && !items.length && <p className="rounded-xl bg-muted p-6 text-center text-sm text-muted-foreground">No archived websites yet.</p>}

      <ul className="space-y-3">
        {items.map(item => (
          <li key={item.id} className="rounded-xl bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <p id={`archive-${item.id}`} className="flex items-center gap-2 font-semibold"><Globe className="h-4 w-4 shrink-0 text-primary" />{item.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.ownerName ? `${item.ownerName} · ` : ''}{item.ownerEmail}</p>
                <p className="mt-1 text-xs text-muted-foreground">Address: /{item.slug} · {item.servicePageCount} service page{item.servicePageCount === 1 ? '' : 's'} · {item.wasPublished ? 'was published' : 'draft only'}</p>
                <p className="mt-1 text-xs text-muted-foreground">Archived {fmt(item.archivedAt)}{item.restoredAt ? ` · last restored ${fmt(item.restoredAt)}${item.restoredBy ? ` by ${item.restoredBy}` : ''}` : ''}</p>
              </div>
              <div className="flex gap-2 max-sm:w-full">
                <Button variant="outline" className="h-11 max-sm:flex-1" aria-describedby={`archive-${item.id}`} onClick={ask('delete', item)}><Trash2 />Delete copy</Button>
                <Button className="h-11 max-sm:flex-1" aria-describedby={`archive-${item.id}`} onClick={ask('restore', item)}><RotateCcw />Restore</Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {question && words && (
        <AlertDialog open onOpenChange={open => { if (!open) close(); }}>
          {/* The key makes the second question a new dialog: it is read out, and the focus starts on its safe button. */}
          <AlertDialogContent
            key={question.kind}
            className="max-h-[92dvh] w-[calc(100%-32px)] overflow-y-auto rounded-lg"
            onCloseAutoFocus={event => {
              event.preventDefault();
              if (focusNext.current === 'message') messageBox.current?.focus();
              else if (focusNext.current === 'opener') opener.current?.focus();
            }}
          >
            <AlertDialogHeader className="text-left">
              <AlertDialogTitle>{words.title}</AlertDialogTitle>
              <AlertDialogDescription asChild className="space-y-3 text-foreground [overflow-wrap:anywhere]">
                <div>{words.lines.map(line => <p key={line}>{line}</p>)}</div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            {problem && <p role="alert" className="text-sm font-medium text-destructive">{problem}</p>}
            {/* aria-disabled, not disabled: a disabled button would lose the focus while the request runs. */}
            <AlertDialogFooter>
              <AlertDialogCancel aria-disabled={working} className="h-11 aria-disabled:opacity-50">{words.safe}</AlertDialogCancel>
              <Button variant={question.kind === 'restore' ? 'default' : 'destructive'} aria-disabled={working} aria-busy={working} className="h-11 aria-disabled:opacity-50" onClick={() => goOn(question)}>
                {working && <Loader2 className="animate-spin" />}{words.go}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
