'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Loader2, Search, Sparkles, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ComposerContact } from './email-composer';
import { STAGE_CHIP } from './inbox-types';

/* ------------------------------------------------------------ Link to contact */
export function LinkContactDialog({
  open, onOpenChange, contacts, fromEmail, fromName, busy, onPick,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; contacts: ComposerContact[]; fromEmail: string; fromName: string | null; busy: boolean;
  onPick: (contactId: string) => void;
}) {
  const [q, setQ] = useState('');
  useEffect(() => { if (open) setQ(''); }, [open]);

  const domain = fromEmail.split('@')[1] || '';
  const nameBits = (fromName || '').toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const real = useMemo(() => contacts.filter((c) => !c.isSample), [contacts]);

  const suggested = useMemo(() => real.filter((c) => {
    const email = (c.email || '').toLowerCase();
    if (email && email === fromEmail.toLowerCase()) return true;
    if (domain && email.endsWith(`@${domain}`) && !/^(gmail|yahoo|outlook|hotmail|icloud|aol)\./.test(domain)) return true;
    const n = c.name.toLowerCase();
    return nameBits.some((b) => n.includes(b));
  }).slice(0, 4), [real, fromEmail, domain, nameBits]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const pool = term
      ? real.filter((c) => [c.name, c.practiceName, c.email, c.city].some((v) => (v || '').toLowerCase().includes(term)))
      : real.filter((c) => !suggested.includes(c));
    return pool.slice(0, 40);
  }, [q, real, suggested]);

  const row = (c: ComposerContact) => (
    <button
      key={c.id}
      type="button"
      disabled={busy}
      onClick={() => onPick(c.id)}
      className="w-full text-left flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-muted focus-visible:bg-muted outline-none transition-colors disabled:opacity-50"
    >
      <span className="w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-200 flex items-center justify-center text-xs font-semibold shrink-0">
        {c.name.replace(/^dr\.?\s+/i, '').slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium truncate">{c.name}</span>
        <span className="block text-xs text-muted-foreground truncate">{[c.practiceName, c.email || 'No email yet'].filter(Boolean).join(' · ')}</span>
      </span>
      {STAGE_CHIP[c.stage] && <span className={cn('text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0', STAGE_CHIP[c.stage].className)}>{STAGE_CHIP[c.stage].label}</span>}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden">
        <DialogHeader className="p-5 pb-3">
          <DialogTitle>Link to a contact</DialogTitle>
          <DialogDescription>Who sent this? Once linked, the message shows its links, counts as a reply, and you can answer it.</DialogDescription>
        </DialogHeader>
        <div className="px-5 pb-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, practice, email or city" className="pl-9" aria-label="Search contacts" />
          </div>
        </div>
        <div className="max-h-[50vh] overflow-y-auto px-2 pb-3">
          {!q && suggested.length > 0 && (
            <>
              <p className="px-3 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground flex items-center gap-1"><Sparkles className="w-3 h-3" /> Likely match</p>
              {suggested.map(row)}
              <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">All contacts</p>
            </>
          )}
          {list.map(row)}
          {list.length === 0 && (!q ? suggested.length === 0 : true) && (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">
              <UserRound className="w-6 h-6 mx-auto mb-2 opacity-50" />
              {q ? `No contact matches "${q}".` : 'You have no contacts yet. Add the practice in your pipeline first.'}
            </div>
          )}
        </div>
        {busy && <div className="px-5 py-3 border-t text-xs text-muted-foreground flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Linking…</div>}
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------- Add note */
export function NoteDialog({ open, onOpenChange, name, busy, onSave }: { open: boolean; onOpenChange: (v: boolean) => void; name: string; busy: boolean; onSave: (text: string) => void }) {
  const [text, setText] = useState('');
  useEffect(() => { if (open) setText(''); }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a note</DialogTitle>
          <DialogDescription>Saved on {name}&apos;s timeline.</DialogDescription>
        </DialogHeader>
        <Textarea autoFocus rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Office manager is Carla. Prefers Thursday lunch drop-offs." maxLength={2000} />
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={busy || !text.trim()} onClick={() => onSave(text.trim())}>{busy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}Save note</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- Book a visit */
function nextWeekday(daysAhead: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function VisitDialog({ open, onOpenChange, name, busy, onSave }: { open: boolean; onOpenChange: (v: boolean) => void; name: string; busy: boolean; onSave: (isoNoonUtc: string) => void }) {
  const [date, setDate] = useState('');
  const quick = useMemo(() => (open ? [
    { label: 'Tomorrow', d: nextWeekday(1) },
    { label: 'In 3 days', d: nextWeekday(3) },
    { label: 'Next week', d: nextWeekday(7) },
  ] : []), [open]);
  useEffect(() => { if (open) setDate(ymd(nextWeekday(3))); }, [open]);
  const fmt = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Book a visit</DialogTitle>
          <DialogDescription>We&apos;ll set it as {name}&apos;s next follow-up and remind you on the day.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {quick.map((o) => (
            <button key={o.label} type="button" onClick={() => setDate(ymd(o.d))}
              className={cn('rounded-full border px-3 py-1.5 text-xs transition-colors', date === ymd(o.d) ? 'border-violet-500 bg-violet-50 text-violet-800 dark:bg-violet-950/40 dark:text-violet-100' : 'hover:bg-muted')}>
              {o.label} <span className="text-muted-foreground">· {fmt(o.d)}</span>
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="inbox-visit-date">Date</Label>
          <Input id="inbox-visit-date" type="date" value={date} min={ymd(new Date())} onChange={(e) => setDate(e.target.value)} />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={busy || !date} onClick={() => onSave(`${date}T12:00:00.000Z`)}>{busy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}Save visit</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------- Not interested */
export function NotInterestedDialog({ open, onOpenChange, name, onConfirm }: { open: boolean; onOpenChange: (v: boolean) => void; name: string; onConfirm: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Mark {name} as not interested?</AlertDialogTitle>
          <AlertDialogDescription>
            We&apos;ll stop any follow-ups, pause emails to this address, add a note to their timeline and archive this message. You can allow emails again any time.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Not interested</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
