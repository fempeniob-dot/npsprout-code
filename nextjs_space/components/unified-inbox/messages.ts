// One list from five sources: partner replies, practice email, website messages, texts and Maildred's follow-ups. Pure.
import type { InboxRow } from '@/components/outreach/inbox-types';
import type { Inquiry, NpMessage } from '@/components/np-inbox/types';
import type { FollowupStatus } from '@/lib/outreach/followups';
import type { WaitingAction } from '@/lib/ai-team/one-tap';
import type { ThreadSummary } from '@/lib/messaging/conversations';

export interface Approval { messageId: string; createdAt: string; action?: WaitingAction | null }
export interface Sources { replies: InboxRow[]; mail: NpMessage[]; site: Inquiry[]; texts: ThreadSummary[]; approvals: Approval[]; runs: FollowupStatus[] }
export const EMPTY: Sources = { replies: [], mail: [], site: [], texts: [], approvals: [], runs: [] };
export type Kind = 'partner' | 'email' | 'site' | 'text' | 'followup';
export type Filter = 'all' | 'partner' | 'site' | 'email' | 'text' | 'archived';
export const FILTERS: Record<Filter, string> = { all: 'All messages', partner: 'Referral partners', site: 'Website', email: 'Other email', text: 'Texts', archived: 'Archived' };

export interface Message {
  /** Where it lives and its id there: reply:…, mail:…, site:…, text:…, plan:…, run:… */
  key: string; id: string; kind: Kind; name: string; org: string; at: string; line: string;
  group: 'waiting' | 'new' | 'earlier'; replied: boolean;
  /** The same email in the practice mailbox. What is done to one is done to both. */
  twin?: string;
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
    const done = !!row.repliedBackAt, base = { key: `reply:${row.id}`, id: row.id, at: row.receivedAt, replied: done, twin: match.get(row.id) };
    if (row.contact) {
      const waiting = !done && row.intent === 'reply', key = base.key;
      all.push({ ...base, kind: 'partner', name: row.contact.name, org: row.contact.practiceName || row.fromEmail, group: waiting ? 'waiting' : !row.readAt && !done ? 'new' : 'earlier',
        line: done ? 'You replied' : row.intent === 'opt_out' ? 'Asked not to get emails' : row.intent === 'auto_reply' ? 'Automatic reply' : opts.drafts[key] ? 'Reply ready for your OK' : 'Waiting for your reply' });
    } else all.push({ ...base, kind: 'email', name: row.fromName || row.fromEmail, org: row.fromEmail, group: row.readAt || done ? 'earlier' : 'new', line: row.subject || '(no subject)' });
  }
  for (const one of from.mail) if (!taken.has(one.id)) all.push({ key: `mail:${one.id}`, id: one.id, kind: 'email', name: one.fromName || one.fromEmail, org: one.fromEmail, at: one.receivedAt, line: one.repliedAt ? 'You replied' : one.subject, group: one.readAt || one.repliedAt ? 'earlier' : 'new', replied: !!one.repliedAt });
  // A possible patient may write health details, so the list never shows the words of a website message or a text.
  for (const one of from.site) if ((one.stage === 'archived') === archived) all.push({ key: `site:${one.id}`, id: one.id, kind: 'site', name: one.name, org: 'From your website', at: one.createdAt, line: one.stage === 'new' ? (one.message?.trim() ? 'Message from your website' : 'Asked to be contacted') : one.stage === 'contacted' ? 'You replied' : one.stage === 'scheduled' ? 'Scheduled' : 'Closed', group: one.stage === 'new' ? 'new' : 'earlier', replied: !!one.lastContactedAt });
  for (const one of from.texts) all.push({ key: `text:${one.id}`, id: one.id, kind: 'text', name: one.contact.name || one.contact.phoneDisplay, org: `Text message, ${one.contact.phoneDisplay}`, at: one.lastMessageAt, line: 'Text message', group: one.unreadCount > 0 || one.handling === 'handed_off' ? 'waiting' : 'earlier', replied: false });
  if (!archived) {
    for (const one of from.approvals) {
      const plan = (one.action?.preview || {}) as Plan, count = plan.emails?.length || 0;
      all.push({ key: `plan:${one.messageId}`, id: one.messageId, kind: 'followup', name: plan.contactName || plan.to || 'Follow-up emails', org: plan.practiceName || plan.to || '', at: one.createdAt, line: count ? `${emails(count)} ready for your OK` : 'Emails ready for your OK', group: 'waiting', replied: false });
    }
    // A reply already has its own row, so the follow-ups it stopped are not listed a second time.
    const wrote = new Set(from.replies.map(row => row.contactId).filter(Boolean));
    for (const run of from.runs) {
      const news = !run.seen && run.reason === 'opted_out'; if ((run.reason === 'replied' || run.reason === 'opted_out') && wrote.has(run.contactId)) continue;
      const at = run.steps.filter(step => step.state === 'sent' || step.state === 'test').map(step => step.at).filter(Boolean).pop() || run.steps.find(step => step.at)?.at || new Date(0).toISOString();
      all.push({ key: `run:${run.runId}`, id: run.runId, kind: 'followup', name: run.contactName, org: run.practiceName || run.to, at, line: run.reason === 'opted_out' ? 'Opted out' : run.reason === 'replied' ? 'Replied, so the follow-ups stopped' : RUN_LINE[run.status], group: news ? 'new' : 'earlier', replied: false });
    }
  }
  const q = opts.q.trim().toLowerCase(), local = (one: Message) => !q || ['reply', 'mail', 'text'].includes(one.key.split(':')[0]) || `${one.name} ${one.org} ${one.line}`.toLowerCase().includes(q);
  const wanted = (one: Message) => opts.filter === 'all' || archived || one.kind === opts.filter || (opts.filter === 'partner' && one.kind === 'followup');
  return all.filter(one => wanted(one) && local(one)).sort((a, b) => +new Date(b.at) - +new Date(a.at));
}
export const nextUp = (list: Message[], not?: string | null) => list.find(one => one.group === 'waiting' && one.key !== not) || list.find(one => one.group === 'new' && one.key !== not) || null;

/** Old links (the bell, alerts and emails use them) still open the right message. */
export function linkedKey(params: { get(name: string): string | null }): string | null {
  const msg = params.get('msg'), thread = params.get('thread'), inquiry = params.get('inquiry');
  return msg ? `mail:${msg}` : thread ? `text:${thread}` : inquiry ? `site:${inquiry}` : null;
}
export const linkedFilter = (tab: string | null): Filter => (tab === 'messages' ? 'text' : tab === 'inquiries' ? 'site' : 'all');
