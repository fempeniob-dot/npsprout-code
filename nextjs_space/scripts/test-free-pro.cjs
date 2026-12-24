/* Offline allowance tests. No database, mail, payment or provider requests. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const milestones = new Map();
const runs = [];
let plan = 'free';
let checks = 0;
let serialized = Promise.resolve();
const check = (value, expected, label) => { assert.deepEqual(value, expected, label); checks++; };
const db = {
  $queryRaw: async () => [],
  user: { findUnique: async () => ({ plan }) },
  userMilestone: {
    findUnique: async ({ where }) => milestones.get(where.userId_milestone.milestone) || null,
    create: async ({ data }) => { if (milestones.has(data.milestone)) throw { code: 'P2002' }; const row = { id: data.milestone, ...data }; milestones.set(data.milestone, row); return row; },
    upsert: async ({ where, create, update }) => { const key = where.userId_milestone.milestone; const row = { ...(milestones.get(key) || create), ...update }; milestones.set(key, row); return row; },
    update: async ({ where, data }) => { const key = where.userId_milestone.milestone; Object.assign(milestones.get(key), data); return milestones.get(key); },
    deleteMany: async ({ where }) => { milestones.delete(where.milestone); return { count: 1 }; },
  },
  enrichmentRun: {
    updateMany: async () => ({ count: 0 }),
    count: async ({ where }) => runs.filter(r => r.startedAt && r.startedAt >= where.startedAt.gte).length,
    create: async ({ data }) => { const row = { id: String(runs.length), ...data }; runs.push(row); return row; },
    update: async ({ where, data }) => Object.assign(runs.find(r => r.id === where.id), data),
  },
  outreachEmail: { count: async () => 10 },
};
db.$transaction = fn => { const result = serialized.then(() => fn(db)); serialized = result.then(() => {}, () => {}); return result; };
const cache = new Map();
const overrides = {
  '@/lib/db': { prisma: db },
  '@/auth': { auth: async () => ({ user: { id: 'offline-test' } }) },
  './config': { MAX_RUN_ATTEMPTS: 3, getEnrichmentSettings: async () => ({ enabled: false }) },
  './pipeline': { enrichContact: async () => ({ status: 'partial', people: [], found: [], notes: [], searches: 0, pagesFetched: 0, costUsd: 0 }) },
};
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  const source = fs.readFileSync(file, 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  cache.set(file, module.exports);
  const localRequire = name => {
    if (overrides[name]) return overrides[name];
    if (name.startsWith('@/')) return load(path.join(root, name.slice(2) + '.ts'));
    if (name.startsWith('.')) return load(path.resolve(path.dirname(file), name + '.ts'));
    return require(name);
  };
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})', { filename: file })(localRequire, module, module.exports);
  return module.exports;
}
(async () => {
  global.fetch = async () => { throw new Error('External requests prohibited in offline tests'); };
  const limits = load(path.join(root, 'lib/plan-limits.ts'));
  const pricing = load(path.join(root, 'lib/pricing.ts'));
  check(pricing.PRICING_PLANS.map(p => p.id), ['free', 'pro'], 'only two public plans');
  check(limits.getPlanLimits('free').brandedEmailsPerMonth, 10, 'ten branded sends');
  check(limits.getPlanLimits('free').enrichmentsPerDay, 1, 'one enrichment');
  check(limits.getPlanLimits('free').brandedEmail, true, 'no branded format gate');
  check(limits.getPlanLimits('pro').cardsPerQuarter, 25, 'preserve Pro cards');
  check(limits.getPlanLimits('starter').contacts, 75, 'preserve legacy contacts');
  const website = load(path.join(root, 'lib/website-plan.ts'));
  for (const feature of ['premium-templates', 'service-pages', 'ai-editing', 'photo-uploads', 'remove-badge', 'embedded-booking']) check(website.websitePlanAllows('free', feature), true, feature);
  const welcome = load(path.join(root, 'lib/mail/welcome.ts'));
  check(await welcome.welcomeMailRemaining('offline-test', 'free'), 1, 'welcome available');
  const claimed = await Promise.all([welcome.reserveWelcomeMail('offline-test'), welcome.reserveWelcomeMail('offline-test')]);
  check(claimed.filter(Boolean).length, 1, 'only one welcome reservation');
  check(await welcome.welcomeMailRemaining('offline-test', 'free'), 0, 'welcome spent');
  await welcome.releaseWelcomeMail('offline-test');
  check(await welcome.welcomeMailRemaining('offline-test', 'free'), 1, 'failed submission release');
  check(await welcome.welcomeMailRemaining('offline-test', 'pro'), 0, 'separate paid allowance');
  const ai = load(path.join(root, 'lib/website-allowance.ts'));
  const reservations = await Promise.all(Array.from({ length: 6 }, () => ai.reserveWebsiteAi('offline-test')));
  check(reservations.filter(r => r.allowed).length, 5, 'five AI credits under concurrent requests');
  await ai.refundWebsiteAi('offline-test', reservations[0].period);
  check((await ai.reserveWebsiteAi('offline-test')).allowed, true, 'AI failure refund');
  milestones.get('allowance:website-ai').metadata.period = '2000-01';
  check((await ai.reserveWebsiteAi('offline-test')).allowed, true, 'calendar renewal');
  plan = 'pro';
  check((await ai.reserveWebsiteAi('offline-test')).reserved, false, 'Pro not metered');
  plan = 'free';
  const quota = load(path.join(root, 'lib/outreach/quota.ts'));
  check(quota.utcMonthStart(new Date('2026-02-28T23:59:59Z')).toISOString(), '2026-02-01T00:00:00.000Z', 'UTC boundary');
  check((await quota.brandedAllowance('offline-test', 'free')).remaining, 0, 'monthly exhausted');
  check((await quota.brandedAllowance('offline-test', 'pro')).remaining, null, 'Pro monthly unlimited');
  check(quota.brandedUsageWhere('offline-test').status.notIn.includes('failed'), true, 'failed emails release allowance');
  const queue = load(path.join(root, 'lib/enrichment/queue.ts'));
  const results = await Promise.all([queue.runEnrichmentNow('offline-test', 'one'), queue.runEnrichmentNow('offline-test', 'two')]);
  check(results.filter(r => r.runId !== null).length, 1, 'concurrent daily enrichment cap');
  check(results.filter(r => r.limitReached).length, 1, 'second enrichment blocked');
  runs[0].startedAt = new Date('2000-01-01T00:00:00Z');
  check((await queue.runEnrichmentNow('offline-test', 'three')).runId !== null, true, 'next-day enrichment allowance');
  console.log(`${checks} offline Free/Pro assertions passed. No real records, messages, mail or payments were created.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
