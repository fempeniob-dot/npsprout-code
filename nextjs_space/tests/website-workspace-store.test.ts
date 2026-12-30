import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import Module from 'node:module';
import path from 'node:path';

/**
 * A small database in memory for the website workspace tests. It is strict where the real one is:
 * - one connection: the normal client inside an open transaction would wait forever, so here it fails at once;
 * - a transaction that fails leaves nothing behind;
 * - unique columns, `skipDuplicates`, `select` and JSON columns behave as in Postgres.
 */
type Rows = Record<string, any[]>;
const UNIQUE: Record<string, string[][]> = {
  user: [['id'], ['email']], websiteSettings: [['id'], ['userId'], ['slug']], visualWebsite: [['id'], ['userId']], practiceProfile: [['userId']], adminConfig: [['id'], ['key']],
  userMilestone: [['id'], ['userId', 'milestone']], visualWebsiteRevision: [['id'], ['websiteId', 'requestId']], visualBuilderAsset: [['id']], servicePage: [['id']], websiteDailyMetric: [['id'], ['websiteSettingsId', 'day']],
};
const DEFAULTS: Record<string, () => object> = {
  visualWebsite: () => ({ revision: 1, published: null, publishedRevision: null, publishedAt: null, publishedVersionId: null, snapshotMinutes: 5, snapshotStructure: true, snapshotAI: true }),
  visualWebsiteRevision: () => ({ protected: false, notes: '', requestId: null }), visualBuilderAsset: () => ({ isPublic: true, complete: false }), adminConfig: () => ({ category: 'general' }), userMilestone: () => ({ dismissed: false }), websiteDailyMetric: () => ({ views: 0, booking: 0, phone: 0, contact: 0 }), websiteSettings: () => ({ published: false }),
};
/** Prisma's own words for an empty JSON column. */
const empty = (value: any) => /^(Any|Db|Json)Null$/.test(value?.constructor?.name || '');
const plain = (value: any) => value && typeof value === 'object' && !(value instanceof Date) && !empty(value);
/** JSON columns lose `undefined` and the order of their keys. */
const json = (value: any): any => (Array.isArray(value) ? value.map(json) : plain(value) ? Object.fromEntries(Object.keys(value).filter(key => value[key] !== undefined).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map(key => [key, json(value[key])])) : value);

export function store(start: Rows) {
  const tables: Rows = new Proxy(structuredClone(start), { get: (own: any, key: string) => (own[key] ??= []) });
  const inside = new AsyncLocalStorage<object>(), sql: string[] = [], writes: string[] = [];
  let serial = 0, turn: Promise<unknown> = Promise.resolve(), breakOn: ((table: string, action: string) => boolean) | null = null, clock = 0;
  const relations = (table: string, row: any, key: string): any => {
    if (table === 'websiteSettings' && key === 'user') return tables.user.find(item => item.id === row.userId) ?? null;
    if (table === 'websiteSettings' && key === 'servicePages') return tables.servicePage.filter(item => item.websiteSettingsId === row.id);
    if (table === 'copilotMessage' && key === 'conversation') return tables.copilotConversation.find(item => item.id === row.conversationId) ?? null;
    if (table === 'user' && key === 'practiceProfile') return tables.practiceProfile.find(item => item.userId === row.id) ?? null;
    if (table === 'user' && key === 'websiteSettings') return tables.websiteSettings.find(item => item.userId === row.id) ?? null;
    return undefined;
  };
  const target: Record<string, string> = { user: 'user', servicePages: 'servicePage', practiceProfile: 'practiceProfile', websiteSettings: 'websiteSettings', conversation: 'copilotConversation' };
  const equal = (a: any, b: any) => (a instanceof Date && b instanceof Date ? +a === +b : a === b);
  const matches = (table: string, row: any, where: any = {}): boolean => Object.entries<any>(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return want.some((one: any) => matches(table, row, one));
    if (key === 'AND') return [want].flat().every((one: any) => matches(table, row, one));
    if (key === 'NOT') return ![want].flat().some((one: any) => matches(table, row, one));
    if (key.includes('_') && !(key in row) && plain(want)) return matches(table, row, want);
    if (plain(want) && target[key]) { const other = relations(table, row, key); return !!other && matches(target[key], other, want); }
    const value = row[key] ?? null;
    if (!plain(want)) return equal(value, want);
    if (want.path) { const inside = want.path.reduce((part: any, name: string) => part?.[name], value); return 'string_contains' in want ? typeof inside === 'string' && inside.includes(want.string_contains) : inside === want.equals; }
    return Object.entries<any>(want).every(([word, right]) => {
      if (word === 'has') return Array.isArray(value) && value.includes(right);
      if (right === undefined || word === 'mode') return true;
      const low = (text: any) => (want.mode === 'insensitive' && typeof text === 'string' ? text.toLowerCase() : text);
      if (word === 'equals') return equal(low(value), low(right)); if (word === 'in') return right.map(low).includes(low(value)); if (word === 'notIn') return !right.includes(value);
      if (word === 'not') return empty(right) ? value !== null : !equal(value, right); if (word === 'gte') return value !== null && value >= right; if (word === 'gt') return value !== null && value > right; if (word === 'lt') return value !== null && value < right; if (word === 'lte') return value !== null && value <= right;
      if (word === 'startsWith') return String(value).startsWith(right);
      throw new Error(`The test store does not know "${word}"`);
    });
  });
  const order = (list: any[], by: any) => { const rules = [by].flat().filter(Boolean).flatMap((one: any) => Object.entries<any>(one)); return rules.length ? [...list].sort((a, b) => { for (const [key, way] of rules) { const x = a[key], y = b[key]; if (+x !== +y || x !== y) { if (equal(x, y)) continue; return (x > y ? 1 : -1) * (way === 'desc' ? -1 : 1); } } return 0; }) : list; };
  const show = (table: string, row: any, { select, include }: any = {}): any => {
    if (!row) return null;
    const out: any = select ? {} : structuredClone(row);
    for (const [key, want] of Object.entries<any>(select || include || {})) {
      if (!want) continue;
      const other = target[key] ? relations(table, row, key) : undefined;
      if (other === undefined) { out[key] = structuredClone(row[key] ?? null); continue; }
      const args = want === true ? {} : want;
      out[key] = Array.isArray(other) ? order(other.filter(item => matches(target[key], item, args.where)), args.orderBy).map(item => show(target[key], item, args)) : show(target[key], other, args);
    }
    return out;
  };
  const clash = (table: string, row: any) => (UNIQUE[table] || [['id']]).find(keys => tables[table].some(other => other !== row && keys.every(key => row[key] !== null && row[key] !== undefined && other[key] === row[key])));
  const taken = (table: string, keys: string[]) => Object.assign(new Error(`Unique constraint failed on ${table}: ${keys}`), { code: 'P2002', meta: { target: keys } });
  const change = (row: any, data: any) => { for (const [key, value] of Object.entries<any>(data)) if (value !== undefined) row[key] = empty(value) ? null : plain(value) && 'increment' in value ? row[key] + value.increment : json(value instanceof Date ? value : plain(value) ? structuredClone(value) : value); return row; };
  const model = (table: string) => {
    const find = (args: any = {}) => order(tables[table].filter(row => matches(table, row, args.where)), args.orderBy).slice(0, args.take);
    const wrote = (action: string) => { writes.push(`${table}.${action}`); if (breakOn?.(table, action)) throw new Error('The connection was lost.'); };
    const add = (data: any) => { serial += 1; clock += 1; const now = new Date(Date.now() + clock); const row = change({ id: `${table}-${serial}`, createdAt: now, updatedAt: now, ...DEFAULTS[table]?.() }, data); const keys = clash(table, row); if (keys) throw taken(table, keys); tables[table].push(row); return row; };
    const edit = (row: any, data: any) => { const before = { ...row }; change(row, data); const keys = clash(table, row); if (keys) { Object.assign(row, before); throw taken(table, keys); } row.updatedAt = new Date(); return row; };
    const own = {
      findMany: (args: any) => find(args).map(row => show(table, row, args)), findFirst: (args: any) => show(table, find(args)[0], args), findUnique: (args: any) => show(table, find(args)[0], args), count: (args: any) => find(args).length,
      aggregate: (args: any) => ({ _sum: Object.fromEntries(Object.keys(args._sum).map(key => [key, find(args).length ? find(args).reduce((sum, row) => sum + row[key], 0) : null])) }),
      create: (args: any) => { wrote('create'); return show(table, add(args.data), args); },
      createMany: ({ data, skipDuplicates }: any) => { wrote('createMany'); let count = 0; for (const one of [data].flat()) try { add(one); count += 1; } catch (e: any) { if (!skipDuplicates || e.code !== 'P2002') throw e; } return { count }; },
      update: (args: any) => { wrote('update'); const row = find(args)[0]; if (!row) throw Object.assign(new Error(`No ${table} to update`), { code: 'P2025' }); return show(table, edit(row, args.data), args); },
      updateMany: (args: any) => { wrote('updateMany'); const list = find(args); for (const row of list) edit(row, args.data); return { count: list.length }; },
      upsert: (args: any) => { wrote('upsert'); const row = find(args)[0]; return show(table, row ? edit(row, args.update) : add(args.create), args); },
      deleteMany: (args: any) => { wrote('deleteMany'); const list = find(args); tables[table] = tables[table].filter(row => !list.includes(row)); return { count: list.length }; },
    };
    return own as Record<string, (args: any) => any>;
  };
  const raw = (parts: any, ...values: any[]) => { sql.push([].concat(parts).join('?').trim() + (values.length ? ` ← ${values.join(', ')}` : '')); return [{ locked: 1 }]; };
  const client = (transaction: object | null): any => new Proxy({}, { get: (_own, key: string) => {
    const guard = (work: (...args: any[]) => any) => async (...args: any[]) => {
      const open = inside.getStore();
      if (!transaction && open) throw new Error(`The normal client was used inside a transaction (${key}). The real database has one connection, so this would hang.`);
      if (transaction && open !== transaction) throw new Error('A transaction was used after it ended.');
      if (!transaction) await turn;
      return work(...args);
    };
    if (key === '$transaction') return transaction ? undefined : (work: any) => {
      // A list of steps. The real one runs them in one go; here they are already running one after the other.
      if (Array.isArray(work)) return Promise.all(work);
      if (inside.getStore()) throw new Error('A transaction was opened inside a transaction. This would hang.');
      const next = turn.then(async () => {
        const before = structuredClone({ ...tables }), token = {};
        try { return await inside.run(token, () => work(client(token))); } catch (e) { for (const table of Object.keys({ ...tables, ...before })) tables[table] = before[table] || []; throw e; }
      });
      turn = next.catch(() => {}); return next;
    };
    if (key === '$queryRaw' || key === '$executeRaw') return guard(raw);
    if (key === 'then' || typeof key !== 'string' || key.startsWith('$')) return undefined;
    const own = model(key);
    return new Proxy(own, { get: (_table, action: string) => { if (!own[action]) throw new Error(`The test store has no ${key}.${action}`); return guard(own[action]); } });
  } });
  return { db: client(null), tables, sql, writes, failOn: (rule: typeof breakOn) => { breakOn = rule; }, inside };
}

/** Loads the real code with the made-up database, a made-up sign-in and nothing that leaves the computer. */
export type Session = { user: { id: string; email: string } } | null;
export function loadReal(db: any, session: () => Session, more: Record<string, any> = {}) {
  const loader = Module as any;
  process.env.NEXT_PUBLIC_STAGE = 'true'; // The builder is switched on this way outside production.
  if (!loader.workspaceOriginal) loader.workspaceOriginal = loader._load;
  const font = () => ({ className: '', variable: '', style: {} }), stubs: Record<string, any> = { 'next/font/google': new Proxy({}, { get: () => font }), '@/lib/db': { prisma: db }, '@/auth': { auth: async () => session() }, 'server-only': {}, ...more };
  loader._load = function (id: string, ...rest: unknown[]) { return id in stubs ? stubs[id] : /\.css$/.test(id) ? {} : loader.workspaceOriginal.call(this, id, ...rest); };
}
export const request = (url: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) => { const { NextRequest } = require('next/server'); return new NextRequest(`https://npsprout.com${url}`, { method, headers: { host: 'npsprout.com', origin: 'https://npsprout.com', ...headers }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) }); };

/** The store has to be strict itself, or the other tests prove nothing. */
if (path.basename(process.argv[1] || '') === 'website-workspace-store.test.ts') (async () => {
  const { db, tables } = store({ adminConfig: [{ id: 'a', key: 'one', value: { b: 1 } }] });
  await assert.rejects(db.$transaction(async (tx: any) => { await tx.adminConfig.update({ where: { key: 'one' }, data: { value: { b: 2 } } }); await tx.adminConfig.create({ data: { key: 'two', value: {} } }); throw new Error('stop'); }), /stop/);
  assert.deepEqual(tables.adminConfig.map(row => [row.key, row.value]), [['one', { b: 1 }]], 'a failed transaction leaves nothing');
  await assert.rejects(db.$transaction(async () => db.adminConfig.findMany({})), /would hang/);
  await assert.rejects(db.$transaction(async () => db.$transaction(async () => 1)), /would hang/);
  await assert.rejects(db.adminConfig.create({ data: { key: 'one', value: {} } }), (e: any) => e.code === 'P2002');
  assert.deepEqual(await db.adminConfig.createMany({ data: [{ key: 'one', value: {} }], skipDuplicates: true }), { count: 0 });
  assert.deepEqual(await db.adminConfig.findUnique({ where: { key: 'one' }, select: { value: true } }), { value: { b: 1 } });
  console.log('website workspace store: ok');
})().catch(e => { console.error(e); process.exit(1); });
