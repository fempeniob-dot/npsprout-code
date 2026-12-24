/**
 * Referral pillar quality gate (three-pillars-plan.md §4.6).
 *
 *   cd nextjs_space && yarn tsx --require dotenv/config scripts/referral-quality-gate.ts [--only=discover|intro] [--out=<dir>]
 *
 * discover — real-partner discovery for 5 ZIPs: ≥ 20 deduped providers each, every row carries an
 *            NPI or Google place id, no duplicate keys / phones, phones + websites well-formed.
 * intro    — grounded introductions for 10 fixtures × partner types: schema valid, 90–140 words,
 *            subject ≤ 60, intro link present, no banned phrases, practice name present.
 * Writes <out>/discover/<zip>.json, <out>/intro/<fixture>.json, <out>/results.json, <out>/summary.md.
 * Default <out> is <project>/.qa/referrals (git-ignored).
 */
import fs from 'node:fs';
import path from 'node:path';
import { discoverPartners, PARTNER_TAXONOMIES, type DiscoveredProvider } from '../lib/referrals/discover';
import { generateIntro, lintIntro, wordCount, type IntroFacts } from '../lib/referrals/intro';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const ONLY = (args.only as string | undefined) || 'all';
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve((args.out as string | undefined) || path.join(ROOT, '.qa', 'referrals'));
fs.mkdirSync(path.join(OUT, 'discover'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'intro'), { recursive: true });

const ZIPS: { zip: string; state: string; label: string }[] = [
  { zip: '97205', state: 'OR', label: 'Portland' },
  { zip: '98101', state: 'WA', label: 'Seattle' },
  { zip: '10001', state: 'NY', label: 'New York' },
  { zip: '60601', state: 'IL', label: 'Chicago' },
  { zip: '78701', state: 'TX', label: 'Austin' },
];
const MIN_PROVIDERS = 20;
const INTRO_CONCURRENCY = 3;

interface Fixture { id: string; facts: Record<string, any>; answers?: Record<string, string> }
function loadFixtures(): Fixture[] {
  const dir = path.join(ROOT, 'fixtures', 'practices');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}

// ---------------------------------------------------------------------------
// discover
// ---------------------------------------------------------------------------
const PHONE_RE = /^\(\d{3}\) \d{3}-\d{4}$|^\d{3}-\d{3}-\d{4}$|^\+?1?\d{10}$|^$/;
async function runDiscover() {
  const perZip: Record<string, any> = {};
  let pass = 0;
  for (const z of ZIPS) {
    const started = Date.now();
    const res = await discoverPartners({
      zipCode: z.zip,
      state: z.state,
      specialties: ['Anxiety', 'Depression', 'ADHD'],
      sources: ['npi', 'google'],
      limit: 60,
      googleApiKey: process.env.GOOGLE_PLACES_API_KEY || null,
    });
    const rows: DiscoveredProvider[] = res.providers;
    const noId = rows.filter((r) => !r.npi && !r.placeId);
    const keys = new Set<string>(); const dupKeys: string[] = [];
    const phones = new Set<string>(); const dupPhones: string[] = [];
    const badPhones: string[] = []; const badSites: string[] = [];
    for (const r of rows) {
      if (keys.has(r.key)) dupKeys.push(r.key); keys.add(r.key);
      const ph = (r.phone || '').replace(/\D/g, '');
      if (ph) { if (phones.has(ph)) dupPhones.push(ph); phones.add(ph); }
      if (r.phone && !PHONE_RE.test(r.phone)) badPhones.push(r.phone);
      if (r.website && !/^https?:\/\/[^\s]+$/i.test(r.website)) badSites.push(r.website);
    }
    const fitOk = rows.every((r) => r.fitScore >= 0 && r.fitScore <= 100);
    const sorted = rows.every((r, i) => i === 0 || rows[i - 1].fitScore >= r.fitScore);
    const checks = {
      enough: rows.length >= MIN_PROVIDERS,
      allHaveId: noId.length === 0,
      noDupKeys: dupKeys.length === 0,
      noDupPhones: dupPhones.length === 0,
      phonesFormatted: badPhones.length === 0,
      websitesFormatted: badSites.length === 0,
      fitInRange: fitOk,
      sortedByFit: sorted,
    };
    const ok = Object.values(checks).every(Boolean);
    if (ok) pass += 1;
    perZip[z.zip] = {
      label: z.label, ok, checks, count: rows.length, stats: res.stats, ms: Date.now() - started,
      badPhones: badPhones.slice(0, 5), badSites: badSites.slice(0, 5), dupKeys: dupKeys.slice(0, 5), dupPhones: dupPhones.slice(0, 5),
      partnerTypes: Object.entries(rows.reduce<Record<string, number>>((m, r) => { m[r.partnerType] = (m[r.partnerType] || 0) + 1; return m; }, {})),
      sample: rows.slice(0, 8).map((r) => ({ name: r.name, npi: r.npi, placeId: r.placeId ? 'yes' : null, specialty: r.specialty, phone: r.phone, website: r.website, fit: r.fitScore, sources: r.sources })),
    };
    fs.writeFileSync(path.join(OUT, 'discover', `${z.zip}.json`), JSON.stringify({ ...perZip[z.zip], rows }, null, 2));
    console.log(`[discover] ${z.zip} ${z.label}: ${rows.length} rows ${ok ? 'PASS' : 'FAIL'} ${JSON.stringify(checks)} (${perZip[z.zip].ms} ms)`);
  }
  return { pass, total: ZIPS.length, perZip };
}

// ---------------------------------------------------------------------------
// intro
// ---------------------------------------------------------------------------
function factsFor(f: Fixture): IntroFacts {
  const x = f.facts;
  return {
    senderName: String(x.providerName || ''),
    credentials: String((x.credentials || [])[0] || 'PMHNP-BC'),
    practiceName: String(x.practiceName || ''),
    city: String(x.city || ''),
    state: String(x.state || ''),
    specialties: (x.specialties || []).slice(0, 4),
    insurances: (x.insurances || []).slice(0, 4),
    narrative: f.answers?.soundsLikeYou ? String(f.answers.soundsLikeYou).slice(0, 240) : null,
    bookingLink: String(x.bookingUrl || ''),
    phone: String(x.phone || ''),
    introUrl: `https://example-hub.test/r/${Buffer.from(f.id).toString('base64url').slice(0, 12)}`,
    telehealth: Array.isArray(x.telehealthStates) && x.telehealthStates.length > 0,
  };
}

const PARTNER_NAMES = ['Dr. Maria Alvarez', 'Dr. James Whitfield', 'Priya Natarajan, LCSW', 'Dr. Owen Beck', 'Hannah Lindqvist, PsyD', 'Dr. Samuel Okafor', 'Grace Tran, LMFT', 'Dr. Elena Rossi', 'Marcus Hale, LPC', 'Dr. Aisha Rahman'];

async function runIntro() {
  const fixtures = loadFixtures();
  const cells: { fixture: string; partnerType: string; ok: boolean; issues: string[]; words: number; subjectLen: number; attempts: number; ms: number }[] = [];
  const perFixture: Record<string, any> = {};
  // Each fixture gets one partner type; rotate through the taxonomy list so all types are covered.
  const jobs = fixtures.map((f, i) => ({ f, t: PARTNER_TAXONOMIES[i % PARTNER_TAXONOMIES.length], partnerName: PARTNER_NAMES[i % PARTNER_NAMES.length] }));
  let idx = 0;
  async function worker() {
    while (idx < jobs.length) {
      const job = jobs[idx++];
      const facts = factsFor(job.f);
      try {
        const r = await generateIntro(facts, { name: job.partnerName, specialty: job.t.taxonomy, partnerType: job.t.partnerType, city: facts.city });
        const issues = lintIntro(r.draft, facts);
        const cell = { fixture: job.f.id, partnerType: job.t.partnerType, ok: issues.length === 0, issues, words: wordCount(r.draft.body), subjectLen: r.draft.subject.length, attempts: r.attempts, ms: r.latencyMs };
        cells.push(cell);
        perFixture[job.f.id] = { ...cell, draft: r.draft, model: r.model };
        console.log(`[intro] ${job.f.id} → ${job.t.partnerType}: ${cell.ok ? 'PASS' : 'FAIL ' + issues.join('; ')} (${cell.words} words, ${r.attempts} attempt(s), ${r.latencyMs} ms)`);
      } catch (e: any) {
        const cell = { fixture: job.f.id, partnerType: job.t.partnerType, ok: false, issues: [`error: ${e?.message || e}`], words: 0, subjectLen: 0, attempts: 0, ms: 0 };
        cells.push(cell); perFixture[job.f.id] = cell;
        console.log(`[intro] ${job.f.id}: ERROR ${e?.message || e}`);
      }
    }
  }
  await Promise.all(Array.from({ length: INTRO_CONCURRENCY }, worker));
  for (const [id, data] of Object.entries(perFixture)) fs.writeFileSync(path.join(OUT, 'intro', `${id}.json`), JSON.stringify(data, null, 2));
  const pass = cells.filter((c) => c.ok).length;
  return { pass, total: cells.length, cells, avgMs: Math.round(cells.reduce((a, c) => a + c.ms, 0) / Math.max(1, cells.length)), retries: cells.filter((c) => c.attempts > 1).length };
}

// ---------------------------------------------------------------------------
async function main() {
  const started = Date.now();
  const results: Record<string, any> = { ranAt: new Date().toISOString(), only: ONLY };
  const lines: string[] = ['# Referral pillar quality gate', '', `Run: ${results.ranAt}`, ''];

  if (ONLY === 'all' || ONLY === 'discover') {
    const d = await runDiscover();
    results.discover = d;
    lines.push(`## Discover — ${d.pass}/${d.total} ZIPs pass (≥ ${MIN_PROVIDERS} real providers, all with NPI/place id, no duplicates)`, '');
    lines.push('| ZIP | City | Rows | NPI raw | Google raw | Deduped | Widened | Checks | ms |', '|---|---|---|---|---|---|---|---|---|');
    for (const [zip, r] of Object.entries<any>(d.perZip)) {
      const failed = Object.entries(r.checks).filter(([, v]) => !v).map(([k]) => k);
      lines.push(`| ${zip} | ${r.label} | ${r.count} | ${r.stats.npiRaw} | ${r.stats.googleRaw} | ${r.stats.deduped} | ${r.stats.widenedToZip3 ? 'ZIP3' : 'no'} | ${failed.length ? 'FAIL: ' + failed.join(', ') : 'all pass'} | ${r.ms} |`);
    }
    lines.push('');
    for (const [zip, r] of Object.entries<any>(d.perZip)) {
      if (r.stats.warnings?.length) lines.push(`- ${zip} warnings: ${r.stats.warnings.join('; ')}`);
    }
    lines.push('');
  }
  if (ONLY === 'all' || ONLY === 'intro') {
    const i = await runIntro();
    results.intro = i;
    lines.push(`## Intro copy — ${i.pass}/${i.total} fixtures pass (schema, ${90}–${140} words, subject ≤ 60, link present, no banned phrases)`, '');
    lines.push(`Retries needed: ${i.retries}. Avg latency ${i.avgMs} ms.`, '');
    lines.push('| Fixture | Partner type | Words | Subject len | Attempts | Result |', '|---|---|---|---|---|---|');
    for (const c of i.cells) lines.push(`| ${c.fixture} | ${c.partnerType} | ${c.words} | ${c.subjectLen} | ${c.attempts} | ${c.ok ? 'PASS' : 'FAIL: ' + c.issues.join('; ')} |`);
    lines.push('');
  }

  const gate = (!results.discover || results.discover.pass === results.discover.total) && (!results.intro || results.intro.pass >= Math.ceil(results.intro.total * 0.9));
  results.gate = gate ? 'PASS' : 'FAIL';
  lines.unshift(`**Gate: ${results.gate}**`, '');
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  fs.writeFileSync(path.join(OUT, 'summary.md'), lines.join('\n'));
  console.log(lines.join('\n'));
  console.log(`\nWrote ${OUT}/summary.md in ${Math.round((Date.now() - started) / 1000)} s`);
}

main().catch((e) => { console.error(e); process.exit(1); });
