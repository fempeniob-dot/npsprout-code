export type InboxFilter = 'unread' | 'all' | 'needs_reply' | 'archived';

export interface InboxContactRef { id: string; name: string; practiceName: string | null; stage: string }

export interface InboxRow {
  id: string; fromEmail: string; fromName: string | null; subject: string; snippet: string; receivedAt: string;
  readAt: string | null; archivedAt: string | null; ignoredAt: string | null; repliedBackAt: string | null;
  intent: string; trusted: boolean; matchMethod: string; source: string; contactId: string | null;
  contact: InboxContactRef | null;
}

export interface InboxCounts { unread: number; all: number; needs_reply: number; archived: number }

export interface InboxMailbox { address: string; forwardCopy: boolean; copiesTo: string; live: boolean; provisioned?: boolean }

export interface InboxDetail {
  reply: {
    id: string; fromEmail: string; fromName: string | null; subject: string; toAddress: string; receivedAt: string;
    readAt: string | null; archivedAt: string | null; ignoredAt: string | null; repliedBackAt: string | null;
    intent: string; trusted: boolean; matchMethod: string; source: string;
    main: string; quoted: string; html: string | null; links: { label: string; url: string }[]; hiddenLinks: number;
  };
  contact: (InboxContactRef & { email: string | null; isSample: boolean; nextFollowUpAt: string | null }) | null;
  answering: { id: string; subject: string; sentAt: string | null; stepIndex: number | null; sequenceRunId: string | null; isTest: boolean } | null;
  repliedBack: { id: string; subject: string; sentAt: string | null; status: string; main: string } | null;
  activities: { id: string; type: string; description: string; createdAt: string }[];
  suppressed: boolean;
}

/** What the composer needs to answer a reply. */
export interface ReplyRequest { replyId: string; contactId: string; toEmail: string; name: string; subject: string; body: string }

export const EARLY_STAGES = ['to_contact', 'contacted'];

export const STAGE_CHIP: Record<string, { label: string; className: string }> = {
  to_contact: { label: 'To contact', className: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' },
  contacted: { label: 'Contacted', className: 'bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200' },
  warm: { label: 'Warm', className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200' },
  referring: { label: 'Referring', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200' },
};

/** Who the message is from, in the words the member knows them by. */
export function senderLabel(r: { contact: { name: string } | null; fromName: string | null; fromEmail: string }) {
  return r.contact?.name || r.fromName || r.fromEmail;
}

/** 2:14 PM today, "Tue" this week, "Oct 3" otherwise (client-only; data is fetched). */
export function shortWhen(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const days = (now.getTime() - d.getTime()) / 86_400_000;
  if (days < 6) return d.toLocaleDateString('en-US', { weekday: 'short' });
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) });
}

export function longWhen(iso: string | null | undefined) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function dayWhen(iso: string | null | undefined) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** "Dr. Patel" for doctors, first name otherwise. */
export function greetingName(name: string) {
  const clean = name.trim();
  const dr = clean.match(/^dr\.?\s+(.+)$/i);
  if (dr) {
    const parts = dr[1].replace(/,.*$/, '').trim().split(/\s+/);
    return `Dr. ${parts[parts.length - 1]}`;
  }
  return clean.split(/\s+/)[0] || 'there';
}

export function replySubject(subject: string) {
  const base = subject.replace(/^\s*((re|fw|fwd)\s*:\s*)+/i, '').trim();
  return `Re: ${base || 'Your note'}`;
}

const ORG_WORDS = /\b(clinic|center|centre|counsel+ing|wellness|health|medical|medicine|family|group|associates|practice|pediatrics|psychiatry|therapy|care|hospital|llc|inc|pllc|office|services|partners)\b|&/i;

/** True when a name reads like a person ("Maria Lopez", "Dr. Patel"), not a practice. */
function looksLikePerson(name?: string | null) {
  const n = (name || '').trim();
  return !!n && !n.includes('@') && !ORG_WORDS.test(n) && n.split(/\s+/).length <= 4;
}

/** Short greeting plus the first lines of their message, quoted. Greets whoever actually wrote. */
export function replyBody(contactName: string, senderName: string, receivedAt: string, main: string) {
  const lines = main.trim().split('\n').filter((l, i, a) => !(l.trim() === '' && a[i - 1]?.trim() === '')).slice(0, 6);
  const when = new Date(receivedAt).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const greet = looksLikePerson(senderName) ? greetingName(senderName) : looksLikePerson(contactName) ? greetingName(contactName) : 'there';
  return `Hi ${greet},\n\n\n\nOn ${when}, ${senderName} wrote:\n${lines.map((l) => `> ${l}`).join('\n')}`;
}

export const ACTIVITY_LABEL: Record<string, string> = {
  reply_received: 'Reply received',
  email: 'Email sent',
  phone_call: 'Phone call',
  coffee_meeting: 'Coffee / meeting',
  drop_by: 'Office drop-by',
  card_sent: 'Card sent',
  text_message: 'Text / DM',
  referral_received: 'Referral received',
  stage_change: 'Stage changed',
  note: 'Note',
};

export function activityLabel(type: string) {
  return ACTIVITY_LABEL[type] || type.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}
