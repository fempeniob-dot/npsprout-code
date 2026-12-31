// The real chat screen: Sprout hands a request to Webster while the member stays in Sprout's chat.
import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { getAiAgent } from '../lib/ai-team/agents';

(globalThis as any).React = React;
const store = new Map<string, string>(), events = new EventTarget();
const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };
Object.assign(globalThis, { localStorage: storage, sessionStorage: storage, requestAnimationFrame: (run: () => void) => { run(); return 0; } });
(globalThis as any).window = { localStorage: storage, sessionStorage: storage, location: { pathname: '/agents', href: 'http://localhost/agents', origin: 'http://localhost', search: '' }, innerWidth: 1440, innerHeight: 900, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events), dispatchEvent: events.dispatchEvent.bind(events) };
(globalThis as any).document = { title: 'Agents', documentElement: { dataset: {} }, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, addEventListener() {}, removeEventListener() {}, body: {} };

const change = { id: 'c1', kind: 'website', title: 'Made your website', lines: [], status: 'done', live: false, href: '/my-website', at: 1, canUndo: true };
const line = (id: string, role: string, content: string, extra = {}) => ({ id, role, content, kind: 'say', resolved: false, createdAt: new Date().toISOString(), ...extra });
let saved: any[] = [], online = true;
const undone: any[] = [];
(globalThis as any).fetch = async (url: string, init?: any) => {
  if (url.startsWith('/api/ai-team/conversation')) return online ? Response.json({ conversationId: 'sprout-chat', messages: saved }) : new Response('', { status: 500 });
  if (url === '/api/ai-team/step') {
    saved = [line('m1', 'user', 'Make me a website'), line('m2', 'assistant', 'I handed your request to Webster. Their conversation contains the next step.', { changes: [change], changesFrom: 'w1' })];
    return Response.json({ agentId: 'webster', conversationId: 'webster-chat', messageId: 'w1', kind: 'say', text: 'Your website is ready.', changes: [change] });
  }
  if (url === '/api/ai-team/actions/undo') { undone.push(JSON.parse(init.body)); return Response.json({ change: { ...change, status: 'undone' } }); }
  return Response.json({});
};

const none = () => null, loader = Module as any, original = loader._load;
const stubs: Record<string, any> = {
  'next/image': { __esModule: true, default: none },
  './share-message': { __esModule: true, default: none }, './skill-cards': { __esModule: true, default: none }, './chat-work-view': { __esModule: true, default: none },
  './interface-control': { useAgentJobs: () => ({ jobs: [], pause() {}, resume() {} }), useInterfaceControl: () => async () => ({}) },
  './embedded-live-feed': { useVisualSessions: () => [] },
  // The list of jobs did not move while this request ran. The chat must not depend on that.
  './use-jobs': { useJobs: () => [], useWatching: () => {}, refreshJobs: async () => {} },
};
loader._load = function (id: string, ...rest: any[]) { return id in stubs ? stubs[id] : id.endsWith('.module.css') ? { __esModule: true, default: {} } : original.call(this, id, ...rest); };
const AgentChat = require('../components/ai-team/agent-chat').default;
loader._load = original;

const settle = () => act(async () => { await new Promise(done => setTimeout(done, 40)); });
const wordsOf = (tree: ReactTestRenderer) => JSON.stringify(tree.toJSON());
async function ask() {
  saved = []; store.clear(); online = true;
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<AgentChat agent={getAiAgent('sage')} userId="me" visible /> as any); });
  await settle();
  const box = () => tree.root.findAll(node => node.type === 'textarea')[0];
  act(() => box().props.onChange({ target: { value: 'Make me a website', style: {} }, currentTarget: { style: {} } }));
  return { tree, send: async () => { act(() => box().props.onKeyDown({ key: 'Enter', nativeEvent: {}, preventDefault() {} })); await settle(); } };
}
async function main() {
  const first = await ask(); await first.send();
  const open = first.tree.root.findAll(node => node.type === 'a' && node.props.href === '/my-website');
  assert.equal(open.length, 1, "the result is in Sprout's chat as soon as Webster is done");
  assert.match(wordsOf(first.tree), /Open my website/);
  // Undo goes to the message that keeps the change.
  const undo = first.tree.root.findAll(node => node.type === 'button' && [node.props.children].flat().includes('Undo'))[0];
  await act(async () => { undo.props.onClick(); }); await settle();
  assert.equal(undone[0]?.messageId, 'w1'); assert.equal(undone[0]?.changeId, 'c1');
  act(() => first.tree.unmount());
  // The saved chat cannot be read: the member still hears where the request went.
  const second = await ask(); online = false; await second.send();
  assert.match(wordsOf(second.tree), /I passed your request to Webster/);
  act(() => second.tree.unmount());
  console.log('chat handover: ok');
}
main().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
