import assert from 'node:assert/strict';
import { Resolver } from 'node:dns/promises';
import { serverCapabilities, searchMapsOnServer, scanWebsiteOnServer, checkEmailDomainOnServer, mergeWebsiteEmails } from '../lib/lead-generation/server';
import { fetchPageOnce } from '../lib/enrichment/safe-fetch';
import { EmailEvidence } from '../lib/lead-generation/core';

async function main() {
  let checks = 0;
  const check = (fn: () => void) => { fn(); checks++; };
  check(() => assert.equal(serverCapabilities().mode, 'same_server'));
  check(() => assert.equal(serverCapabilities().nationalSnapshot, false));
  check(() => assert.equal(serverCapabilities().mailboxVerification, false));
  const fixtureHost = 'https://fixture-clinic.test';
  let reads = 0;
  const scan = await scanWebsiteOnServer(fixtureHost, async input => {
    const url = new URL(String(input)); reads++;
    return { url, html: url.pathname === '/' ? '<body><a href="mailto:intake@fixture-clinic.test">Intake</a><a href="/contact">Contact</a><a href="https://other.test/about">Other</a></body>' : '<body>Contact intake@fixture-clinic.test or referrals@fixture-clinic.test</body>' };
  });
  check(() => assert.equal(reads, 2));
  check(() => assert.equal(scan.pagesRead, 2));
  check(() => assert.equal(scan.emails.length, 2));
  check(() => assert(scan.emails.every(e => e.status === 'unchecked')));
  check(() => assert.equal(scan.emails[1].sourceUrl, fixtureHost + '/contact'));
  const safeEmail: EmailEvidence = { ...scan.emails[0], status: 'safe', checkedAt: '2026-01-01T00:00:00Z' };
  const merged = mergeWebsiteEmails([safeEmail], scan.emails);
  check(() => assert.equal(merged.length, 2));
  check(() => assert.equal(merged[0].status, 'safe'));
  check(() => assert.equal(mergeWebsiteEmails([safeEmail], []).length, 1));
  let blockedCalls = 0;
  await assert.rejects(() => scanWebsiteOnServer(fixtureHost, async () => { blockedCalls++; throw new Error('Page unavailable (403)'); }), /No emails were saved/); checks++;
  check(() => assert.equal(blockedCalls, 1));
  await assert.rejects(() => scanWebsiteOnServer(fixtureHost, async () => ({ url: new URL('https://different.test'), html: '<body>intake@different.test</body>' })), /No emails were saved/); checks++;
  for (const url of ['http://127.0.0.1:3000', 'http://localhost', 'file:///etc/passwd', 'https://user:password@example.com', 'https://example.com:2200']) {
    await assert.rejects(() => fetchPageOnce(url), /Not a public website/); checks++;
  }
  const dns = (mx: () => Promise<any>, ipv4 = async () => [] as string[], ipv6 = async () => [] as string[]) => ({ resolveMx: mx, resolve4: ipv4, resolve6: ipv6 }) as unknown as Resolver;
  const err = (code: string) => Promise.reject(Object.assign(new Error(code), { code }));
  check(() => assert.equal(scan.warning, null));
  const ok = await checkEmailDomainOnServer('intake@fixture-clinic.test', dns(async () => [{ exchange: 'mx.fixture-clinic.test', priority: 10 }]));
  check(() => assert.equal(ok.status, 'unknown'));
  check(() => assert.match(ok.reason!, /domain check only/));
  const nullMx = await checkEmailDomainOnServer('intake@fixture-clinic.test', dns(async () => [{ exchange: '', priority: 0 }]));
  check(() => assert.equal(nullMx.status, 'invalid'));
  const missing = await checkEmailDomainOnServer('intake@fixture-clinic.test', dns(() => err('ENOTFOUND')));
  check(() => assert.equal(missing.status, 'invalid'));
  const timeout = await checkEmailDomainOnServer('intake@fixture-clinic.test', dns(() => err('ETIMEOUT')));
  check(() => assert.equal(timeout.status, 'unknown'));
  const fallback = await checkEmailDomainOnServer('intake@fixture-clinic.test', dns(() => err('ENODATA'), async () => ['1.1.1.1']));
  check(() => assert.equal(fallback.status, 'unknown'));
  const noRoute = await checkEmailDomainOnServer('intake@fixture-clinic.test', dns(() => err('ENODATA')));
  check(() => assert.equal(noRoute.status, 'invalid'));
  const unknownRoute = await checkEmailDomainOnServer('intake@fixture-clinic.test', dns(() => err('ENODATA'), () => err('ETIMEOUT'), () => err('ENODATA')));
  check(() => assert.equal(unknownRoute.status, 'unknown'));
  const invalid = await checkEmailDomainOnServer('not-email');
  check(() => assert.equal(invalid.status, 'invalid'));
  const originalKey = process.env.GOOGLE_PLACES_API_KEY;
  try {
    process.env.GOOGLE_PLACES_API_KEY = 'fixture-only-not-a-real-key';
    let calls = 0;
    const maps = await searchMapsOnServer('Test PMHNP', (async (url, options) => {
      calls++;
      assert.equal(String(url), 'https://places.googleapis.com/v1/places:searchText');
      assert(!String(url).includes('key='));
      assert.equal(JSON.parse(String(options?.body)).pageSize, 5);
      return Response.json({ places: [{ id: 'fixture', displayName: { text: 'Fixture practice' }, googleMapsUri: 'https://maps.google.com/?cid=123', websiteUri: fixtureHost, rating: 4.2, userRatingCount: 6 }] });
    }) as typeof fetch);
    check(() => assert.equal(calls, 1));
    check(() => assert.equal(maps.length, 1));
    check(() => assert.equal(maps[0].reviewCount, 6));
    check(() => assert.deepEqual(maps[0].emails, []));
    let failedCalls = 0;
    await assert.rejects(() => searchMapsOnServer('test', (async () => { failedCalls++; return new Response('blocked', { status: 403 }); }) as typeof fetch), /403/); checks++;
    check(() => assert.equal(failedCalls, 1));
    delete process.env.GOOGLE_PLACES_API_KEY;
    await assert.rejects(() => searchMapsOnServer('test'), /not configured/); checks++;
  } finally { if (originalKey === undefined) delete process.env.GOOGLE_PLACES_API_KEY; else process.env.GOOGLE_PLACES_API_KEY = originalKey; }
  console.log(JSON.stringify({ sameServerAssertions: checks, maps: 'fixtures only; no paid API calls', dataWrites: false }));
  if (process.argv.includes('--live')) {
    const verdict = await checkEmailDomainOnServer('domain-check@example.com');
    assert.equal(verdict.status, 'invalid');
    const absent = await checkEmailDomainOnServer('domain-check@does-not-exist.invalid');
    assert.equal(absent.status, 'invalid');
    const page = await scanWebsiteOnServer('https://example.com');
    assert.equal(page.pagesRead, 1); assert.equal(page.emails.length, 0);
    console.log(JSON.stringify({ liveDnsNullMx: verdict.status, liveDnsAbsentDomain: absent.status, liveWebsitePages: page.pagesRead, liveWebsiteEmails: page.emails.length, liveWebsite: 'https://example.com', paidServicesInvoked: false }));
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
