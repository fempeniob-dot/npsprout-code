// Presses real buttons on a real screen, with next/* and the dialog library replaced by plain elements.
import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create } from 'react-test-renderer';

export const page = { pathname: '/', search: '' };
const store = new Map<string, string>(), events: Record<string, Set<(event: any) => void>> = {}, copied: string[] = [], heard: string[] = [];
const on = (name: string, run: any) => { (events[name] ||= new Set()).add(run); }, off = (name: string, run: any) => events[name]?.delete(run);
const g = globalThis as any;
g.IS_REACT_ACT_ENVIRONMENT = true;
g.localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };
g.window = { addEventListener: on, removeEventListener: off, dispatchEvent: (event: any) => { heard.push(event.type); events[event.type]?.forEach(run => run(event)); return true; }, localStorage: g.localStorage };
g.document = { visibilityState: 'visible', addEventListener: on, removeEventListener: off, body: { appendChild() {} }, createElement: () => ({ click() { heard.push('download'); }, remove() {} }) };
g.CustomEvent ||= class { constructor(public type: string, init?: any) { Object.assign(this, init); } };
export const clipboard = { blocked: false };
Object.defineProperty(g, 'navigator', { configurable: true, value: { clipboard: { writeText: async (text: string) => { if (clipboard.blocked) throw new Error('blocked'); copied.push(text); } } } });
URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};

const names = new Proxy({}, { get: (_, key) => (key === '__esModule' ? false : String(key)) }), plain = (tag: string) => (props: any) => React.createElement(tag, props);
const loader = Module as any, original = loader._load;
export function loadScreen<T>(load: () => T): T {
  loader._load = function (id: string, ...rest: any[]) {
    if (id === 'next/navigation') return { usePathname: () => page.pathname, useSearchParams: () => new URLSearchParams(page.search), useRouter: () => ({ push: (to: string) => heard.push(`go ${to}`), replace() {} }) };
    if (id === 'next/link') return { __esModule: true, default: plain('a') };
    if (id === 'next/image') return { __esModule: true, default: () => null };
    if (id === '@radix-ui/react-dialog') return { Root: ({ children }: any) => <>{children}</>, Portal: ({ children }: any) => <>{children}</>, Overlay: () => null, Title: ({ children, asChild: _, ...props }: any) => <div {...props}>{children}</div>, Description: plain('p'), Content: ({ children }: any) => <div data-dialog>{children}</div> };
    if (id.endsWith('.module.css')) return names;
    if (id === '@/components/dashboard-shell') return { useBuilderFocus: () => ({ setBare: () => {} }) };
    if (id === '@/components/coach-tour') return { CoachTour: () => null, emitCoachEvent: (name: string) => heard.push(name), startCoachTour: (id2: string) => heard.push(`tour ${id2}`) };
    return original.call(this, id, ...rest);
  };
  try { return load(); } finally { loader._load = original; }
}

export function screen() {
  let tree: any;
  const settle = (ms = 1) => act(async () => { for (let i = 0; i < 8; i += 1) await new Promise(done => setTimeout(done, ms)); });
  const inner = (node: any): string => (node === null || node === undefined ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(inner).join('') : inner(node.children));
  const every = (type: string) => tree.root.findAll((node: any) => node.type === type);
  const text = () => inner(tree.toJSON());
  const find = (name: string, tag = 'button') => { const hits = every(tag).filter((item: any) => { const own = inner(item); return own === name || item.props['aria-label'] === name; }); return hits[hits.length - 1]; };
  const row = (name: string) => every('button').find((item: any) => item.props.className === 'row' && inner(item).startsWith(name));
  const need = (item: any, what: string) => { assert.ok(item, `There is no ${what} in: ${text()}`); return item; };
  const pressed = new Set<string>();
  const press = async (name: string) => { const item = need(find(name), `"${name}" button`); assert.ok(!item.props.disabled, `"${name}" is switched off`); pressed.add(name); await act(async () => { item.props.onClick?.({ preventDefault() {} }); }); await settle(); };
  return {
    copied, heard, pressed, settle, text, press, row, every, inner,
    async show(node: React.ReactElement) { if (tree) await act(async () => tree.unmount()); heard.length = 0; copied.length = 0; await act(async () => { tree = create(node as any, { createNodeMock: () => ({ focus() {}, querySelector: () => ({ focus() {} }), scrollTop: 0, scrollHeight: 0, contains: () => true }) }); }); await settle(); },
    async open(name: string) { await act(async () => need(row(name), `row "${name}"`).props.onClick()); await settle(); },
    async more(name: string, menu = 'More') { await press(menu); await press(name); },
    async type(id: string, value: string) { const field = need(tree.root.findAll((node: any) => typeof node.type === 'string' && node.props.id === id)[0], `field ${id}`); await act(async () => field.props.onChange({ target: { value } })); },
    async say(value: string) { const input = every('input').find((item: any) => String(item.props['aria-label']).startsWith('Message ')); await act(async () => input.props.onChange({ target: { value } })); await act(async () => { every('form').find((form: any) => form.props.className === 'ask').props.onSubmit({ preventDefault() {} }); }); await settle(); },
    async tick(value = true) { await act(async () => every('input').find((item: any) => item.props.type === 'checkbox').props.onChange({ target: { checked: value } })); },
    async submit(q: string) { const form = every('form').find((item: any) => item.props.role === 'search'); const real = g.FormData; g.FormData = class { get() { return q; } }; await act(async () => form.props.onSubmit({ preventDefault() {}, currentTarget: {} })); g.FormData = real; await settle(); },
    link: (name: string) => need(find(name, 'a'), `"${name}" link`).props.href as string,
    has: (value: string) => assert.ok(text().includes(value), `Missing "${value}" in: ${text()}`),
    lacks: (value: string) => assert.ok(!text().includes(value), `Should not say "${value}": ${text()}`),
    canPress: (name: string) => !!find(name),
    end: () => act(async () => tree.unmount()),
  };
}
