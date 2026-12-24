/**
 * Contact-detail finder checks (Phase 6, step 29). Pure functions only — no
 * database, no network. Run: `yarn tsx scripts/check-enrichment.ts`
 */
import assert from 'node:assert/strict';
import { extractPage, cleanEmail } from '../lib/enrichment/extract';
import { classifyEmail, emailPreference, EMAIL_TYPE_LABEL } from '../lib/enrichment/email-classify';
import { classifyUrl, looksLikeListingPath } from '../lib/enrichment/classify-url';
import { buildSubject, looksLikeOrg } from '../lib/enrichment/identity';
import { compareEnrichmentFields } from '../lib/enrichment/sort';
import { MERGE_FIELDS as BLOCKS } from '../lib/outreach/merge-fields';
import { MERGE_FIELDS as RESOLVER_FIELDS, buildMergeContext, resolveMergeFields } from '../lib/outreach/render';

let passed = 0;
function ok(label: string, cond: boolean, detail?: string) {
  assert.ok(cond, `${label}${detail ? ` — ${detail}` : ''}`);
  passed++;
}

// ---------- 1. Email extraction from a sample practice page ----------
{
  const html = `<!doctype html><html><head><title>Riverside Family Medicine | Contact</title>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"MedicalClinic","name":"Riverside Family Medicine","email":"referrals@riversidefm.com","telephone":"+1-503-555-0142","address":{"@type":"PostalAddress","streetAddress":"1200 River Rd Suite 4","addressLocality":"Portland","addressRegion":"OR","postalCode":"97201"}}</script>
  </head><body>
  <h1>Contact Riverside Family Medicine</h1>
  <p>Email Dr. Jane Smith: <a href="mailto:jsmith@riversidefm.com?subject=Hello">jsmith@riversidefm.com</a></p>
  <p>General inquiries: office [at] riversidefm [dot] com</p>
  <p>Protected: <a href="/cdn-cgi/l/email-protection#8bedf9e4e5ffcbf9e2fdeef9f8e2efeeede6a5e8e4e6">[email protected]</a></p>
  <p>Fax: (503) 555-0199 &nbsp; Phone: (503) 555-0142</p>
  <img src="logo@2x.png" alt="logo"> <span>noreply@riversidefm.com</span> <span>test@example.com</span>
  <a href="/about-us">About us</a> <a href="/providers">Our providers</a> <a href="https://facebook.com/riversidefm">Facebook</a> <a href="/blog">Blog</a>
  </body></html>`;
  const page = extractPage(html, new URL('https://www.riversidefm.com/contact'));
  const emails = page.emails.map((e) => e.email);
  ok('extract: mailto email found', emails.includes('jsmith@riversidefm.com'), emails.join(','));
  ok('extract: JSON-LD email found', emails.includes('referrals@riversidefm.com'), emails.join(','));
  ok('extract: obfuscated [at]/[dot] email decoded', emails.includes('office@riversidefm.com'), emails.join(','));
  ok('extract: junk noreply/example addresses dropped', !emails.includes('noreply@riversidefm.com') && !emails.includes('test@example.com'), emails.join(','));
  ok('extract: image filenames are not emails', !emails.some((e) => e.endsWith('.png')), emails.join(','));
  ok('extract: phone found, fax line skipped', page.phones.some((p) => p.e164.endsWith('5550142')) && !page.phones.some((p) => p.e164.endsWith('5550199')), page.phones.map((p) => p.e164).join(','));
  ok('extract: JSON-LD address found', page.addresses.some((a) => a.includes('1200 River Rd') && a.includes('Portland')), page.addresses.join(' | '));
  const links = page.links.map((u) => u.pathname);
  ok('extract: same-site about/providers links kept, blog + facebook dropped', links.includes('/about-us') && links.includes('/providers') && !links.includes('/blog') && page.links.every((u) => u.hostname.endsWith('riversidefm.com')), links.join(','));
  ok('extract: cleanEmail strips mailto/query/trailing punctuation', cleanEmail('mailto:Front.Desk@Clinic.org?subject=x') === 'front.desk@clinic.org' && cleanEmail('a@b.com.') === 'a@b.com');
  ok('extract: cleanEmail rejects placeholders', cleanEmail('john.doe@yourdomain.com') === null && cleanEmail('user@sentry.io') === null);
}

// ---------- 2. Email classification + preference ----------
{
  const ctx = { siteHost: 'www.riversidefm.com', first: 'Jane', last: 'Smith' };
  const named = classifyEmail('jsmith@riversidefm.com', ctx);
  const referral = classifyEmail('referrals@riversidefm.com', ctx);
  const general = classifyEmail('office@riversidefm.com', ctx);
  const other = classifyEmail('bob.jones@riversidefm.com', ctx);
  const personal = classifyEmail('janesmith.np@gmail.com', ctx);
  const personalOther = classifyEmail('randomperson@yahoo.com', ctx);
  const billing = classifyEmail('billing@riversidefm.com', ctx);
  ok('classify: named business email', named.type === 'business_named' && named.namesContact && named.onSiteDomain);
  ok('classify: referrals@ is a business inbox with referral role', referral.type === 'business_general' && referral.roleKind === 'referral');
  ok('classify: office@ is general', general.type === 'business_general' && general.roleKind === 'general');
  ok('classify: other staff member is business_general without role', other.type === 'business_general' && other.roleKind === null && !other.namesContact);
  ok('classify: gmail is personal and labeled', personal.type === 'personal' && personal.freemail && EMAIL_TYPE_LABEL.personal.toLowerCase().includes('personal'));
  ok('classify: dr-prefixed local names the person', classifyEmail('drsmith@riversidefm.com', ctx).namesContact);
  ok('classify: off-site domain flagged', !classifyEmail('jsmith@otherclinic.com', ctx).onSiteDomain);
  const order = [named, referral, general, personal, other, personalOther, billing].map(emailPreference);
  ok('preference: named < referral < general < personal-named < other-staff < personal < low-value', order.every((v, i) => i === 0 || v > order[i - 1]), order.join(','));
}

// ---------- 3. Website confirmation helpers (URL buckets) ----------
{
  ok('url: practice site is a candidate', classifyUrl('https://www.riversidefm.com/') === 'candidate');
  ok('url: wixsite customer page stays candidate', classifyUrl('https://riversidefm.wixsite.com/home') === 'candidate');
  ok('url: healthgrades is a directory', classifyUrl('https://www.healthgrades.com/physician/dr-jane-smith') === 'directory');
  ok('url: rymaps listing aggregator is a directory', classifyUrl('https://rymaps.com/or/portland/riverside') === 'directory');
  ok('url: NPI mirror is blocked', classifyUrl('https://npino.com/npi/1234567890') === 'blocked');
  ok('url: people-search is blocked', classifyUrl('https://www.spokeo.com/Jane-Smith') === 'blocked');
  ok('url: facebook is social', classifyUrl('https://www.facebook.com/riversidefm') === 'social');
  ok('url: PDF is blocked', classifyUrl('https://riversidefm.com/forms/intake.pdf') === 'blocked');
  ok('url: .gov is blocked', classifyUrl('https://health.oregon.gov/providers') === 'blocked');
  ok('url: garbage string is blocked', classifyUrl('not a url') === 'blocked');
  ok('url: hospital find-a-doctor page is a listing path', looksLikeListingPath(new URL('https://bighospital.org/find-a-doctor/jane-smith')));
  ok('url: providers index is a listing path', looksLikeListingPath(new URL('https://bighospital.org/providers/')));
  ok('url: a provider bio page is not a listing path', !looksLikeListingPath(new URL('https://riversidefm.com/our-team/jane-smith')));
}

// ---------- 4. Name / organisation handling ----------
{
  const person = buildSubject({ name: 'Dr. Jane A. Smith, MD', practiceName: 'Riverside Family Medicine, LLC', city: 'Portland', state: 'or', zipCode: '97201-1234', phone: '(503) 555-0142' });
  ok('identity: person first/last parsed', person.first === 'jane' && person.last === 'smith', `${person.first}/${person.last}`);
  ok('identity: org name kept', person.orgName === 'Riverside Family Medicine, LLC');
  ok('identity: distinctive org token is riverside', person.orgKeyTokens.includes('riverside') && !person.orgKeyTokens.includes('medicine') && !person.orgKeyTokens.includes('llc'), person.orgKeyTokens.join(','));
  ok('identity: state upper-cased, zip trimmed to 5', person.state === 'OR' && person.zip === '97201');
  ok('identity: phone normalised to digits', !!person.phone && /5550142$/.test(person.phone), person.phone ?? 'null');
  const org = buildSubject({ name: 'Cascade Behavioral Health Center', address: '55 Main St, Bend, OR 97701' });
  ok('identity: organisation-looking name has no person', looksLikeOrg('Cascade Behavioral Health Center') && org.personName === null && org.orgName === 'Cascade Behavioral Health Center');
  ok('identity: city/state/zip read from an address line', org.city === 'Bend' && org.state === 'OR' && org.zip === '97701', `${org.city}/${org.state}/${org.zip}`);
  ok('identity: plain person name is not an org', !looksLikeOrg('Maria Lopez'));
}

// ---------- 5. Found-details ordering ----------
{
  const rows = [
    { field: 'npi', status: 'review', confidence: 'high' },
    { field: 'email', status: 'review', confidence: 'low' },
    { field: 'email', status: 'applied', confidence: 'high' },
    { field: 'phone', status: 'verified', confidence: 'medium' },
    { field: 'email', status: 'review', confidence: 'high' },
    { field: 'email', status: 'rejected', confidence: 'high' },
    { field: 'website', status: 'review', confidence: 'high' },
  ];
  const sorted = [...rows].sort(compareEnrichmentFields).map((r) => `${r.field}:${r.status}:${r.confidence}`);
  ok('sort: email first, applied before review, high before low, rejected last within field', sorted.join(' ') === 'email:applied:high email:review:high email:review:low email:rejected:high phone:verified:medium website:review:high npi:review:high', sorted.join(' '));
}

// ---------- 6. Outreach blocks stay in sync with the resolver (Phase 5) ----------
{
  const resolver = new Set<string>(RESOLVER_FIELDS);
  const missing = BLOCKS.filter((b) => !resolver.has(b.key)).map((b) => b.key);
  ok('blocks: every palette block has a resolver field', missing.length === 0, missing.join(','));
  const detailBlocks = BLOCKS.filter((b) => ['phone', 'website', 'address'].includes(b.key));
  ok('blocks: their phone/website/address blocks exist with fallbacks', detailBlocks.length === 3 && detailBlocks.every((b) => b.group === 'recipient' && !!b.defaultFallback));
  const identity = { senderName: 'Maya Ortiz', senderFirstName: 'Maya', credentials: 'FNP-C', practiceName: 'Ortiz Family Medicine', specialty: 'Family medicine', phone: '', website: '', bookingLink: '', postalAddress: '1 Main St', logoUrl: null, headshotUrl: null, brandColor: '#6f5fb5', email: 'maya@example.test' } as unknown as Parameters<typeof buildMergeContext>[1];
  const withDetails = buildMergeContext({ name: 'Jane Smith', phone: '(503) 555-0142', website: 'https://www.riversidefm.com/', address: '1200 River Rd', city: 'Portland', state: 'OR' }, identity);
  ok('blocks: details fill from the contact record', withDetails.phone === '(503) 555-0142' && withDetails.website === 'www.riversidefm.com' && withDetails.address === '1200 River Rd, Portland, OR', JSON.stringify([withDetails.phone, withDetails.website, withDetails.address]));
  const tpl = detailBlocks.map((b) => `{{${b.key}|${b.defaultFallback}}}`).join(' / ');
  const empty = resolveMergeFields(tpl, buildMergeContext({ name: 'Jane Smith' }, identity));
  ok('blocks: missing details use the fallback and never block a send', empty.unresolved.length === 0 && empty.text === 'your office / your website / your practice', empty.text);
}

console.log(`PASS check-enrichment: ${passed} checks (extraction, classification, website buckets, identity, ordering, outreach blocks)`);
