import assert from 'node:assert/strict';
import Module, { createRequire } from 'node:module';
const testRequire = createRequire(__filename);

// Exercises the Ava action runner + /api/support/act handler against an
// in-memory database and a scripted planner. No real accounts, model calls or
// database writes. Run: yarn tsx tests/ava-actions.test.ts
process.env.INTERNAL_TOOLS_ALLOWLIST = 'kev@npsprout.com'; // test-only internal allowlist entry
const loader = Module as unknown as { _load: (id: string, ...args: unknown[]) => unknown };
const originalLoad = loader._load;

// ---- in-memory DB -----------------------------------------------------------
type Row = Record<string, any>;
const db = {
  users: { 'u-member': { id: 'u-member', email: 'np@example.com', name: 'Dr Member', role: 'user' }, 'u-admin': { id: 'u-admin', email: 'kev@npsprout.com', name: 'Kev', role: 'admin' }, 'u-fakeadmin': { id: 'u-fakeadmin', email: 'outsider@example.com', name: 'Mallory', role: 'admin' } } as Record<string, Row>,
  website: { 'u-member': { id: 'ws-1', userId: 'u-member', heroHeadline: 'Old headline', heroSubtitle: 'Old sub', published: true, faqItems: [{ q: 'a', a: 'b' }], testimonials: [{ quote: 'keep me' }] } } as Record<string, Row>,
  config: {} as Record<string, Row>,
  runs: [] as Row[],
  pending: [] as Row[],
  audit: [] as Row[],
};
let seq = 0;
const id = (p: string) => `${p}-${++seq}`;
const prisma = {
  user: { findUnique: async ({ where }: any) => db.users[where.id] || null },
  websiteSettings: {
    findUnique: async ({ where }: any) => db.website[where.userId] || null,
    update: async ({ where, data }: any) => { Object.assign(db.website[where.userId], data); return db.website[where.userId]; },
  },
  servicePage: { findMany: async () => [] },
  adminConfig: {
    findMany: async ({ where }: any) => Object.values(db.config).filter((r) => (!where.key || r.key === where.key) && (!where.category || r.category === where.category)),
    findUnique: async ({ where }: any) => db.config[where.key] || null,
    upsert: async ({ where, update, create }: any) => { db.config[where.key] = db.config[where.key] ? { ...db.config[where.key], ...update } : { id: id('cfg'), ...create }; return db.config[where.key]; },
    update: async ({ where, data }: any) => { Object.assign(db.config[where.key], data); return db.config[where.key]; },
    deleteMany: async ({ where }: any) => { delete db.config[where.key]; return { count: 1 }; },
  },
  avaRun: {
    create: async ({ data }: any) => { const r = { id: id('run'), createdAt: new Date(), ...data }; db.runs.push(r); return r; },
    findMany: async ({ where }: any) => db.runs.filter((r) => r.userId === where.userId).sort((a: Row, b: Row) => (b.createdAt as Date).getTime() - (a.createdAt as Date).getTime() || db.runs.indexOf(b) - db.runs.indexOf(a)),
    update: async ({ where, data }: any) => { const r = db.runs.find((x) => x.id === where.id) as Row; Object.assign(r, data); return r; },
  },
  avaPendingAction: {
    create: async ({ data }: any) => { const r = { id: id('pend'), consumedAt: null, createdAt: new Date(), ...data }; db.pending.push(r); return r; },
    findUnique: async ({ where }: any) => db.pending.find((p) => p.id === where.id) || null,
    findFirst: async () => null,
    updateMany: async ({ where, data }: any) => { const rows = db.pending.filter(p => (!where.id || p.id === where.id) && p.userId === where.userId && p.consumedAt === null && (!where.expiresAt || p.expiresAt > where.expiresAt.gt)); rows.forEach(p => Object.assign(p, data)); return { count: rows.length }; },
    update: async ({ where, data }: any) => { const p = db.pending.find((x) => x.id === where.id) as Row; Object.assign(p, data); return p; },
  },
  adminAuditLog: { create: async ({ data }: any) => { db.audit.push(data); return data; } },
};

// ---- scripted website agent (stands in for the model-backed Site Agent) ----
let agentScript: (body: any) => { status: number; json: Row } = () => ({ status: 200, json: { actions: [], summary: '' } });
let sessionUserId: string | null = 'u-member';

const stubs: Record<string, unknown> = {
  '@/auth': { auth: async () => (sessionUserId ? { user: { id: sessionUserId } } : null) },
  '@/lib/db': { prisma },
  '@/lib/website-agent-run': { runWebsiteAgent: async (body: any) => agentScript(body) },
  '@/lib/support/shared': { allowMessage: () => true, cleanBody: (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '') },
};
loader._load = function (reqId, ...args) { return reqId in stubs ? stubs[reqId] : originalLoad.call(this, reqId, ...args); };
const runner = testRequire('../lib/support/ava-actions/runner');
const route = testRequire('../app/api/support/act/route');
const registry = testRequire('../lib/support/ava-actions/registry');
loader._load = originalLoad;

// ---- scripted planner --------------------------------------------------------
let plannerSteps: Row[] = [];
let plannerReply = '';
let plannerCalls = 0;
const planner = async () => { plannerCalls++; return JSON.stringify({ reply: plannerReply, steps: plannerSteps }); };

async function actAs(userId: string, message: string) {
  const actor = await runner.resolveActor(userId);
  assert(actor, 'actor resolves');
  return runner.act(actor, message, [], '/dashboard', planner);
}

async function main() {
  // 1. Audience resolution: role + internal allowlist, never the request.
  assert.equal((await runner.resolveActor('u-member')).audience, 'member');
  assert.equal((await runner.resolveActor('u-admin')).audience, 'admin');
  assert.equal((await runner.resolveActor('u-fakeadmin')).audience, 'member', 'admin role without internal email is a member');
  assert.equal(await runner.resolveActor('nobody'), null);

  // 2. Members never see admin tools in the prompt list; admins do.
  assert(!registry.toolListForPrompt('member').includes('settings.update'));
  assert(registry.toolListForPrompt('admin').includes('settings.update'));

  // 3. "What can you do" needs no model call.
  let r = await actAs('u-member', 'What can you do?');
  assert.equal(plannerCalls, 0);
  assert.equal(r.cards[0].tool, 'capabilities.list');
  assert(r.cards[0].summary.includes('Website'));
  assert(!r.cards[0].summary.toLowerCase().includes('platform setting'), 'member list hides admin tools');

  // 4. website.edit writes only unlocked fields and records a before-state.
  agentScript = () => ({ status: 200, json: { actions: [{ kind: 'patch', patch: { heroHeadline: 'Calm care', testimonials: [], published: false, nonsenseField: 1 } }], summary: 'Updated your headline.' } });
  plannerSteps = [{ tool: 'website.edit', params: { instruction: 'Change my headline to "Calm care"' } }];
  r = await actAs('u-member', 'Change my headline to "Calm care"');
  assert.equal(r.handled, true);
  assert.equal(r.cards[0].status, 'done');
  assert.equal(r.cards[0].undoable, true);
  assert.equal(db.website['u-member'].heroHeadline, 'Calm care');
  assert.equal(db.website['u-member'].published, true, 'locked field untouched');
  assert.deepEqual(db.website['u-member'].testimonials, [{ quote: 'keep me' }], 'locked field untouched');
  assert(!('nonsenseField' in db.website['u-member']));
  assert.equal(db.runs.length, 2);
  assert.deepEqual(db.runs[1].steps[0].before, { heroHeadline: 'Old headline' });
  assert.equal(db.audit.length, 0, 'member actions do not write the admin audit log');

  // 5. Undo restores the before-state once.
  r = await actAs('u-member', 'undo');
  assert.equal(r.cards[0].status, 'done');
  assert.equal(db.website['u-member'].heroHeadline, 'Old headline');
  r = await actAs('u-member', 'undo');
  assert.equal(r.cards[0].status, 'skipped', 'nothing left to undo');

  // 6. Site Agent clarifying question becomes an ask card; nothing written.
  agentScript = () => ({ status: 200, json: { actions: [], ask: 'Which section?', options: ['Hero', 'About'] } });
  r = await actAs('u-member', 'Change the text');
  assert.equal(r.cards[0].kind, 'ask');
  assert.deepEqual(r.cards[0].options, ['Hero', 'About']);

  // 7. Allowance exhausted (429) surfaces as a failed card, no write.
  agentScript = () => ({ status: 429, json: { error: 'Limit reached' } });
  r = await actAs('u-member', 'Change my headline to X');
  assert.equal(r.cards[0].status, 'failed');
  assert.equal(r.cards[0].summary, 'Limit reached');

  // 8. Member cannot run admin tools even if the model proposes them.
  plannerSteps = [{ tool: 'settings.update', params: { key: 'market_scan_enabled', value: false } }];
  r = await actAs('u-member', 'Turn off the market scan');
  assert.equal(r.cards[0].status, 'failed');
  assert.match(r.cards[0].summary, /Admin Hub/);
  assert.equal(db.pending.length, 0, 'no pending action for a forbidden step');
  assert.equal(Object.keys(db.config).length, 0);
  plannerSteps = [{ tool: 'settings.read', params: {} }];
  r = await actAs('u-fakeadmin', 'Read settings');
  assert.equal(r.cards[0].status, 'failed', 'admin role without internal email is still blocked');

  // 9. Member navigation is limited to member paths; admins may open /admin.
  plannerSteps = [{ tool: 'app.navigate', params: { path: '/admin/lead-generation' } }];
  r = await actAs('u-member', 'Open lead generation');
  assert.equal(r.cards[0].status, 'failed');
  r = await actAs('u-admin', 'Open lead generation');
  assert.equal(r.cards[0].status, 'done');
  assert.equal(r.cards[0].navigate.path, '/admin/lead-generation');
  plannerSteps = [{ tool: 'app.navigate', params: { path: 'https://evil.example' } }];
  r = await actAs('u-member', 'Open evil');
  assert.equal(r.cards[0].status, 'failed', 'schema rejects non-app paths');

  // 10. Unknown tool + bad params are rejected without running anything.
  plannerSteps = [{ tool: 'users.delete', params: {} }, { tool: 'website.edit', params: {} }];
  r = await actAs('u-member', 'Delete everyone');
  assert.equal(r.cards[0].status, 'failed');
  assert.equal(r.cards[1].status, 'failed');

  // 11. Irreversible admin step → pending confirm; nothing written until confirmed; audit on confirm.
  plannerSteps = [{ tool: 'settings.update', params: { key: 'market_scan_radius_miles', value: 40 } }, { tool: 'app.navigate', params: { path: '/admin/settings' } }];
  r = await actAs('u-admin', 'Set the market scan radius to 40 miles then open settings');
  assert.equal(r.cards[0].kind, 'confirm');
  assert.equal(r.cards[0].tier, 'irreversible');
  assert.equal(r.cards[1].status, 'skipped', 'steps after a confirm wait');
  assert.equal(Object.keys(db.config).length, 0, 'not written before confirm');
  const pendingId = r.cards[0].pendingId;
  const admin = await runner.resolveActor('u-admin');
  const memberActor = await runner.resolveActor('u-member');
  let c = await runner.confirmPending(memberActor, pendingId, true);
  assert.equal(c.cards[0].status, 'failed', 'another user cannot confirm');
  assert.equal(Object.keys(db.config).length, 0);
  c = await runner.confirmPending(admin, pendingId, true);
  assert.equal(c.cards[0].status, 'done');
  assert.equal(db.config.market_scan_radius_miles.value, 40);
  assert.equal(db.audit.length, 1);
  assert.equal(db.audit[0].action, 'ava.settings.update');
  c = await runner.confirmPending(admin, pendingId, true);
  assert.equal(c.cards[0].status, 'skipped', 'a pending action is single-use');
  // undo the setting (admin undo writes an audit row too)
  r = await actAs('u-admin', 'undo');
  assert.equal(r.cards[0].status, 'done');
  assert(!db.config.market_scan_radius_miles, 'restored to absent');
  assert.equal(db.audit[1].action, 'ava.undo');

  // 12. Invalid setting value and non-allowlisted key are refused up front.
  plannerSteps = [{ tool: 'settings.update', params: { key: 'market_scan_radius_miles', value: 9999 } }];
  r = await actAs('u-admin', 'Set radius to 9999');
  assert.equal(r.cards[0].status, 'failed');
  assert.equal(db.pending.filter((p) => !p.consumedAt).length, 0);
  plannerSteps = [{ tool: 'settings.update', params: { key: 'stripe_secret', value: 'x' } }];
  r = await actAs('u-admin', 'Set stripe secret');
  assert.equal(r.cards[0].status, 'failed');

  // 13. Expired and cancelled pending actions never run.
  plannerSteps = [{ tool: 'settings.update', params: { key: 'reengagement_enabled', value: false } }];
  r = await actAs('u-admin', 'Turn off re-engagement');
  c = await runner.confirmPending(admin, r.cards[0].pendingId, false);
  assert.equal(c.cards[0].status, 'cancelled');
  assert(!db.config.reengagement_enabled);
  r = await actAs('u-admin', 'Turn off re-engagement');
  (db.pending.find((p) => p.id === r.cards[0].pendingId) as Row).expiresAt = new Date(Date.now() - 1000);
  c = await runner.confirmPending(admin, r.cards[0].pendingId, true);
  assert.equal(c.cards[0].status, 'cancelled');
  assert(!db.config.reengagement_enabled);

  // 14. Planner says "not a task" → handled:false so the widget falls back to helper mode.
  plannerSteps = []; plannerReply = '';
  r = await actAs('u-member', 'Make sense of how plans work?');
  assert.equal(r.handled, false);

  // 15. Route: 401 without session, 400 without message, cards with session.
  sessionUserId = null;
  let res = await route.POST(new Request('https://x.test/api/support/act', { method: 'POST', body: JSON.stringify({ message: 'undo' }) }));
  assert.equal(res.status, 401);
  sessionUserId = 'u-member';
  res = await route.POST(new Request('https://x.test/api/support/act', { method: 'POST', body: JSON.stringify({}) }));
  assert.equal(res.status, 400);
  res = await route.POST(new Request('https://x.test/api/support/act', { method: 'POST', body: JSON.stringify({ message: 'What can you do?' }) }));
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.cards[0].tool, 'capabilities.list');
  res = await route.POST(new Request('https://x.test/api/support/act', { method: 'POST', body: JSON.stringify({ confirm: 'nope' }) }));
  assert.equal((await res.json()).cards[0].status, 'failed');

  // 16. looksLikeTask heuristic.
  assert(registry.looksLikeTask('Change my headline to X'));
  assert(registry.looksLikeTask('undo'));
  assert(!registry.looksLikeTask('How do I publish?'));

  console.log('ava-actions: all assertions passed');
}

main().catch((e) => { console.error(e); process.exit(1); });
