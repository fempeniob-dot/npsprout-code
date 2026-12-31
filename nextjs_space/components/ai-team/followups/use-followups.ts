'use client';
// The member's approved follow-ups, and what can be done with one.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FollowupPreview, FollowupStatus } from '@/lib/outreach/followups';
import { teamChanged } from '../team-api';
import { OPEN } from './words';

const LIST = '/api/outreach/followups';

/**
 * `runs` is null until the first load works. A later load that fails keeps what is on screen and sets `error`.
 * The actions take a run id and answer with null, or with the words to show on that run.
 */
export function useFollowups(contactId?: string) {
  const [loaded, setLoaded] = useState<{ of?: string; runs: FollowupStatus[] } | null>(null);
  const [failed, setFailed] = useState<{ of?: string } | null>(null);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const response = await fetch(contactId ? `${LIST}?contactId=${encodeURIComponent(contactId)}` : LIST, { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const { runs } = await response.json();
      if (!Array.isArray(runs)) throw new Error();
      // An older answer never replaces a newer one.
      if (mine !== latest.current) return;
      setLoaded({ of: contactId, runs }); setFailed(null);
    } catch {
      if (mine === latest.current) setFailed({ of: contactId });
    }
  }, [contactId]);

  useEffect(() => {
    void reload();
    // A reply or an opt-out arrives on its own, so look again now and then while the page is in front.
    const timer = setInterval(() => { if (typeof document === 'undefined' || document.visibilityState === 'visible') void reload(); }, 20000);
    return () => clearInterval(timer);
  }, [reload]);

  const send = useCallback(async (url: string, method: 'PATCH' | 'POST', body: object, failed: string = OPEN.failedAction): Promise<string | null> => {
    let problem: string | null = null;
    try {
      const response = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!response.ok) problem = (await response.json().catch(() => null))?.error || failed;
    } catch {
      problem = failed;
    }
    // Also after a refusal: it usually means the list on screen is old.
    await reload();
    return problem;
  }, [reload]);

  const change = useCallback((runId: string, action: 'stop' | 'pause' | 'resume') => send(`/api/outreach/sequences/runs/${encodeURIComponent(runId)}`, 'PATCH', { action }, action === 'stop' ? OPEN.failedStop : OPEN.failedChange), [send]);
  const stop = useCallback((runId: string) => change(runId, 'stop'), [change]);
  const pause = useCallback((runId: string) => change(runId, 'pause'), [change]);
  const resume = useCallback((runId: string) => change(runId, 'resume'), [change]);
  const seen = useCallback((runId: string) => send(LIST, 'POST', { runId, action: 'seen' }), [send]);

  // Never show one contact's runs under another.
  const runs = loaded && loaded.of === contactId ? loaded.runs : null;
  const error = failed && failed.of === contactId ? OPEN.failedLoad : null;
  return { runs, error, reload, stop, pause, resume, seen };
}

// ── Asking the server ──
type Data = Record<string, any>;
/** `lost`: no answer, or one we cannot read. What was asked for may or may not have happened. */
type Answer = { kind: 'ok'; data: Data } | { kind: 'no'; status: number; code: string; error: string; data: Data } | { kind: 'lost' };
const LONGEST_WAIT = 90_000;

async function ask(url: string, body?: object): Promise<Answer> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), LONGEST_WAIT);
  try {
    const response = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal } : { cache: 'no-store', signal: stop.signal });
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== 'object') return { kind: 'lost' };
    if (response.ok) return { kind: 'ok', data };
    const code = typeof data.code === 'string' ? data.code : '';
    // A server error without a code says nothing about what happened before it.
    if (response.status >= 500 && !code) return { kind: 'lost' };
    return { kind: 'no', status: response.status, code, error: typeof data.error === 'string' ? data.error : typeof data.summary === 'string' ? data.summary : '', data };
  } catch { return { kind: 'lost' }; } finally { clearTimeout(timer); }
}

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

// ── The emails that wait for an approval ──
/** `reading` is there while these emails may not be approved: they are being checked, could not be checked, or changed. */
export type ReviewPreview = FollowupPreview & { deliveryTo?: string; sender?: string; timeZone?: string; reading?: { state: 'checking' | 'failed' | 'changed' | 'settled'; again: () => void } };

/** Everything the member's OK is for. The day, not the time: an older server works the time out again on every load. */
export const contentOf = (p: ReviewPreview) => [p.contactId, p.contactName, p.practiceName, p.to, p.deliveryTo, p.sender, p.timeZone, p.test, p.footer, p.emails.map(email => [email.name, email.channel, email.subject, email.body, email.rightAway, new Date(email.plannedFor).toLocaleDateString('en-US', p.timeZone ? { timeZone: p.timeZone } : {})])];
const sameEmails = (a: ReviewPreview, b: ReviewPreview) => JSON.stringify(contentOf(a)) === JSON.stringify(contentOf(b));
const readable = (preview: any): preview is ReviewPreview => !!preview && typeof preview.contactId === 'string' && typeof preview.to === 'string' && Array.isArray(preview.emails) && preview.emails.length > 0;

const messageUrl = (messageId: string) => `${LIST}?messageId=${encodeURIComponent(messageId)}`;

/**
 * Reads the emails again when they are opened and when the member comes back to the page. `verified` means `saved` came
 * from the server a moment ago. Approving waits while a check runs, after one that failed, and after a change.
 */
export function useFollowupReading<Saved extends ReviewPreview | undefined>(messageId: string | undefined, saved: Saved, on: boolean, verified = false): ReviewPreview | Saved {
  type Seen = { messageId: string; shown?: ReviewPreview; state: 'ready' | NonNullable<ReviewPreview['reading']>['state'] };
  const [seen, setSeen] = useState<Seen | null>(null);
  const latest = useRef(0), start = useRef<{ saved: Saved; verified: boolean }>({ saved, verified });
  start.current = { saved, verified };

  const load = useCallback(async (fresh = false) => {
    if (!messageId || !on) return;
    const mine = ++latest.current;
    const before = (old: Seen | null): Seen => (old?.messageId === messageId ? old : { messageId, shown: start.current.verified ? start.current.saved : undefined, state: start.current.verified ? 'ready' : 'checking' });
    if (fresh) setSeen(old => ({ ...before(old), state: 'checking' }));
    const answer = await ask(messageUrl(messageId));
    if (mine !== latest.current) return;
    setSeen(old => {
      const now = before(old);
      if (answer.kind !== 'ok') return { ...now, state: answer.kind === 'no' && answer.status === 409 ? 'changed' : 'failed' };
      const { status, preview } = answer.data;
      if (status && status !== 'pending') return { ...now, state: 'settled' };
      if (!readable(preview)) return { ...now, state: 'failed' };
      // What the member was reading stays on screen until they ask for the new version.
      return !fresh && now.shown && !sameEmails(now.shown, preview) ? { ...now, state: 'changed' } : { messageId, shown: preview, state: 'ready' };
    });
  }, [messageId, on]);

  useEffect(() => {
    if (!start.current.verified) void load();
    // Back from adding the address in another tab.
    const back = () => { if (document.visibilityState !== 'hidden') void load(); };
    window.addEventListener('focus', back);
    return () => { latest.current += 1; window.removeEventListener('focus', back); };
  }, [load]);

  return useMemo(() => {
    const now = seen?.messageId === messageId ? seen : null, shown: ReviewPreview | undefined = now?.shown ?? saved;
    if (!shown) return saved;
    const state = now?.state ?? (verified ? 'ready' : 'checking');
    return messageId && on && state !== 'ready' ? { ...shown, reading: { state, again: () => void load(true) } } : shown;
  }, [seen, messageId, saved, on, verified, load]);
}

// ── One review, from preparing it to its confirmed result ──
export type ReviewOf =
  | { source: 'picker'; contactId: string; sequenceId: string }
  | { source: 'contact' | 'coach'; contactId: string; initialEmailId: string }
  | { source: 'remaining'; fromRunId: string }
  /** A review that was made before: open it again. */
  | { source: 'saved'; messageId: string };

export interface Approved { at: 'approved'; messageId: string; runId: string; test: boolean; deliveryTo?: string; timeZone?: string; sent: number; testSent: number; remaining: number; nextSendAt: string | null }
export type ReviewStage =
  | { at: 'preparing' }
  | { at: 'ready' | 'saving'; messageId: string; preview: ReviewPreview; note?: 'not_started'; /** Putting it aside, not approving it. */ keeping?: boolean }
  | Approved
  | { at: 'kept'; messageId: string }
  | { at: 'changed' }
  | { at: 'unsure'; messageId: string; checked?: boolean; checking?: boolean; preview?: ReviewPreview }
  /** `runId`: the run was made, and says itself what happened. */
  | { at: 'blocked'; code: string; error: string; runId?: string; started?: boolean }
  /** Nothing was made or scheduled. Preparing can be tried again. */
  | { at: 'failed' };

const UNCLEAR = /uncertain|busy|processing|executing/i;
const FIXABLE = ['no_address', 'no_reply_address'];
const confirmUrl = '/api/ai-team/actions/confirm';

/** A planned next date, or nothing left to send. Anything less is not a confirmed schedule. */
const confirmed = (a: Omit<Approved, 'at'>): ReviewStage | null => (a.remaining === 0 || a.nextSendAt ? { at: 'approved', ...a } : null);

async function readRun(messageId: string, runId: string, preview?: ReviewPreview): Promise<ReviewStage> {
  const unsure: ReviewStage = { at: 'unsure', messageId, checked: true, preview };
  const answer = await ask(`${LIST}?runId=${encodeURIComponent(runId)}`);
  const run: FollowupStatus | undefined = answer.kind === 'ok' && Array.isArray(answer.data.runs) ? answer.data.runs.find((item: FollowupStatus) => item?.runId === runId) : undefined;
  if (!run) return unsure;
  if (run.status === 'paused' || run.status === 'stopped') return { at: 'blocked', code: run.reason ?? '', error: '', runId, started: true };
  const emails = run.steps.filter(step => step.channel === 'email');
  return confirmed({ messageId, runId, test: run.test, deliveryTo: preview?.deliveryTo, timeZone: preview?.timeZone, sent: run.sent, testSent: emails.filter(step => step.state === 'test').length, remaining: run.left, nextSendAt: emails.find(step => step.state === 'planned')?.at ?? null }) ?? unsure;
}

/** Reads what became of an approval. It never approves or sends. */
export async function checkReview(messageId: string, preview?: ReviewPreview): Promise<ReviewStage> {
  const unsure: ReviewStage = { at: 'unsure', messageId, checked: true, preview }, answer = await ask(messageUrl(messageId));
  if (answer.kind !== 'ok') return unsure;
  const { status, runId } = answer.data, shown = readable(answer.data.preview) ? answer.data.preview : preview;
  if (text(runId)) return readRun(messageId, runId, shown);
  if (status === 'pending' && shown) return { at: 'ready', messageId, preview: shown, note: 'not_started' };
  if (status === 'cancelled' || status === 'kept') return { at: 'kept', messageId };
  if (status === 'failed') return { at: 'blocked', code: '', error: '', started: true };
  return unsure;
}

async function decide(messageId: string, decision: 'APPROVE' | 'CANCEL' | 'REOPEN'): Promise<Answer> {
  const answer = await ask(confirmUrl, { messageId, decision });
  // Also when the screen that asked is gone: every open list reads itself again.
  teamChanged();
  return answer;
}

async function approveReview(messageId: string, preview: ReviewPreview): Promise<ReviewStage> {
  const unsure: ReviewStage = { at: 'unsure', messageId, preview }, answer = await decide(messageId, 'APPROVE');
  if (answer.kind === 'lost') return unsure;
  const { data } = answer, runId = text(data.runId), code = text(data.code) ?? '', error = text(data.error) ?? text(data.summary) ?? '';
  if (UNCLEAR.test(code) || data.status === 'executing') return unsure;
  if (answer.kind === 'ok' && data.ok === true) {
    if (data.status !== 'executed' || !runId) return unsure;
    const counts = data.counts;
    const known = counts && [counts.sent, counts.test, counts.remaining].every(Number.isInteger)
      ? confirmed({ messageId, runId, test: preview.test, deliveryTo: preview.deliveryTo, timeZone: preview.timeZone, sent: counts.sent, testSent: counts.test, remaining: counts.remaining, nextSendAt: text(data.nextSendAt) }) : null;
    return known ?? readRun(messageId, runId, preview);
  }
  if (FIXABLE.includes(code)) return { at: 'ready', messageId, preview: { ...preview, blocked: { code: code as 'no_address' | 'no_reply_address', message: error } } };
  if (runId) return readRun(messageId, runId, preview);
  // Answered in another tab, or refused because something moved.
  if (answer.kind === 'no' && answer.status === 409) return code && code !== 'already_handled' && data.status !== 'executed' ? { at: 'changed' } : checkReview(messageId, preview);
  return { at: 'blocked', code: answer.kind === 'no' && (answer.status === 401 || answer.status === 403) ? 'denied' : code, error, started: true };
}

async function keepReview(messageId: string): Promise<ReviewStage> {
  const answer = await decide(messageId, 'CANCEL');
  // Refused because it was already approved somewhere else: say what happened, never "nothing was scheduled".
  return answer.kind === 'no' && answer.status === 409 ? checkReview(messageId) : { at: 'kept', messageId };
}

/** The follow-up sequence the server would use. Null when there is not exactly one. */
async function defaultSequence(): Promise<{ sequenceId: string } | null | 'lost'> {
  const answer = await ask('/api/follow-up-sequences');
  if (answer.kind !== 'ok') return 'lost';
  return text(answer.data.defaultSequence?.sequenceId) ? answer.data.defaultSequence : null;
}

async function openSaved(messageId: string): Promise<ReviewStage> {
  const read = async (): Promise<ReviewStage> => {
    const answer = await ask(messageUrl(messageId));
    if (answer.kind === 'lost') return { at: 'failed' };
    if (answer.kind === 'no') return answer.status === 409 ? { at: 'changed' } : { at: 'blocked', code: answer.code || (answer.status === 429 ? '' : 'denied'), error: answer.error };
    const { status, preview, runId } = answer.data;
    if (text(runId)) return readRun(messageId, runId, readable(preview) ? preview : undefined);
    if (status === 'cancelled' || status === 'kept') return { at: 'kept', messageId };
    if (status && status !== 'pending') return { at: 'unsure', messageId };
    return readable(preview) ? { at: 'ready', messageId, preview } : { at: 'failed' };
  };
  const first = await read();
  if (first.at !== 'kept') return first;
  // "Not now" put it aside. Taking it back out starts nothing.
  const back = await decide(messageId, 'REOPEN');
  if (back.kind === 'no' && back.status !== 409) return { at: 'blocked', code: back.code || 'denied', error: back.error };
  if (back.kind === 'lost') return { at: 'failed' };
  const again = await read();
  return again.at === 'kept' ? { at: 'failed' } : again;
}

async function prepareReview(of: ReviewOf, requestId: string): Promise<ReviewStage> {
  if (of.source === 'saved') return openSaved(of.messageId);
  let body: object = { ...of, requestId };
  if (of.source === 'contact' || of.source === 'coach') {
    const sequence = await defaultSequence();
    if (sequence === 'lost') return { at: 'failed' };
    if (!sequence) return { at: 'blocked', code: 'no_sequence', error: '' };
    body = { ...body, sequenceId: sequence.sequenceId };
  }
  const answer = await ask(`${LIST}/review`, body);
  if (answer.kind === 'lost') return { at: 'failed' };
  if (answer.kind === 'no') {
    const { status, code, error } = answer;
    if (status === 409 && !UNCLEAR.test(code) && code !== 'not_stopped') return { at: 'changed' };
    return status === 400 ? { at: 'failed' } : { at: 'blocked', code: code || (status === 401 || status === 403 ? 'denied' : ''), error };
  }
  const { messageId, status, preview } = answer.data;
  if (!text(messageId)) return { at: 'failed' };
  // The same request again can be one that was answered already.
  if (status && status !== 'pending') return openSaved(messageId);
  return readable(preview) && (!('contactId' in of) || preview.contactId === of.contactId) ? { at: 'ready', messageId, preview } : { at: 'failed' };
}

const PREPARING: ReviewStage = { at: 'preparing' };
/** Nothing here starts a follow-up except `approve`. Answers that arrive after the member moved on are dropped. */
export function usePartnerReview(of: ReviewOf) {
  const key = JSON.stringify(of), [held, setHeld] = useState<{ key: string; stage: ReviewStage }>({ key, stage: { at: 'preparing' } });
  const turn = useRef(0), request = useRef({ key, id: '' }), target = useRef(of), busy = useRef(false);
  target.current = of;
  const stage: ReviewStage = held.key === key ? held.stage : PREPARING;

  const run = useCallback(async (during: ReviewStage, work: () => Promise<ReviewStage>) => {
    const mine = ++turn.current;
    busy.current = true; setHeld({ key, stage: during });
    const next = await work();
    if (mine !== turn.current) return;
    busy.current = false; setHeld({ key, stage: next });
  }, [key]);

  /** `fresh` asks for a new review. Without it, trying again can never make a second one. */
  const prepare = useCallback((fresh = false) => {
    if (fresh || request.current.key !== key || !request.current.id) request.current = { key, id: newId() };
    const { id } = request.current;
    return run({ at: 'preparing' }, () => prepareReview(target.current, id));
  }, [key, run]);

  useEffect(() => { void prepare(); return () => { turn.current += 1; busy.current = false; }; }, [prepare]);

  const open = stage.at === 'ready' ? stage : null;
  const preview = useFollowupReading(open?.messageId, open?.preview, !!open, true);
  const approve = () => { if (!open || !preview || busy.current || preview.blocked || preview.reading) return; void run({ at: 'saving', messageId: open.messageId, preview }, () => approveReview(open.messageId, preview)); };
  const notNow = () => { if (!open || !preview || busy.current) return; void run({ at: 'saving', messageId: open.messageId, preview, keeping: true }, () => keepReview(open.messageId)); };
  const check = () => { if (stage.at !== 'unsure' || busy.current) return; void run({ ...stage, checking: true }, () => checkReview(stage.messageId, stage.preview)); };
  /** Skip and Exit put an open review aside, so it does not wait for the member elsewhere. */
  const putAside = () => { if (open && !busy.current) void decide(open.messageId, 'CANCEL'); };
  // The same object until something really changed: the screen reports every new one to the list around it.
  const shown = useMemo<ReviewStage>(() => (stage.at === 'ready' && preview ? { ...stage, preview } : stage), [stage, preview]);
  return { stage: shown, prepare, approve, notNow, check, putAside };
}

// ── The first email, which the member sends on its own ──
export interface FirstEmail { recipientEmail: string; subject: string; message: string; format?: string }
export interface Receipt { emailId: string; sandbox: boolean; intendedTo: string; deliveryTo: string; sentAt: string }
export type SendStage =
  | { at: 'form' }
  | { at: 'sending' }
  | { at: 'notSent'; error: string }
  | { at: 'unsure'; checking?: boolean; checked?: 'unsure' | 'missing' }
  | { at: 'sent'; receipt: Receipt; review: boolean };
type Attempt = { id: string; payload: string; review: boolean; to: string };

const SEND = '/api/referral-contacts/send-outreach';
const WENT = ['sent', 'delivered', 'test', 'opened', 'clicked', 'replied'];
const sameAddress = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function receiptOf(data: Data, attempt: Attempt): Receipt | null {
  const { emailId, status, sandbox, intendedTo, deliveryTo, sentAt } = data;
  if (data.success !== true || !WENT.includes(status) || typeof sandbox !== 'boolean') return null;
  if (!text(emailId) || !text(deliveryTo) || !text(sentAt) || !text(intendedTo) || !sameAddress(intendedTo, attempt.to)) return null;
  return { emailId, sandbox, intendedTo, deliveryTo, sentAt };
}

/**
 * One email per press. An unclear result is only ever read back, also after the dialog was closed and opened again.
 * Opening the dialog, or another partner, starts with an unticked box.
 */
export function useFirstEmail({ contactId, savedEmail, open, onSent }: { contactId?: string; savedEmail?: string | null; open: boolean; onSent: (data: Record<string, any>) => void }) {
  const [stage, setStage] = useState<SendStage>({ at: 'form' }), [wantsReview, setWantsReview] = useState(false);
  const [route, setRoute] = useState<{ state: 'loading' | 'failed' } | { state: 'ready'; sandbox: boolean; deliveryTo: string }>({ state: 'loading' });
  const turn = useRef(0), routeTurn = useRef(0), going = useRef(false), done = useRef(onSent), showing = useRef<string | null>(null);
  done.current = onSent;
  /** Sends without a clear answer, by partner. `last` keeps the request id of a draft that did not change. */
  const unclear = useRef(new Map<string, Attempt>()), last = useRef(new Map<string, Attempt>()), pinned = useRef(new Set<string>());

  const loadRoute = useCallback(async () => {
    const mine = ++routeTurn.current;
    setRoute({ state: 'loading' });
    const answer = await ask(SEND);
    if (mine !== routeTurn.current) return;
    const { sandbox, deliveryTo } = answer.kind === 'ok' ? answer.data : {} as Data;
    setRoute(typeof sandbox === 'boolean' && (!sandbox || text(deliveryTo)) ? { state: 'ready', sandbox, deliveryTo: sandbox ? deliveryTo : '' } : { state: 'failed' });
  }, []);

  useEffect(() => {
    turn.current += 1; going.current = false; showing.current = open && contactId ? contactId : null; setWantsReview(false);
    if (!open || !contactId) return;
    setStage(unclear.current.has(contactId) ? { at: 'unsure' } : { at: 'form' });
    void loadRoute();
    return () => { turn.current += 1; routeTurn.current += 1; };
  }, [open, contactId, loadRoute]);

  const settle = (id: string, attempt: Attempt, data: Data): SendStage | null => {
    const receipt = receiptOf(data, attempt);
    if (!receipt) return null;
    unclear.current.delete(id); last.current.delete(id); pinned.current.delete(id);
    done.current(data);
    return { at: 'sent', receipt, review: attempt.review };
  };

  const send = async (email: FirstEmail) => {
    if (!contactId || going.current || stage.at !== 'form' || route.state !== 'ready' || unclear.current.has(contactId)) return;
    const id = contactId, to = email.recipientEmail.trim();
    const content = { contactId: id, ...email, recipientEmail: to, expectedSavedEmail: savedEmail ?? null, expectedDeliveryTo: route.sandbox ? route.deliveryTo : to, expectedSandbox: route.sandbox, reviewAfter: wantsReview };
    const payload = JSON.stringify(content), before = last.current.get(id);
    // After an unclear send the id never changes, so the server can always tell that it is the same email.
    const attempt: Attempt = { id: before && (before.payload === payload || pinned.current.has(id)) ? before.id : newId(), payload, review: wantsReview, to };
    const mine = ++turn.current;
    going.current = true; last.current.set(id, attempt); unclear.current.set(id, attempt); setStage({ at: 'sending' });
    const answer = await ask(SEND, { ...content, requestId: attempt.id });
    const unsure: SendStage = { at: 'unsure' };
    let next: SendStage;
    if (answer.kind === 'ok') next = settle(id, attempt, answer.data) ?? unsure;
    else if (answer.kind === 'lost' || UNCLEAR.test(answer.code) || (answer.code === 'request_changed' && pinned.current.has(id))) next = unsure;
    else { unclear.current.delete(id); next = { at: 'notSent', error: answer.error }; }
    if (mine !== turn.current) {
      // Closed and opened again while the answer was on its way.
      if (showing.current === id) setStage(old => (old.at === 'unsure' ? next : old));
      return;
    }
    going.current = false; setStage(next);
  };

  const check = async () => {
    const id = contactId, attempt = id ? unclear.current.get(id) : undefined;
    if (!id || !attempt || going.current) return;
    const mine = ++turn.current;
    going.current = true; setStage({ at: 'unsure', checking: true });
    const answer = await ask(`${SEND}?requestId=${encodeURIComponent(attempt.id)}`);
    let next: SendStage = { at: 'unsure', checked: answer.kind === 'no' && answer.status === 404 ? 'missing' : 'unsure' };
    if (answer.kind === 'ok') {
      if (answer.data.status === 'failed' || answer.data.status === 'skipped') { unclear.current.delete(id); last.current.delete(id); pinned.current.delete(id); next = { at: 'notSent', error: '' }; }
      else next = settle(id, attempt, answer.data) ?? next;
    }
    if (mine !== turn.current) return;
    going.current = false; setStage(next);
  };

  /** Back to the draft. After "no record yet" the request id stays, so sending again cannot make a second copy. */
  const toDraft = () => {
    if (!contactId || going.current) return;
    if (stage.at === 'unsure') { if (stage.checked !== 'missing') return; pinned.current.add(contactId); unclear.current.delete(contactId); }
    setStage({ at: 'form' }); void loadRoute();
  };
  return { stage, route, loadRoute, wantsReview, setWantsReview, send, check, toDraft };
}
export type FirstEmailState = ReturnType<typeof useFirstEmail>;
