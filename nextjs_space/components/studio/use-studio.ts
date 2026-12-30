'use client';
// Every request Content Studio makes, and the drafts on screen. The screens hold no network code.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import type { ContentItem } from '@/lib/advanced/content';
import { beingChecked, limitFor, rewriteVariant, type Limit, type Posting, type Revision, type StudioItem } from './plain';

const API = '/api/content-studio', MAX_PAGES = 10;
export interface Voice { tone: string; audience: string; avoidWords: string }
export interface OldPost { id: string; platform: string; content: string; status: string }
export interface Brief { topic: string; channel: Posting; count: number; variant: 'profile' | 'blog' }
export type Trouble = { ok: false; message: string; limit: Limit | null; conflict: boolean; offline: boolean };
export type Answer<T = object> = ({ ok: true } & T) | Trouble;

const LOST = 'I could not reach NP Sprout. Check your connection and try again.';
export async function ask<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<Answer<{ status: number; data: T }>> {
  let response: Response;
  try { response = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal, cache: 'no-store' }); }
  catch { return { ok: false, message: LOST, limit: null, conflict: false, offline: true }; }
  const data = await response.json().catch(() => null);
  if (response.ok && data) return { ok: true, status: response.status, data };
  const message = typeof data?.error === 'string' ? data.error : 'This did not go through. Your drafts are safe.';
  return { ok: false, message, limit: limitFor(response.status, message), conflict: response.status === 409, offline: false };
}
const pause = (ms: number) => new Promise(done => setTimeout(done, ms));

export function useStudio() {
  const [items, setItems] = useState<StudioItem[]>([]), [facts, setFacts] = useState<PracticeFacts | null>(null);
  const [voice, setVoice] = useState<Voice>({ tone: 'warm', audience: 'Adults seeking general mental health education', avoidWords: '' });
  const [enabled, setEnabled] = useState(true), [loading, setLoading] = useState(true), [failed, setFailed] = useState(''), [more, setMore] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [writing, setWriting] = useState<'draft' | 'rewrite' | null>(null);
  const latest = useRef(0), open = useRef<{ key: string; id: string } | null>(null), stop = useRef<AbortController | null>(null), working = useRef(false);

  const page = (cursor?: string | null) => ask<{ items: StudioItem[]; nextCursor: string | null; facts: PracticeFacts; preferences: Voice | null; generationEnabled: boolean }>(`${API}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
  const load = useCallback(async (first = false) => {
    const mine = ++latest.current, all: StudioItem[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < MAX_PAGES; i++) {
      const got = await page(cursor);
      if (mine !== latest.current) return;
      if (!got.ok) { setFailed(got.message); setLoading(false); return; }
      all.push(...got.data.items); cursor = got.data.nextCursor;
      if (!cursor) { setFacts(got.data.facts); setEnabled(got.data.generationEnabled); if (first && got.data.preferences) setVoice(got.data.preferences); break; }
      if (i === MAX_PAGES - 1) { setFacts(got.data.facts); setEnabled(got.data.generationEnabled); }
    }
    setItems(all); setMore(cursor); setFailed(''); setLoading(false);
  }, []);
  const loadMore = async () => { if (!more) return; const got = await page(more); if (got.ok) { setItems(old => [...old, ...got.data.items.filter(item => !old.some(have => have.id === item.id))]); setMore(got.data.nextCursor); } };

  useEffect(() => { void load(true); return () => { latest.current++; stop.current?.abort(); }; }, [load]);
  // A writing check finishes on the server, and practice facts change in another tab.
  const checking = items.some(item => !item.archived && beingChecked(item));
  useEffect(() => {
    const again = () => { if (document.visibilityState !== 'hidden' && !working.current) void load(); };
    window.addEventListener('focus', again);
    const timer = checking ? setInterval(again, 8000) : undefined;
    return () => { window.removeEventListener('focus', again); clearInterval(timer); };
  }, [checking, load]);

  /** One change at a time. The list is read again whether it worked or not: a refusal usually means it was old. */
  const change = async <T,>(body: object, path = API): Promise<Answer<{ data: T }>> => {
    if (working.current) return { ok: false, message: 'One moment. The last change is still being saved.', limit: null, conflict: false, offline: false };
    working.current = true; setBusy(true);
    const answer = await ask<T>(path, body);
    await load();
    working.current = false; setBusy(false);
    return answer;
  };
  const command = (item: Pick<StudioItem, 'id' | 'version'>, action: string, extra: object = {}) => change<{ item: ContentItem }>({ action, id: item.id, expectedVersion: item.version, ...extra });
  const create = (draft: { title: string; body: string; channel: Posting }) => change<{ item: StudioItem }>({ action: 'create', draft });
  const copyOld = (calendarId: string) => change<{ item: StudioItem }>({ action: 'import', calendarId });
  const saveVoice = (preferences: Voice) => change<{ success: boolean }>({ action: 'preferences', preferences });
  const check = (item: StudioItem) => change<{ item: StudioItem | null }>({ action: 'review', id: item.id, expectedVersion: item.version }, `${API}/generate`);

  /** The same request keeps its id until the server answers, so a lost connection never writes twice. */
  const write = async (brief: Brief, rewrite?: { item: StudioItem; note: string }): Promise<Answer<{ ids: string[] }> | { ok: false; stopped: true }> => {
    if (working.current) return { ok: false, message: 'Revi is still writing. One moment.', limit: null, conflict: false, offline: false };
    const channel = rewrite ? rewrite.item.channel : brief.channel, variant = rewrite ? rewriteVariant(rewrite.item) : brief.variant;
    const body = { topic: rewrite ? rewrite.note : brief.topic, channel, count: rewrite ? 1 : brief.count, ...(channel === 'psychology_today' ? { variant } : {}), ...(rewrite ? { rewriteId: rewrite.item.id, expectedVersion: rewrite.item.version } : {}) };
    const key = JSON.stringify(body);
    if (open.current?.key !== key) open.current = { key, id: crypto.randomUUID() };
    const control = new AbortController(); stop.current = control;
    working.current = true; setWriting(rewrite ? 'rewrite' : 'draft');
    try {
      for (let tries = 0; ; tries++) {
        const got = await ask<{ state: string; draftIds: string[] }>(`${API}/generate`, { ...body, requestId: open.current.id }, control.signal);
        if (control.signal.aborted) return { ok: false, stopped: true };
        if (!got.ok) { if (!got.offline) open.current = null; await load(); return got; }
        if (got.data.state === 'completed') { open.current = null; await load(); return { ok: true, ids: got.data.draftIds }; }
        if (tries >= 60) return { ok: false, message: 'Revi is still writing. Look in your drafts in a few minutes.', limit: null, conflict: false, offline: false };
        await pause(5000);
      }
    } finally { working.current = false; stop.current = null; setWriting(null); }
  };
  /** stopped: nothing was saved. finished: it was too late, the draft is in the list. failed: it is still being written. */
  const stopWriting = async (): Promise<'stopped' | 'finished' | 'failed'> => {
    const id = open.current?.id; if (!id) return 'stopped';
    const got = await ask<{ state: string }>(`${API}/generate`, { action: 'cancel', requestId: id });
    if (!got.ok) return 'failed';
    open.current = null; stop.current?.abort(); await load();
    return got.data.state === 'cancelled' ? 'stopped' : 'finished';
  };
  const versions = (id: string, before?: number) => ask<{ revisions: Revision[]; nextBefore: number | null }>(`${API}/history?id=${encodeURIComponent(id)}${before ? `&before=${before}` : ''}`);
  const oldPosts = (cursor?: string) => ask<{ items: OldPost[]; nextCursor: string | null }>(`${API}/legacy${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
  return { items, facts, voice, setVoice, enabled, loading, failed, more, busy, writing, load, loadMore, command, create, copyOld, saveVoice, check, write, stopWriting, versions, oldPosts };
}
