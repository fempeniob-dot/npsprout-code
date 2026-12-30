// A made-up Content Studio server. It answers with the app's own rules (contracts.ts), so a button that the real server would refuse is refused here too.
import { liveChecks, transition, commandSchema, StudioError } from '../../lib/content-studio/contracts';
import type { ContentItem } from '../../lib/advanced/content';
import { SAMPLE_PRACTICE, type PracticeFacts } from '../../lib/advanced/mock-data';

export type Reply = { status: number; body: any };
type Row = { item: ContentItem; archived: boolean; stale: boolean; revisions: { version: number; payload: ContentItem; createdAt: string }[] };
export const facts = (extra: Partial<PracticeFacts> = {}): PracticeFacts => ({ ...SAMPLE_PRACTICE, clinicianName: 'Maya Chen', lastName: 'Chen', credentials: ['PMHNP-BC'], practiceName: 'Willow Street Psychiatry', licenseStates: ['OR', 'WA'], insurances: ['Aetna', 'PacificSource'], acceptingNewPatients: true, ...extra });

export function fakeStudio(options: { facts?: PracticeFacts; enabled?: boolean } = {}) {
  const rows = new Map<string, Row>(), calls: { path: string; body?: any }[] = [], state = { facts: options.facts || facts(), enabled: options.enabled !== false, voice: null as any, fail: {} as Record<string, Reply | Error>, text: 'A steady wake-up time is one small way to support your mood.', slow: null as Promise<void> | null, old: [{ id: 'old1', platform: 'facebook', content: 'What happens in a first visit\nWe talk about what brings you in.', status: 'planned' }, { id: 'old2', platform: 'tiktok', content: 'A short video idea', status: 'planned' }] };
  let count = 0;
  const add = (part: Partial<ContentItem> & { archived?: boolean; stale?: boolean }) => {
    const id = part.id || `d${++count}`, at = '2026-12-30T18:00:00.000Z', { archived = false, stale = false, ...rest } = part;
    const item = { id, kind: 'social', channel: 'facebook', title: 'Sleep and mood', body: state.text, scheduledFor: at, status: 'needs_review', version: 1, source: 'manual', dismissed: {}, history: [{ at, actor: 'Maya Chen', action: 'Draft created', version: 1 }], ...rest } as ContentItem;
    rows.set(id, { item, archived, stale, revisions: [{ version: item.version, payload: item, createdAt: at }] }); return id;
  };
  const save = (row: Row, item: ContentItem) => { row.item = item; row.revisions.unshift({ version: item.version, payload: item, createdAt: new Date().toISOString() }); };
  const view = (row: Row) => { const item = row.stale && row.item.status === 'ready_to_post' ? { ...row.item, status: 'needs_review' as const, approval: undefined, dismissed: {}, pulledBackReason: 'Practice information changed; review this draft again' } : row.item; return { ...item, archived: row.archived, factsChanged: row.stale, flags: liveChecks(item, state.facts) }; };
  const waiting = () => [...rows.values()].filter(row => !row.archived && row.item.status === 'needs_review').length;
  const review = (row: Row, score = 94) => { const version = row.item.version + 1; save(row, { ...row.item, version, engine: { ...(row.item.engine as any), status: score >= 90 ? 'reviewed' : 'blocked', score, blocking: score < 90, reason: score < 90 ? 'The opening is slow.' : '' }, history: [...row.item.history, { at: new Date().toISOString(), actor: 'Editorial review', action: `Editorial review ${score}/100`, version }] }); };

  const answer = (path: string, body: any): Reply => {
    const url = new URL(path, 'http://x'), ok = (value: any, status = 200): Reply => ({ status, body: value });
    if (url.pathname === '/api/ai-team/me') return ok({ agents: [], plan: { total: 0, done: 0, items: [] }, approvals: 0 });
    if (url.pathname === '/api/content-studio/history') { const row = rows.get(url.searchParams.get('id')!)!; return ok({ revisions: row.revisions, nextBefore: null }); }
    if (url.pathname === '/api/content-studio/legacy') return ok({ items: state.old, nextCursor: null });
    if (url.pathname === '/api/content-studio/generate') {
      if (body.action === 'cancel') return ok({ state: 'cancelled' });
      if (body.action === 'review') { const row = rows.get(body.id)!; if (row.item.version !== body.expectedVersion) throw new StudioError(409, 'The draft changed. Reload it first.'); review(row); return ok({ item: view(row) }); }
      if (!state.enabled) throw new StudioError(503, 'AI drafting is paused.');
      if (!body.rewriteId && waiting() + body.count > 10) throw new StudioError(409, 'This batch would exceed 10 waiting drafts. Review or archive some first.');
      const engine = { schemaVersion: 1, mode: body.variant === 'blog' ? 'pt_blog' : 'short_form', tier: 'light', status: 'reviewed', score: 94, blocking: false, mechanical: [], scrub: {}, rounds: 0, models: {}, startedAt: new Date().toISOString() } as any;
      if (body.rewriteId) { const row = rows.get(body.rewriteId)!, next = transition(row.item, { action: 'edit', id: body.rewriteId, expectedVersion: body.expectedVersion, body: state.text }, state.facts, new Date().toISOString()); save(row, { ...next, engine }); review(row); return ok({ state: 'completed', draftIds: [body.rewriteId] }); }
      return ok({ state: 'completed', draftIds: Array.from({ length: body.count }, (_, i) => add({ title: `${body.topic}${body.count > 1 ? ` ${i + 1}` : ''}`, channel: body.channel, engine })) });
    }
    if (!body) return ok({ items: [...rows.values()].map(view), nextCursor: null, facts: state.facts, preferences: state.voice, generationEnabled: state.enabled });
    if (body.action === 'preferences') { state.voice = body.preferences; return ok({ success: true }); }
    if (['create', 'import'].includes(body.action)) {
      if (waiting() >= 10) throw new StudioError(409, 'Review or archive drafts first. The review queue is limited to 10.');
      const old = state.old.find(one => one.id === body.calendarId); return ok({ item: view(rows.get(add(old ? { title: 'Copied post', body: old.content } : body.draft))!) }, 201);
    }
    const command = commandSchema.parse(body), row = rows.get(command.id)!;
    if (row.item.version !== command.expectedVersion) throw new StudioError(409, 'This draft changed. Reload before retrying.');
    const now = view(row), { archived: _, factsChanged: __, flags: ___, ...item } = now;
    save(row, transition(item, command, state.facts, new Date().toISOString())); row.stale = false;
    if (command.action === 'archive') row.archived = true; if (command.action === 'restore') row.archived = false;
    return ok({ item: row.item, facts: state.facts });
  };
  const fetch = async (path: string, init?: any) => {
    const body = init?.body ? JSON.parse(init.body) : undefined; calls.push({ path: String(path), body });
    if (state.slow && String(path).endsWith('/generate') && body?.action !== 'cancel') await Promise.race([state.slow, new Promise((_, stop) => init?.signal?.addEventListener('abort', () => stop(new DOMException('Stopped', 'AbortError'))))]);
    const key = Object.keys(state.fail).find(one => String(path).includes(one) || body?.action === one); let reply: Reply;
    if (key) { const bad = state.fail[key]; delete state.fail[key]; if (bad instanceof Error) throw bad; reply = bad; }
    else try { reply = answer(String(path), body); } catch (error) { if (!(error instanceof StudioError)) throw error; reply = { status: error.status, body: { error: error.message } }; }
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  };
  return { rows, calls, state, add, fetch, review: (id: string, score?: number) => review(rows.get(id)!, score), bump: (id: string, body: string) => { const row = rows.get(id)!; save(row, transition(row.item, { action: 'edit', id, expectedVersion: row.item.version, body }, state.facts, new Date().toISOString())); } };
}
