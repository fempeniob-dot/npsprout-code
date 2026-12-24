'use client';

/**
 * Shared UI for the found-contact hand-off: tier chips (Verified / Likely),
 * the single status chip (Emailed / Delivered / Opened / Replied / Bounced) that
 * every surface renders from OutreachEmail rows, the "Send to" reach-out dialog
 * and the small address picker used by the composer.
 */
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Loader2, Mail, Phone, Send, Pencil, CheckCircle2, AlertTriangle, MailCheck, MailOpen, Reply, MailX, Clock } from 'lucide-react';
import type { EmailOption, PhoneOption, EmailTier, EmailOutcome } from '@/lib/lead-search/found-contacts';

export type { EmailOption, PhoneOption, EmailTier, EmailOutcome };

export interface HandoffFields {
  emailOptions?: EmailOption[];
  phoneOptions?: PhoneOption[];
  lastEmailedAt?: string | null;
  lastEmailStatus?: EmailOutcome | string | null;
  emailCount?: number;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const TIER_STYLE: Record<EmailTier, { label: string; cls: string }> = {
  verified: { label: 'Verified', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300' },
  likely: { label: 'Likely', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
  unverified: { label: 'Unverified', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
};

export function TierChip({ tier, className }: { tier: EmailTier; className?: string }) {
  const t = TIER_STYLE[tier];
  return <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap ${t.cls} ${className ?? ''}`}>{t.label}</span>;
}

const LABEL_TEXT: Record<string, string> = { referral: 'Referral inbox', direct: 'Direct', billing: 'Billing', practice: 'Practice' };

export function optionLabel(label: string | null | undefined): string | null {
  if (!label) return null;
  return LABEL_TEXT[label] ?? label;
}

/** Tier of the address the contact currently uses, derived from its stored options. */
export function tierForAddress(options: EmailOption[] | undefined, email: string | null | undefined): EmailTier {
  if (!email) return 'unverified';
  const o = options?.find((x) => x.email.toLowerCase() === email.toLowerCase());
  return o?.tier ?? 'unverified';
}

function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

const STATUS_META: Record<string, { text: string; cls: string; Icon: typeof Mail }> = {
  scheduled: { text: 'Scheduled', cls: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:border-violet-900', Icon: Clock },
  sent: { text: 'Emailed', cls: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:border-violet-900', Icon: Mail },
  delivered: { text: 'Delivered', cls: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:border-violet-900', Icon: MailCheck },
  opened: { text: 'Opened', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900', Icon: MailOpen },
  clicked: { text: 'Opened', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900', Icon: MailOpen },
  replied: { text: 'Replied', cls: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-100 dark:border-emerald-800', Icon: Reply },
  bounced: { text: 'Bounced', cls: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-200 dark:border-red-900', Icon: MailX },
};

/** One source of truth: rendered from OutreachEmail rows (lastEmailedAt / lastEmailStatus). */
export function EmailStatusChip({ lastEmailedAt, lastEmailStatus, className }: { lastEmailedAt?: string | null; lastEmailStatus?: string | null; className?: string }) {
  if (!lastEmailedAt) return null;
  const meta = STATUS_META[lastEmailStatus ?? 'sent'] ?? STATUS_META.sent;
  const Icon = meta.Icon;
  return (
    <span title={`${meta.text} ${shortDate(lastEmailedAt)}`} className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap ${meta.cls} ${className ?? ''}`}>
      <Icon className="h-3 w-3" /> {meta.text} {shortDate(lastEmailedAt)}
    </span>
  );
}

export function emailedWithinDays(lastEmailedAt: string | null | undefined, days: number, now = Date.now()): boolean {
  if (!lastEmailedAt) return false;
  const t = new Date(lastEmailedAt).getTime();
  return Number.isFinite(t) && now - t < days * 86_400_000;
}

/** Persist the chosen primary address; returns the refreshed hand-off state. */
export async function savePrimaryEmail(contactId: string, email: string): Promise<(HandoffFields & { id: string; email: string }) | null> {
  const res = await fetch(`/api/referral-contacts/${contactId}/primary-email`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    toast.error(e?.error || 'Could not save that address.');
    return null;
  }
  return res.json();
}

const OTHER = '__other__';

function AddressRadioList({ options, value, custom, onValue, onCustom, name }: {
  options: EmailOption[]; value: string; custom: string; onValue: (v: string) => void; onCustom: (v: string) => void; name: string;
}) {
  const usable = options.filter((o) => !o.bounced);
  const bounced = options.filter((o) => o.bounced);
  return (
    <div role="radiogroup" aria-label="Send to" className="space-y-1.5">
      {usable.map((o, i) => (
        <label key={o.id} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${value === o.email ? 'border-[#23864f] bg-emerald-50/60 dark:bg-emerald-950/20' : 'hover:bg-muted/50'}`}>
          <input type="radio" name={name} className="mt-1 accent-[#23864f]" checked={value === o.email} onChange={() => onValue(o.email)} />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-medium">{o.email}</span>
              {i === 0 && <span className="rounded-full bg-[#23864f] px-1.5 py-0.5 text-[10px] font-medium text-white">Recommended</span>}
              <TierChip tier={o.tier} />
            </span>
            {(optionLabel(o.label) || o.source === 'user') && (
              <span className="block text-[11px] text-muted-foreground">{optionLabel(o.label) ?? (o.source === 'user' ? 'You entered this' : '')}</span>
            )}
          </span>
        </label>
      ))}
      {bounced.map((o) => (
        <div key={o.id} className="flex items-center gap-2 rounded-xl border border-dashed p-2.5 text-xs text-muted-foreground">
          <MailX className="h-3.5 w-3.5 text-red-600" /> <span className="truncate line-through">{o.email}</span> <span>bounced</span>
        </div>
      ))}
      <label className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 transition-colors ${value === OTHER ? 'border-[#23864f] bg-emerald-50/60 dark:bg-emerald-950/20' : 'hover:bg-muted/50'}`}>
        <input type="radio" name={name} className="mt-1 accent-[#23864f]" checked={value === OTHER} onChange={() => onValue(OTHER)} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-sm font-medium"><Pencil className="h-3.5 w-3.5" /> {usable.length ? 'Use a different address…' : 'Type their email address'}</span>
          {value === OTHER && (
            <Input type="email" autoFocus value={custom} onChange={(e) => onCustom(e.target.value)} placeholder="provider@practice.com" className="mt-2 h-8 text-sm" />
          )}
        </span>
      </label>
    </div>
  );
}

export interface ReachOutContactLike extends HandoffFields {
  id: string;
  name: string;
  email: string | null;
  phone?: string | null;
}

/** "Send to" dialog shown after Add & reach out and from Email {name} buttons. */
export function ReachOutDialog<T extends ReachOutContactLike>({ contact, onClose, onEmail, onHandwritten, onPrimaryChanged }: {
  contact: T | null;
  onClose: () => void;
  onEmail: (contact: T) => void;
  onHandwritten: (contact: T) => void;
  onPrimaryChanged?: (patch: HandoffFields & { id: string; email: string }) => void;
}) {
  const [value, setValue] = useState('');
  const [custom, setCustom] = useState('');
  const [saving, setSaving] = useState(false);

  const options = (contact?.emailOptions ?? []).slice();
  const usable = options.filter((o) => !o.bounced);

  useEffect(() => {
    if (!contact) return;
    const current = contact.email && usable.some((o) => o.email.toLowerCase() === contact.email!.toLowerCase()) ? contact.email : null;
    setValue(current ?? usable[0]?.email ?? OTHER);
    setCustom(contact.email && !current ? contact.email : '');
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contact?.id]);

  if (!contact) return <Dialog open={false}><DialogContent /></Dialog>;
  const first = contact.name.split(/\s+/)[0] || contact.name;
  const chosen = value === OTHER ? custom.trim().toLowerCase() : value;
  const valid = EMAIL_RE.test(chosen);
  const phones = contact.phoneOptions?.length ? contact.phoneOptions : contact.phone ? [{ id: 'p', phone: contact.phone, tier: 'unverified' as EmailTier, label: null, inUse: true }] : [];

  const writeEmail = async () => {
    if (!valid) { toast.error('Pick or type a valid email address.'); return; }
    if (chosen !== (contact.email ?? '').toLowerCase()) {
      setSaving(true);
      const patch = await savePrimaryEmail(contact.id, chosen);
      setSaving(false);
      if (!patch) return;
      onPrimaryChanged?.(patch);
      onEmail({ ...contact, ...patch });
      return;
    }
    onEmail(contact);
  };

  return (
    <Dialog open={!!contact} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Send to {first}</DialogTitle>
          <DialogDescription>
            {usable.length
              ? `${contact.name} is in your pipeline. We found ${usable.length === 1 ? 'an address' : `${usable.length} addresses`} — pick the one to use.`
              : `${contact.name} is in your pipeline. We did not find an email address, so add one below or send a card instead.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <AddressRadioList name={`send-to-${contact.id}`} options={options} value={value} custom={custom} onValue={setValue} onCustom={setCustom} />
          {contact.lastEmailedAt && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><EmailStatusChip lastEmailedAt={contact.lastEmailedAt} lastEmailStatus={contact.lastEmailStatus} /> You have already emailed {first}.</p>
          )}
          {phones.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Phone</p>
              {phones.map((p) => (
                <a key={p.id} href={`tel:${p.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-2 text-sm text-[#23864f] hover:underline">
                  <Phone className="h-3.5 w-3.5" /> {p.phone}
                  {p.tier !== 'unverified' && <TierChip tier={p.tier} />}
                  {optionLabel(p.label) && <span className="text-[11px] text-muted-foreground">{optionLabel(p.label)}</span>}
                </a>
              ))}
            </div>
          )}
          <div className="grid gap-2">
            <Button onClick={writeEmail} disabled={!valid || saving} className="h-11 w-full gap-2 rounded-full bg-[#23864f] hover:bg-brand-700">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Write the email
            </Button>
            <Button variant="outline" onClick={() => onHandwritten(contact)} className="h-11 w-full gap-2 rounded-full">
              <Mail className="h-4 w-4" /> Send a handwritten card instead
            </Button>
          </div>
          {!valid && value === OTHER && usable.length === 0 && (
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><AlertTriangle className="h-3.5 w-3.5" /> Nothing is sent from here — the next screen lets you write and review the email.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Small "Change" popover for the composer recipients list. */
export function EmailOptionPicker({ contactId, options, current, onChanged, label = 'Change' }: {
  contactId: string; options: EmailOption[]; current: string; onChanged: (patch: HandoffFields & { id: string; email: string }) => void; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(current);
  const [custom, setCustom] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setValue(options.some((o) => o.email === current && !o.bounced) ? current : OTHER); setCustom(''); } }, [open, current, options]);
  const chosen = value === OTHER ? custom.trim().toLowerCase() : value;
  const valid = EMAIL_RE.test(chosen);
  const apply = async () => {
    if (!valid) { toast.error('Pick or type a valid email address.'); return; }
    setSaving(true);
    const patch = await savePrimaryEmail(contactId, chosen);
    setSaving(false);
    if (!patch) return;
    onChanged(patch);
    setOpen(false);
    toast.success('Address updated. Nothing was sent.');
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="text-[11px] font-medium text-[#23864f] underline-offset-2 hover:underline" onClick={(e) => e.stopPropagation()}>{label}</button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3" onClick={(e) => e.stopPropagation()}>
        <p className="text-xs font-medium">Send to</p>
        <AddressRadioList name={`pick-${contactId}`} options={options} value={value} custom={custom} onValue={setValue} onCustom={setCustom} />
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" className="h-8" onClick={() => setOpen(false)}>Cancel</Button>
          <Button size="sm" className="h-8 gap-1 bg-[#23864f] hover:bg-brand-700" disabled={!valid || saving} onClick={apply}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Use this
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
