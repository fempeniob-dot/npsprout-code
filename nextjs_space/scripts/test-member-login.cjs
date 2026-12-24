/* Offline security and auth callback tests. No live accounts, sends, or database writes. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
let checks = 0, cookieValue, failAudit = false;
const check = (actual, expected, label) => { assert.equal(actual, expected, label); checks++; };
const reject = async (fn, label) => { await assert.rejects(fn, undefined, label); checks++; };
const users = new Map([
  ['admin', { id: 'admin', email: 'admin@example.invalid', name: 'Admin', role: 'admin', plan: 'pro', onboardingStage: 'completed' }],
  ['member', { id: 'member', email: 'member@example.invalid', name: 'Member', role: 'user', plan: 'free', onboardingStage: 'not_started' }],
  ['rep', { id: 'rep', role: 'fulfillment' }],
]);
const records = new Map(), audit = [];
const db = {
  user: {
    findUnique: async ({ where }) => users.get(where.id) || null,
    findMany: async ({ where }) => [...users.values()].filter(u => where.id.in.includes(u.id)),
  },
  verificationToken: {
    findUnique: async ({ where }) => records.get(where.token) || null,
    create: async ({ data }) => { records.set(data.token, data); return data; },
    deleteMany: async ({ where }) => {
      let count = 0;
      for (const [key, record] of records) {
        if ((!where.token || key === where.token) && (!where.identifier || where.identifier === record.identifier) && (!where.expires || record.expires > where.expires.gt)) { records.delete(key); count++; }
      }
      return { count };
    },
  },
  adminAuditLog: { create: async ({ data }) => { if (failAudit) throw new Error('Audit unavailable'); audit.push(data); return data; } },
};
let serial = Promise.resolve();
db.$transaction = fn => {
  const result = serial.then(async () => {
    const before = new Map(records), size = audit.length;
    try { return await fn(db); } catch (error) { records.clear(); before.forEach((v, k) => records.set(k, v)); audit.length = size; throw error; }
  });
  serial = result.catch(() => {}); return result;
};
const storage = () => ({ getItem(k) { return this[k] ?? null; }, setItem(k, v) { this[k] = v; }, removeItem(k) { delete this[k]; } });
const localStorage = storage(), sessionStorage = storage(), cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  const module = { exports: {} }; cache.set(file, module.exports);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const requireLocal = id => {
    if (id === '@/lib/db') return { prisma: db };
    if (id === 'next/headers') return { cookies: async () => ({ get: () => ({ value: cookieValue }) }) };
    if (id.startsWith('@/')) return load(path.join(root, id.slice(2) + '.ts'));
    return require(id);
  };
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { Buffer, Date, console, process, setTimeout, localStorage, sessionStorage })(requireLocal, module, module.exports);
  cache.set(file, module.exports); return module.exports;
}
(async () => {
  const { issueMemberLogin: issue, consumeMemberLogin: consume, refreshMemberLogin: refresh } = load(path.join(root, 'lib/member-login.ts'));
  const adminSession = { user: { id: 'admin' } };
  await reject(() => issue(null, 'member'), 'anonymous blocked');
  await reject(() => issue({ user: { id: 'member', role: 'admin' } }, 'member'), 'forged role blocked');
  await reject(() => issue(adminSession, 'missing'), 'missing member blocked');
  await reject(() => issue(adminSession, 'admin'), 'admin target blocked');
  await reject(() => issue(adminSession, 'rep'), 'team target blocked');
  await reject(() => issue(adminSession, 42), 'bad target blocked');
  await reject(() => issue({ user: { id: 'member' } }), 'return without context blocked');
  const ticket = await issue(adminSession, 'member');
  check([...records.values()].some(r => r.token === ticket), false, 'raw ticket never stored');
  check(await consume(ticket, undefined), null, 'cookie required');
  check(await consume(ticket, 'a'.repeat(64)), null, 'cookie binding enforced');
  const member = await consume(ticket, ticket);
  check(member.id, 'member', 'member identity');
  check(member.role, 'user', 'no admin privilege inherited');
  check(member.plan, 'free', 'real member plan');
  check(member.onboardingStage, 'not_started', 'real member onboarding');
  check(member.impersonation.adminId, 'admin', 'original admin retained');
  check(audit.at(-1).action, 'user.impersonation.enter', 'entry audited');
  check(await consume(ticket, ticket), null, 'replay rejected');
  await reject(() => issue({ user: member }, 'member'), 'nested switch blocked');
  const backTicket = await issue({ user: member });
  const back = await consume(backTicket, backTicket);
  check(back.id, 'admin', 'return restores original admin');
  check(back.impersonation, null, 'return clears impersonation');
  check(audit.at(-1).action, 'user.impersonation.return', 'return audited');
  check(await consume(backTicket, backTicket), null, 'return replay rejected');
  const expired = await issue(adminSession, 'member');
  [...records.values()].forEach(r => { r.expires = new Date(0); });
  check(await consume(expired, expired), null, 'expired ticket rejected');
  const superseded = await issue(adminSession, 'member');
  const newest = await issue(adminSession, 'member');
  check(await consume(superseded, superseded), null, 'superseded ticket rejected');
  const race = await Promise.all([consume(newest, newest), consume(newest, newest)]);
  check(race.filter(Boolean).length, 1, 'concurrent use accepted exactly once');
  const revoked = await issue(adminSession, 'member');
  users.get('admin').role = 'user';
  check(await consume(revoked, revoked), null, 'revoked admin rejected at consumption');
  check((await refresh({ ...member })).id, undefined, 'active session revoked');
  users.get('admin').role = 'admin';
  const refreshed = await refresh({ ...member, plan: 'pro', role: 'admin', onboardingStage: 'completed' });
  check(refreshed.plan, 'free', 'preview cannot overwrite real plan');
  check(refreshed.role, 'user', 'preview cannot elevate member');
  const ended = await refresh({ ...member, impersonation: { ...member.impersonation, expiresAt: 0 } });
  check(ended.id, 'admin', 'expired member login restores admin');
  check(ended.impersonation, null, 'expired context removed');
  const blocked = await issue(adminSession, 'member');
  failAudit = true;
  await reject(() => consume(blocked, blocked), 'audit failure blocks entry');
  failAudit = false;
  check((await consume(blocked, blocked)).id, 'member', 'failed audit rolls back consumption');
  const { authOptions } = load(path.join(root, 'lib/auth.ts'));
  const provider = authOptions.providers.find(p => p.id === 'credentials');
  const authorize = provider.options.authorize;
  cookieValue = await issue(adminSession, 'member');
  const authorized = await authorize({ memberLoginTicket: cookieValue });
  check(authorized.id, 'member', 'credentials provider accepts bound ticket');
  let token = await authOptions.callbacks.jwt({ token: {}, user: authorized });
  let session = await authOptions.callbacks.session({ session: { user: {} }, token });
  check(session.user.id, 'member', 'auth session uses member scope');
  check(session.user.impersonation.adminId, 'admin', 'banner context survives session');
  token = await authOptions.callbacks.jwt({ token, trigger: 'update', session: { plan: 'pro', impersonation: null } });
  check(token.plan, 'free', 'client update cannot alter member plan');
  check(token.impersonation.adminId, 'admin', 'client cannot remove impersonation');
  const preview = await authOptions.callbacks.jwt({ token: { id: 'admin', role: 'admin', plan: 'pro' }, trigger: 'update', session: { plan: 'free', onboardingStage: 'not_started' } });
  check(preview.plan, 'free', 'existing admin user preview preserved');
  check(preview.role, 'admin', 'existing preview admin role preserved');
  const regular = await authOptions.callbacks.jwt({ token: { impersonation: member.impersonation }, user: users.get('admin') });
  check(regular.impersonation, null, 'normal sign-in clears old context');
  const browser = load(path.join(root, 'lib/member-login-browser.ts'));
  localStorage.setItem('actor_preview', 'advanced_user');
  localStorage.setItem('actor_preview_journey_stage', '3');
  localStorage.setItem('unrelated', 'keep');
  browser.suspendMemberPreview();
  check(localStorage.getItem('actor_preview'), null, 'preview paused during real member login');
  check(localStorage.getItem('unrelated'), 'keep', 'unrelated settings untouched');
  browser.restoreMemberPreview();
  check(localStorage.getItem('actor_preview'), 'advanced_user', 'preview persona restored');
  check(localStorage.getItem('actor_preview_journey_stage'), '3', 'preview progress restored');
  console.log(`PASS: ${checks} member-login security, auth callback and preview-preservation checks (offline).`);
})().catch(error => { console.error(error); process.exitCode = 1; });
