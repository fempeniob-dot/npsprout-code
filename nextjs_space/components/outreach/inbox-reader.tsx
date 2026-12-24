'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  ArrowLeft, Archive, ArchiveRestore, Ban, CalendarPlus, CheckCircle2, ChevronDown, ExternalLink, Flame, Link2, Loader2, MailOpen,
  MoreHorizontal, OctagonX, Reply, ShieldAlert, StickyNote, UserRound, BellOff, Bell, FlaskConical, Bot, Eye, EyeOff, CornerDownRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ComposerContact } from './email-composer';
import { LinkContactDialog, NoteDialog, NotInterestedDialog, VisitDialog } from './inbox-dialogs';
import {
  EARLY_STAGES, STAGE_CHIP, activityLabel, dayWhen, longWhen, replyBody, replySubject, senderLabel, type InboxDetail, type ReplyRequest,
} from './inbox-types';

type Dlg = null | 'link' | 'note' | 'visit' | 'not_interested';

const cleanSubject = (s: string) => s.replace(/^\[(TEST|SANDBOX[^\]]*)\]\s*/i, '');

function htmlDoc(html: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:"><style>body{font:14px/1.55 -apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;background:#fff;margin:14px;overflow-wrap:anywhere}img{max-width:100%;height:auto}blockquote{border-left:3px solid #e5e7eb;margin:8px 0;padding-left:10px;color:#6b7280}a{color:#1c6d41}</style></head><body>${html}</body></html>`;
}

export function InboxReader({
  replyId, contacts, variant, onBack, onChanged, onRemoved, onReply, onOpenContact,
}: {
  replyId: string;
  contacts: ComposerContact[];
  variant: 'pane' | 'sheet';
  onBack: () => void;
  onChanged: () => void;
  onRemoved: (id: string) => void;
  onReply: (r: ReplyRequest) => void;
  onOpenContact?: (contactId: string) => void;
}) {
  const [data, setData] = useState<InboxDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showQuoted, setShowQuoted] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [ctxOpen, setCtxOpen] = useState(variant === 'pane');
  const [busy, setBusy] = useState<string | null>(null);
  const [dlg, setDlg] = useState<Dlg>(null);

  const load = useCallback(async (peek: boolean) => {
    try {
      const res = await fetch(`/api/outreach/inbox/${replyId}${peek ? '?peek=1' : ''}`, { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Could not open this message.');
      setData(j as InboxDetail);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open this message.');
    }
  }, [replyId]);

  useEffect(() => {
    setData(null); setError(null); setShowQuoted(false); setShowOriginal(false); setDlg(null);
    load(false);
  }, [load]);

  const act = useCallback(async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(action);
    try {
      const res = await fetch(`/api/outreach/inbox/${replyId}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'That did not work. Please try again.');
      return j as Record<string, any>;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'That did not work. Please try again.');
      return null;
    } finally {
      setBusy(null);
    }
  }, [replyId]);

  const after = async (msg: string, opts: { removed?: boolean; undo?: string; description?: string } = {}) => {
    onChanged();
    if (opts.removed) onRemoved(replyId); else await load(true);
    toast.success(msg, {
      description: opts.description,
      action: opts.undo ? { label: 'Undo', onClick: async () => { if (await act(opts.undo!)) { onChanged(); toast.success('Moved back to your Inbox'); } } } : undefined,
    });
  };

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center gap-3">
        <ShieldAlert className="w-8 h-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{error}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onBack}>Back to Inbox</Button>
          <Button size="sm" onClick={() => load(true)}>Try again</Button>
        </div>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="h-full flex flex-col">
        {variant === 'sheet' && <SheetTop onBack={onBack} />}
        <div className="p-6 space-y-4 animate-pulse" aria-label="Loading message">
          <div className="flex gap-3"><div className="w-10 h-10 rounded-full bg-muted" /><div className="flex-1 space-y-2"><div className="h-4 w-1/2 bg-muted rounded" /><div className="h-3 w-1/3 bg-muted rounded" /></div></div>
          <div className="h-5 w-2/3 bg-muted rounded" />
          <div className="space-y-2"><div className="h-3 bg-muted rounded" /><div className="h-3 bg-muted rounded w-11/12" /><div className="h-3 bg-muted rounded w-4/5" /></div>
        </div>
      </div>
    );
  }

  const { reply, contact, answering, repliedBack, activities, suppressed } = data;
  const who = senderLabel({ contact, fromName: reply.fromName, fromEmail: reply.fromEmail });
  const unknown = !contact;
  const isDemo = reply.source === 'demo';
  const archived = !!reply.archivedAt || !!reply.ignoredAt;
  const canWarm = !!contact && EARLY_STAGES.includes(contact.stage);
  const stage = contact ? STAGE_CHIP[contact.stage] : null;

  const startReply = () => {
    if (!contact) { setDlg('link'); return; }
    if (contact.isSample) { toast.error('This is a sample contact, so it cannot receive email. Link the message to a real contact first.'); return; }
    if (!contacts.some((c) => c.id === contact.id)) { toast.error('This contact is not in your list right now. Refresh the page and try again.'); return; }
    onReply({
      replyId: reply.id, contactId: contact.id, toEmail: reply.fromEmail, name: contact.name,
      subject: replySubject(cleanSubject(reply.subject)), body: replyBody(contact.name, reply.fromName || who, reply.receivedAt, reply.main),
    });
  };

  const warm = async () => { if (await act('mark_warm')) after(`${contact!.name} is now Warm`); };
  const archive = async () => {
    if (archived) { if (await act('unarchive')) after('Moved back to your Inbox'); return; }
    if (await act('archive')) after('Archived', { removed: true, undo: 'unarchive' });
  };
  const ignore = async () => { if (await act('ignore')) after('Moved out of your Inbox', { removed: true, undo: 'unarchive' }); };
  const unread = async () => { if (await act('mark_unread')) { onChanged(); onBack(); toast.success('Marked as unread'); } };
  const toggleStop = async () => {
    const r = await act(suppressed ? 'allow_emails' : 'stop_emails');
    if (r) after(suppressed ? 'Emails to this address are allowed again' : 'Emails to this address are paused');
  };

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="More actions" className="shrink-0"><MoreHorizontal className="w-5 h-5" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {contact && onOpenContact && <DropdownMenuItem onClick={() => onOpenContact(contact.id)}><UserRound className="w-4 h-4 mr-2" /> Open contact</DropdownMenuItem>}
        {contact && <DropdownMenuItem onClick={() => setDlg('note')}><StickyNote className="w-4 h-4 mr-2" /> Add note</DropdownMenuItem>}
        {contact && <DropdownMenuItem onClick={() => setDlg('visit')}><CalendarPlus className="w-4 h-4 mr-2" /> Book a visit</DropdownMenuItem>}
        {contact && <DropdownMenuItem onClick={() => setDlg('not_interested')}><OctagonX className="w-4 h-4 mr-2" /> Not interested</DropdownMenuItem>}
        {!contact && <DropdownMenuItem onClick={() => setDlg('link')}><Link2 className="w-4 h-4 mr-2" /> Link to contact</DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={unread}><MailOpen className="w-4 h-4 mr-2" /> Mark as unread</DropdownMenuItem>
        <DropdownMenuItem onClick={toggleStop}>{suppressed ? <><Bell className="w-4 h-4 mr-2" /> Allow emails again</> : <><BellOff className="w-4 h-4 mr-2" /> Stop emailing this address</>}</DropdownMenuItem>
        {!reply.ignoredAt && <DropdownMenuItem onClick={ignore}><Ban className="w-4 h-4 mr-2" /> Not a reply / Spam</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="h-full flex flex-col min-h-0">
      {variant === 'sheet' && <SheetTop onBack={onBack} menu={menu} />}

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="px-4 sm:px-6 pt-5 pb-6 space-y-5">
          {/* Header */}
          <div className="flex items-start gap-3">
            <div className={cn('w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0',
              unknown ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' : 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200')}>
              {unknown ? <ShieldAlert className="w-5 h-5" /> : who.replace(/^dr\.?\s+/i, '').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="font-semibold leading-tight">{who}{contact?.practiceName && <span className="font-normal text-muted-foreground"> · {contact.practiceName}</span>}</p>
                {stage && <span className={cn('text-[10px] font-medium px-1.5 py-0.5 rounded-full', stage.className)}>{stage.label}</span>}
                {unknown && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">Unknown sender</span>}
                {isDemo && <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100">Sample</span>}
              </div>
              <h3 className="text-lg font-semibold leading-snug mt-1 break-words">{reply.subject || '(no subject)'}</h3>
              <p className="text-xs text-muted-foreground mt-1 break-all">
                {longWhen(reply.receivedAt)} · from {reply.fromEmail} · to {reply.toAddress}
              </p>
              {repliedBack && (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1.5 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> You replied {longWhen(repliedBack.sentAt) || 'just now'}</p>
              )}
            </div>
            {variant === 'pane' && menu}
          </div>

          {/* Notices */}
          {isDemo && (
            <Notice tone="sky" icon={<FlaskConical className="w-4 h-4" />}>Sample reply, so you can see how this works. It doesn&apos;t change your pipeline and isn&apos;t forwarded anywhere.</Notice>
          )}
          {reply.intent === 'auto_reply' && (
            <Notice tone="slate" icon={<Bot className="w-4 h-4" />}>This looks like an automatic reply (for example, out of office). It didn&apos;t change your pipeline.</Notice>
          )}
          {reply.intent === 'opt_out' && (
            <Notice tone="rose" icon={<BellOff className="w-4 h-4" />}>
              They asked not to be emailed again. {suppressed ? 'Follow-ups to this address are paused.' : 'You allowed emails to this address again.'}
            </Notice>
          )}
          {unknown && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 p-4 space-y-3">
              <div className="flex gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <div className="text-sm text-amber-950 dark:text-amber-100 space-y-1">
                  <p className="font-medium">{reply.ignoredAt ? 'You moved this out of your Inbox.' : "We couldn't match this sender to one of your contacts."}</p>
                  <p className="text-amber-900/80 dark:text-amber-100/80">
                    Nothing in your pipeline changed{reply.hiddenLinks > 0 ? `, and ${reply.hiddenLinks} link${reply.hiddenLinks === 1 ? ' is' : 's are'} hidden for safety` : ''}. If you know who this is, link it to their contact.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pl-7">
                <Button size="sm" onClick={() => setDlg('link')} className="gap-1.5"><Link2 className="w-4 h-4" /> Link to contact</Button>
                {reply.ignoredAt
                  ? <Button size="sm" variant="outline" onClick={archive} disabled={!!busy}>Move back to Inbox</Button>
                  : <Button size="sm" variant="outline" onClick={ignore} disabled={!!busy}>Ignore</Button>}
              </div>
            </div>
          )}
          {suppressed && reply.intent !== 'opt_out' && (
            <Notice tone="slate" icon={<BellOff className="w-4 h-4" />}>
              Emails to this address are paused. <button type="button" className="underline underline-offset-2 font-medium" onClick={toggleStop}>Allow emails again</button>
            </Notice>
          )}

          {/* Context strip */}
          {contact && (
            <div className="rounded-xl bg-muted/50 dark:bg-muted/30">
              <button type="button" onClick={() => setCtxOpen((v) => !v)} className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left" aria-expanded={ctxOpen}>
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Context</span>
                {!ctxOpen && <span className="flex-1 min-w-0 truncate text-xs text-muted-foreground">{answering ? `Replying to "${cleanSubject(answering.subject)}"` : 'No matching email found'}{stage ? ` · ${stage.label}` : ''}</span>}
                <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', ctxOpen && 'rotate-180')} />
              </button>
              {ctxOpen && (
                <div className="grid gap-4 sm:grid-cols-3 px-4 pb-4 text-sm">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground mb-1">Replying to</p>
                    {answering ? (
                      <>
                        <p className="font-medium leading-snug line-clamp-2">{cleanSubject(answering.subject)}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Sent {dayWhen(answering.sentAt) || 'earlier'}{answering.stepIndex != null && answering.sequenceRunId ? ` · Step ${answering.stepIndex + 1} of a sequence` : ' · Single email'}{answering.isTest ? ' · test send' : ''}
                        </p>
                      </>
                    ) : <p className="text-xs text-muted-foreground">We couldn&apos;t tell which of your emails this answers.</p>}
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground mb-1">Stage</p>
                    {stage && <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', stage.className)}>{stage.label}</span>}
                    {contact.nextFollowUpAt && <p className="text-xs text-muted-foreground mt-1.5">Next follow-up {dayWhen(contact.nextFollowUpAt)}</p>}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground mb-1">Recent activity</p>
                    {activities.length === 0 ? <p className="text-xs text-muted-foreground">Nothing logged yet.</p> : (
                      <ul className="space-y-1">
                        {activities.map((a) => (
                          <li key={a.id} className="text-xs leading-snug">
                            <span className="font-medium">{activityLabel(a.type)}</span> <span className="text-muted-foreground">· {dayWhen(a.createdAt)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Body */}
          {showOriginal && reply.html ? (
            <div className="rounded-xl overflow-hidden border bg-white">
              <iframe title="Original email" sandbox="" srcDoc={htmlDoc(reply.html)} className="w-full h-[420px] block" referrerPolicy="no-referrer" />
            </div>
          ) : (
            <div className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{reply.main || <span className="text-muted-foreground italic">This message has no text.</span>}</div>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {reply.quoted && !showOriginal && (
              <button type="button" onClick={() => setShowQuoted((v) => !v)} className="text-xs font-medium text-violet-700 dark:text-violet-300 hover:underline flex items-center gap-1">
                <CornerDownRight className="w-3.5 h-3.5" />{showQuoted ? 'Hide quoted text' : 'Show quoted text'}
              </button>
            )}
            {reply.html && (
              <button type="button" onClick={() => setShowOriginal((v) => !v)} className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1">
                {showOriginal ? <><EyeOff className="w-3.5 h-3.5" /> Show clean text</> : <><Eye className="w-3.5 h-3.5" /> View original formatting</>}
              </button>
            )}
          </div>
          {showQuoted && reply.quoted && !showOriginal && (
            <div className="border-l-2 border-muted-foreground/25 pl-3 text-sm text-muted-foreground whitespace-pre-wrap break-words">{reply.quoted}</div>
          )}

          {/* Your reply, shown inline right under their message (simple threaded view). */}
          {repliedBack && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20 p-4">
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5 mb-2">
                <CheckCircle2 className="w-3.5 h-3.5" /> You replied{repliedBack.sentAt ? ` · ${longWhen(repliedBack.sentAt)}` : ''}
              </p>
              {repliedBack.main
                ? <div className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{repliedBack.main}</div>
                : <p className="text-sm text-muted-foreground italic">Reply sent.</p>}
            </div>
          )}

          {reply.links.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Links in this message</p>
              <div className="flex flex-wrap gap-2">
                {reply.links.map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs hover:bg-muted max-w-full">
                    <ExternalLink className="w-3 h-3 shrink-0" /><span className="truncate">{l.label}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {contact && (
            <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="font-medium text-foreground">Next step:</span>
              <button type="button" onClick={() => setDlg('visit')} className="text-violet-700 dark:text-violet-300 hover:underline">{contact.nextFollowUpAt ? 'Change visit date' : 'Book a visit'}</button>
              <span aria-hidden>·</span>
              <button type="button" onClick={() => setDlg('note')} className="text-violet-700 dark:text-violet-300 hover:underline">Add note</button>
              <span aria-hidden>·</span>
              <button type="button" onClick={() => setDlg('not_interested')} className="hover:underline">Not interested</button>
            </p>
          )}
        </div>
      </div>

      {/* Action bar */}
      <div className={cn('border-t bg-background/95 backdrop-blur px-3 sm:px-6 py-3 flex items-center gap-2', variant === 'sheet' && 'pb-[max(0.75rem,env(safe-area-inset-bottom))]')}>
        <Button onClick={startReply} disabled={!!busy || (suppressed && !!contact)} title={suppressed && contact ? 'Emails to this address are paused' : undefined} className={cn('gap-1.5', variant === 'sheet' && 'flex-1')}>
          <Reply className="w-4 h-4" /> Reply
        </Button>
        {canWarm && (
          <Button variant="outline" onClick={warm} disabled={!!busy} className="gap-1.5">
            {busy === 'mark_warm' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flame className="w-4 h-4 text-amber-600" />}
            <span className="hidden sm:inline">Mark as</span> Warm
          </Button>
        )}
        <Button variant="outline" onClick={archive} disabled={!!busy} className="gap-1.5" aria-label={archived ? 'Move to Inbox' : 'Archive'}>
          {busy === 'archive' || busy === 'unarchive' ? <Loader2 className="w-4 h-4 animate-spin" /> : archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
          <span className={cn(variant === 'sheet' && 'hidden sm:inline')}>{archived ? 'Move to Inbox' : 'Archive'}</span>
        </Button>
      </div>

      <LinkContactDialog
        open={dlg === 'link'} onOpenChange={(v) => setDlg(v ? 'link' : null)} contacts={contacts} fromEmail={reply.fromEmail} fromName={reply.fromName} busy={busy === 'link_contact'}
        onPick={async (contactId) => {
          const r = await act('link_contact', { contactId });
          if (!r) return;
          setDlg(null);
          const bits = [r.movedToWarm ? 'Moved to Warm' : '', r.savedEmail ? 'Saved their email on the contact' : ''].filter(Boolean).join(' · ');
          after(`Linked to ${r.contactName}`, { description: bits || undefined });
        }}
      />
      {contact && (
        <>
          <NoteDialog open={dlg === 'note'} onOpenChange={(v) => setDlg(v ? 'note' : null)} name={contact.name} busy={busy === 'add_note'}
            onSave={async (text) => { if (await act('add_note', { text })) { setDlg(null); after('Note saved'); } }} />
          <VisitDialog open={dlg === 'visit'} onOpenChange={(v) => setDlg(v ? 'visit' : null)} name={contact.name} busy={busy === 'book_visit'}
            onSave={async (date) => {
              const r = await act('book_visit', { date });
              if (!r) return;
              setDlg(null);
              after(`Visit saved for ${new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })}`, { description: r.stage === 'warm' && canWarm ? `${contact.name} moved to Warm` : undefined });
            }} />
          <NotInterestedDialog open={dlg === 'not_interested'} onOpenChange={(v) => setDlg(v ? 'not_interested' : null)} name={contact.name}
            onConfirm={async () => { if (await act('not_interested')) after('Marked as not interested', { removed: true, description: 'Follow-ups stopped and emails to this address paused.' }); }} />
        </>
      )}
    </div>
  );
}

function SheetTop({ onBack, menu }: { onBack: () => void; menu?: ReactNode }) {
  return (
    <div className="flex items-center gap-1 px-2 h-14 border-b shrink-0 pt-[env(safe-area-inset-top)]">
      <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back to Inbox"><ArrowLeft className="w-5 h-5" /></Button>
      <span className="font-semibold flex-1">Inbox</span>
      {menu}
    </div>
  );
}

function Notice({ tone, icon, children }: { tone: 'sky' | 'slate' | 'rose'; icon: ReactNode; children: ReactNode }) {
  const tones = {
    sky: 'bg-sky-50 text-sky-950 dark:bg-sky-950/30 dark:text-sky-100',
    slate: 'bg-slate-100 text-slate-800 dark:bg-slate-800/60 dark:text-slate-100',
    rose: 'bg-rose-50 text-rose-950 dark:bg-rose-950/30 dark:text-rose-100',
  };
  return <div className={cn('rounded-xl px-4 py-3 text-sm flex gap-2.5 items-start', tones[tone])}><span className="mt-0.5 shrink-0">{icon}</span><div>{children}</div></div>;
}
