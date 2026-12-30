// A small made-up store that stands in for the database, with the calls the member-task code uses.
// Every call waits a turn, so two requests at once really run through each other. The lock is only an imitation of
// pg_advisory_xact_lock: it holds the next transaction with the same key until the first one ends.
import Module from 'node:module';

type Row = Record<string, any>;
const turn = () => new Promise((r) => setImmediate(r));
const same = (a: any, b: any) => (a instanceof Date && b instanceof Date ? +a === +b : a === b);
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([k, w]) => {
    if (w === undefined) return true;
    if (k === 'OR') return w.some((x: Row) => matches(row, x));
    if (k.includes('_') && w && typeof w === 'object') return matches(row, w); // compound unique key
    const v = row[k];
    if (w === null || typeof w !== 'object' || w instanceof Date) return same(v ?? null, w);
    return Object.entries(w).every(([op, x]: any) => op === 'in' ? x.includes(v) : op === 'not' ? !same(v ?? null, x) : op === 'gte' ? v >= x : op === 'gt' ? v > x : op === 'lt' ? v < x : op === 'lte' ? v <= x : op === 'none' || op === 'every' ? false : matches(v ?? {}, w));
  });
}

export function memberDb(tables: Record<string, Row[]>) {
  const state = { tables, writes: [] as string[], locks: [] as string[], now: null as Date | null, failOn: '' };
  let serial = 0;
  const now = () => new Date();
  const model = (name: string, undo?: Array<() => void>) => {
    const rows = () => (state.tables[name] ??= []);
    const wrote = (op: string, back: () => void) => { state.writes.push(`${name}.${op}`); undo?.push(back); if (state.failOn === `${name}.${op}`) throw new Error(`made-up failure in ${name}.${op}`); };
    const find = (a: Row = {}) => {
      const list = (state.tables[name] ?? []).filter((r) => matches(r, a.where));
      for (const order of [a.orderBy ?? []].flat().reverse()) { const [k, dir] = Object.entries(order)[0] as [string, string]; list.sort((x, y) => (x[k] < y[k] ? -1 : x[k] > y[k] ? 1 : 0) * (dir === 'desc' ? -1 : 1)); }
      return a.take ? list.slice(0, a.take) : list;
    };
    const add = (data: Row) => {
      const extra: Row = {};
      if (name === 'userLessonProgress' && !data.lesson && data.lessonId) {
        const l = (state.tables.lesson ?? []).find((x) => x.id === data.lessonId);
        const c = l && (state.tables.course ?? []).find((x) => x.id === l.courseId);
        if (c) extra.lesson = { course: { slug: c.slug } };
      }
      const row = { id: `${name}-${++serial}`, createdAt: now(), ...extra, ...data }; rows().push(row); wrote('create', () => rows().splice(rows().indexOf(row), 1)); return row;
    };
    return {
      findMany: async (a: Row) => { await turn(); return find(a).map((r) => ({ ...r })); },
      findFirst: async (a: Row) => { await turn(); const r = find(a)[0]; return r ? { ...r } : null; },
      findUnique: async (a: Row) => { await turn(); const r = find(a)[0]; return r ? { ...r } : null; },
      count: async (a: Row) => { await turn(); return find(a).length; },
      aggregate: async (a: Row) => { await turn(); return { _sum: { points: find(a).reduce((n, r) => n + (r.points ?? 0), 0) } }; },
      create: async (a: Row) => { await turn(); return { ...add(a.data) }; },
      createMany: async (a: Row) => { await turn(); const fresh = a.data.filter((d: Row) => !a.skipDuplicates || !rows().some((r) => matches(r, d))); fresh.forEach(add); return { count: fresh.length }; },
      updateMany: async (a: Row) => { await turn(); const list = find(a); list.forEach((r) => Object.assign(r, a.data)); if (list.length) wrote('update', () => {}); return { count: list.length }; },
      update: async (a: Row) => {
        await turn(); const r = find(a)[0], before = { ...r };
        for (const [k, v] of Object.entries(a.data) as any) r[k] = v?.increment ? r[k] + v.increment : v;
        wrote('update', () => Object.assign(r, before)); return { ...r };
      },
      upsert: async (a: Row) => {
        await turn(); const r = find(a)[0];
        if (r) { const before = { ...r }; Object.assign(r, a.update); wrote('update', () => Object.assign(r, before)); return { ...r }; }
        return { ...add(a.create) };
      },
    };
  };
  const held = new Map<string, Promise<void>>();
  const client = (undo?: Array<() => void>, release?: Array<() => void>): any => new Proxy({}, {
    get: (_t, name: string) => {
      if (name === 'then') return undefined;
      if (name === '$queryRaw') return async (_s: any, key: string) => {
        state.locks.push(key);
        const before = held.get(key); let free = () => {};
        held.set(key, new Promise<void>((r) => { free = r; })); release!.push(free);
        await before; return [{ locked: 1 }];
      };
      if (name === '$transaction') return async (work: any) => {
        const back: Array<() => void> = [], free: Array<() => void> = [];
        try { return await work(client(back, free)); } catch (e) { back.reverse().forEach((f) => f()); throw e; } finally { free.forEach((f) => f()); }
      };
      return model(name, undo);
    },
  });
  return Object.assign(state, { prisma: client() });
}

/** Loads real code with the made-up store and a made-up signed-in member. */
export function withStubs<T>(stubs: Record<string, any>, load: () => T): T {
  const loader = Module as any, original = loader._load;
  loader._load = function (id: string, ...args: any[]) { return id in stubs ? stubs[id] : original.call(this, id, ...args); };
  try { return load(); } finally { loader._load = original; }
}

export const MOVES = [
  { id: 'm-research', actionType: 'referral_research', category: 'Referral Building', title: 'Look up two clinics', sortOrder: 1 },
  { id: 'm-research-2', actionType: 'referral_research', category: 'Referral Building', title: 'Look up a therapist', sortOrder: 2 },
  { id: 'm-speed', actionType: 'site_speed', category: 'Website & Digital Presence', title: 'Check your website', sortOrder: 3 },
  { id: 'm-ask', actionType: 'review_request', category: 'Reviews & Reputation', title: 'Send a review request to a recent patient', description: 'Use the Review Booster', whyItAppears: 'Happy patients', sortOrder: 4 },
  { id: 'm-reply', actionType: 'review_respond', category: 'Reviews & Reputation', title: 'Respond to an online review', description: 'Use the Review Booster', sortOrder: 5 },
  { id: 'm-own', actionType: 'made_by_admin', category: 'Reviews & Reputation', title: 'Print a review card', description: 'Put it on your desk for everyone.', sortOrder: 6 },
].map((m) => ({ description: 'Do it today.', whyItAppears: null, points: 10, difficulty: 'easy', duration: '5 min', proOnly: false, isActive: true, ...m }));

export const memberRow = (over: Row = {}): Row => ({ id: 'u1', email: 'member@example.test', role: 'user', plan: 'pro', signupSource: null, preferredGoal: null, streakBrokenAt: null, streakFreezes: 0, practiceProfile: null, websiteSettings: null, ...over });
const v1 = { key: 'onboarding_v2', value: false };
export const fullMode = [{ key: 'mvp_focus_mode', value: false }, v1], focusedMode = [{ key: 'mvp_focus_mode', value: true }, v1];
