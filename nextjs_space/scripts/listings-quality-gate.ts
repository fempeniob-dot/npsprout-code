/**
 * Listings pillar quality gate (three-pillars-plan.md §3.6).
 *
 *   cd nextjs_space && yarn tsx --require dotenv/config scripts/listings-quality-gate.ts [--only=copy|audit|nap] [--out=<dir>]
 *
 * Three checks:
 *   copy  — per-publisher copy for the 10 practice fixtures × 5 publishers must validate 100% within limits.
 *   audit — direct directory audit on seeded providers: precision ≥ 90%, recall ≥ 80% (checked pairs only).
 *   nap   — deterministic NAP normalisation/matching assertions.
 * Writes <out>/copy/<fixture>.json, <out>/audit.json, <out>/results.json and <out>/summary.md.
 * Default <out> is <project>/.qa/listings (git-ignored working folder).
 */
import fs from 'node:fs';
import path from 'node:path';
import { generatePublisherCopy, validatePublisherCopy, getSpec } from '../lib/listings/publisher-specs';
import { profileHash, type MasterProfile } from '../lib/listings/copy-pack';
import { runDirectAudit, type EvidenceRow } from '../lib/listings/direct-audit';
import { normalizePhone, formatPhone, normalizeAddress, namesMatch, phonesMatch, addressesMatch, napScore, splitAddress } from '../lib/listings/nap';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const ONLY = (args.only as string | undefined) || 'all';
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve((args.out as string | undefined) || path.join(ROOT, '.qa', 'listings'));
fs.mkdirSync(path.join(OUT, 'copy'), { recursive: true });

const COPY_PUBLISHERS = ['psychologytoday', 'healthgrades', 'google', 'facebook', 'therapyden'];
const COPY_CONCURRENCY = 3;

// ---------------------------------------------------------------------------
// Fixtures -> MasterProfile
// ---------------------------------------------------------------------------
interface Fixture { id: string; facts: Record<string, any>; answers?: Record<string, string> }

function toMaster(f: Fixture): MasterProfile {
  const x = f.facts;
  const states = Array.from(new Set([x.state, ...(x.telehealthStates || [])].filter(Boolean)));
  const bioBits = [x.bio, f.answers?.soundsLikeYou, f.answers?.idealPatient ? `Ideal patient: ${f.answers.idealPatient}` : '', f.answers?.differentiator].filter(Boolean);
  return {
    displayName: String(x.providerName || ''),
    credential: String((x.credentials || [])[0] || 'PMHNP-BC'),
    practiceName: x.practiceName || null,
    states,
    city: x.city || null,
    specialties: x.specialties || [],
    insurancePanels: x.insurances || [],
    feeModels: x.feeModels || [],
    yearsExperience: typeof x.yearsExperience === 'number' ? x.yearsExperience : null,
    bio: bioBits.join(' ') || null,
    tagline: x.tagline || null,
    phone: x.phone || null,
    website: x.website || null,
    bookingLink: x.bookingUrl || null,
    telehealth: x.careModel === 'telehealth' || x.careModel === 'hybrid' || (x.telehealthStates || []).length > 0,
  };
}

function loadFixtures(): Fixture[] {
  const dir = path.join(ROOT, 'fixtures', 'practices');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}

// ---------------------------------------------------------------------------
// Check 1 — publisher copy within limits
// ---------------------------------------------------------------------------
interface CopyCell { fixture: string; publisher: string; ok: boolean; issues: string[]; retries: number; coerced: boolean; postFixes: string[]; model: string; ms: number; error?: string }

async function runCopy(): Promise<{ cells: CopyCell[]; pass: boolean }> {
  const fixtures = loadFixtures();
  const jobs: { f: Fixture; slug: string }[] = [];
  for (const f of fixtures) for (const slug of COPY_PUBLISHERS) jobs.push({ f, slug });
  const cells: CopyCell[] = [];
  const perFixture: Record<string, Record<string, unknown>> = {};
  const worker = async () => {
    while (jobs.length) {
      const job = jobs.shift()!;
      const mp = toMaster(job.f);
      const spec = getSpec(job.slug)!;
      const t0 = Date.now();
      try {
        const rec = await generatePublisherCopy(mp, job.slug, { profileHash: profileHash(mp) });
        const v = validatePublisherCopy(spec, rec.fields);
        cells.push({ fixture: job.f.id, publisher: job.slug, ok: v.ok, issues: v.issues, retries: rec.retries, coerced: rec.coerced, postFixes: rec.postFixes, model: rec.model, ms: Date.now() - t0 });
        (perFixture[job.f.id] ||= {})[job.slug] = { fields: rec.fields, validation: v, retries: rec.retries, coerced: rec.coerced, postFixes: rec.postFixes };
      } catch (e) {
        cells.push({ fixture: job.f.id, publisher: job.slug, ok: false, issues: ['generation failed'], retries: 0, coerced: false, postFixes: [], model: '', ms: Date.now() - t0, error: e instanceof Error ? e.message : String(e) });
      }
      const c = cells[cells.length - 1];
      console.log(`[copy] ${c.fixture} × ${c.publisher} → ${c.ok ? 'OK' : 'FAIL ' + c.issues.join('; ')} (${c.retries} retries${c.coerced ? ', coerced' : ''}${c.postFixes.length ? ', fixes: ' + c.postFixes.join(', ') : ''}, ${c.ms} ms)`);
    }
  };
  await Promise.all(Array.from({ length: COPY_CONCURRENCY }, worker));
  for (const [id, data] of Object.entries(perFixture)) fs.writeFileSync(path.join(OUT, 'copy', `${id}.json`), JSON.stringify(data, null, 2));
  const pass = cells.length > 0 && cells.every((c) => c.ok);
  return { cells, pass };
}

// ---------------------------------------------------------------------------
// Check 2 — audit precision / recall on seeded providers
// ---------------------------------------------------------------------------
interface Seed { name: string; city: string; state: string; truth: Record<string, boolean>; real: boolean }

/** Ground truth: real names were taken from each directory's own public search page on the day of the run;
 *  fake names are made up and must not be found anywhere. Only pairs with known truth are scored. */
const SEEDS: Seed[] = [
  { name: 'Kevin Nguyen', city: 'Portland', state: 'OR', truth: { psychologytoday: true, healthgrades: true }, real: true },
  { name: 'Lena Nguyen', city: 'Portland', state: 'OR', truth: { healthgrades: true }, real: true },
  { name: 'Brian Organ', city: 'Seattle', state: 'WA', truth: { psychologytoday: true }, real: true },
  { name: 'Patience Bekoe', city: 'Seattle', state: 'WA', truth: { psychologytoday: true }, real: true },
  { name: 'Madeline Bristol', city: 'Seattle', state: 'WA', truth: { psychologytoday: true }, real: true },
  { name: 'Edward Macias', city: 'Seattle', state: 'WA', truth: { psychologytoday: true }, real: true },
  { name: 'Laurence Eckman', city: 'Portland', state: 'OR', truth: { psychologytoday: true }, real: true },
  { name: 'Ronelle Revilla', city: 'Seattle', state: 'WA', truth: { healthgrades: true }, real: true },
  { name: 'Cicely Hooten', city: 'Seattle', state: 'WA', truth: { healthgrades: true }, real: true },
  { name: 'Victoria Duru', city: 'Portland', state: 'OR', truth: { healthgrades: true }, real: true },
  { name: 'Zorbella Quixwright', city: 'Portland', state: 'OR', truth: { psychologytoday: false, healthgrades: false, google: false }, real: false },
  { name: 'Thaddeus Vrompelstein', city: 'Seattle', state: 'WA', truth: { psychologytoday: false, healthgrades: false, google: false }, real: false },
  { name: 'Ximena Blorquardt', city: 'Denver', state: 'CO', truth: { psychologytoday: false, healthgrades: false, google: false }, real: false },
  { name: 'Orrin Fizzlebottom', city: 'Austin', state: 'TX', truth: { psychologytoday: false, healthgrades: false, google: false }, real: false },
];

interface AuditPair { seed: string; publisher: string; truth: boolean; checked: boolean; found: boolean; verdict: 'TP' | 'FP' | 'TN' | 'FN' | 'unchecked'; url?: string; napScore?: number; note?: string; error?: string }

async function runAudit(): Promise<{ pairs: AuditPair[]; precision: number; recall: number; pass: boolean; unchecked: number }> {
  const pairs: AuditPair[] = [];
  for (const s of SEEDS) {
    const publishers = Object.keys(s.truth);
    let evidence: EvidenceRow[] = [];
    try {
      ({ evidence } = await runDirectAudit({ name: s.name, city: s.city, state: s.state, publishers }));
    } catch (e) {
      for (const p of publishers) pairs.push({ seed: s.name, publisher: p, truth: s.truth[p], checked: false, found: false, verdict: 'unchecked', error: e instanceof Error ? e.message : String(e) });
      continue;
    }
    for (const p of publishers) {
      const ev = evidence.find((e) => e.publisher === p);
      const truth = s.truth[p];
      if (!ev || !ev.checked) { pairs.push({ seed: s.name, publisher: p, truth, checked: false, found: false, verdict: 'unchecked', error: ev?.error, note: ev?.note }); continue; }
      const verdict: AuditPair['verdict'] = ev.found ? (truth ? 'TP' : 'FP') : truth ? 'FN' : 'TN';
      pairs.push({ seed: s.name, publisher: p, truth, checked: true, found: ev.found, verdict, url: ev.foundUrl, napScore: ev.napScore, note: ev.note, error: ev.error });
      console.log(`[audit] ${s.name} × ${p} → ${verdict}${ev.foundUrl ? ' ' + ev.foundUrl : ''}${ev.note ? ' · ' + ev.note : ''}`);
    }
  }
  const n = (v: AuditPair['verdict']) => pairs.filter((p) => p.verdict === v).length;
  const tp = n('TP'), fp = n('FP'), fn = n('FN');
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const unchecked = n('unchecked');
  return { pairs, precision, recall, unchecked, pass: precision >= 0.9 && recall >= 0.8 && tp > 0 };
}

// ---------------------------------------------------------------------------
// Check 3 — NAP unit assertions
// ---------------------------------------------------------------------------
function runNap(): { cases: { name: string; ok: boolean; got: string }[]; pass: boolean } {
  const cases: { name: string; ok: boolean; got: string }[] = [];
  const t = (name: string, got: unknown, want: unknown) => cases.push({ name, ok: JSON.stringify(got) === JSON.stringify(want), got: `${JSON.stringify(got)} (want ${JSON.stringify(want)})` });
  t('phone: dots', normalizePhone('503.461.8664'), '+15034618664');
  t('phone: parens', normalizePhone('(503) 461-8664'), '+15034618664');
  t('phone: leading 1', normalizePhone('1-503-461-8664'), '+15034618664');
  t('phone: +1 spaced', normalizePhone('+1 503 461 8664'), '+15034618664');
  t('phone: garbage', normalizePhone('call me'), null);
  t('phone: display', formatPhone('5034618664'), '(503) 461-8664');
  t('phones match across formats', phonesMatch('503-461-8664', '(503) 461 8664'), 'match');
  t('phones mismatch', phonesMatch('503-461-8664', '503-461-8665'), 'mismatch');
  t('address: Suite vs Ste', normalizeAddress('1200 NW Naito Parkway, Suite 200'), normalizeAddress('1200 NW Naito Pkwy Ste 200'));
  t('address: Street vs St', normalizeAddress('45 Main Street'), normalizeAddress('45 Main St.'));
  t('address: split', splitAddress('1200 NW Naito Pkwy Ste 200, Portland, OR 97209'), { street: '1200 NW Naito Pkwy Ste 200', city: 'Portland', state: 'OR', zip: '97209' });
  t('address match: abbreviations', addressesMatch({ name: 'x', address: '1200 NW Naito Parkway Suite 200, Portland, OR 97209' }, { address: '1200 NW Naito Pkwy Ste 200, Portland, OR 97209' }), 'match');
  t('address mismatch: house number', addressesMatch({ name: 'x', address: '1200 NW Naito Pkwy, Portland, OR' }, { address: '1300 NW Naito Pkwy, Portland, OR' }), 'mismatch');
  t('address: city fallback', addressesMatch({ name: 'x', city: 'Portland', state: 'OR' }, { city: 'Portland', state: 'OR' }), 'match');
  t('name: credential stripped', namesMatch('Maya Chen, PMHNP-BC', 'Maya Chen'), 'match');
  t('name: Dr. prefix + DNP', namesMatch('Dr. Maya Chen DNP', 'Chen, Maya'), 'match');
  t('name: different person', namesMatch('Maya Chen', 'Maya Cheng-Li'), 'mismatch');
  t('name: nickname initial', namesMatch('Katherine Lee', 'Kat Lee'), 'match');
  t('name: hyphenated surname', namesMatch('Maya Chen', 'Maya Chen-Li, PMHNP'), 'match');
  t('name: directory Last, First', namesMatch('Kevin Nguyen', 'Nguyen, Kevin, PMHNP-BC'), 'match');
  const s = napScore({ name: 'Maya Chen', phone: '503-461-8664', address: '1200 NW Naito Pkwy Ste 200, Portland, OR 97209' }, { name: 'Maya Chen, PMHNP', phone: '(503) 461-8664', address: '1200 NW Naito Parkway Suite 200, Portland, OR 97209' });
  t('nap score: all three match', s.score, 100);
  const s2 = napScore({ name: 'Maya Chen', phone: '503-461-8664' }, { name: 'Maya Chen', phone: '503-461-8665' });
  t('nap score: phone wrong', s2.score, 50);
  for (const c of cases) console.log(`[nap] ${c.ok ? 'OK  ' : 'FAIL'} ${c.name}${c.ok ? '' : ' → ' + c.got}`);
  return { cases, pass: cases.every((c) => c.ok) };
}

// ---------------------------------------------------------------------------
async function main() {
  const started = Date.now();
  const results: Record<string, unknown> = { startedAt: new Date(started).toISOString(), only: ONLY };
  const lines: string[] = [`# Listings quality gate — ${new Date(started).toISOString()}`, ''];

  if (ONLY === 'all' || ONLY === 'nap') {
    const nap = runNap();
    results.nap = nap;
    lines.push(`## NAP assertions: ${nap.pass ? 'PASS' : 'FAIL'} (${nap.cases.filter((c) => c.ok).length}/${nap.cases.length})`, '');
    for (const c of nap.cases.filter((c) => !c.ok)) lines.push(`- FAIL ${c.name}: ${c.got}`);
    lines.push('');
  }

  if (ONLY === 'all' || ONLY === 'audit') {
    const audit = await runAudit();
    results.audit = audit;
    fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify(audit, null, 2));
    const scored = audit.pairs.filter((p) => p.verdict !== 'unchecked');
    lines.push(`## Audit precision/recall: ${audit.pass ? 'PASS' : 'FAIL'} — precision ${(audit.precision * 100).toFixed(0)}% (≥90), recall ${(audit.recall * 100).toFixed(0)}% (≥80), ${scored.length} scored pairs, ${audit.unchecked} unchecked`, '');
    lines.push('| Seed | Publisher | Truth | Result | Verdict | Note |', '|---|---|---|---|---|---|');
    for (const p of audit.pairs) lines.push(`| ${p.seed} | ${p.publisher} | ${p.truth ? 'listed' : 'not listed'} | ${p.checked ? (p.found ? 'found' : 'not found') : 'unchecked'} | ${p.verdict} | ${(p.note || p.error || '').replace(/\|/g, '/').slice(0, 90)} |`);
    lines.push('');
  }

  if (ONLY === 'all' || ONLY === 'copy') {
    const copy = await runCopy();
    results.copy = { pass: copy.pass, cells: copy.cells };
    const okN = copy.cells.filter((c) => c.ok).length;
    const retries = copy.cells.reduce((a, c) => a + c.retries, 0);
    const coerced = copy.cells.filter((c) => c.coerced).length;
    const fixed = copy.cells.filter((c) => c.postFixes.length).length;
    const avgMs = Math.round(copy.cells.reduce((a, c) => a + c.ms, 0) / Math.max(1, copy.cells.length));
    lines.push(`## Publisher copy within limits: ${copy.pass ? 'PASS' : 'FAIL'} — ${okN}/${copy.cells.length} cells OK · ${retries} schema retries · ${coerced} coerced · ${fixed} cells needed post-fixes · avg ${avgMs} ms`, '');
    lines.push('| Fixture | Publisher | OK | Retries | Coerced | Post-fixes | Issues |', '|---|---|---|---|---|---|---|');
    for (const c of copy.cells) lines.push(`| ${c.fixture} | ${c.publisher} | ${c.ok ? 'yes' : 'NO'} | ${c.retries} | ${c.coerced ? 'yes' : ''} | ${c.postFixes.join(', ')} | ${(c.issues.join('; ') + (c.error ? ' ' + c.error : '')).slice(0, 120)} |`);
    lines.push('');
  }

  results.finishedAt = new Date().toISOString();
  results.durationMs = Date.now() - started;
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));
  fs.writeFileSync(path.join(OUT, 'summary.md'), lines.join('\n'));
  console.log(lines.join('\n'));
  console.log(`\nWrote ${OUT}/summary.md in ${Math.round((Date.now() - started) / 1000)} s`);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
