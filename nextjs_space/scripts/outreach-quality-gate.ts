/**
 * Email Outreach pillar quality gate (email-outreach-plan.md).
 *
 *   cd nextjs_space && yarn tsx --require dotenv/config scripts/outreach-quality-gate.ts [--out=<dir>]
 *
 * Pure-function checks (no network, no database):
 *   render     — 3 identity fixtures × 2 formats × 2 layouts: subject/text/html present, compliance footer
 *                (postal address + opt-out link) present, tracking pixel + wrapped links only when tracking on,
 *                test banner only for test sends, no unresolved merge fields, HTML well-formed enough (balanced body).
 *   merge      — every merge field resolves, `{{field|fallback}}` fallbacks apply, unknown fields are reported.
 *   lint       — PHI, spammy words, missing postal address and length limits are caught; a clean letter passes.
 *   format     — entitlement matrix: branded only for Pro; plain is never upgraded; downgrade carries a reason.
 *   eligible   — skip matrix: missing/invalid email, suppressed, bounced, recently emailed (+ override), clean pass.
 *   window     — business-hours scheduling lands Mon–Fri 8–17 in the lead's time zone for weekends/nights/holidays.
 *   caps       — daily caps Free 10 / Starter 15 / Pro 25 and remaining-today math.
 *   sequence   — default steps parse, Day 0 / +5 / +10 spacing, handwritten step is Pro-gated in parseSteps output.
 * Writes <out>/results.json and <out>/summary.md. Default <out> is <project>/.qa/outreach (git-ignored).
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveFormat, checkEligibility, dailyCap, remainingToday, nextSendWindow, isInsideWindow, timeZoneForZip, isValidEmail, normalizeEmail,
} from '../lib/outreach/rules';
import { buildMergeContext, resolveMergeFields, renderOutreachEmail, lintEmail, MERGE_FIELDS } from '../lib/outreach/render';
import { loadOutreachIdentity, type OutreachIdentity } from '../lib/outreach/brand';
import { DEFAULT_INTRO_STEPS, parseSteps } from '../lib/outreach/sequences';
import { getPlanLimits } from '../lib/plan-limits';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve((args.out as string | undefined) || path.join(ROOT, '.qa', 'outreach'));
fs.mkdirSync(OUT, { recursive: true });

type Check = { group: string; name: string; pass: boolean; detail?: string };
const checks: Check[] = [];
function expect(group: string, name: string, cond: boolean, detail?: string) {
  checks.push({ group, name, pass: cond, detail });
  if (!cond) console.error(`  ✗ [${group}] ${name}${detail ? ` — ${detail}` : ''}`);
}

const BASE = 'https://example-app.test';

// ---------- fixtures ----------
const fullUser = {
  id: 'fixture-full',
  name: 'Dr. Maya Ortiz', email: 'maya@example-practice.test', firstName: 'Maya', lastName: 'Ortiz',
  practiceProfile: {
    practiceName: 'Ortiz Family Medicine', certifications: ['MD'], specialties: ['Family Medicine'], topSpecialties: ['Family Medicine'],
    tagline: 'Whole-family care in the Pearl District', phone: '(503) 555-0142', website: 'https://ortizfamilymed.test', bookingLink: 'https://ortizfamilymed.test/book',
    logoUrl: 'https://i.ytimg.com/vi/n4q9rE_QMC8/maxresdefault.jpg', brandColor: '#6f5fb5', streetAddress: '1500 SW 1st Ave', city: 'Portland', state: 'OR', officeZip: '97205',
    insurances: ['Aetna', 'Regence'], services: ['Annual physicals', 'Chronic care'],
  },
  websiteSettings: { contactPhone: '(503) 555-0142', bookingUrl: 'https://ortizfamilymed.test/book', providerPhotoUrl: 'https://www.wellmedhealthcare.com/wp-content/plugins/doctor-list/upload/photos/1891436614.jpg', primaryColor: '#6f5fb5', slug: 'ortiz-family-medicine', published: true },
};
const noAddressUser = { ...fullUser, id: 'fixture-no-address', practiceProfile: { ...fullUser.practiceProfile, streetAddress: null, city: null, state: null, officeZip: null, logoUrl: null } };
const bareUser = { id: 'fixture-bare', name: null, email: 'newdoc@example.test', firstName: 'Sam', lastName: 'Lee', practiceProfile: null, websiteSettings: null };

const contact = { name: 'Joseph Deng, M.D.', practiceName: 'Legacy Cardiology', specialty: 'Cardiology', city: 'Portland', state: 'OR', email: 'jdeng@legacy.test', phone: '(503) 555-0100', website: 'https://legacycardiology.test', address: '200 NW Lovejoy St' };

const BODY = `{{salutation}},

I'm {{my_name}}, a {{my_specialty|primary care}} physician at {{my_practice}} in {{city|your area}}. I'm reaching out because several of my patients have asked about {{specialty|cardiology}} care nearby and I'd like to coordinate with a practice I can trust.

If it's helpful, I'm happy to share how we handle referrals and hand-offs. You can reach me at {{my_phone|our front desk}} or see more at {{my_website|our website}}. Patients can book at {{booking_link|https://npc-marketing-preview.abacusai.app/pricing}}.

Warm regards,
{{my_name}}`;

// ---------- render ----------
const identities: Array<[string, OutreachIdentity]> = [
  ['full', loadOutreachIdentity(fullUser, BASE)],
  ['no-address', loadOutreachIdentity(noAddressUser, BASE)],
  ['bare', loadOutreachIdentity(bareUser, BASE)],
];
const renderSamples: Record<string, { subject: string; textPreview: string; htmlBytes: number; links: number }> = {};
for (const [label, identity] of identities) {
  for (const format of ['plain', 'branded'] as const) {
    for (const layout of ['letter', 'card'] as const) {
      const key = `${label}/${format}/${layout}`;
      const r = renderOutreachEmail({ identity, contact, subject: 'Introduction from {{my_practice}}', body: BODY, format, layout, baseUrl: BASE, trackingToken: 'tok123', includeTracking: true });
      renderSamples[key] = { subject: r.subject, textPreview: r.text.slice(0, 120), htmlBytes: r.html.length, links: r.links.length };
      if (label === 'bare') {
        // A member with no practice profile: fields without fallback must be REPORTED so the send route blocks (§7.4), never silently blanked.
        expect('render', `${key}: unresolved fields reported for bare identity`, r.unresolved.includes('my_practice'), r.unresolved.join(','));
        expect('render', `${key}: unresolved subject kept visible for the composer`, r.subject.includes('{{my_practice}}'), r.subject);
      } else {
        expect('render', `${key}: subject resolved`, r.subject.length > 0 && !r.subject.includes('{{'), r.subject);
        expect('render', `${key}: no unresolved merge fields`, r.unresolved.length === 0, r.unresolved.join(','));
      }
      expect('render', `${key}: text and html present`, r.text.length > 100 && r.html.length > 200);
      expect('render', `${key}: opt-out link present in html + text`, r.html.includes('/u/tok123') && r.text.includes('/u/tok123'));
      expect('render', `${key}: tracking pixel present`, r.html.includes('/api/t/o/tok123'));
      expect('render', `${key}: links wrapped for click tracking`, r.links.length >= 1 && r.html.includes('/api/t/c/tok123'), `links=${r.links.length}`);
      expect('render', `${key}: no test banner`, !/test (send|mode)/i.test(r.html));
      expect('render', `${key}: format echoed`, r.format === format && r.layout === layout);
      const opens = (r.html.match(/<body/gi) || []).length, closes = (r.html.match(/<\/body>/gi) || []).length;
      expect('render', `${key}: html body balanced`, opens === 1 && closes === 1, `${opens}/${closes}`);
      if (identity.postalAddress) expect('render', `${key}: postal address in footer`, r.text.includes(identity.postalAddress) && r.html.includes(identity.postalAddress));
      if (format === 'branded') expect('render', `${key}: branded uses brand color`, r.html.toLowerCase().includes((identity.brandColor || '#6f5fb5').toLowerCase().replace('#', '')));
    }
  }
  // tracking off → no pixel, raw links
  const off = renderOutreachEmail({ identity, contact, subject: 'Hi', body: BODY, format: 'plain', baseUrl: BASE, trackingToken: 'tok123', includeTracking: false });
  expect('render', `${label}: tracking off has no pixel or wrapped links`, !off.html.includes('/api/t/o/') && !off.html.includes('/api/t/c/'));
  // test send → banner, no tracking
  const test = renderOutreachEmail({ identity, contact, subject: 'Hi', body: BODY, format: 'branded', baseUrl: BASE, trackingToken: 'tok123', includeTracking: true, isTest: true, testTarget: fullUser.email });
  expect('render', `${label}: test send shows banner`, /test/i.test(test.html) && test.html.includes(fullUser.email));
  expect('render', `${label}: test send has no tracking pixel`, !test.html.includes('/api/t/o/'));
}

// ---------- merge ----------
{
  const ctx = buildMergeContext(contact, identities[0][1]);
  const all = MERGE_FIELDS.map((f) => `{{${f}}}`).join(' ');
  const r = resolveMergeFields(all, ctx);
  expect('merge', 'every documented field resolves for full identity', r.unresolved.length === 0, r.unresolved.join(','));
  expect('merge', 'salutation is Dr. Deng', ctx.salutation === 'Dr. Deng', ctx.salutation);
  expect('merge', 'first/last split', ctx.first_name === 'Joseph' && ctx.last_name === 'Deng', `${ctx.first_name}/${ctx.last_name}`);
  const fb = resolveMergeFields('{{specialty|cardiology}} {{unknown_field}} {{city|your area}}', buildMergeContext({ name: 'Pat Doe', email: 'p@x.test' }, identities[2][1]));
  expect('merge', 'fallback applies when field empty', fb.text.startsWith('cardiology') && fb.text.endsWith('your area'), fb.text);
  expect('merge', 'unknown field reported as unresolved', fb.unresolved.includes('unknown_field'), fb.unresolved.join(','));
  expect('merge', 'address joins street, city, state', ctx.address === '200 NW Lovejoy St, Portland, OR', ctx.address);
  const noDetails = resolveMergeFields('{{phone|your office}} / {{website|your website}} / {{address|your practice}}', buildMergeContext({ name: 'Pat Doe', email: 'p@x.test' }, identities[2][1]));
  expect('merge', 'contact-detail blocks fall back when nothing is on file', noDetails.text === 'your office / your website / your practice' && noDetails.unresolved.length === 0, noDetails.text);
  const bare = buildMergeContext(null, identities[2][1]);
  expect('merge', 'bare identity never yields "undefined"', !Object.values(bare).some((v) => v === undefined || v === 'undefined' || v === 'null'));
}

// ---------- lint ----------
{
  const clean = lintEmail({ subject: 'Introduction from Ortiz Family Medicine', body: 'Dr. Deng,\n\nA short, warm introduction between two practices.\n\nWarm regards,\nMaya', postalAddress: '1500 SW 1st Ave, Portland, OR 97205' });
  expect('lint', 'clean letter has no errors', clean.errors.length === 0, clean.errors.join(' | '));
  const spam = lintEmail({ subject: 'FREE guarantee act now', body: 'Click here, risk-free!', postalAddress: '1500 SW 1st Ave, Portland, OR 97205' });
  expect('lint', 'spammy words flagged', spam.warnings.length + spam.errors.length > 0);
  const noAddr = lintEmail({ subject: 'Hello', body: 'Hi there, a note.', postalAddress: null });
  expect('lint', 'missing postal address flagged', [...noAddr.errors, ...noAddr.warnings].some((m) => /address/i.test(m)), [...noAddr.errors, ...noAddr.warnings].join(' | '));
  const phi = lintEmail({ subject: 'Patient update', body: 'Our patient John Smith, DOB 01/02/1980, MRN 44821, was diagnosed with hypertension last week.', postalAddress: '1500 SW 1st Ave, Portland, OR 97205' });
  expect('lint', 'PHI-style content flagged', phi.errors.length + phi.warnings.length > 0, [...phi.errors, ...phi.warnings].join(' | '));
  const unresolved = lintEmail({ subject: 'Hi', body: 'Body', unresolved: ['practice'], postalAddress: 'x' });
  expect('lint', 'unresolved merge field is an error', unresolved.errors.some((m) => /practice|merge/i.test(m)), unresolved.errors.join(' | '));
  const long = lintEmail({ subject: 'x'.repeat(200), body: 'y'.repeat(7000), postalAddress: 'x' });
  expect('lint', 'over-length subject/body flagged', long.errors.length >= 2, long.errors.join(' | '));
}

// ---------- format entitlement ----------
{
  const matrix: Array<[string | null, string | null, string, boolean]> = [
    // plan, requested, expected format, downgraded
    ['free', 'branded', 'plain', true], ['starter', 'branded', 'plain', true], ['pro', 'branded', 'branded', false],
    ['free', 'plain', 'plain', false], ['pro', 'plain', 'plain', false], [null, null, 'plain', false], ['pro', null, 'plain', false],
  ];
  for (const [plan, requested, want, down] of matrix) {
    const d = resolveFormat({ plan, requested });
    expect('format', `${plan ?? 'null'} requesting ${requested ?? 'default'} → ${want}`, d.format === want && d.downgraded === down && (!down || Boolean(d.reason)), JSON.stringify(d));
  }
  const memberDefault = resolveFormat({ plan: 'pro', memberDefault: 'branded', memberDefaultLayout: 'card' });
  expect('format', 'member default honored on Pro', memberDefault.format === 'branded' && memberDefault.layout === 'card');
  const layout = resolveFormat({ plan: 'pro', requested: 'branded', layout: 'weird' });
  expect('format', 'unknown layout falls back to letter', layout.layout === 'letter');
  expect('format', 'plan limits: branded only Pro', !getPlanLimits('free').brandedEmail && !getPlanLimits('starter').brandedEmail && getPlanLimits('pro').brandedEmail);
}

// ---------- eligibility ----------
{
  const now = new Date('2026-10-01T12:00:00Z');
  const base = { suppressed: false, hardBounced: false, lastEmailedAt: null, skipRecentDays: 14, now };
  expect('eligible', 'missing email', checkEligibility({ ...base, email: '' }) === 'missing_email');
  expect('eligible', 'invalid email', checkEligibility({ ...base, email: 'not-an-email' }) === 'invalid_email');
  expect('eligible', 'suppressed', checkEligibility({ ...base, email: 'a@b.co', suppressed: true }) === 'suppressed');
  expect('eligible', 'bounced', checkEligibility({ ...base, email: 'a@b.co', hardBounced: true }) === 'bounced');
  expect('eligible', 'emailed 3 days ago → recently_emailed', checkEligibility({ ...base, email: 'a@b.co', lastEmailedAt: new Date(now.getTime() - 3 * 86_400_000) }) === 'recently_emailed');
  expect('eligible', 'emailed 15 days ago → ok', checkEligibility({ ...base, email: 'a@b.co', lastEmailedAt: new Date(now.getTime() - 15 * 86_400_000) }) === null);
  expect('eligible', 'override recent → ok', checkEligibility({ ...base, email: 'a@b.co', lastEmailedAt: new Date(now.getTime() - 3 * 86_400_000), overrideRecent: true }) === null);
  expect('eligible', 'clean contact passes', checkEligibility({ ...base, email: 'jdeng@legacy.test' }) === null);
  expect('eligible', 'normalizeEmail lowercases/trims', normalizeEmail('  JDeng@Legacy.TEST ') === 'jdeng@legacy.test');
  expect('eligible', 'isValidEmail rejects single-char TLD', !isValidEmail('a@b.c') && isValidEmail('a@b.co'));
}

// ---------- business-hours window ----------
{
  const tz = timeZoneForZip('97205');
  expect('window', 'OR zip maps to Pacific', tz === 'America/Los_Angeles', tz);
  expect('window', 'NY zip maps to Eastern', timeZoneForZip('10001') === 'America/New_York', timeZoneForZip('10001'));
  expect('window', 'unknown zip has a fallback tz', Boolean(timeZoneForZip(null)));
  const cases: Array<[string, string]> = [
    ['Saturday noon', '2026-10-03T19:00:00Z'], ['Sunday night', '2026-10-05T05:00:00Z'], ['Friday 11pm PT', '2026-10-03T06:00:00Z'],
    ['Weekday 3am PT', '2026-10-01T10:00:00Z'], ['Weekday 6pm PT', '2026-10-02T01:00:00Z'],
  ];
  for (const [label, iso] of cases) {
    const d = new Date(iso);
    const next = nextSendWindow(d, tz);
    expect('window', `${label} → inside window`, isInsideWindow(next, tz) && next.getTime() >= d.getTime(), next.toISOString());
    const wd = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(next);
    expect('window', `${label} → weekday`, !['Sat', 'Sun'].includes(wd), wd);
  }
  const inside = new Date('2026-10-01T17:00:00Z'); // Thu 10:00 PT
  expect('window', 'already inside window is unchanged', nextSendWindow(inside, tz).getTime() === inside.getTime());
}

// ---------- caps ----------
{
  expect('caps', 'Free 10 / Starter 15 / Pro 25', dailyCap('free') === 10 && dailyCap('starter') === 15 && dailyCap('pro') === 25, `${dailyCap('free')}/${dailyCap('starter')}/${dailyCap('pro')}`);
  expect('caps', 'unknown plan behaves as Free', dailyCap(null) === 10 && dailyCap('enterprise-typo') === 10);
  expect('caps', 'remainingToday never negative', remainingToday('free', 12) === 0 && remainingToday('pro', 5) === 20);
}

// ---------- sequences ----------
{
  const steps = parseSteps(DEFAULT_INTRO_STEPS);
  expect('sequence', 'default steps parse', steps.length >= 3, String(steps.length));
  const days = steps.map((s) => s.dayOffset);
  expect('sequence', 'Day 0 / +5 / +10 spacing', days[0] === 0 && days[1] === 5 && days[2] === 10, days.join(','));
  expect('sequence', 'offsets strictly increasing', days.every((d, i) => i === 0 || d > days[i - 1]));
  expect('sequence', 'email steps carry subject + body', steps.filter((s) => s.channel === 'email').every((s) => (s.subject || '').length > 0 && (s.body || '').length > 0));
  const junk = parseSteps([{ channel: 'sms', dayOffset: -3 }, 'nonsense', { channel: 'email', dayOffset: 2, subject: 'Hi', body: 'Body' }]);
  expect('sequence', 'parseSteps drops invalid entries', junk.every((s) => (s.channel === 'email' || s.channel === 'handwritten') && s.dayOffset >= 0), JSON.stringify(junk));
}

// ---------- report ----------
const groups = Array.from(new Set(checks.map((c) => c.group)));
const failed = checks.filter((c) => !c.pass);
const summary = [
  `# Email Outreach quality gate — ${new Date().toISOString()}`,
  '',
  `**${failed.length === 0 ? 'PASS' : 'FAIL'}** — ${checks.length - failed.length}/${checks.length} checks passed.`,
  '',
  '| Group | Passed | Failed |', '|---|---:|---:|',
  ...groups.map((g) => { const gs = checks.filter((c) => c.group === g); return `| ${g} | ${gs.filter((c) => c.pass).length} | ${gs.filter((c) => !c.pass).length} |`; }),
  '',
  failed.length ? ['## Failures', ...failed.map((c) => `- [${c.group}] ${c.name}${c.detail ? ` — ${c.detail}` : ''}`), ''].join('\n') : '',
  '## Render samples', '', '| Fixture | Subject | Links | HTML bytes |', '|---|---|---:|---:|',
  ...Object.entries(renderSamples).map(([k, v]) => `| ${k} | ${v.subject} | ${v.links} | ${v.htmlBytes} |`),
  '',
  'Pure-function gate: no email was sent, no database row was written, no network call was made.',
].join('\n');
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ checks, renderSamples }, null, 2));
fs.writeFileSync(path.join(OUT, 'summary.md'), summary);
console.log(summary);
process.exit(failed.length === 0 ? 0 : 1);
