'use client';
// Every request the Inbox makes. The screens hold no network code.
import { useCallback, useEffect, useRef, useState } from 'react';
import { replyBody, replySubject, type InboxDetail, type InboxRow } from '@/components/outreach/inbox-types';
import type { Inquiry, InquiryStage, NpMessage } from '@/components/np-inbox/types';
import { TEAM_CHANGED } from '@/components/ai-team/team-api';
import { isFollowups } from '@/lib/ai-team/one-tap';
import type { FollowupStatus } from '@/lib/outreach/followups';
import type { SavedReply, StaffMember, ThreadDetail, ThreadSummary } from '@/lib/messaging/conversations';
import type { ChannelConnectResponse, ChannelPatchRequest, ChannelsResponse, ChannelView, MetaSignInKind, ThreadReplyResponse, WhatsAppTemplatesResponse } from '@/lib/messaging/channel-contracts';
import type { InboxFlags } from '@/lib/messaging/flags';
import { EMPTY, type Approval, type Filter, type Message, type Sources } from './messages';

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; error: string; /** No answer came back, so it may have worked. */ unsure?: boolean; /** The email did not go, so the same text may go in the website chat. */ chatInstead?: boolean; /** What the server answered, e.g. 409. */ status?: number };
export type Detail = { kind: 'reply'; data: InboxDetail } | { kind: 'mail'; data: NpMessage } | { kind: 'site'; data: Inquiry } | { kind: 'text'; data: ThreadDetail };
export interface Person { id: string; name: string; practiceName: string | null; email: string | null }
export interface MergeCandidate { id: string; channel: string; channels: string[]; status: string; lastMessageAt: string; lastPreview: string; contact: { name: string | null; phone: string | null; phoneDisplay?: string | null; email?: string | null } }
type Sent = { sent: { sandboxTarget?: string }[]; skipped: { reason: string; label: string; detail?: string }[]; failed: { error: string }[] };

const DEFAULT_FLAGS: InboxFlags = { webChat: false, sms: false, meta: false, whatsapp: false, patientSuggest: false };

export async function call<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<Result<T>> {
  let response: Response;
  try { response = await fetch(path, { method, cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) }); }
  catch { return { ok: false, error: 'I could not reach NP Sprout. Check your connection and try again.', unsure: true }; }
  const data = await response.json().catch(() => null);
  return response.ok && data ? { ok: true, data } : { ok: false, error: typeof data?.error === 'string' ? data.error : 'That did not go through. Please try again.', status: response.status };
}
/** A lost answer is not a "no": sending again could send it twice. */
const UNSURE = 'I lost the connection, so I cannot tell if this was sent. Check before you send it again.';
/** The provider gave no clear answer. The server says why; this is for when it does not. */
export const UNCLEAR = 'We could not confirm that this was sent. Check before you write it again.';

export const INBOX_POLL_MS = 8000;

/** `onCheck` runs with every check by itself, for what the list cannot tell about the open conversation. */
export function useInbox(filter: Filter, q: string, onCheck?: () => void) {
  const [from, setFrom] = useState<Sources>(EMPTY), [older, setOlder] = useState<{ of: string; rows: InboxRow[]; more: boolean }>({ of: '', rows: [], more: false });
  const [address, setAddress] = useState<string | null>(null), [phone, setPhone] = useState<{ number: string | null; connected: boolean } | null>(null);
  const [staff, setStaff] = useState<StaffMember[]>([]), [savedReplies, setSavedReplies] = useState<SavedReply[]>([]);
  const [practice, setPractice] = useState<{ practiceName: string; bookingLink: string }>({ practiceName: '', bookingLink: '' });
  const [channels, setChannels] = useState<ChannelView[]>([]), [flags, setFlags] = useState<InboxFlags>(DEFAULT_FLAGS);
  const [channelsLoading, setChannelsLoading] = useState(false), [channelsError, setChannelsError] = useState('');
  const [loading, setLoading] = useState(true), [missing, setMissing] = useState(false);
  const latest = useRef(0), of = `${filter}|${q}`, ids = useRef(new Map<string, string>()), asking = useRef(0), checking = useRef(onCheck); checking.current = onCheck;

  const loadChannels = useCallback(async () => {
    setChannelsLoading(true);
    const got = await call<ChannelsResponse>('/api/messaging/channels');
    setChannelsLoading(false);
    if (got.ok) {
      setChannels(Array.isArray(got.data.channels) ? got.data.channels : []);
      setFlags(got.data.flags || DEFAULT_FLAGS);
      setChannelsError('');
    } else {
      setChannelsError(got.error);
    }
    return got;
  }, []);

  const load = useCallback(async () => {
    const mine = ++latest.current, archived = filter === 'archived', find = `&q=${encodeURIComponent(q)}`;
    asking.current = Date.now();
    const [replies, mail, site, texts, approvals, runs] = await Promise.all([
      call<{ replies: InboxRow[]; hasMore: boolean }>(`/api/outreach/inbox?filter=${archived ? 'archived' : 'all'}${find}`),
      call<{ messages: NpMessage[]; mailbox: { address: string | null } | null }>(`/api/np-inbox?filter=${archived ? 'archived' : 'all'}${find}`),
      call<{ items: Inquiry[] }>('/api/np-inbox/inquiries'),
      call<{ threads: ThreadSummary[]; number: string | null; connected: boolean; staff?: StaffMember[]; savedReplies?: SavedReply[]; practice?: { practiceName: string; bookingLink: string } }>(`/api/messaging/threads?filter=${archived ? 'closed' : 'all'}${find}`),
      call<{ approvals: Approval[] }>('/api/ai-team/approvals'),
      call<{ runs: FollowupStatus[] }>('/api/outreach/followups'),
    ]);
    if (mine !== latest.current) return;
    asking.current = 0;
    // One source that does not answer never hides the others.
    setFrom(have => ({
      replies: replies.ok ? replies.data.replies : have.replies, mail: mail.ok ? mail.data.messages : have.mail, site: site.ok ? site.data.items : have.site, texts: texts.ok ? texts.data.threads : have.texts,
      approvals: approvals.ok ? approvals.data.approvals.filter(one => isFollowups(one.action)) : have.approvals, runs: runs.ok ? runs.data.runs : have.runs,
    }));
    if (replies.ok) setOlder(have => (have.of === `${filter}|${q}` ? have : { of: `${filter}|${q}`, rows: [], more: replies.data.hasMore }));
    if (mail.ok) setAddress(mail.data.mailbox?.address || null);
    if (texts.ok) {
      setPhone({ number: texts.data.number, connected: texts.data.connected });
      if (Array.isArray(texts.data.staff)) setStaff(texts.data.staff);
      if (Array.isArray(texts.data.savedReplies)) setSavedReplies(texts.data.savedReplies);
      if (texts.data.practice) setPractice(texts.data.practice);
    }
    setMissing([replies, mail, site, texts, approvals, runs].some(one => !one.ok)); setLoading(false);
  }, [filter, q]);

  useEffect(() => {
    setLoading(true); void load();
    const again = () => { if (document.visibilityState !== 'hidden') { void load(); checking.current?.(); } };
    // A slow answer is waited for (up to 30 seconds): asking again would throw it away, and the list would never change.
    const timer = setInterval(() => { if (!asking.current || Date.now() - asking.current > 30000) again(); }, INBOX_POLL_MS);
    window.addEventListener(TEAM_CHANGED, again);
    window.addEventListener('focus', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      latest.current++;
      clearInterval(timer);
      window.removeEventListener(TEAM_CHANGED, again);
      window.removeEventListener('focus', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, [load]);

  const rows = older.of === of ? older.rows : [], replies = [...from.replies, ...rows.filter(row => !from.replies.some(have => have.id === row.id))];
  const loadOlder = async () => {
    const last = replies[replies.length - 1]; if (!last) return;
    const got = await call<{ replies: InboxRow[]; hasMore: boolean }>(`/api/outreach/inbox?filter=${filter === 'archived' ? 'archived' : 'all'}&q=${encodeURIComponent(q)}&before=${encodeURIComponent(last.receivedAt)}`);
    if (got.ok) setOlder({ of, rows: [...rows, ...got.data.replies], more: got.data.hasMore });
  };

  const open = async (key: string): Promise<Result<Detail>> => {
    const [kind, id] = [key.slice(0, key.indexOf(':')), encodeURIComponent(key.slice(key.indexOf(':') + 1))];
    if (kind === 'reply') { const got = await call<InboxDetail>(`/api/outreach/inbox/${id}`); return got.ok ? { ok: true, data: { kind, data: got.data } } : got; }
    if (kind === 'mail') { const got = await call<{ message: NpMessage }>(`/api/np-inbox/${id}`); return got.ok ? { ok: true, data: { kind, data: got.data.message } } : got; }
    if (kind === 'site') { const got = await call<{ item: Inquiry }>(`/api/np-inbox/inquiries/${id}`); return got.ok ? { ok: true, data: { kind, data: got.data.item } } : got; }
    const got = await call<{ thread: ThreadDetail }>(`/api/messaging/threads/${id}`); return got.ok ? { ok: true, data: { kind: 'text', data: got.data.thread } } : got;
  };
  const onReply = (id: string, action: string, extra: object = {}) => call(`/api/outreach/inbox/${encodeURIComponent(id)}`, { action, ...extra });
  const onMail = (id: string, body: { read?: boolean; archived?: boolean }) => call(`/api/np-inbox/${encodeURIComponent(id)}`, body, 'PATCH');
  const onSite = (id: string, body: { stage?: InquiryStage; notes?: string }) => call(`/api/np-inbox/inquiries/${encodeURIComponent(id)}`, body, 'PATCH');
  const onText = (id: string, status: 'open' | 'closed') => call(`/api/messaging/threads/${encodeURIComponent(id)}`, { status }, 'PATCH');
  const patchThread = (id: string, body: Record<string, unknown>) => call<{ thread: ThreadDetail }>(`/api/messaging/threads/${encodeURIComponent(id)}`, body, 'PATCH');
  const addNote = (id: string, body: string) => call<{ ok: true; thread: ThreadDetail }>(`/api/messaging/threads/${encodeURIComponent(id)}/notes`, { body });
  const addBooking = (id: string, startsAt: string, note?: string) => call<{ ok: true; thread: ThreadDetail }>(`/api/messaging/threads/${encodeURIComponent(id)}/bookings`, { startsAt, ...(note ? { note } : {}) });
  const mergeCandidates = (id: string, query = '') => call<{ candidates: MergeCandidate[] }>(`/api/messaging/threads/${encodeURIComponent(id)}/merge?q=${encodeURIComponent(query)}`);
  const mergeThread = (id: string, otherId: string) => call<{ ok: true; thread: ThreadDetail }>(`/api/messaging/threads/${encodeURIComponent(id)}/merge`, { otherId });
  const patchChannel = async (body: ChannelPatchRequest) => {
    const got = await call<{ ok: true; channel?: ChannelView; live?: boolean; needsPublish?: boolean }>('/api/messaging/channels', body, 'PATCH');
    if (got.ok) await loadChannels();
    return got;
  };

  /** The address where the member signs in. No token, code or password ever passes through this screen. */
  const connectChannel = (kind: MetaSignInKind) => call<ChannelConnectResponse>('/api/messaging/channels/connect', { kind });

  /** Both copies of one email move together. The practice mailbox copy is second: a partner reply is the main one. */
  const move = async (message: Pick<Message, 'key' | 'id' | 'twin'>, to: 'archive' | 'restore' | 'unread' | 'ignore'): Promise<Result> => {
    const kind = message.key.split(':')[0], mail = to === 'unread' ? { read: false } : { archived: to !== 'restore' };
    const done = kind === 'reply' ? await onReply(message.id, { archive: 'archive', restore: 'unarchive', unread: 'mark_unread', ignore: 'ignore' }[to]) : kind === 'mail' ? await onMail(message.id, mail)
      : kind === 'site' ? await onSite(message.id, { stage: to === 'restore' ? 'new' : 'archived' }) : to === 'unread' ? await patchThread(message.id, { unread: true }) : await onText(message.id, to === 'restore' ? 'open' : 'closed');
    if (done.ok && message.twin) await onMail(message.twin, mail);
    await load(); return done;
  };
  const twinRead = (id: string) => onMail(id, { read: true });

  /** Sends one email to one contact. The same text keeps its id, so "Try again" never sends it twice. */
  const email = async (contactId: string, subject: string, body: string, replyId?: string): Promise<Result<{ testTo?: string }>> => {
    const same = JSON.stringify([contactId, subject, body, replyId]); if (!ids.current.has(same)) ids.current.set(same, crypto.randomUUID());
    const got = await call<Sent>('/api/outreach/emails/send', { mode: 'now', contactIds: [contactId], subject, body, requestId: ids.current.get(same), ...(replyId ? { inReplyToReplyId: replyId } : {}) });
    if (!got.ok) return got.unsure ? { ...got, error: UNSURE } : got;
    const { sent = [], skipped = [], failed = [] } = got.data;
    if (sent.length) { ids.current.delete(same); return { ok: true, data: { testTo: sent[0].sandboxTarget } }; }
    return { ok: false, error: skipped.length ? [skipped[0].label, skipped[0].detail].filter(Boolean).join(' ') : failed[0]?.error || 'The email service did not accept it.' };
  };
  const answer = async (detail: Detail, text: string, via?: 'channel' | 'email'): Promise<Result<{ testTo?: string; saved?: string; via?: 'channel' | 'email'; /** Nobody can tell if it was sent. */ unclear?: string }>> => {
    if (detail.kind === 'reply') {
      const { reply, contact } = detail.data; if (!contact) return { ok: false, error: 'Say who this is first.' };
      const quote = replyBody(contact.name, reply.fromName || contact.name, reply.receivedAt, reply.main).split('\n\n\n\n').slice(1).join('\n\n');
      return email(contact.id, replySubject(reply.subject).slice(0, 120), `${text}${quote ? `\n\n${quote.slice(0, 900)}` : ''}`, reply.id);
    }
    const id = encodeURIComponent(detail.data.id);
    if (detail.kind === 'text') {
      const same = JSON.stringify(['thread', detail.data.id, text, via || 'channel']);
      if (!ids.current.has(same)) ids.current.set(same, crypto.randomUUID());
      const clientRequestId = ids.current.get(same)!;
      const got = await call<Partial<ThreadReplyResponse>>(`/api/messaging/threads/${id}/reply`, { body: text, clientRequestId, ...(via ? { via } : {}) });
      if (!got.ok) return got.unsure ? { ...got, error: UNSURE } : got;
      // It may be out already, so there is nothing to try again: the same words written once more are a new message.
      if (got.data.uncertain) { ids.current.delete(same); return { ok: true, data: { via, unclear: got.data.warning || UNCLEAR } }; }
      if (got.data.deliveryStatus === 'failed') return { ok: false, error: got.data.warning || 'This message was not sent.', chatInstead: via === 'email' };
      // Chosen as the only way to answer: when the chat is off, nobody sees it, so the text stays in the box.
      if (via === 'channel' && got.data.deliveryStatus === 'not_connected') return { ok: false, error: got.data.warning || 'This message was not sent.' };
      ids.current.delete(same);
      if (!['sent', 'delivered'].includes(got.data.deliveryStatus || '')) return { ok: true, data: { saved: got.data.warning || 'Texting is not connected yet.', via } };
      return { ok: true, data: { via } };
    }
    const got = await call<{ deliveryStatus?: string; warning?: string | null }>(detail.kind === 'mail' ? `/api/np-inbox/${id}/reply` : `/api/np-inbox/inquiries/${id}/reply`, { body: text });
    if (!got.ok) return got.unsure ? { ...got, error: UNSURE } : got;
    return { ok: true, data: {} };
  };
  /** Asked when the member opens the template screen, not with every check of the inbox. */
  const templates = () => call<WhatsAppTemplatesResponse>('/api/messaging/templates');
  /** The same template with the same words keeps its id, so "Try again" never sends it twice. */
  const sendTemplate = async (threadId: string, templateId: string, params: string[]): Promise<Result<{ unclear?: string }>> => {
    const same = JSON.stringify(['template', threadId, templateId, params]); if (!ids.current.has(same)) ids.current.set(same, crypto.randomUUID());
    const got = await call<Partial<ThreadReplyResponse>>(`/api/messaging/threads/${encodeURIComponent(threadId)}/reply`, { templateId, ...(params.length ? { params } : {}), clientRequestId: ids.current.get(same) });
    if (!got.ok) return got.unsure ? { ...got, error: UNSURE } : got;
    if (!got.data.uncertain && ['failed', 'not_connected'].includes(got.data.deliveryStatus || '')) return { ok: false, error: got.data.warning || 'WhatsApp did not accept it.' };
    ids.current.delete(same);
    return { ok: true, data: got.data.uncertain ? { unclear: got.data.warning || UNCLEAR } : {} };
  };
  const draft = (replyId: string, instruction?: string, current?: string) => call<{ draft: string }>('/api/inbox/draft', { replyId, ...(instruction ? { instruction } : {}), ...(current?.trim() ? { current } : {}) });
  const people = async (): Promise<Result<Person[]>> => { const got = await call<(Person & { isSample?: boolean })[]>('/api/referral-contacts'); return got.ok ? { ok: true, data: got.data.filter(one => !one.isSample) } : got; };
  return {
    from: { ...from, replies }, more: older.of === of && older.more, address, phone, staff, savedReplies, practice,
    channels, flags, channelsLoading, channelsError, loadChannels, patchChannel, connectChannel,
    loading, missing, load, loadOlder, open, move, twinRead, onReply, onSite, patchThread, addNote, addBooking, mergeCandidates, mergeThread, email, answer, templates, sendTemplate, draft, people,
  };
}
