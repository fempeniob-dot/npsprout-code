// One list from all sources: partner replies, practice email, website form, website chat, texts, Messenger, Instagram, WhatsApp and Maildred's follow-ups. Pure.
import type { InboxRow } from '@/components/outreach/inbox-types';
import type { Inquiry, NpMessage } from '@/components/np-inbox/types';
import { firstNameOf } from '@/components/ai-team/followups/words';
import type { FollowupStatus } from '@/lib/outreach/followups';
import type { WaitingAction } from '@/lib/ai-team/one-tap';
import type { ThreadSummary } from '@/lib/messaging/conversations';
import { CHANNEL_LABELS, type ThreadChannel } from '@/lib/messaging/channel-contracts';

export interface Approval { messageId: string; createdAt: string; action?: WaitingAction | null }
export interface Sources { replies: InboxRow[]; mail: NpMessage[]; site: Inquiry[]; texts: ThreadSummary[]; approvals: Approval[]; runs: FollowupStatus[] }
export const EMPTY: Sources = { replies: [], mail: [], site: [], texts: [], approvals: [], runs: [] };
export type Kind = 'partner' | 'email' | 'site' | 'web' | 'text' | 'fb' | 'ig' | 'wa' | 'followup';
export type Filter = 'all' | 'partner' | 'site' | 'web' | 'text' | 'fb' | 'ig' | 'wa' | 'email' | 'archived';
export const FILTERS: Record<Filter, string> = {
  all: 'All messages',
  partner: 'Referral partners',
  site: 'Website form',
  web: 'Website chat',
  text: 'Texts',
  fb: 'Messenger',
  ig: 'Instagram',
  wa: 'WhatsApp',
  email: 'Other email',
  archived: 'Archived',
};

export interface Message {
  /** Where it lives and its id there: reply:…, mail:…, site:…, text:…, plan:…, run:… */
  key: string; id: string; kind: Kind; name: string; org: string; at: string; line: string;
  group: 'waiting' | 'new' | 'earlier'; replied: boolean;
  /** Real channel label shown in the inbox list (e.g. Email, Website form, Website chat, Text message, Messenger, Instagram, WhatsApp). */
  channelLabel?: string;
  /** True when a thread matched crisis rules and must stay pinned at the top of waiting. */
  crisis?: boolean;
  /** The same email in the practice mailbox. What is done to one is done to both. */
  twin?: string;
}

export type ThreadContactLike = {
  id: string;
  name: string | null;
  phone?: string | null;
  phoneDisplay?: string | null;
  email?: string | null;
};

export function channelNameOf(channel: string): string {
  return CHANNEL_LABELS[channel as ThreadChannel] || 'Text message';
}

export function threadKindOf(channel: string): Kind {
  if (channel === 'web' || channel === 'fb' || channel === 'ig' || channel === 'wa') return channel;
  return 'text';
}

/** The provider gave no clear answer, so this reply may have been sent. */
export const isUnclear = (one: object): boolean => (one as { uncertain?: boolean }).uncertain === true;

/** What is known about the person: their name, or else their number. */
export function threadContactName(channel: string, contact: Omit<ThreadContactLike, 'id'>): string {
  return contact.name || contact.phoneDisplay || contact.phone || contact.email || (channel === 'web' ? VISITOR : channelNameOf(channel));
}

/** How a person is named on a button. A website visitor may have no name. */
export const VISITOR = 'Website visitor';
export const shortName = (name: string): string => (name === VISITOR ? 'the visitor' : /^[(+\d]/.test(name) ? name : firstNameOf(name));

export function threadContactOrg(channel: string, contact: ThreadContactLike): string {
  const label = channelNameOf(channel);
  if (channel === 'sms') return contact.phoneDisplay ? `${label}, ${contact.phoneDisplay}` : label;
  if (channel === 'web') {
    if (contact.email) return `${label}. Left an email: ${contact.email}`;
    if (contact.phoneDisplay) return `${label}. Left a phone: ${contact.phoneDisplay}`;
    return label;
  }
  // Without a name, the number is already the title.
  if (channel === 'wa' && contact.name && contact.phoneDisplay) return `${label}, ${contact.phoneDisplay}`;
  return label;
}

const clean = (subject: string) => (subject === '(no subject)' ? '' : subject.trim().toLowerCase());
/** An email from a partner is stored twice: as a partner reply and in the practice mailbox. Each copy is matched once. */
export function twins(replies: InboxRow[], mail: NpMessage[], within = 600000): Map<string, string> {
  const pairs = replies.flatMap(reply => mail.filter(one => one.fromEmail.toLowerCase() === reply.fromEmail.toLowerCase() && clean(one.subject) === clean(reply.subject))
    .map(one => ({ reply: reply.id, mail: one.id, gap: Math.abs(+new Date(one.receivedAt) - +new Date(reply.receivedAt)) }))).filter(pair => pair.gap <= within).sort((a, b) => a.gap - b.gap);
  const found = new Map<string, string>(), taken = new Set<string>();
  for (const pair of pairs) if (!found.has(pair.reply) && !taken.has(pair.mail)) { found.set(pair.reply, pair.mail); taken.add(pair.mail); }
  return found;
}

const emails = (count: number) => `${count} ${count === 1 ? 'email' : 'emails'}`;
const RUN_LINE: Record<FollowupStatus['status'], string> = { on: 'Follow-ups are on', paused: 'Follow-ups are paused', stopped: 'Follow-ups stopped', done: 'Follow-ups are done' };
interface Plan { contactName?: string; practiceName?: string | null; to?: string; emails?: unknown[] }

export function merge(from: Sources, opts: { filter: Filter; q: string; drafts: Record<string, boolean> }): Message[] {
  const archived = opts.filter === 'archived', match = twins(from.replies, from.mail), taken = new Set(match.values()), all: Message[] = [];
  for (const row of from.replies) {
    const done = !!row.repliedBackAt, base = { key: `reply:${row.id}`, id: row.id, at: row.receivedAt, replied: done, twin: match.get(row.id), channelLabel: 'Email' };
    if (row.contact) {
      const waiting = !done && row.intent === 'reply', key = base.key;
      all.push({ ...base, kind: 'partner', name: row.contact.name, org: row.contact.practiceName || row.fromEmail, group: waiting ? 'waiting' : !row.readAt && !done ? 'new' : 'earlier',
        line: done ? 'You replied' : row.intent === 'opt_out' ? 'Asked not to get emails' : row.intent === 'auto_reply' ? 'Automatic reply' : opts.drafts[key] ? 'Reply ready for your OK' : 'Waiting for your reply' });
    } else all.push({ ...base, kind: 'email', name: row.fromName || row.fromEmail, org: row.fromEmail, group: row.readAt || done ? 'earlier' : 'new', line: row.subject || '(no subject)' });
  }
  for (const one of from.mail) if (!taken.has(one.id)) all.push({ key: `mail:${one.id}`, id: one.id, kind: 'email', channelLabel: 'Email', name: one.fromName || one.fromEmail, org: one.fromEmail, at: one.receivedAt, line: one.repliedAt ? 'You replied' : one.subject, group: one.readAt || one.repliedAt ? 'earlier' : 'new', replied: !!one.repliedAt });
  // A possible patient may write health details, so the list never shows the words of a website message, chat, text or social DM.
  for (const one of from.site) if ((one.stage === 'archived') === archived) all.push({ key: `site:${one.id}`, id: one.id, kind: 'site', channelLabel: 'Website form', name: one.name, org: 'From your website', at: one.createdAt, line: one.stage === 'new' ? (one.message?.trim() ? 'Message from your website' : 'Asked to be contacted') : one.stage === 'contacted' ? 'You replied' : one.stage === 'scheduled' ? 'Scheduled' : 'Closed', group: one.stage === 'new' ? 'new' : 'earlier', replied: !!one.lastContactedAt });
  for (const one of from.texts) {
    const channelLabel = channelNameOf(one.channel);
    const contact = one.contact as ThreadContactLike;
    // False only when the server says that a sent reply is newer than their last message. Not knowing counts as waiting.
    const answered = (one as { waiting?: boolean }).waiting === false;
    const tagged = one.tags.includes('crisis'), crisis = tagged && !answered;
    const waiting = tagged ? crisis || one.unreadCount > 0 : one.unreadCount > 0 || one.handling === 'handed_off';
    // The newest reply from a person did not go out, so there is still something to do, also when it was read.
    const lost = (one as { replyFailed?: boolean }).replyFailed === true && one.status !== 'closed';
    // Unread, but nobody waits for an answer: marked as unread after a reply, or only an email or phone number was left.
    const quiet = answered && (tagged || (one.handling !== 'handed_off' && !one.missedCallAt));
    all.push({
      key: `text:${one.id}`,
      id: one.id,
      kind: threadKindOf(one.channel),
      channelLabel,
      crisis,
      name: threadContactName(one.channel, contact),
      org: threadContactOrg(one.channel, contact),
      at: one.lastMessageAt,
      line: crisis ? 'May be a crisis. Read now' : lost ? 'Your reply was not sent' : tagged ? 'You replied' : waiting && !(answered && !one.missedCallAt) ? 'Waiting for your reply' : channelLabel,
      group: lost ? 'waiting' : !waiting ? 'earlier' : quiet ? 'new' : 'waiting',
      replied: tagged && answered && !lost,
    });
  }
  if (!archived) {
    for (const one of from.approvals) {
      const plan = (one.action?.preview || {}) as Plan, count = plan.emails?.length || 0;
      all.push({ key: `plan:${one.messageId}`, id: one.messageId, kind: 'followup', channelLabel: 'Email', name: plan.contactName || plan.to || 'Follow-up emails', org: plan.practiceName || plan.to || '', at: one.createdAt, line: count ? `${emails(count)} ready for your OK` : 'Emails ready for your OK', group: 'waiting', replied: false });
    }
    // A reply already has its own row, so the follow-ups it stopped are not listed a second time.
    const wrote = new Set(from.replies.map(row => row.contactId).filter(Boolean));
    for (const run of from.runs) {
      const news = !run.seen && run.reason === 'opted_out'; if ((run.reason === 'replied' || run.reason === 'opted_out') && wrote.has(run.contactId)) continue;
      const at = run.steps.filter(step => step.state === 'sent' || step.state === 'test').map(step => step.at).filter(Boolean).pop() || run.steps.find(step => step.at)?.at || new Date(0).toISOString();
      all.push({ key: `run:${run.runId}`, id: run.runId, kind: 'followup', channelLabel: 'Email', name: run.contactName, org: run.practiceName || run.to, at, line: run.reason === 'opted_out' ? 'Opted out' : run.reason === 'replied' ? 'Replied, so the follow-ups stopped' : RUN_LINE[run.status], group: news ? 'new' : 'earlier', replied: false });
    }
  }
  const q = opts.q.trim().toLowerCase(), local = (one: Message) => !q || ['reply', 'mail', 'text'].includes(one.key.split(':')[0]) || `${one.name} ${one.org} ${one.line}`.toLowerCase().includes(q);
  const wanted = (one: Message) => opts.filter === 'all' || archived || one.kind === opts.filter || (opts.filter === 'partner' && one.kind === 'followup');
  return all.filter(one => wanted(one) && local(one)).sort((a, b) => {
    if (!!a.crisis !== !!b.crisis) return a.crisis ? -1 : 1;
    return +new Date(b.at) - +new Date(a.at);
  });
}
export const nextUp = (list: Message[], not?: string | null) => list.find(one => one.group === 'waiting' && one.key !== not) || list.find(one => one.group === 'new' && one.key !== not) || null;

/** Old links (the bell, alerts and emails use them) still open the right message. */
export function linkedKey(params: { get(name: string): string | null }): string | null {
  const msg = params.get('msg'), thread = params.get('thread'), inquiry = params.get('inquiry');
  return msg ? `mail:${msg}` : thread ? `text:${thread}` : inquiry ? `site:${inquiry}` : null;
}
export const linkedFilter = (tab: string | null): Filter => (tab === 'inquiries' ? 'site' : 'all');
