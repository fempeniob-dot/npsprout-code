// Revi and Desi are shown as "Coming soon". They must not take work by any route, and nothing a member saved may change.
import assert from 'node:assert/strict';
import Module from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const messages: any[] = [], conversations: any[] = [], writes: string[] = [];
let decisions: any[] = [], plannerCalls = 0, serial = 0;
const get = (row: any, path: string[]) => path.reduce((v: any, k) => v?.[k], row);
function matches(m: any, w: any = {}): boolean {
  if (w.id && m.id !== w.id) return false;
  if (w.userId && m.userId !== w.userId) return false;
  if (typeof w.agentId === 'string' && m.agentId !== w.agentId) return false;
  if (w.agentId?.in && !w.agentId.in.includes(m.agentId)) return false;
  if (w.conversationId && m.conversationId !== w.conversationId) return false;
  if (w.conversation && !matches(conversations.find(c => c.id === m.conversationId) || {}, w.conversation)) return false;
  if (typeof w.role === 'string' && m.role !== w.role) return false;
  if (w.role?.in && !w.role.in.includes(m.role)) return false;
  if (w.meta?.path && get(m.meta, w.meta.path) !== w.meta.equals) return false;
  if (w.createdAt?.lt && !(m.createdAt < w.createdAt.lt)) return false;
  return true;
}
const rows = (list: any[], a: any = {}) => { const found = list.filter(m => matches(m, a.where)).sort((x, y) => x.createdAt - y.createdAt); if (a.orderBy?.createdAt === 'desc' || a.orderBy?.updatedAt === 'desc') found.reverse(); return a.take ? found.slice(0, a.take) : found; };
const withChat = (m: any) => m && { ...m, conversation: conversations.find(c => c.id === m.conversationId) };
const db: any = {
  $transaction: async (work: any) => work(db), $queryRaw: async () => [{ locked: 1, runSequence: 1, agentSequence: 1 }],
  user: { findUnique: async () => ({ id: 'u1', role: 'user' }) }, practiceProfile: { findUnique: async () => null }, visualWebsite: { findFirst: async () => null },
  websiteSettings: { findUnique: async () => null }, listingStatus: { findMany: async () => [] }, referralContact: { findMany: async () => [], count: async () => 0 },
  practiceReview: { count: async () => 4 }, reviewRequest: { count: async () => 1 }, agentKnowledgeChunk: { findMany: async () => [] },
  practiceTask: { count: async () => 0, findMany: async ({ where }: any) => where.done === false ? [['Reply to new reviews', 'Reviews'], ['Fix my homepage', 'Website'], ['Plan the week', null]].map(([title, category], i) => ({ id: 't' + i, title, category, dueAt: null })) : [] },
  copilotConversation: { create: async ({ data }: any) => { const c = { id: 'c' + ++serial, createdAt: new Date(), ...data }; conversations.push(c); return c; }, findFirst: async (a: any) => rows(conversations, a)[0] || null, findMany: async (a: any) => rows(conversations, a), findUniqueOrThrow: async (a: any) => rows(conversations, a)[0], update: async () => ({}) },
  copilotMessage: { create: async ({ data }: any) => { const m = { id: 'm' + ++serial, createdAt: new Date(Date.now() + serial), ...data }; messages.push(m); return m; }, findMany: async (a: any) => rows(messages, a).map(withChat), findFirst: async (a: any) => withChat(rows(messages, a)[0]) || null, findUnique: async (a: any) => withChat(rows(messages, a)[0]) || null,
    update: async ({ where, data }: any) => { writes.push(where.id); return Object.assign(messages.find(m => m.id === where.id), data); }, updateMany: async ({ where, data }: any) => { const found = rows(messages, { where }); found.forEach(m => { writes.push(m.id); Object.assign(m, data); }); return { count: found.length }; } },
  copilotActionLog: { findUnique: async () => null, create: async ({ data }: any) => data, createMany: async () => ({}) },
};
const stubs: any = {
  '@/lib/db': { prisma: db }, '@/auth': { auth: async () => null }, 'next/server': { after: () => {} },
  '@/lib/browser-vision/remote-launch': { launchRemoteSession: async () => { throw new Error('No browser may open'); } }, '@/lib/browser-vision/remote-execution': { runRemote: async () => {} },
  '@/lib/ai-team/integration-service': { integrationService: { toolsContext: async () => '' } }, '@/lib/ai-team/knowledge-learning': { knowledgeLearning: { context: async () => '' } },
  '@/lib/copilot/step': { runStep: async () => { plannerCalls++; assert(decisions.length, 'the AI must not be called'); return { decision: decisions.shift(), model: 'fixture', serverToolResults: [] }; } },
};
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...args: any[]) { return id in stubs ? stubs[id] : original.call(this, id, ...args); };
const { teamTurn, resolveAsk, drainTeamQueue } = require('../lib/ai-team/engine');
const { pendingApprovals, agentStatuses, weeklyPlan, results } = require('../lib/ai-team/server');
const { AI_AGENTS, STATUS_LABEL, getAiAgent } = require('../lib/ai-team/agents');
const { chatTabActivity } = require('../lib/ai-team/chat-tabs');
const { getAgent, browserAgentsFor } = require('../lib/copilot/agents');
const { permittedAgent } = require('../lib/browser-vision/server');
const { suggestionsFor, skillSuggestions } = require('../lib/ai-team/skill-suggestions');
loader._load = original;

const chat = (id: string, agentId: string) => conversations.push({ id, agentId, userId: 'u1', messages: [], createdAt: new Date(), updatedAt: new Date() });
const saved = (id: string, conversationId: string, role: string, content: string, meta: any = {}) => messages.push({ id, conversationId, role, content, meta, createdAt: new Date(Date.now() + ++serial) });

async function main() {
  assert.deepEqual(AI_AGENTS.filter((a: any) => a.available).map((a: any) => a.id), ['sage', 'webster', 'maildred']);
  assert.equal(STATUS_LABEL.unavailable, 'Coming soon');
  assert.match(getAiAgent('revi').comingSoon, /reviews/); assert.match(getAiAgent('desi').comingSoon, /front-desk/i);
  const suggest = suggestionsFor || skillSuggestions; if (suggest) assert.deepEqual(suggest(getAiAgent('revi')), []);

  // What a member may already have: an open question, a pending page task and a waiting message in Revi's chat.
  chat('revi-chat', 'team-revi'); chat('mail-chat', 'team-maildred');
  saved('r1', 'revi-chat', 'user', 'Please reply to my review'); saved('r2', 'revi-chat', 'assistant', 'Shall I?', { kind: 'ask' });
  saved('r3', 'revi-chat', 'assistant', 'I will open Reviews.', { kind: 'page_task', status: 'pending', task: 'Open reviews', path: '/reviews', autoRun: true }); saved('r4', 'revi-chat', 'user', 'And one more', { kind: 'queued' });
  saved('k1', 'mail-chat', 'assistant', 'Shall I draft it?', { kind: 'ask' });
  const before = JSON.stringify(messages.filter(m => m.conversationId === 'revi-chat'));

  const waiting = await pendingApprovals('u1');
  assert.deepEqual(waiting.map((a: any) => a.agentId), ['maildred'], 'Revi waits for nobody; Maildred still does');
  const statuses = await agentStatuses('u1'); assert.equal(statuses.revi, 'unavailable'); assert.equal(statuses.maildred, 'needs_approval');
  assert.equal(chatTabActivity(getAiAgent('revi'), 'unavailable', [], [], false).label, 'Coming soon');
  assert.deepEqual((await weeklyPlan('u1')).items.map((i: any) => [i.title, i.agentId]), [['Reply to new reviews', 'sage'], ['Fix my homepage', 'webster'], ['Plan the week', 'sage']]);
  const card = (await results('u1')).find((c: any) => c.title === 'Reviews'); assert.equal(card.agentId, 'sage'); assert.equal(card.value, '4', 'the member keeps their own numbers');

  assert.equal(await resolveAsk('u1', 'r2'), null, 'an old "Go ahead" does nothing'); await drainTeamQueue('u1', 'revi-chat', 'team-revi');
  assert.equal(JSON.stringify(messages.filter(m => m.conversationId === 'revi-chat')), before, 'saved messages are unchanged'); assert.deepEqual(writes, []);
  assert.equal((await resolveAsk('u1', 'k1')).agentId, 'team-maildred');

  for (const agentId of ['revi', 'team-revi']) { const reply = await teamTurn({ userId: 'u1', agentId, conversationId: 'revi-chat', message: 'Reply to my reviews. Go ahead.' }); assert.equal(reply.kind, 'say'); assert.match(reply.text, /Revi isn't available yet\. Help with reviews is coming soon\./); assert.doesNotMatch(reply.text, /front-desk/i); }
  assert.match((await teamTurn({ userId: 'u1', agentId: 'desi', message: 'Book it' })).text, /Front-desk help is coming soon/);
  assert.equal(plannerCalls, 0);

  for (const to of ['Revi', 'revi', 'team-revi']) { decisions = [{ type: 'delegate', to, text: 'Passing this to Revi.' }]; const chats = conversations.filter(c => c.agentId === 'team-revi').length; const reply = await teamTurn({ userId: 'u1', agentId: 'sage', message: 'Reply to my reviews' }); assert.equal(reply.agentId, 'sage'); assert.equal(reply.text, 'Revi is coming soon. No task was handed off.'); assert.equal(conversations.filter(c => c.agentId === 'team-revi').length, chats); }

  for (const id of ['team-revi', 'team-desi']) { const agent = getAgent(id, 'user', false); assert.deepEqual(agent.tools, []); assert.deepEqual(agent.approvalTools, []); assert.match(agent.instructions, /cannot do any work yet/); assert.throws(() => permittedAgent({ userId: 'u1', role: 'user', internal: false }, id), 'no browser, inside or outside the app'); }
  const browser = browserAgentsFor('user', false).map((a: any) => a.id); assert(!browser.includes('team-revi') && !browser.includes('team-desi') && !browser.includes('team-ava'));
  for (const id of ['team-sage', 'team-webster', 'team-maildred']) { assert(browser.includes(id)); const agent = getAgent(id, 'user', false); assert(agent.tools.includes('page_task')); assert.match(agent.instructions, /"to":"Webster\|Sprout\|Maildred"/); assert.match(agent.instructions, /never delegate to them/); }

  // Every button on an old request in the saved chat is behind the same check.
  const ui = readFileSync(join(__dirname, '../components/ai-team/agent-chat.tsx'), 'utf8');
  for (const guard of ["m.taskStatus === 'pending' && agent.available &&", "m.kind === 'ask' && !m.resolved && agent.available &&", "(agent.available || m.pendingAction.status !== 'pending') &&", 'if (!agent.available || !m.task', 'if (!agent.available || !m.messageId || busy)', 'if (!agent.available || !m.messageId || !m.pendingAction']) assert(ui.includes(guard), guard);
  assert.equal(ui.split('<SavedForLater name={agent.name} />').length, 4); assert(!/Front-desk help is coming soon/.test(ui));
  console.log('PASS: Revi and Desi read "Coming soon", take no work by chat, hand-over, saved question, queue, page task, browser or extension, and saved chats are unchanged.');
}
main().catch(e => { console.error(e); process.exitCode = 1; });
