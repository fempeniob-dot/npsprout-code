import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { memoryDatabase, sampleSite } from './fixtures/website-memory';
import { again, cancelled, endingOf, needsLook, nextUp, STALE_MS, stateNow, type Job, type JobView } from '../lib/ai-team/jobs';
import { BUILDER, JOBS } from '../lib/ai-team/builder-words';
import { CompletionError } from '../lib/copilot/completion-response';

// The real team engine and the real saved jobs. Only the database, the model and the page tools are stand-ins.
const tables: Record<string, any[]> = {
  user: [{ id: 'me', role: 'user', firstName: 'Sam', name: 'Sam' }], copilotConversation: [], copilotMessage: [], copilotActionLog: [],
  websiteSettings: [{ id: 'w', userId: 'me', slug: 'willow' }], visualWebsite: [{ id: 'w', userId: 'me', draft: sampleSite(), revision: 1 }],
};
const db = memoryDatabase(tables);
type Step = { goal: string; onStep: (label: string) => void; onChange: (change: any) => Promise<void>; onWrite: () => void; stopped: () => Promise<boolean>; focus?: any };
const steps: { step: Step; finish: (result?: any) => void; fail: (error: Error) => void }[] = [];
const said = (text: string, serverToolResults: any[] = []) => ({ decision: { type: 'say', text }, model: 'made-up', serverToolResults });
let breakOn = '';
const stubs: any = {
  '@/lib/db': { prisma: db }, 'next/server': { after: () => {}, NextResponse: Response, NextRequest: Request },
  '@/lib/copilot/step': { runStep: (args: any) => new Promise((finish, fail) => steps.push({ step: { ...args, goal: args.req.goal }, finish: result => finish(result || said('Done.')), fail })) },
  './execution-ledger': { saveTeamMessage: (args: any, tx?: any) => (tx || db).copilotMessage.create(args), appendExecutionEvent: async (event: any) => { if (event.tool === breakOn) throw new Error('the log is away'); return {}; }, appendExecutionEvents: async () => [] },
  './knowledge-service': { knowledgeContext: async () => '' }, './knowledge-learning': { knowledgeLearning: { context: async () => '' } }, './integration-service': { integrationService: { toolsContext: async () => '' } },
  '@/lib/browser-vision/server': { VisionError: class extends Error {} }, '@/lib/browser-vision/remote-launch': { launchRemoteSession: async () => { throw new Error('unexpected'); } }, '@/lib/browser-vision/remote-execution': { runRemote: async () => {} },
};
const loader = Module as any, original = loader._load;
loader._load = function (id: string, ...rest: any[]) { return id in stubs ? stubs[id] : original.call(this, id, ...rest); };
const { teamTurn, cancelJob, retryJob, seenJob, requestStop, resumeJobs, resolveAsk } = require('../lib/ai-team/engine');
const { jobViews, busyAgents } = require('../lib/ai-team/job-store');
// The real runStep too, for how a turn ends. Here the model and the tools are lists of answers.
let answers: string[] = [], toolResult = (_tool: string): any => ({ ok: true });
const stepStubs: any = {
  './models': { resolveModel: async () => ({ id: 'made-up' }), chatCompletion: async () => (answers.length > 1 ? answers.shift() : answers[0]) },
  './tools': { isServerTool: (tool: string) => tool.startsWith('np_'), runServerTool: async (_user: string, tool: string) => toolResult(tool), APPROVAL_SERVER_TOOLS: new Set(['np_publish_website']) },
  '@/lib/ai-team/file-tools': { FILE_TOOL_DOCS: {} }, '@/lib/browser-vision/remote-tools': { remoteBrowserSkill: { id: 'remote', instructions: '' } },
};
loader._load = function (id: string, ...rest: any[]) { return id in stepStubs ? stepStubs[id] : original.call(this, id, ...rest); };
const { runStep } = require('../lib/copilot/step');
// The saved chat as the screen loads it.
let reader = 'me';
stubs['@/auth'] = { auth: async () => ({ user: { id: reader } }) };
const conversations = db.copilotConversation;
db.copilotConversation = { ...conversations, findFirst: async (args: any) => { const row = await conversations.findFirst(args); return row && args.select?.messages ? { ...row, messages: tables.copilotMessage.filter(item => item.conversationId === row.id).reverse() } : row; } };
loader._load = function (id: string, ...rest: any[]) { return id in stubs ? stubs[id] : original.call(this, id, ...rest); };
const chatRoute = require('../app/api/ai-team/conversation/route');
loader._load = original;
const chatOf = async (agent: string, userId = 'me'): Promise<any[]> => { reader = userId; return (await (await chatRoute.GET(new Request(`http://localhost/api/ai-team/conversation?agent=${agent}`))).json()).messages; };
loader._load = original;

const until = async (ready: () => unknown, what: string) => { for (let i = 0; i < 300; i += 1) { if (await ready()) return; await new Promise(done => setTimeout(done, 5)); } throw new Error(`Waited too long for: ${what}`); };
const send = (message: string, agentId = 'webster', extra = {}) => teamTurn({ userId: 'me', role: 'user', agentId, message, ...extra });
const views = (): Promise<JobView[]> => jobViews('me');
const saved = (words: string) => tables.copilotMessage.find(row => row.meta?.job?.words === words);
/** What np_change_website does: saves, and says so. */
const change = (title: string) => ({ id: title, kind: 'website', title, lines: [title], parts: [{ pages: ['Home'], part: 'Hours', kind: 'changed', notes: [] }], status: 'done', live: false, href: '/my-website', at: Date.now(), undo: { websiteId: 'w', draft: { before: 'a', after: 'b' } } });
const write = async (step: Step, title: string) => { tables.visualWebsite[0].revision += 1; const made = change(title); await step.onChange(made); return said(title, [{ tool: 'np_change_website', ok: true, change: made }]); };
const goneQuiet = (words: string) => { saved(words).meta.job.beat = Date.now() - STALE_MS - 1000; };
const jobOf = (agentId: string) => tables.copilotMessage.find(row => row.meta?.job && tables.copilotConversation.find(item => item.id === row.conversationId).agentId === agentId);
const cutShort = (text: string, serverToolResults: any[] = []) => ({ ...said(text, serverToolResults), incomplete: true });
const refusal = { tool: 'np_change_website', ok: false };
const reset = () => { steps.length = 0; tables.copilotMessage.length = 0; tables.copilotConversation.length = 0; };

async function main() {
  // ── The rules on their own ──
  const base: Job = { state: 'waiting', run: '', lane: 'website', beat: 0, words: 'x', steps: [], seen: false, setup: {} };
  const queue = (...jobs: Partial<Job>[]) => jobs.map((job, at) => ({ id: `j${at}`, at, job: { ...base, ...job } }));
  assert.deepEqual(nextUp(queue({ state: 'running', beat: 1000 }, {}), 2000), { cutOff: [], start: null });
  assert.deepEqual(nextUp(queue({ state: 'running', beat: 1000 }, {}, {}), 1001 + STALE_MS), { cutOff: ['j0'], start: 'j1' }, 'a cut-off first job never holds up the next');
  assert.equal(stateNow({ ...base, state: 'running', beat: 0 }, STALE_MS + 1), 'interrupted');
  assert.equal(cancelled({ ...base, state: 'running' }), null); assert.equal(again({ ...base, state: 'done' }, 0), null);

  // ── The page is closed while Webster works: nobody waits for this answer any more ──
  void send('Add Saturday');
  await until(() => steps.length === 1, 'the work to start');
  assert.equal(saved('Add Saturday').meta.job.state, 'running', 'the request is saved before the work');
  steps[0].step.onStep('Changing your website');
  await until(async () => (await views())[0]?.steps.length, 'the step to be saved');
  let list = await views();
  assert.deepEqual([list.length, list[0].state, list[0].words, list[0].steps], [1, 'running', 'Add Saturday', ['Changing your website']], 'coming back during the work shows it');
  assert.deepEqual([...await busyAgents('me')], ['team-webster']);

  // A second request waits and an agent with other work does not.
  const second = await send('Make the top friendlier');
  assert.equal(second.waiting, true); assert.equal(second.text, BUILDER.next); assert.equal(steps.length, 1, 'only one website edit at a time');
  const third = await send('Add a fees page');
  const other = send('Write a thank-you note', 'maildred');
  await until(() => steps.length === 2, 'Maildred to start'); steps[1].finish(); await other;
  list = (await views()).filter(job => job.agentId === 'webster');
  assert.deepEqual(list.map(job => [job.words, job.state, job.ahead]), [['Add Saturday', 'running', 0], ['Make the top friendlier', 'waiting', 1], ['Add a fees page', 'waiting', 2]]);

  assert.equal(await cancelJob('me', third.messageId), true);
  assert.equal(await cancelJob('someone-else', second.messageId), false, 'only your own request');
  assert.equal(await cancelJob('me', saved('Add Saturday').id), false, 'too late once it started');

  steps[0].finish(await write(steps[0].step, 'Added Saturday'));
  await until(() => steps.length === 3, 'the next one in line');
  assert.match(steps[2].step.goal, /Make the top friendlier/);
  list = await views();
  const done = list.find(job => job.words === 'Add Saturday')!;
  assert.equal(done.state, 'done'); assert.equal(done.reply!.change!.title, 'Added Saturday', 'coming back after it finished shows the result and its Undo');
  assert.equal(done.reply!.change!.canUndo, true); assert.equal(endingOf(done), 'finished');
  await seenJob('me', done.id);
  assert.ok(!(await views()).some(job => job.id === done.id), 'a seen result is not announced again');

  // Stop works from a page that was opened again.
  assert.equal(await steps[2].step.stopped(), false);
  assert.equal(await requestStop('me', 'webster'), true);
  assert.equal(await steps[2].step.stopped(), true);
  steps[2].finish(said('I stopped.'));
  await until(() => saved('Make the top friendlier').meta.job.state === 'stopped', 'the stop');
  assert.equal(await requestStop('me', 'webster'), false, 'nothing left to stop');
  await new Promise(done => setTimeout(done, 30));
  assert.equal(steps.length, 3, 'the canceled request never starts'); assert.equal(saved('Add a fees page').meta.job.state, 'cancelled');

  // ── The server goes away in the middle ──
  reset(); void send('Change my phone number');
  await until(() => steps.length === 1, 'the work'); await send('Add parking');
  goneQuiet('Change my phone number');
  list = await views();
  assert.equal(list[0].state, 'interrupted', 'never shown as still working'); assert.equal(endingOf(list[0]), 'unknown');
  assert.equal((await busyAgents('me')).size, 0);
  await Promise.all([resumeJobs('me'), resumeJobs('me'), resumeJobs('me')]);
  await until(() => steps.length === 2, 'the waiting request'); await new Promise(done => setTimeout(done, 30));
  assert.equal(steps.length, 2, 'three pages looking at once start it once'); assert.match(steps[1].step.goal, /Add parking/);
  steps[1].finish(await write(steps[1].step, 'Added parking')); await until(() => saved('Add parking').meta.job.state === 'done', 'parking');

  // Nobody knows if that request saved something, so it can't be tried again, and the old run can't come back to life.
  assert.equal(list[0].reply, undefined);
  assert.deepEqual(await Promise.all([retryJob('me', list[0].id), retryJob('me', list[0].id)]), [false, false]);
  assert.equal(steps.length, 2, 'the server refuses, not only the screen');
  assert.equal(tables.copilotMessage.filter(row => row.role === 'user' && /phone number/.test(row.content)).length, 1);
  assert.equal(await steps[0].step.stopped(), true, 'a run that was given up stops before its next step');
  steps[0].finish(said('Late news'));
  await new Promise(done => setTimeout(done, 30));
  assert.equal(saved('Change my phone number').meta.job.state, 'interrupted', 'late news changes nothing');

  // Cut off after something was saved: that change keeps its message and its Undo.
  reset(); void send('Do two things');
  await until(() => steps.length === 1, 'the work'); await write(steps[0].step, 'First thing'); goneQuiet('Do two things'); await resumeJobs('me');
  list = await views();
  assert.equal(list[0].state, 'interrupted'); assert.equal(list[0].reply!.change!.title, 'First thing'); assert.match(list[0].reply!.text, /cut off/);

  // ── "Nothing was changed." only when the website itself says so ──
  reset(); let reply = send('Break it'); await until(() => steps.length === 1, 'the work'); steps[0].fail(new Error('model went away'));
  let out = await reply; assert.equal(out.failed, true); assert.match(out.text, /nothing was changed/i); list = await views(); assert.equal(endingOf(list[0]), 'failed');
  assert.equal(await retryJob('me', list[0].id), true, 'a failed request can be tried again'); await until(() => steps.length === 2, 'the retry'); steps[1].finish(); await until(() => saved('Break it').meta.job.state === 'done', 'the end');
  reset(); reply = send('Break it late'); await until(() => steps.length === 1, 'the work'); tables.visualWebsite[0].revision += 1; steps[0].fail(new Error('gone'));
  out = await reply; assert.ok(!/nothing was changed/i.test(out.text)); assert.equal(endingOf((await views())[0]), 'unknown');
  reset(); reply = send('Fails its check'); await until(() => steps.length === 1, 'the work'); steps[0].finish(said('It did not pass.', [{ tool: 'np_change_website', ok: false, failedCheck: true }])); await reply;
  assert.deepEqual([(await views())[0].state, (await views())[0].check], ['failed', true]);

  // ── After a restart, looking, "seen" and a second try each find the work closed properly first ──
  for (const first of ['look', 'seen', 'again']) {
    reset(); void send('Two parts'); await until(() => steps.length === 1, 'the work');
    await write(steps[0].step, 'Part one'); await write(steps[0].step, 'Part two'); goneQuiet('Two parts');
    const id = saved('Two parts').id;
    if (first === 'look') { list = await views(); assert.deepEqual([list[0].state, endingOf(list[0])], ['interrupted', 'unknown']); assert.deepEqual(list[0].reply!.changes!.map(item => [item.title, item.canUndo]), [['Part one', true], ['Part two', true]], 'nobody pressed anything'); }
    else if (first === 'seen') assert.equal(await seenJob('me', id), true);
    else assert.equal(await retryJob('me', id), false, 'something was saved, so the server refuses');
    const told = tables.copilotMessage.filter(row => row.role === 'assistant');
    assert.equal(told.length, 1, first); assert.deepEqual(told[0].meta.changes.map((item: any) => [item.title, !!item.undo]), [['Part one', true], ['Part two', true]]);
    assert.ok(told[0].content.includes(JOBS.cutOff) && told[0].content.includes('“Two parts”'), 'what is missing and what was asked');
    assert.deepEqual([saved('Two parts').meta.job.state, saved('Two parts').meta.job.replyId], ['partly', told[0].id]);
    assert.equal(await retryJob('me', id), false); assert.equal(await retryJob('someone-else', id), false); assert.equal(steps.length, 1);
  }
  reset(); void send('No record'); await until(() => steps.length === 1, 'the work'); goneQuiet('No record');
  assert.equal(await seenJob('me', saved('No record').id), true); assert.equal(saved('No record').meta.job.state, 'interrupted'); assert.equal(await retryJob('me', saved('No record').id), false);
  // Jobs saved before these rules: still readable, and only a certain failure of its own can be tried again.
  assert.equal(again({ ...base, state: 'interrupted', replyId: 'r' }, 0), null); assert.equal(again({ ...base, state: 'partly', replyId: 'r' }, 0), null);
  assert.equal(again({ ...base, state: 'failed' }, 0), null, 'this one was handed to another agent'); assert.equal(again({ ...base, state: 'failed', replyId: 'r' }, 0)!.state, 'waiting');

  // Certain that nothing was saved: pressed twice, it still starts once.
  reset(); reply = send('Nothing saved'); await until(() => steps.length === 1, 'the work'); steps[0].fail(new Error('gone')); await reply;
  assert.deepEqual((await Promise.all([retryJob('me', saved('Nothing saved').id), retryJob('me', saved('Nothing saved').id)])).sort(), [false, true]);
  await until(() => steps.length === 2, 'the second try'); assert.equal(await steps[0].step.stopped(), true, 'a replaced run stops'); assert.equal(await steps[1].step.stopped(), false);
  assert.equal(tables.copilotMessage.filter(row => row.role === 'user').length, 1); steps[1].finish(); await until(() => saved('Nothing saved').meta.job.state === 'done', 'the end');
  // The website is unchanged, but this went beyond the website, so nobody can be certain.
  reset(); reply = send('Also my phone'); await until(() => steps.length === 1, 'the work'); steps[0].step.onStep('Updating your practice details'); steps[0].step.onWrite(); steps[0].fail(new Error('gone'));
  assert.ok((await reply).text.includes(JOBS.website.unknown.text)); assert.equal(saved('Also my phone').meta.job.state, 'interrupted'); assert.equal(await retryJob('me', saved('Also my phone').id), false);

  // ── One request handed from Sprout to Webster never runs twice ──
  const handOver = { decision: { type: 'delegate', to: 'webster', text: '' }, model: 'made-up', serverToolResults: [] };
  const handed = async () => { reset(); const answer = send('Add a map', 'sage'); await until(() => steps.length === 1, 'Sprout'); steps[0].finish(handOver); await until(() => steps.length === 2, 'Webster'); return answer; };
  const both = async (work: () => Promise<void>) => { const answer = handed(); await until(() => steps.length === 2, 'the handover'); await work(); return answer; };
  await both(async () => { assert.equal(await steps[1].step.stopped(), false, "Sprout's job is still open"); steps[1].fail(new Error('gone')); });
  await until(() => jobOf('team-sage').meta.job.state !== 'running', "Sprout's end");
  assert.deepEqual([jobOf('team-sage').meta.job.state, jobOf('team-webster').meta.job.state], ['done', 'failed'], 'the ending is reported once, by Webster');
  assert.deepEqual(await Promise.all([retryJob('me', jobOf('team-sage').id), retryJob('me', jobOf('team-webster').id), retryJob('me', jobOf('team-webster').id)]).then(all => [all[0], all.slice(1).sort()]), [false, [false, true]]);
  await until(() => steps.length === 3, 'one second try'); steps[2].finish(); await until(() => jobOf('team-webster').meta.job.state === 'done', 'the end'); assert.equal(steps.length, 3);
  void handed().catch(() => {}); await until(() => steps.length === 2, 'the handover');
  for (const id of ['team-sage', 'team-webster']) jobOf(id).meta.job.beat = Date.now() - STALE_MS - 1000;
  assert.deepEqual([await retryJob('me', jobOf('team-sage').id), await retryJob('me', jobOf('team-webster').id)], [false, false], 'a restart cut both off');
  assert.equal(tables.copilotMessage.filter(row => row.role === 'user').length, 2); assert.equal(steps.length, 2);
  breakOn = 'delegate';
  const broken = await both(async () => { steps[1].finish(await write(steps[1].step, 'Added a map')); }); breakOn = '';
  assert.equal(broken.agentId, 'sage'); assert.equal(jobOf('team-webster').meta.job.state, 'done');
  assert.equal(jobOf('team-sage').meta.job.state, 'interrupted', 'trouble after the handover is never "nothing was changed"'); assert.equal(await retryJob('me', jobOf('team-sage').id), false);

  // ── The result of a handover also stays in Sprout's chat: the same saved change, with one Undo ──
  const made = await both(async () => { steps[1].finish(await write(steps[1].step, 'Added a map')); });
  let line = (await chatOf('sage')).at(-1);
  assert.match(line.content, /handed your request to Webster/);
  assert.deepEqual([line.changes?.length, line.changes?.[0].title, line.changes?.[0].href, line.changesFrom], [1, 'Added a map', '/my-website', made.messageId], 'the card is still there after the saved chat loads');
  assert.ok(!('changesFrom' in (await chatOf('webster')).at(-1)), "Webster's own message carries its own change");
  tables.copilotMessage.find(row => row.id === made.messageId).meta.changes[0].status = 'undone';
  assert.equal((await chatOf('sage')).at(-1).changes[0].status, 'undone', 'undone in one place is undone in both');
  // A pointer to a message of somebody else shows nothing.
  tables.copilotConversation.push({ id: 'theirs', userId: 'someone-else', agentId: 'team-webster', updatedAt: new Date() });
  tables.copilotMessage.push({ id: 'their-message', conversationId: 'theirs', role: 'assistant', content: 'x', createdAt: new Date(), meta: { changes: [change('Private')] } });
  tables.copilotMessage.find(row => row.id === line.id).meta.changesFrom = 'their-message';
  line = (await chatOf('sage')).at(-1); assert.deepEqual([line.changes, line.changesFrom], [undefined, undefined], 'only your own');
  // Nothing was changed: nothing to show.
  await both(async () => { steps[1].finish(); }); line = (await chatOf('sage')).at(-1); assert.deepEqual([line.changes, line.changesFrom], [undefined, undefined]);

  // ── Saved is saved: trouble while starting it is not an error for the member ──
  reset(); const transaction = db.$transaction;
  db.$transaction = async () => { db.$transaction = transaction; throw new Error('the database is busy'); };
  const later = await send('Add parking later'); assert.deepEqual([later.waiting, later.text], [true, BUILDER.next]);
  assert.equal(db.$transaction, transaction, 'it did fail once'); assert.equal(steps.length, 0); list = await views(); assert.equal(list[0].state, 'waiting'); assert.equal(needsLook(list), true, 'an open screen asks the server to start it');
  await resumeJobs('me'); await until(() => steps.length === 1, 'the later start'); assert.match(steps[0].step.goal, /Add parking later/); steps[0].finish(); await until(() => saved('Add parking later').meta.job.state === 'done', 'the end');

  // A question is answered once, also from two tabs at the same moment.
  reset(); reply = send('Change the top'); await until(() => steps.length === 1, 'the work'); steps[0].finish({ decision: { type: 'ask', text: 'Which picture?' }, model: 'made-up', serverToolResults: [] }); out = await reply;
  assert.equal(await resolveAsk('someone-else', out.messageId), null);
  const taps = await Promise.all([resolveAsk('me', out.messageId), resolveAsk('me', out.messageId)]);
  assert.equal(taps.filter(Boolean).length, 1); assert.equal(taps.find(Boolean).conversationId, out.conversationId); assert.equal(await resolveAsk('me', out.messageId), null);
  assert.equal(tables.copilotMessage.find(row => row.id === out.messageId).meta.resolved, true);

  // ── Unfinished work is never stored or announced as finished, whatever the agent says about it ──
  const act1 = (tool: string, params = {}) => JSON.stringify({ type: 'action', text: 'x', tool, params });
  const turn = (list: string[], result: (tool: string) => any = () => ({ ok: true })) => { answers = list; toolResult = result; return runStep({ userId: 'me', role: 'user', internal: false, req: { agentId: 'team-webster', goal: 'x' } }); };
  let end = await turn(['{oops']); assert.equal(end.incomplete, true, 'a reply that cannot be read'); assert.match(end.decision.text, /could not form/);
  end = await turn([act1('np_get_website')]); assert.equal(end.incomplete, true, 'out of attempts'); assert.match(end.decision.text, /ran out of attempts/);
  end = await turn([act1('np_change_website')], () => ({ ok: true, change: change('Added a map') })); assert.equal(end.incomplete, true, 'out of steps'); assert.match(end.decision.text, /ran out of steps/);
  end = await turn([act1('np_publish_website'), act1('np_get_website')], tool => (tool === 'np_publish_website' ? { ok: true, pendingAction: { id: 'p', title: 'Put it live', summary: 'Ready.' } } : { ok: true })); assert.equal(end.incomplete, true, 'out of steps with something waiting for an OK');
  end = await turn([JSON.stringify({ type: 'say', text: 'You are open on Monday.' })]); assert.ok(!('incomplete' in end), 'a normal ending');

  const ending = async (words: string, work: (step: Step) => any, agentId = 'webster') => { reset(); const answer = send(words, agentId); await until(() => steps.length === 1, words); steps[0].finish(await work(steps[0].step)); out = await answer; return (await views()).find(item => item.words === words)!; };
  let seen = await ending('Unreadable', () => cutShort('I could not form a valid response. Please try again.'));
  assert.deepEqual([seen.state, endingOf(seen), out.text], ['failed', 'failed', `${BUILDER.failed}. ${BUILDER.failedOther}`]);
  assert.equal(await retryJob('me', seen.id), true, 'nothing was saved'); await until(() => steps.length === 2, 'the retry'); steps[1].finish(); await until(() => saved('Unreadable').meta.job.state === 'done', 'the end');
  // An AI that does not answer is named, also in the card, and the request can be tried again.
  for (const silence of [new CompletionError('The AI service could not complete the request (HTTP 502).'), Object.assign(new Error('too slow'), { name: 'TimeoutError' })]) {
    reset(); reply = send('Make everything green'); await until(() => steps.length === 1, 'the work'); steps[0].fail(silence); out = await reply;
    seen = (await views()).find(item => item.words === 'Make everything green')!;
    assert.deepEqual([seen.state, seen.noAnswer, out.text], ['failed', true, `${BUILDER.failed}. ${BUILDER.failedAi}`]);
    assert.equal(await retryJob('me', seen.id), true); await until(() => steps.length === 2, 'the retry'); steps[1].finish(); await until(() => saved('Make everything green').meta.job.state === 'done', 'the end');
    assert.equal(saved('Make everything green').meta.job.noAnswer, undefined, 'an old reason is forgotten');
  }
  seen = await ending('Out of steps', async step => ({ ...(await write(step, 'Added a map')), incomplete: true }));
  assert.deepEqual([seen.state, endingOf(seen), saved('Out of steps').meta.job.state], ['interrupted', 'unknown', 'partly']); assert.deepEqual(seen.reply!.changes!.map(item => item.canUndo), [true]);
  assert.ok(out.text.includes(JOBS.cutOff) && out.text.includes('“Out of steps”')); assert.equal(await retryJob('me', seen.id), false);
  seen = await ending('Out of attempts', step => { step.onStep('Updating your practice details'); step.onWrite(); return cutShort('I ran out of attempts for this step. Please try again.'); });
  assert.deepEqual([seen.state, seen.reply!.changes], ['interrupted', undefined]); assert.ok(!/ran out/.test(out.text) && out.text.includes(JOBS.website.unknown.text)); assert.equal(await retryJob('me', seen.id), false);
  seen = await ending('Map and hours', async step => { const first = await write(step, 'Added a map'); return said('All done! Both are in.', [...first.serverToolResults, refusal]); });
  assert.deepEqual([seen.state, endingOf(seen)], ['interrupted', 'unknown']); assert.ok(!/All done/.test(out.text) && out.text.includes(JOBS.refused) && out.text.includes('“Map and hours”')); assert.equal(seen.reply!.changes!.length, 1); assert.equal(await retryJob('me', seen.id), false);
  seen = await ending('Second time right', async step => { const first = await write(step, 'Added a map'); return said('Added a map.', [refusal, ...first.serverToolResults]); });
  assert.deepEqual([seen.state, endingOf(seen), out.text], ['done', 'finished', 'Added a map.'], 'a refusal that was put right is not a failure');
  seen = await ending('Waiting for OK', () => cutShort('This one needs your OK.', [{ tool: 'np_publish_website', ok: true, pendingAction: { id: 'p', title: 'Put it live', summary: 'Ready.' } }]));
  assert.equal(seen.state, 'interrupted'); assert.equal(await retryJob('me', seen.id), false, 'a second try would make a second card'); assert.ok(out.pendingAction);
  seen = await ending('A thank-you note', () => cutShort('I could not form a valid response. Please try again.'), 'maildred'); assert.equal(seen.state, 'failed'); assert.match(out.text, /Nothing was changed/);
  seen = await ending('Another note', step => { step.onWrite(); return cutShort('I ran out of attempts for this step. Please try again.'); }, 'maildred'); assert.deepEqual([seen.state, await retryJob('me', seen.id)], ['interrupted', false]);

  // A circled part of a request that waited is found again after the change in front of it.
  reset(); void send('First'); await until(() => steps.length === 1, 'the first');
  const revision = tables.visualWebsite[0].revision;
  await send('Add Saturday here', 'webster', { focus: { websiteId: 'w', ref: 'home:2', revision } });
  assert.equal((await views()).at(-1)!.part, 'Hours');
  const pages = tables.visualWebsite[0].draft.project.pages, sections = pages[0].frames[0].component.components; sections.splice(1, 0, { tagName: 'section', vbSection: true, components: [{ type: 'text', tagName: 'h2', content: 'New' }] });
  steps[0].finish(await write(steps[0].step, 'Added a section')); await until(() => steps.length === 2, 'the circled request');
  assert.deepEqual([steps[1].step.focus.ref, steps[1].step.focus.revision, !!steps[1].step.focus.gone], ['home:3', revision + 1, false]);
  steps[1].finish(); await until(() => saved('Add Saturday here').meta.job.state === 'done', 'the end');

  // ── The notice and the waiting card say exactly the approved words ──
  const pushed: string[] = [], posts: any[] = []; let shown: any[] = [];
  const store = { useJobs: () => shown, isWatched: (id: string) => id === 'revi', act: async (action: string, id: string) => { posts.push([action, id]); return true; } };
  loader._load = function (id: string, ...rest: any[]) { return id === './use-jobs' ? store : id === './primitives' ? { AgentAvatar: () => null } : id === 'next/navigation' ? { useRouter: () => ({ push: (to: string) => pushed.push(to) }), usePathname: () => '/dashboard' } : original.call(this, id, ...rest); };
  const { default: FinishedNotice, noticeWords } = require('../components/ai-team/finished-notice'), { WaitingCard, CutOffCard } = require('../components/ai-team/waiting-card'); loader._load = original;
  const job = (extra: Partial<JobView>): JobView => ({ id: 'n', agentId: 'webster', at: 1, state: 'done', words: 'w', steps: [], ahead: 0, seen: false, reply: { id: 'r', kind: 'say', text: '', change: change('x') as any }, ...extra });
  assert.deepEqual(noticeWords(job({}), 'finished'), { title: 'Webster finished', text: 'Your website change is ready in your draft.', link: 'See it' });
  assert.deepEqual(noticeWords(job({}), 'unknown'), { title: 'Webster may not have finished', text: 'Check your draft to see if anything was saved.', link: 'Check my draft' });
  assert.deepEqual(noticeWords(job({ agentId: 'maildred', reply: undefined }), 'failed'), { title: 'Maildred could not finish', text: 'Nothing was changed.', link: 'See what happened' });
  assert.equal(endingOf(job({ reply: { id: 'r', kind: 'ask', text: '' } })), null, 'a question is not a finished job');
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; (globalThis as any).window = Object.assign(new EventTarget(), {});
  shown = [job({ id: 'one' }), job({ id: 'two', agentId: 'maildred', reply: undefined }), job({ id: 'three', agentId: 'revi' })];
  let tree: any; await act(async () => { tree = create(<FinishedNotice /> as any); });
  const texts = () => JSON.stringify(tree.toJSON());
  assert.ok(texts().includes('Webster finished') && !texts().includes('Maildred'), 'one at a time');
  assert.deepEqual(posts, [['seen', 'three']], 'no notice for what is already on screen'); assert.deepEqual(pushed, [], 'the member is never moved');
  const press = async (label: string) => { const button = tree.root.findAllByType('button').find((item: any) => [item.props.children].flat().includes(label)); assert.ok(button, label); await act(async () => { await button.props.onClick(); }); };
  await press('Close'); assert.ok(texts().includes('Maildred finished')); await press('Open it'); assert.deepEqual(pushed, ['/agents?agent=maildred']);
  let back = ''; await act(async () => { tree = create(<WaitingCard job={job({ id: 'q', state: 'waiting', ahead: 1, words: 'Add parking' })} onCanceled={(words: string) => { back = words; }} /> as any); });
  assert.ok(texts().includes(JOBS.waiting) && texts().includes('Webster makes one website change at a time. This one starts after the current change.'));
  await press('Cancel request'); assert.equal(back, 'Add parking'); assert.deepEqual(posts.at(-1), ['cancel', 'q']);
  // Cut-off work never offers to try again. What was saved is listed, each with its Undo.
  const labels = () => tree.root.findAllByType('button').map((item: any) => [item.props.children].flat().filter((part: any) => typeof part === 'string').join(''));
  const two = [change('Part one'), change('Part two')].map(({ undo, ...item }) => ({ ...item, canUndo: true }));
  await act(async () => { tree = create(<CutOffCard job={job({ state: 'interrupted', words: 'Two parts', reply: { id: 'r', kind: 'say', text: '', change: two[1] as any, changes: two as any } })} /> as any); });
  assert.ok(['Webster could not finish', JOBS.rest, 'You asked: “Two parts”', 'Part one', 'Part two'].every(text => texts().includes(text))); assert.deepEqual(labels(), ['Undo', 'Undo']);
  await act(async () => { tree = create(<CutOffCard job={{ id: 'q', agentId: 'webster' }} /> as any); });
  assert.ok(['Webster may not have finished', 'Check your draft to see if anything was saved.', 'Check my draft', '/my-website'].every(text => texts().includes(text))); assert.deepEqual(labels(), []);
  await act(async () => { tree = create(<CutOffCard job={{ id: 'q', agentId: 'maildred' }} /> as any); });
  assert.ok(texts().includes('Maildred may not have finished') && texts().includes(JOBS.check) && !texts().includes('draft')); assert.deepEqual(labels(), []);
  console.log('website jobs: ok'); process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
