import assert from 'node:assert/strict';
import Module from 'node:module';
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import {
  canMarkDone,
  parseAgentsHref,
  pickReminder,
  readSnoozedIds,
  reminderAgent,
  safeReminderHref,
  todaySnoozeKey,
  writeSnoozedId,
  type MemberReminder,
} from '../lib/ai-team/reminder-ui';
import { getAgent } from '../lib/copilot/agents';

// Agents page reminder UI & API route tests. Made-up data only; no DB or network calls.
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const storageMap = new Map<string, string>();
const windowListeners = new Map<string, Set<EventListener>>();
const fakeLocalStorage = {
  getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
  setItem: (k: string, v: string) => { storageMap.set(k, v); },
  removeItem: (k: string) => { storageMap.delete(k); },
};
const fakeWindow = {
  localStorage: fakeLocalStorage,
  addEventListener: (type: string, fn: EventListener) => {
    if (!windowListeners.has(type)) windowListeners.set(type, new Set());
    windowListeners.get(type)!.add(fn);
  },
  removeEventListener: (type: string, fn: EventListener) => {
    windowListeners.get(type)?.delete(fn);
  },
  dispatchEvent: (event: Event) => {
    for (const fn of windowListeners.get(event.type) || []) fn(event);
    return true;
  },
};
Object.assign(globalThis, { window: fakeWindow, localStorage: fakeLocalStorage });

let sessionUserId: string | null = 'member-1';
let serverReminders: MemberReminder[] = [];
let throwRemindersError = false;

const loader = Module as any;
const originalLoad = loader._load;
function loadRoute() {
  const resolved = require.resolve('../app/api/ai-team/reminders/route');
  delete require.cache[resolved];
  loader._load = function (id: string, ...rest: any[]) {
    if (id === '@/auth') return { auth: async () => (sessionUserId ? { user: { id: sessionUserId } } : null) };
    if (id === '@/lib/ai-team/reminders') {
      return {
        memberReminders: async () => {
          if (throwRemindersError) throw new Error('Simulated reminders failure');
          return serverReminders;
        },
      };
    }
    return originalLoad.call(this, id, ...rest);
  };
  try {
    return require('../app/api/ai-team/reminders/route') as { GET: () => Promise<Response> };
  } finally {
    loader._load = originalLoad;
  }
}

const { GET } = loadRoute();

loader._load = function (id: string, ...rest: any[]) {
  if (id === 'next/image') return { __esModule: true, default: () => null };
  return originalLoad.call(this, id, ...rest);
};
const AgentReminderModule = require('../components/ai-team/agent-reminder');
const AgentReminder = AgentReminderModule.default;
const { AgentReminderCard } = AgentReminderModule;
loader._load = originalLoad;

const inner = (node: any): string =>
  node === null || node === undefined ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(inner).join('') : inner(node.children);

let tree: ReactTestRenderer;
const screen = () => inner(tree.toJSON());
const buttons = () => tree.root.findAll((n: ReactTestInstance) => n.type === 'button');
const press = async (label: string) => {
  const btn = buttons().find(b => inner(b) === label);
  assert.ok(btn, `Missing button "${label}" in: ${screen()}`);
  await act(async () => { await btn!.props.onClick(); });
};

const sampleReminders: MemberReminder[] = [
  {
    id: 'move-review',
    agentId: 'sage',
    text: 'Ask every recent patient the same way for a Google review — no rewards or cherry-picking.',
    action: { label: 'Ask Sprout to help', href: '/agents?agent=sage&ask=Help%20me%20ask%20for%20Google%20reviews' },
    done: false,
  },
  {
    id: 'move-referral',
    agentId: 'maildred',
    text: 'Follow up with two local clinics you contacted last week.',
    action: { label: 'Open referrals', href: '/referrals' },
    done: false,
  },
  {
    id: 'move-site',
    agentId: 'webster',
    text: 'Review your website headline and booking button.',
    action: { label: 'Open My Website', href: '/my-website' },
    done: false,
  },
];

const originalFetch = globalThis.fetch;

async function main() {
  // 1. Pure selection, agent fallback, href safety, and snooze storage helpers.
  assert.equal(reminderAgent('revi').id, 'sage', 'unavailable Revi falls back to Sprout');
  assert.equal(reminderAgent('desi').id, 'sage', 'unavailable Desi falls back to Sprout');
  assert.equal(reminderAgent('ava').id, 'sage', 'standby Ava falls back to Sprout');
  assert.equal(reminderAgent('maildred').id, 'maildred');

  assert.equal(pickReminder(sampleReminders, 'maildred', new Set())?.id, 'move-referral', 'prefers selected agent');
  assert.equal(pickReminder(sampleReminders, 'sage', new Set())?.id, 'move-review');
  assert.equal(pickReminder(sampleReminders, 'sage', new Set(['move-review']))?.id, 'move-referral', 'falls back to next open teammate reminder');
  assert.equal(pickReminder([{ ...sampleReminders[0], done: true }], 'sage', new Set()), null, 'ignores done reminders');

  assert.equal(safeReminderHref('/my-website'), '/my-website');
  assert.equal(safeReminderHref('/agents?agent=sage&ask=hi'), '/agents?agent=sage&ask=hi');
  assert.equal(safeReminderHref('https://evil.example/x'), null);
  assert.equal(safeReminderHref('//evil.example/x'), null);
  assert.equal(safeReminderHref('javascript:alert(1)'), null);

  assert.deepEqual(parseAgentsHref('/agents?agent=sage&ask=Draft%20a%20review%20request'), {
    agentId: 'sage',
    ask: 'Draft a review request',
  });
  assert.equal(parseAgentsHref('/my-website'), null);

  const key = todaySnoozeKey('member-1', new Date(2026, 11, 31));
  assert.equal(key, 'np:agent-reminders-later:member-1:2026-12-31');
  assert.deepEqual([...writeSnoozedId(fakeLocalStorage, key, 'move-1')], ['move-1']);
  assert.deepEqual([...readSnoozedIds(fakeLocalStorage, key)], ['move-1']);
  storageMap.clear();

  assert.equal(canMarkDone('step:practice-info'), false, 'setup steps finish automatically');
  assert.equal(canMarkDone('step:website-builder'), false, 'setup steps cannot be marked done manually');
  assert.equal(canMarkDone('move-review'), true, 'daily tasks can be marked done');

  // 2. API route GET /api/ai-team/reminders: auth, error handling, open-only & cap of 3.
  sessionUserId = null;
  assert.equal((await GET()).status, 401);
  sessionUserId = 'member-1';

  throwRemindersError = true;
  assert.equal((await GET()).status, 500);
  throwRemindersError = false;

  serverReminders = [
    ...sampleReminders,
    { id: 'move-4', agentId: 'revi', text: 'Fourth reminder should be capped', done: false },
    { id: 'move-done', agentId: 'sage', text: 'Already done', done: true },
  ];
  const res = await GET();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  const body = await res.json();
  assert.equal(body.reminders.length, 3);
  assert.deepEqual(body.reminders.map((r: MemberReminder) => r.id), ['move-review', 'move-referral', 'move-site']);

  // Verify unsafe href is stripped and unavailable agent is normalized to sage.
  serverReminders = [
    { id: 'move-revi', agentId: 'revi', text: 'Review habit', action: { label: 'Bad', href: 'https://evil.test' }, done: false },
  ];
  const normBody = await (await GET()).json();
  assert.equal(normBody.reminders[0].agentId, 'sage');
  assert.equal(normBody.reminders[0].action, undefined);

  // 3. Presentational AgentReminderCard renders one reminder with the right agent, action, Mark as done, and Not now.
  const clicks: string[] = [];
  await act(async () => {
    tree = create(
      React.createElement(AgentReminderCard, {
        reminder: sampleReminders[0],
        onAction: (href: string) => clicks.push(`action:${href}`),
        onDone: (r: MemberReminder) => clicks.push(`done:${r.id}`),
        onNotNow: (r: MemberReminder) => clicks.push(`later:${r.id}`),
      }) as any,
    );
  });
  assert.ok(screen().includes('Sprout'), 'shows Sprout name');
  assert.ok(screen().includes('Ask every recent patient the same way'));
  await press('Ask Sprout to help');
  await press('Mark as done');
  await press('Not now');
  assert.deepEqual(clicks, [
    'action:/agents?agent=sage&ask=Help%20me%20ask%20for%20Google%20reviews',
    'done:move-review',
    'later:move-review',
  ]);

  // 3b. Setup step reminders (`step:*`) must NOT offer a "Mark as done" button.
  const stepReminder: MemberReminder = {
    id: 'step:website-builder',
    agentId: 'webster',
    text: 'Build your practice website',
    action: { label: 'Build my website', href: '/my-website' },
    done: false,
  };
  await act(async () => {
    tree = create(
      React.createElement(AgentReminderCard, {
        reminder: stepReminder,
        onAction: (href: string) => clicks.push(`action:${href}`),
        onDone: (r: MemberReminder) => clicks.push(`done:${r.id}`),
        onNotNow: (r: MemberReminder) => clicks.push(`later:${r.id}`),
      }) as any,
    );
  });
  assert.ok(screen().includes('Webster'));
  assert.deepEqual(buttons().map(b => inner(b)), ['Build my website', 'Not now'], 'step reminder hides Mark as done');

  // 4. Connected AgentReminder: one at a time, agent switching, Not now snoozes, Mark as done verifies server response.
  const fetchCalls: { url: string; method: string; body?: any }[] = [];
  const completedIds = new Set<string>();
  let completeOk = false;
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method || 'GET';
    const parsedBody = init?.body ? JSON.parse(String(init.body)) : undefined;
    fetchCalls.push({ url, method, body: parsedBody });
    if (url === '/api/ai-team/reminders') {
      return new Response(
        JSON.stringify({ reminders: sampleReminders.filter(r => !completedIds.has(r.id)) }),
        { status: 200 },
      );
    }
    if (url === '/api/daily-moves/interact') {
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
    if (url === '/api/daily-moves/complete') {
      if (completeOk && typeof parsedBody?.moveId === 'string') {
        completedIds.add(parsedBody.moveId);
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'Could not save right now' }), { status: 500 });
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  const openedHrefs: string[] = [];
  await act(async () => {
    tree = create(
      React.createElement(AgentReminder, {
        userId: 'member-1',
        selectedAgent: 'sage',
        onOpenHref: (href: string) => openedHrefs.push(href),
      }) as any,
    );
  });
  // Shows only Sprout's reminder (1 at a time, not Maildred's or Webster's).
  assert.ok(screen().includes('Sprout'));
  assert.ok(screen().includes('Ask every recent patient'));
  assert.ok(!screen().includes('Follow up with two local clinics'));
  assert.equal(tree.root.findAll(n => n.type === 'aside').length, 1);

  // Clicking the action passes the /agents?agent=sage&ask=... link cleanly.
  await press('Ask Sprout to help');
  assert.deepEqual(openedHrefs, ['/agents?agent=sage&ask=Help%20me%20ask%20for%20Google%20reviews']);

  // Switching to Maildred immediately shows Maildred's reminder instead.
  await act(async () => {
    tree.update(
      React.createElement(AgentReminder, {
        userId: 'member-1',
        selectedAgent: 'maildred',
        onOpenHref: (href: string) => openedHrefs.push(href),
      }) as any,
    );
  });
  assert.ok(screen().includes('Maildred'));
  assert.ok(screen().includes('Follow up with two local clinics'));

  // "Mark as done" on server failure keeps the reminder visible and shows an error alert.
  completeOk = false;
  await press('Mark as done');
  assert.ok(screen().includes('Could not save right now'), 'shows server error');
  assert.ok(screen().includes('Follow up with two local clinics'), 'keeps reminder when server fails');

  // "Mark as done" on server success posts { moveId } and advances to the next open reminder.
  completeOk = true;
  await press('Mark as done');
  const completeCall = fetchCalls.filter(c => c.url === '/api/daily-moves/complete').at(-1);
  assert.deepEqual(completeCall?.body, { moveId: 'move-referral' });
  assert.ok(!screen().includes('Follow up with two local clinics'), 'completed reminder is removed');
  assert.ok(screen().includes('Ask every recent patient'), 'advances to next open reminder');

  // "Not now" snoozes the current reminder, persists locally, notifies daily-moves/interact, and advances to Webster's.
  await press('Not now');
  const interactCall = fetchCalls.filter(c => c.url === '/api/daily-moves/interact').at(-1);
  assert.deepEqual(interactCall?.body, { moveId: 'move-review', event: 'later' });
  assert.ok(screen().includes('Webster'));
  assert.ok(screen().includes('Review your website headline'));

  // Snoozing the last remaining reminder hides the card completely.
  await press('Not now');
  assert.equal(tree.toJSON(), null, 'renders nothing when no open reminders remain');

  // 5. Connected AgentReminder with a `step:` reminder never offers Mark as done and does not post to daily-moves APIs on Not now.
  storageMap.clear();
  const stepCalls: { url: string; method: string }[] = [];
  globalThis.fetch = (async (input: any, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method || 'GET';
    stepCalls.push({ url, method });
    if (url === '/api/ai-team/reminders') {
      return new Response(JSON.stringify({ reminders: [stepReminder] }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  await act(async () => {
    tree = create(
      React.createElement(AgentReminder, {
        userId: 'member-2',
        selectedAgent: 'webster',
        onOpenHref: (href: string) => openedHrefs.push(href),
      }) as any,
    );
  });
  assert.deepEqual(buttons().map(b => inner(b)), ['Build my website', 'Not now']);
  await press('Not now');
  assert.equal(tree.toJSON(), null);
  assert.equal(stepCalls.some(c => c.url.startsWith('/api/daily-moves/')), false, 'step reminder does not post to daily-moves endpoints');

  // 6. Sprout (sage) instructions include all five Google review rules.
  const sproutInstructions = getAgent('team-sage', 'user', false).instructions;
  assert.match(sproutInstructions, /every patient in the same way/i, 'ask every patient the same way');
  assert.match(sproutInstructions, /no reward, discount, or incentive/i, 'offer no rewards/incentives');
  assert.match(sproutInstructions, /never confirm or suggest that someone is a patient/i, 'never confirm or suggest someone is a patient');
  assert.match(sproutInstructions, /not to put a patient's name or details in this chat/i, 'no patient details in chat');
  assert.match(sproutInstructions, /never write a review reply for them \(they write it themselves\)/i, 'never write a review reply for the member');

  await act(async () => { tree.unmount(); });
  console.log('PASS: Agents page reminder UI (one at a time, right agent, action link, canMarkDone step guard, Not now, Mark as done with error handling, GET /api/ai-team/reminders, and Sprout review rules).');
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    globalThis.fetch = originalFetch;
  });
