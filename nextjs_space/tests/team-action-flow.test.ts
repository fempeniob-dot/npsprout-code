import assert from 'node:assert/strict';
import Module from 'node:module';
import { createServer } from 'node:http';
// Real team engine; only persistence, remote launch and (unless LIVE_TEAM_MODEL)
// the model boundary are isolated. Never imports or writes the member database.
const loader = Module as any, original = loader._load;
const messages: any[] = [], conversations: any[] = [], calls: any[] = [], ledger: any[] = [];
let serial = 0, decisions: any[] = [];
const remoteLaunches: any[] = [];
function matches(m: any, w: any): boolean {
  if (typeof w.id === 'string' && m.id !== w.id) return false;
  if (w.id?.not && m.id === w.id.not) return false;
  if (w.id?.in && !w.id.in.includes(m.id)) return false;
  if (w.OR && !w.OR.some((option: any) => matches(m, option))) return false;
  if (w.userId && m.userId !== w.userId) return false;
  if (typeof w.agentId === 'string' && m.agentId !== w.agentId) return false;
  if (w.agentId?.in && !w.agentId.in.includes(m.agentId)) return false;
  if (w.conversationId && m.conversationId !== w.conversationId) return false;
  if (w.conversation && !matches(conversations.find(c => c.id === m.conversationId) || {}, w.conversation)) return false;
  if (typeof w.role === 'string' && m.role !== w.role) return false;
  if (w.role?.in && !w.role.in.includes(m.role)) return false;
  if (w.meta?.path && w.meta.path.reduce((v: any, k: string) => v?.[k], m.meta) !== w.meta.equals) return false;
  if (w.createdAt?.lt && !(m.createdAt < w.createdAt.lt)) return false;
  return true;
}
function rows(items: any[], args: any) {
  let result = items.filter(m => matches(m, args.where || {}));
  result.sort((a, b) => a.createdAt - b.createdAt);
  if (args.orderBy?.createdAt === 'desc' || args.orderBy?.updatedAt === 'desc') result.reverse();
  return args.take ? result.slice(0, args.take) : result;
}
const db: any = {
  $transaction: async (work: any) => work(db),
  $queryRaw: async (parts: TemplateStringsArray, ...values: any[]) => {
    if (parts.join('').includes('pg_advisory')) return [{ locked: 1 }];
    const [runId, agentId, userId] = values;
    const own = ledger.filter(row => row.userId === userId);
    return [{ runSequence: 1 + Math.max(0, ...own.filter(row => row.params.ledger.runId === runId).map(row => row.params.ledger.runSequence)), agentSequence: 1 + Math.max(0, ...own.filter(row => row.agentId === agentId).map(row => row.params.ledger.agentSequence)) }];
  },
  agentKnowledgeChunk: { findMany: async ({where}:any) => where.userId==='qa-user' && where.agentId==='webster' && where.source.status==='approved' ? [{id:'knowledge-fixture',sourceId:'source-fixture',location:'guide.md · lines 1–2',text:'Website draft reference: preserve existing booking links.',terms:['website','draft'],source:{title:'Website reference',revision:2}}] : [] },
  user: { findUnique: async () => ({ id: 'qa-user', role: 'user', firstName: 'Test' }) },
  practiceProfile: { findUnique: async () => ({ practiceName: 'Example Practice', bio: 'Adult mental health care.', specialties: ['Anxiety'], states: ['CA'] }) },
  visualWebsite: { findFirst: async () => null },
  websiteSettings: { findUnique: async () => ({ id: 'qa-site', slug: 'qa', heroTitle: 'Welcome', aboutContent: 'Adult mental health care.', published: false }) },
  listingStatus: { findMany: async () => [] }, referralContact: { findMany: async () => [] },
  copilotConversation: {
    create: async ({ data }: any) => { const c = { id: 'qa-c' + (++serial), createdAt: new Date(), ...data }; conversations.push(c); return c; },
    findFirst: async (a: any) => rows(conversations, a)[0] || null,
    findUniqueOrThrow: async (a: any) => { const c = rows(conversations, a)[0]; assert(c); return c; },
    update: async () => ({}),
  },
  copilotMessage: {
    create: async ({ data }: any) => { const m = { id: 'qa-m' + (++serial), createdAt: new Date(Date.now() + serial), ...data }; messages.push(m); return m; },
    findMany: async (a: any) => rows(messages, a),
    count: async (a: any) => rows(messages, a).length,
    findUnique: async (a: any) => { const m = rows(messages, a)[0]; return m ? { ...m, conversation: conversations.find(c => c.id === m.conversationId) } : null; },
    findFirst: async (a: any) => { const m = rows(messages, a)[0]; return m ? { ...m, conversation: conversations.find(c => c.id === m.conversationId) } : null; },
    update: async ({ where, data }: any) => Object.assign(messages.find(m => matches(m, where)), data),
    updateMany: async ({ where, data }: any) => { const found = rows(messages, { where }); found.forEach(m => Object.assign(m, data)); return { count: found.length }; },
  },
  copilotActionLog: { findUnique: async ({where}: any) => ledger.find(row => row.id === where.id) || null, create: async ({data}: any) => { ledger.push(data); return data; }, createMany: async () => ({ count: 1 }) },
};
const stubs: any = {
  '@/lib/db': { prisma: db },
  '@/lib/browser-vision/server': { VisionError: class extends Error {} },
  '@/lib/browser-vision/remote-launch': { launchRemoteSession: async (args:any) => { remoteLaunches.push(args); return {executionId:'qa-remote',session:{},origin:new URL(args.url).origin}; } },
  '@/lib/browser-vision/remote-execution': { runRemote: async () => {} },
  '@/lib/ai-team/integration-service': { integrationService: { toolsContext: async () => '' } },
  '@/lib/ai-team/knowledge-learning': { knowledgeLearning: { context: async () => '' } },
  'next/server': { after: () => {} },
};
if (!process.env.LIVE_TEAM_MODEL) stubs['@/lib/copilot/step'] = { runStep: async (a: any) => { calls.push(a); assert(decisions.length, 'Unexpected planner call'); return { decision: decisions.shift(), model: 'fixture', serverToolResults: [] }; } };
loader._load = function (id: string, ...args: any[]) { return id in stubs ? stubs[id] : original.call(this, id, ...args); };
const { teamTurn, recordPageTaskResult } = require('../lib/ai-team/engine');
loader._load = original;
const page = { url: 'http://localhost:3000/website-builder', title: 'My Website' };
const task = { type: 'action', tool: 'page_task', params: { path: '/practice-info', task: 'Open the practice information, change the approved line, save and verify it.' }, text: 'I will change it on your screen.' };
async function main() {
  if (process.env.LIVE_TEAM_MODEL) {
    for (const agentId of ['webster', 'sage']) {
      let out = await teamTurn({ userId: 'qa-user', agentId, page, message: 'Use the visual site builder to change the Website name to Browser action check. Save only the draft, verify the saved name, do not publish.' });
      console.log(JSON.stringify({ agent: agentId, stage: 'request', kind: out.kind, respondingAgent: out.agentId, text: out.text }));
      assert.notEqual(out.kind, 'ask', 'Routine task incorrectly asked for another permission');
      console.log(JSON.stringify({ agent: agentId, stage: 'approved', kind: out.kind, respondingAgent: out.agentId, task: out.task, path: out.path }));
      assert.equal(out.kind, 'say');
    }
    console.log('PASS: real model + real engine, direct and delegated website task; memory-only persistence.'); return;
  }
  for (const agentId of ['sage','webster','maildred']) {
    decisions = [task];
    const direct = await teamTurn({userId:'qa-user',agentId,message:'Inspect my website name.',page});
    assert.equal(direct.kind,'page_task'); assert.equal(direct.autoRun,true);
    decisions = [{...task,params:{task:'Read the public page',url:'https://example.com'}}];
    const remote = await teamTurn({userId:'qa-user',agentId,message:'Read https://example.com',page});
    assert.equal(remote.kind,'browser'); assert.equal(remote.executionId,'qa-remote');
  }
  assert.equal(remoteLaunches.length,3);
  for (const params of [{ path: '/website-builder', task: 'Edit the title' }, { path: '/my-website', task: 'Edit the title' }]) {
    decisions = [{ ...task, params }];
    const refused = await teamTurn({ userId: 'qa-user', agentId: 'webster', message: 'Change my title.', page });
    assert.equal(refused.kind, 'say', 'the website is never changed by clicking on the screen');
  }
  messages.length=0; conversations.length=0; calls.length=0; ledger.length=0;
  console.log('PASS: all three active agents emit automatic in-app tasks and launch the external adapter without an approval turn.');
  decisions = [{ type: 'delegate', to: 'Webster', text: 'Passing your website task to Webster.' }, task];
  const out = await teamTurn({ userId: 'qa-user', agentId: 'sage', message: 'Use the visual site builder and save the draft. Go ahead.', page });
  assert.equal(calls[0].referenceContext,'');
  assert.match(calls[1].referenceContext,/Website reference[\s\S]*guide.md/);
  assert.equal(out.kind, 'page_task', 'Delegation discarded the executable page task');
  assert.equal(out.autoRun,true); assert(Number(out.autoRunUntil) > Date.now());
  assert.equal(messages.find(m=>m.id===out.messageId)?.meta.autoRun,true);
  assert.equal(out.agentId, 'webster');
  assert.equal(conversations.find(c => c.id === out.conversationId)?.agentId, 'team-webster');
  assert.equal(messages.find(m => m.id === out.messageId)?.meta.kind, 'page_task');
  const source = messages.find(m => m.role === 'user' && conversations.find(c => c.id === m.conversationId)?.agentId === 'team-sage');
  const delegated = messages.find(m => m.id === out.messageId);
  assert.equal(delegated.meta.runId, source.meta.runId);
  assert.notEqual(delegated.meta.taskId, source.meta.taskId);
  assert.equal(delegated.meta.parentTaskId, source.meta.taskId);
  assert(ledger.every(row => row.params.ledger.runId === source.meta.runId));
  const sequence = ledger.map(row => row.params.ledger.runSequence);
  assert.deepEqual(sequence, sequence.map((_: number, i: number) => i + 1));
  console.log('PASS: actual Sprout→Webster engine handoff keeps one ledger run, separate child task, ordered events and executable target task.');
  // A pending card is waiting for the member, not a running task.
  decisions = [{ type: 'ask', text: 'Which section should I update?' }];
  const followup = await teamTurn({ userId: 'qa-user', agentId: 'webster', conversationId: out.conversationId, message: 'Actually change the About section instead.', page });
  assert.equal(followup.kind, 'ask', 'A task never started must not block follow-ups as busy');
  assert.notEqual(messages.find(m => m.id === followup.messageId).meta.runId, source.meta.runId, 'A new request must not merge into an earlier run');
  const pending = messages.find(m => m.id === out.messageId); pending.meta.status = 'running';
  const queued = await teamTurn({ userId: 'qa-user', agentId: 'webster', conversationId: out.conversationId, message: 'Then update the headline.', page });
  assert.match(queued.text, /queue/); assert.equal(decisions.length, 0);
  console.log('PASS: pending approval does not deadlock; actually running tasks queue follow-ups.');
  const queuedRun = messages.find(m => m.id === queued.messageId).meta.runId;
  decisions = [{ type: 'say', text: 'Queued task handled.' }];
  const result = await recordPageTaskResult({ userId: 'qa-user', messageId: out.messageId, success: false, status: 'stopped', summary: 'Stopped at your request.', steps: [] });
  for (let i = 0; i < 100 && !messages.some(m => m.content === 'Queued task handled.'); i++) await new Promise(done => setTimeout(done, 10));
  const resultMessage = messages.find(m => m.id === result.messageId);
  assert.equal(resultMessage.meta.runId, source.meta.runId);
  assert.equal(messages.find(m => m.content === 'Queued task handled.').meta.runId, queuedRun);
  assert.equal(ledger.find(row => row.tool === 'page_task' && row.params.ledger.taskId === delegated.meta.taskId).outcome, 'stopped');
  console.log('PASS: delayed results retain original run; queued work resumes its own run; stopped outcome is not failed/success.');
  // Delegation loops are bounded and cannot silently drop an action.
  messages.length = 0; conversations.length = 0;
  decisions = [{ type: 'delegate', to: 'Webster', text: 'Website.' }, { type: 'delegate', to: 'Sage', text: 'Strategy.' }];
  const loop = await teamTurn({ userId: 'qa-user', agentId: 'sage', message: 'Improve my website.', page });
  assert.equal(loop.kind, 'say'); assert.match(loop.text, /route|hand|teammate/i);
  assert.equal(decisions.length, 0); console.log('PASS: delegation cycle stops without claiming execution.');
}
if (process.env.TEAM_TEST_SERVER === '1') {
  assert(process.env.LIVE_TEAM_MODEL, 'The browser acceptance test must use the real model.');
  createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost:3041');
      let result: any;
      if (req.method === 'GET' && url.pathname === '/conversation') {
        const agentId = 'team-' + url.searchParams.get('agent');
        const c = [...conversations].reverse().find(c => c.agentId === agentId);
        result = { conversationId: c?.id || null, messages: c ? messages.filter(m => m.conversationId === c.id && m.role !== 'system').map(m => ({ ...m, kind: m.meta?.kind, resolved: m.meta?.resolved, task: m.meta?.task, path: m.meta?.path, taskStatus: m.meta?.status })) : [] };
      } else if (req.method === 'POST' && ['/step', '/result'].includes(url.pathname)) {
        let raw = ''; for await (const chunk of req) raw += chunk;
        const body = JSON.parse(raw);
        result = url.pathname === '/step'
          ? await teamTurn({ userId: 'qa-user', role: 'user', ...body })
          : await recordPageTaskResult({ userId: 'qa-user', ...body });
      } else { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(result));
    } catch (e) { console.error(e); res.writeHead(500); res.end(JSON.stringify({ error: 'Isolated acceptance handler failed' })); }
  }).listen(3041, '127.0.0.1', () => console.log('Memory-only team engine ready on 3041. Real model; no member database.'));
} else main().catch(e => { console.error(e); process.exitCode = 1; });
