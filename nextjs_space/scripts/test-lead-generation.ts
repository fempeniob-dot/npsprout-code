import assert from 'node:assert/strict';
import { SearchInput, normalizeRegistryRecord, validNpi, normalizeMapCandidate, salesSignals, verificationStatus, csvCell, safePublicUrl } from '../lib/lead-generation/core';
import { searchRegistry } from '../lib/lead-generation/registry';
import { workerRequest, LeadGenerationError } from '../lib/lead-generation/worker';

async function main() {
  let checks = 0;
  function check(test: () => void) { test(); checks++; }
  const filters = SearchInput.parse({ state: 'tx', city: 'Austin' });
  const record = { number: '1234567893', enumeration_type: 'NPI-1', basic: { first_name: 'Test', last_name: 'Provider', status: 'A' }, addresses: [{ address_purpose: 'LOCATION', address_1: '123 Main St', city: 'Austin', state: 'TX', postal_code: '78701' }], taxonomies: [{ code: '363LP0808X' }] };
  check(() => assert.equal(filters.state, 'TX'));
  check(() => assert.equal(validNpi('1234567893'), true));
  check(() => assert.equal(validNpi('1234567898'), false));
  check(() => assert.equal(normalizeRegistryRecord(record, filters)?.taxonomy, '363LP0808X'));
  check(() => assert.equal(normalizeRegistryRecord({ ...record, taxonomies: [{ code: '2084P0800X' }] }, filters), null));
  check(() => assert.equal(normalizeRegistryRecord({ ...record, enumeration_type: 'NPI-2' }, filters), null));
  check(() => assert.equal(normalizeRegistryRecord({ ...record, basic: { ...record.basic, status: 'D' } }, filters), null));
  check(() => assert.equal(normalizeRegistryRecord(record, { ...filters, city: 'Dallas' }), null));
  check(() => assert.equal(normalizeRegistryRecord(record, { ...filters, postalCode: '90210' }), null));
  check(() => assert.equal(normalizeRegistryRecord({ ...record, number: undefined, npi: record.number, enumeration_type: 'Individual', basic: [record.basic] }, filters)?.name, 'Test Provider'));
  check(() => assert.equal(normalizeRegistryRecord({ ...record, addresses: [] })?.npi, record.number));
  check(() => assert.equal(normalizeRegistryRecord({ ...record, addresses: [] }, filters), null));
  check(() => assert.equal(SearchInput.safeParse({ state: 'XX' }).success, false));
  check(() => assert.equal(SearchInput.safeParse({ state: 'TX', skip: 1001 }).success, false));
  check(() => assert.equal(SearchInput.safeParse({ state: 'TX', postalCode: '123' }).success, false));
  check(() => assert.deepEqual(salesSignals({}), { signals: [], score: 0 }));
  check(() => assert.equal(salesSignals({ mapsCheckedAt: '2026-01-01', website: null, reviewCount: 0, rating: null }).score, 60));
  check(() => assert.equal(salesSignals({ mapsCheckedAt: '2026-01-01', website: 'https://example.com', reviewCount: 100, rating: 4.5 }).score, 0));
  check(() => assert.equal(salesSignals({ mapsCheckedAt: '2026-01-01', reviewCount: 5, rating: 3.5 }).score, 80));
  check(() => assert.equal(verificationStatus({ is_reachable: 'safe' }).status, 'unknown'));
  check(() => assert.equal(verificationStatus({ is_reachable: 'safe', smtp: { is_deliverable: true, is_catch_all: true } }).status, 'risky'));
  check(() => assert.equal(verificationStatus({ is_reachable: 'safe', smtp: { is_deliverable: true } }).status, 'safe'));
  check(() => assert.equal(verificationStatus({ is_reachable: 'invalid' }).status, 'invalid'));
  check(() => assert.equal(verificationStatus({}).status, 'unknown'));
  check(() => assert.equal(safePublicUrl('javascript:alert(1)'), null));
  check(() => assert.equal(safePublicUrl('http://127.0.0.1:3000'), null));
  check(() => assert.equal(safePublicUrl('https://user:password@example.com'), null));
  check(() => assert.equal(csvCell('=HYPERLINK("bad")'), '"\'=HYPERLINK(""bad"")"'));
  const candidate = normalizeMapCandidate({ title: 'Test', link: 'https://www.google.com/maps/place/Test', website: 'javascript:bad', review_count: 0, review_rating: 0, emails: ['PUBLIC@example.com', 'public@example.com', 'invalid'] });
  check(() => assert.equal(candidate?.website, null));
  check(() => assert.equal(candidate?.reviewCount, 0));
  check(() => assert.deepEqual(candidate?.emails, ['public@example.com']));
  check(() => assert.equal(normalizeMapCandidate({ title: 'Test', link: 'https://evil.example.com' }), null));
  const fakeFetch = async () => Response.json({ result_count: 2, results: [record, record] });
  const result = await searchRegistry(filters, fakeFetch as typeof fetch);
  check(() => assert.equal(result.leads.length, 1));
  check(() => assert.equal(result.nextSkip, null));
  const full = await searchRegistry({ ...filters, skip: 1000 }, (async () => Response.json({ results: Array(200).fill(record) })) as typeof fetch);
  check(() => assert.equal(full.limited, true));
  check(() => assert.equal(full.nextSkip, null));
  await assert.rejects(() => searchRegistry(filters, (async () => new Response('rate limit', { status: 429 })) as typeof fetch), (e: unknown) => e instanceof LeadGenerationError && e.status === 429); checks++;
  await assert.rejects(() => searchRegistry(filters, (async () => new Response('<html>gateway</html>')) as typeof fetch), /non-JSON/); checks++;
  await assert.rejects(() => searchRegistry(filters, (async () => Response.json({ unexpected: true })) as typeof fetch), /unexpected result/); checks++;
  if (!process.env.LEADGEN_WORKER_URL) { await assert.rejects(() => workerRequest('/v1/health'), (e: unknown) => e instanceof LeadGenerationError && e.status === 503); checks++; }
  console.log(`Lead generation: ${checks} assertions passed.`);
  if (process.argv.includes('--live')) {
    const live = await searchRegistry(filters);
    assert(live.leads.length > 0, 'Live search must yield actual PMHNPs.');
    assert(live.leads.every(r => r.taxonomy === '363LP0808X' && r.state === 'TX' && r.city.toLowerCase() === 'austin'));
    console.log(JSON.stringify({ liveSource: 'CMS NPI API', query: 'Individual PMHNP / Austin, TX', raw: live.rawCount, accepted: live.leads.length, nextSkip: live.nextSkip }));
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
