import { newDocument } from '../../lib/visual-builder/catalog';
import { validateDocument } from '../../lib/visual-builder/render';
import type { Node } from '../../lib/visual-builder/types';

/** A made-up practice. No real clinic, person or phone number. */
const words = (content: string, tag = 'p'): Node => ({ type: 'text', tagName: tag, content });
const header: Node = { tagName: 'header', vbSection: true, vbCategory: 'Header', components: [{ type: 'link', tagName: 'a', content: 'Home', attributes: { href: 'page:home' } }, { type: 'link', tagName: 'a', content: 'About', attributes: { href: 'page:about' } }] };
const hero: Node = { tagName: 'section', vbSection: true, vbCategory: 'Hero', components: [words('Care that listens', 'h1'), words('Psychiatric care for adults by video.')] };
const hours: Node = { tagName: 'section', vbSection: true, vbCategory: 'Services', components: [words('Hours', 'h2'), words('Monday to Friday, 9 am to 5 pm')] };
const footer: Node = { tagName: 'footer', vbSection: true, vbCategory: 'Footer', components: [words('Willow Street Psychiatry')] };
const page = (id: string, slug: string, list: Node[]) => ({ id, slug, name: id === 'home' ? 'Home' : 'About', visible: true, frames: [{ component: { type: 'wrapper', components: list } }] });
const base = newDocument('Willow Street Psychiatry');
export const sampleSite = () => validateDocument(JSON.parse(JSON.stringify({ ...base, homePage: 'home', project: { ...base.project, pages: [page('home', '', [header, hero, hours, footer]), page('about', 'about', [header, footer])] } })));

/** Just enough of the database, kept in memory. Transactions run one after another, as the real row locks make them do. */
export function memoryDatabase(tables: Record<string, any[]>) {
  let serial = 0, turn: Promise<unknown> = Promise.resolve();
  const copy = <T>(value: T): T => (value === undefined ? value : structuredClone(value));
  const at = (row: any, path: string[]) => path.reduce((value, key) => value?.[key], row);
  const matches = (table: string, row: any, where: any = {}): boolean => Object.entries(where).every(([key, want]: [string, any]) => {
    if (key === 'OR') return want.some((option: any) => matches(table, row, option));
    if (key === 'AND') return want.every((option: any) => matches(table, row, option));
    if (key === 'conversation') return matches('copilotConversation', tables.copilotConversation.find(item => item.id === row.conversationId), want);
    if (want === undefined) return true;
    if (want === null || typeof want !== 'object' || want instanceof Date) return row[key] === want;
    if (want.path) return at(row[key], want.path) === want.equals;
    if ('in' in want) return want.in.includes(row[key]);
    if ('not' in want) return row[key] !== want.not;
    if ('gte' in want) return row[key] >= want.gte;
    if ('lt' in want) return row[key] < want.lt;
    return matches(table, row[key] || {}, want);
  });
  const model = (table: string) => {
    const rows = () => tables[table];
    const full = (row: any) => row && copy({ ...row, ...(table === 'copilotMessage' ? { conversation: tables.copilotConversation.find(item => item.id === row.conversationId) } : {}) });
    const find = ({ where, orderBy, take }: any = {}) => {
      const list = rows().map((row, index) => ({ row, index })).filter(item => matches(table, item.row, where)), order = [orderBy].flat()[0] || {}, [key, way] = Object.entries(order)[0] || [];
      if (key) list.sort((a, b) => (+a.row[key] - +b.row[key] || a.index - b.index) * (way === 'desc' ? -1 : 1));
      return list.map(item => item.row).slice(0, take);
    };
    const change = (row: any, data: any) => { for (const [key, value] of Object.entries<any>(data)) if (value !== undefined) row[key] = value && typeof value === 'object' && 'increment' in value ? row[key] + value.increment : copy(value); return row; };
    return {
      findMany: async (args: any) => find(args).map(full), findFirst: async (args: any) => full(find(args)[0]) ?? null, findUnique: async (args: any) => full(find(args)[0]) ?? null,
      count: async (args: any) => find(args).length,
      create: async ({ data }: any) => { serial += 1; const row = change({ id: `${table}-${serial}`, createdAt: new Date(), updatedAt: new Date() }, data); rows().push(row); return full(row); },
      createMany: async () => ({ count: 0 }),
      update: async ({ where, data }: any) => { const row = find({ where })[0]; if (!row) throw new Error(`No ${table} to update`); return full(change(row, data)); },
    };
  };
  const db: any = new Proxy({
    $queryRaw: async () => [{ locked: 1 }],
    $transaction: (work: any) => { const next = turn.then(async () => work(tx)); turn = next.catch(() => {}); return next; },
  }, { get: (own: any, key: string) => own[key] ?? (tables[key] ? model(key) : undefined) });
  const tx: any = new Proxy({}, { get: (_own, key: string) => (key === '$transaction' ? undefined : db[key]) });
  return db;
}
