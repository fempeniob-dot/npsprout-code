/**
 * Website pillar quality gate (plan §2.8).
 *
 * Generates a v2 site document for every fixture in fixtures/practices/*.json,
 * runs the compliance lint, and performs a facts-grounding audit:
 *   - every number that appears in copy must be a known fact (years, phone digits, zip)
 *   - every insurer named in copy must come from the profile
 *   - every US state named in copy must be the practice state or a telehealth state
 *   - 988 crisis line present on every page (lint)
 *   - no guarantee / slop language (lint)
 *
 * Usage:
 *   cd nextjs_space && yarn tsx --require dotenv/config scripts/site-quality-gate.ts [--only=<fixtureId>] [--out=<dir>]
 *
 * Writes <out>/documents/<id>.json, <out>/results.json and <out>/summary.md.
 * Gate passes when >= 9/10 fixtures are lint-ok AND have zero grounding violations.
 */
import fs from 'node:fs';
import path from 'node:path';
import { generateSiteDocument, type PracticeFacts, type QuickAnswers } from '../lib/site/generate';
import { lintSiteDocument } from '../lib/site/lint';
import type { SiteDocument, Section } from '../lib/site/schema';

interface Fixture { id: string; facts: PracticeFacts; answers: QuickAnswers }

interface FixtureResult {
  id: string;
  ok: boolean;
  lintOk: boolean;
  lintScore: number;
  lintErrors: string[];
  lintWarnings: string[];
  grounding: string[];
  pages: number;
  sections: number;
  words: number;
  retries: number;
  repairedPages: number;
  totalMs: number;
  error?: string;
}

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? 'true'];
}));
const OUT = path.resolve(args.out || path.join(process.cwd(), '.qa', 'website'));
const ONLY = args.only;

const US_STATES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia',
};

const KNOWN_INSURERS = [
  'Aetna', 'Cigna', 'UnitedHealthcare', 'United Healthcare', 'Optum', 'Blue Cross', 'BlueCross', 'Blue Shield', 'BCBS', 'Anthem', 'Humana', 'Medicare', 'Medicaid', 'Tricare',
  'Kaiser', 'Oscar', 'Ambetter', 'Molina', 'Magellan', 'Carelon', 'Beacon', 'Oxford', 'Highmark', 'Premera', 'Regence', 'Wellcare', 'Centene', 'Harvard Pilgrim', 'Tufts',
];

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(v => collectStrings(v, out));
  else if (value && typeof value === 'object') Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
    // skip machine fields
    if (['kind', 'slug', 'palette', 'heroLayout', 'imageRole', 'href', 'url', 'icon', 'layout', 'id'].includes(k)) return;
    collectStrings(v, out);
  });
  return out;
}

function sectionStrings(section: Section): string[] {
  return collectStrings(section);
}

function wordCount(strings: string[]): number {
  return strings.join(' ').split(/\s+/).filter(Boolean).length;
}

function groundingAudit(doc: SiteDocument, facts: PracticeFacts): string[] {
  const issues: string[] = [];
  const allowedNumbers = new Set<string>(['988', '911', '24', '7', '2', '3', '15', '20', '30', '45', '50', '60', '90']);
  if (facts.yearsExperience) allowedNumbers.add(String(facts.yearsExperience));
  // 'Adults' is defined as 18+; 'Older adults' as 65+. These are definitions, not invented facts.
  if (facts.ageGroups.some(g => /adult/i.test(g))) allowedNumbers.add('18');
  if (facts.ageGroups.some(g => /older|senior|geriatric/i.test(g))) allowedNumbers.add('65');
  const factText = [
    facts.phone, facts.email, facts.bookingUrl, facts.bio, facts.tagline, facts.education, facts.officeHours,
    ...facts.specialties, ...facts.insurances, ...facts.feeModels, ...facts.ageGroups, ...facts.languages,
    ...facts.testimonials.map(t => `${t.name} ${t.quote} ${t.context ?? ''}`),
  ].filter(Boolean).join(' ');
  for (const m of factText.matchAll(/\d+/g)) allowedNumbers.add(m[0]);

  const allowedStates = new Set<string>();
  if (facts.state) allowedStates.add(facts.state.toUpperCase());
  facts.telehealthStates.forEach(s => allowedStates.add(s.toUpperCase()));
  const allowedInsurers = facts.insurances.map(i => i.toLowerCase());

  for (const page of doc.pages) {
    page.sections.forEach((section, idx) => {
      const where = `${page.slug || 'home'}#${idx}:${section.kind}`;
      const text = sectionStrings(section).join(' \n ');

      // Numbers (ignore times like 9:00, percentages are never allowed, ages ranges allowed if in ageGroups)
      for (const m of text.matchAll(/(?<![\w:$])(\d{1,4})(?![\d:])/g)) {
        const n = m[1];
        if (allowedNumbers.has(n)) continue;
        issues.push(`${where}: unsupported number "${n}" (context: …${text.slice(Math.max(0, m.index! - 30), m.index! + 30).replace(/\s+/g, ' ')}…)`);
      }
      if (/\d+\s?%/.test(text)) issues.push(`${where}: percentage claim present`);
      if (/\$\s?\d/.test(text) && !/\$\s?\d/.test(factText)) issues.push(`${where}: price stated but no price in profile`);

      // Insurers
      for (const insurer of KNOWN_INSURERS) {
        if (new RegExp(`\\b${insurer.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text)) {
          const squash = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
          const okFact = allowedInsurers.some(a => squash(a).includes(squash(insurer)) || squash(insurer).includes(squash(a)));
          if (!okFact) issues.push(`${where}: insurer "${insurer}" not in profile`);
        }
      }

      // States (full names and standalone abbreviations)
      for (const [abbr, name] of Object.entries(US_STATES)) {
        const nameHit = new RegExp(`\\b${name}\\b`).test(text);
        const abbrHit = new RegExp(`,\\s${abbr}\\b`).test(text); // "City, TX" style only — bare abbreviations collide with words
        if ((nameHit || abbrHit) && !allowedStates.has(abbr)) {
          // Washington DC / Washington state ambiguity: allow when 'Washington' appears in city
          if (name === 'Washington' && /washington/i.test(facts.city)) continue;
          issues.push(`${where}: state "${name}" not in profile`);
        }
      }

      // Credentials invented
      const credRe = /\b(MD|DO|PhD|PsyD|LCSW|LMFT|LPC|DNP|FNP-BC|PMHNP-BC|PMHNP|ANP|AGNP|CRNP|APRN|RN)\b/g;
      for (const m of text.matchAll(credRe)) {
        const cred = m[1];
        const known = facts.credentials.some(c => c.toUpperCase().includes(cred.toUpperCase()));
        if (!known && !/education|school|university|college/i.test(factText)) issues.push(`${where}: credential "${cred}" not in profile`);
      }

      // Testimonials without supplied testimonials
      if (section.kind === 'testimonials' && facts.testimonials.length === 0) issues.push(`${where}: testimonials section without real testimonials`);
    });
  }
  return Array.from(new Set(issues));
}

async function runFixture(fx: Fixture): Promise<FixtureResult> {
  const started = Date.now();
  try {
    const out = await generateSiteDocument(fx.facts, fx.answers);
    const doc = out.document;
    fs.writeFileSync(path.join(OUT, 'documents', `${fx.id}.json`), JSON.stringify({ document: doc, brief: out.brief, trace: out.trace }, null, 2));
    const lint = lintSiteDocument(doc, { knownNumbers: fx.facts.yearsExperience ? [fx.facts.yearsExperience] : [], hasRealTestimonials: fx.facts.testimonials.length > 0 });
    const grounding = groundingAudit(doc, fx.facts);
    const sections = doc.pages.reduce((n, p) => n + p.sections.length, 0);
    const words = wordCount(doc.pages.flatMap(p => p.sections.flatMap(sectionStrings)));
    const retries = out.trace.brief.retries + out.trace.pages.reduce((n, p) => n + p.retries, 0);
    return {
      id: fx.id,
      ok: lint.ok && grounding.length === 0,
      lintOk: lint.ok,
      lintScore: lint.score,
      lintErrors: lint.errors.map(f => `${f.page}${f.section != null ? `#${f.section}` : ''} [${f.rule}] ${f.message}`),
      lintWarnings: lint.warnings.map(f => `${f.page}${f.section != null ? `#${f.section}` : ''} [${f.rule}] ${f.message}`),
      grounding,
      pages: doc.pages.length,
      sections,
      words,
      retries,
      repairedPages: out.trace.pages.filter(p => p.repaired).length,
      totalMs: Date.now() - started,
    };
  } catch (err) {
    return {
      id: fx.id, ok: false, lintOk: false, lintScore: 0, lintErrors: [], lintWarnings: [], grounding: [], pages: 0, sections: 0, words: 0, retries: 0, repairedPages: 0,
      totalMs: Date.now() - started, error: err instanceof Error ? `${err.message}${(err as { issues?: unknown }).issues ? ` :: ${JSON.stringify((err as { issues?: unknown }).issues).slice(0, 600)}` : ''}` : String(err),
    };
  }
}

async function main() {
  if (!process.env.ABACUSAI_API_KEY) throw new Error('ABACUSAI_API_KEY missing — run with --require dotenv/config from nextjs_space');
  fs.mkdirSync(path.join(OUT, 'documents'), { recursive: true });
  const dir = path.resolve(__dirname, '../fixtures/practices');
  const fixtures: Fixture[] = fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const selected = ONLY ? fixtures.filter(f => f.id === ONLY) : fixtures;
  console.log(`[gate] ${selected.length} fixture(s) → ${OUT}`);

  const results: FixtureResult[] = [];
  // two at a time to stay under provider rate limits
  for (let i = 0; i < selected.length; i += 2) {
    const batch = selected.slice(i, i + 2);
    const res = await Promise.all(batch.map(runFixture));
    for (const r of res) {
      results.push(r);
      console.log(`[gate] ${r.id.padEnd(22)} ${r.ok ? 'PASS' : 'FAIL'} lint=${r.lintScore} errors=${r.lintErrors.length} warnings=${r.lintWarnings.length} grounding=${r.grounding.length} pages=${r.pages} words=${r.words} retries=${r.retries} ${Math.round(r.totalMs / 1000)}s${r.error ? ` ERROR: ${r.error.slice(0, 200)}` : ''}`);
    }
  }

  const passed = results.filter(r => r.ok).length;
  const gate = passed >= Math.min(9, results.length);
  const summary = {
    generatedAt: new Date().toISOString(),
    fixtures: results.length,
    passed,
    gate: gate ? 'PASS' : 'FAIL',
    avgLintScore: Math.round(results.reduce((n, r) => n + r.lintScore, 0) / Math.max(1, results.length)),
    avgSeconds: Math.round(results.reduce((n, r) => n + r.totalMs, 0) / Math.max(1, results.length) / 1000),
    totalRetries: results.reduce((n, r) => n + r.retries, 0),
    results,
  };
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(summary, null, 2));

  const md = [
    `# Website quality gate — ${summary.generatedAt}`,
    '',
    `**Gate: ${summary.gate}** — ${passed}/${results.length} fixtures pass (lint ok + zero grounding violations). Avg lint score ${summary.avgLintScore}/100, avg ${summary.avgSeconds}s per site, ${summary.totalRetries} schema retries total.`,
    '',
    '| Fixture | Result | Lint | Errors | Warnings | Grounding | Pages | Words | Retries | Time |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...results.map(r => `| ${r.id} | ${r.ok ? '✅' : '❌'} | ${r.lintScore} | ${r.lintErrors.length} | ${r.lintWarnings.length} | ${r.grounding.length} | ${r.pages} | ${r.words} | ${r.retries} | ${Math.round(r.totalMs / 1000)}s |`),
    '',
    '## Findings',
    ...results.flatMap(r => {
      const lines = [`### ${r.id}`];
      if (r.error) lines.push(`- ERROR: ${r.error}`);
      r.lintErrors.forEach(e => lines.push(`- lint error: ${e}`));
      r.grounding.forEach(g => lines.push(`- grounding: ${g}`));
      r.lintWarnings.slice(0, 8).forEach(w => lines.push(`- warning: ${w}`));
      if (r.lintWarnings.length > 8) lines.push(`- … ${r.lintWarnings.length - 8} more warnings`);
      if (lines.length === 1) lines.push('- clean');
      lines.push('');
      return lines;
    }),
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'summary.md'), md);
  console.log(`[gate] ${summary.gate} ${passed}/${results.length} → ${path.join(OUT, 'summary.md')}`);
  process.exit(gate ? 0 : 1);
}

main().catch(err => { console.error(err); process.exit(1); });
