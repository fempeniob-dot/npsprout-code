/**
 * Key-less listing verification.
 *
 * Instead of a paid search API we read the public search pages of the
 * directories that serve plain HTML (Psychology Today, Healthgrades), use the
 * Google Places API for Business Profile (key already configured for the
 * referral finder), and the free NPI registry for the provider's official
 * name/address baseline. Directories that block server requests or render
 * only in the browser are reported as `checked: false` — we never guess.
 *
 * Every check returns an EvidenceRow so staff and members can see exactly
 * what was found, where, and when.
 */
import * as cheerio from 'cheerio';
import { PUBLISHERS, PUBLISHER_BY_SLUG, type Publisher } from './registry';
import { napScore, namesMatch, lastName, firstName, normalizePhone, phonesMatch, addressSimilarity, type MatchState, type NapExpected } from './nap';

export interface EvidenceRow {
  publisher: string;
  checked: boolean;
  found: boolean;
  foundUrl?: string;
  foundName?: string;
  foundPhone?: string;
  foundAddress?: string;
  snapshotAt: string;
  method: 'direct' | 'places' | 'serper' | 'npi' | 'staff' | 'url';
  nameMatch: MatchState;
  phoneMatch: MatchState;
  addressMatch: MatchState;
  napScore?: number;
  note?: string;
  error?: string;
}

export interface NpiRecord {
  npi: string;
  name: string;
  credential: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  address: string;
  taxonomy: string;
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const TIMEOUT_MS = 9000;

/** Publishers we can verify automatically without a paid key. */
export const DIRECT_CHECKABLE = ['psychologytoday', 'healthgrades', 'google'] as const;

export const UNCHECKABLE_REASON: Record<string, string> = {
  webmd: 'WebMD search renders only in the browser; paste your profile link and we verify it directly.',
  zocdoc: 'Zocdoc blocks automated lookups; paste your profile link and we verify it directly.',
  goodtherapy: 'GoodTherapy blocks automated lookups; paste your profile link and we verify it directly.',
  therapyden: 'TherapyDen blocks automated lookups; paste your profile link and we verify it directly.',
  apple: 'Apple Maps has no public search page; we verify from your Apple Business Connect link.',
  bing: 'Bing Places has no public search page; we verify from your listing link.',
  facebook: 'Facebook pages need a login to search; paste your Page link and we verify it directly.',
  mhmatch: 'Mental Health Match blocks automated lookups; paste your profile link and we verify it directly.',
  therapistcom: 'therapist.com blocks automated lookups; paste your profile link and we verify it directly.',
};

async function fetchHtml(url: string): Promise<{ ok: boolean; status: number; html: string; finalUrl: string }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-US,en;q=0.9' },
      redirect: 'follow',
      signal: ctrl.signal,
      cache: 'no-store',
    });
    const html = res.ok ? await res.text() : '';
    return { ok: res.ok, status: res.status, html, finalUrl: res.url || url };
  } catch (e: any) {
    return { ok: false, status: 0, html: '', finalUrl: url };
  } finally {
    clearTimeout(t);
  }
}

function now(): string { return new Date().toISOString(); }

function baseRow(publisher: string, method: EvidenceRow['method']): EvidenceRow {
  return { publisher, checked: true, found: false, snapshotAt: now(), method, nameMatch: 'unknown', phoneMatch: 'unknown', addressMatch: 'unknown' };
}

function finish(row: EvidenceRow, expected: NapExpected, found: { name?: string; phone?: string; address?: string; city?: string; state?: string }): EvidenceRow {
  const s = napScore(expected, found);
  return { ...row, found: true, foundName: found.name, foundPhone: found.phone, foundAddress: found.address, nameMatch: s.nameMatch, phoneMatch: s.phoneMatch, addressMatch: s.addressMatch, napScore: s.score };
}

function firstPhone(text: string): string | undefined {
  const m = text.match(/\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}\b/);
  return m ? m[0] : undefined;
}

// ---------------------------------------------------------------------------
// NPI registry (free, official)
// ---------------------------------------------------------------------------
export async function lookupNpi(name: string, state?: string | null): Promise<NpiRecord | null> {
  const first = firstName(name), last = lastName(name);
  if (!first || !last) return null;
  const p = new URLSearchParams({ version: '2.1', first_name: first, last_name: last, enumeration_type: 'NPI-1', limit: '20' });
  if (state) p.set('state', state.toUpperCase());
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`https://npiregistry.cms.hhs.gov/api/?${p.toString()}`, { headers: { Accept: 'application/json' }, signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) return null;
    const d = await res.json();
    const results: any[] = d?.results || [];
    if (!results.length) return null;
    const scored = results.map((r) => {
      const tax = (r.taxonomies || []).map((x: any) => String(x.desc || '')).join(' ').toLowerCase();
      let score = 0;
      if (tax.includes('psychiatric') || tax.includes('mental health')) score += 3;
      if (tax.includes('nurse practitioner')) score += 2;
      return { r, score };
    }).sort((a, b) => b.score - a.score);
    const r = scored[0].r;
    const basic = r.basic || {};
    const addr = (r.addresses || []).find((a: any) => a.address_purpose === 'LOCATION') || r.addresses?.[0] || {};
    const tax = (r.taxonomies || []).find((x: any) => x.primary) || r.taxonomies?.[0] || {};
    const title = (s: string) => s.toLowerCase().replace(/(^|[\s\-'])\S/g, (m) => m.toUpperCase());
    return {
      npi: String(r.number || ''),
      name: title(`${basic.first_name || ''} ${basic.last_name || ''}`.trim()),
      credential: String(basic.credential || ''),
      city: title(String(addr.city || '')),
      state: String(addr.state || ''),
      zip: String(addr.postal_code || '').slice(0, 5),
      phone: String(addr.telephone_number || ''),
      address: [addr.address_1, addr.address_2].filter(Boolean).join(' ').trim(),
      taxonomy: String(tax.desc || ''),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// ---------------------------------------------------------------------------
// Psychology Today — public search page lists name, city and phone per row
// ---------------------------------------------------------------------------
async function checkPsychologyToday(expected: NapExpected): Promise<EvidenceRow> {
  const row = baseRow('psychologytoday', 'direct');
  const q = encodeURIComponent(`${firstName(expected.name)} ${lastName(expected.name)} ${expected.city || expected.state || ''}`.trim());
  const candidates: { name: string; url: string; city: string; phone?: string }[] = [];
  for (const dir of ['therapists', 'psychiatrists']) {
    const res = await fetchHtml(`https://www.psychologytoday.com/us/${dir}?search=${q}`);
    if (!res.ok) { row.error = `HTTP ${res.status || 'timeout'}`; continue; }
    const $ = cheerio.load(res.html);
    $('.results-row').each((_, el) => {
      const a = $(el).find('a.profile-title').first();
      const name = a.text().replace(/\s+/g, ' ').trim();
      const url = a.attr('href') || '';
      const city = $(el).find('.address a').first().text().trim();
      const phone = firstPhone($(el).text());
      if (name && url) candidates.push({ name, url, city, phone });
    });
    // Some result pages nest the row class differently; fall back to profile-title anchors alone.
    if (!candidates.length) {
      $('a.profile-title').each((_, el) => {
        const name = $(el).text().replace(/\s+/g, ' ').trim();
        const url = $(el).attr('href') || '';
        if (name && url) candidates.push({ name, url, city: '' });
      });
    }
    if (candidates.some((c) => namesMatch(expected.name, c.name) === 'match')) break;
  }
  const hit = candidates.find((c) => namesMatch(expected.name, c.name) === 'match');
  if (!hit) return { ...row, note: candidates.length ? `${candidates.length} other providers matched the search; none with this name.` : 'No results on the public search page.' };
  return { ...finish(row, expected, { name: hit.name, phone: hit.phone, city: hit.city }), foundUrl: hit.url.split('?')[0] };
}

// ---------------------------------------------------------------------------
// Healthgrades — public search page lists provider cards with /providers/ links
// ---------------------------------------------------------------------------
async function checkHealthgrades(expected: NapExpected): Promise<EvidenceRow> {
  const row = baseRow('healthgrades', 'direct');
  const what = encodeURIComponent(`${firstName(expected.name)} ${lastName(expected.name)}`);
  const where = encodeURIComponent([expected.city, expected.state].filter(Boolean).join(', '));
  const res = await fetchHtml(`https://www.healthgrades.com/usearch?what=${what}${where ? `&where=${where}` : ''}`);
  if (!res.ok) return { ...row, checked: false, error: `HTTP ${res.status || 'timeout'}`, note: 'Healthgrades did not answer; try again later.' };
  const $ = cheerio.load(res.html);
  const candidates: { name: string; url: string; text: string }[] = [];
  $('a[href^="/providers/"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    if (!/^\/providers\/[a-z0-9-]+-[a-z0-9]{6,}$/i.test(href)) return;
    const name = $(el).text().replace(/\(link opens in a new tab\)/i, '').replace(/\s+/g, ' ').trim();
    if (!name) return;
    const card = $(el).closest('[data-qa-target], article, li, div');
    candidates.push({ name, url: `https://www.healthgrades.com${href}`, text: card.text() });
  });
  const seen = new Set<string>();
  const uniq = candidates.filter((c) => (seen.has(c.url) ? false : (seen.add(c.url), true)));
  const hit = uniq.find((c) => namesMatch(expected.name, c.name) === 'match');
  if (!hit) return { ...row, note: uniq.length ? `${uniq.length} other providers matched the search; none with this name.` : 'No results on the public search page.' };
  const stateCity = hit.text.match(/([A-Z][a-zA-Z .]+),\s*([A-Z]{2})\b/);
  return { ...finish(row, expected, { name: hit.name, phone: firstPhone(hit.text), city: stateCity?.[1]?.trim(), state: stateCity?.[2] }), foundUrl: hit.url };
}

// ---------------------------------------------------------------------------
// Google Business Profile — Places API (key already used by the referral finder)
// ---------------------------------------------------------------------------
async function checkGooglePlaces(expected: NapExpected, practiceName?: string | null): Promise<EvidenceRow> {
  const row = baseRow('google', 'places');
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return { ...row, checked: false, note: 'Google Places key not configured on this environment.' };
  const where = [expected.city, expected.state].filter(Boolean).join(' ');
  const queries = [`${expected.name} ${where}`.trim()];
  if (practiceName && practiceName.trim()) queries.push(`${practiceName} ${where}`.trim());
  let best: { name: string; address: string; placeId: string } | null = null;
  let usedPracticeName = false;
  for (const [i, q] of queries.entries()) {
    const u = `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${encodeURIComponent(q)}&inputtype=textquery&fields=name,formatted_address,place_id&key=${key}`;
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(u, { signal: ctrl.signal, cache: 'no-store' });
      const d = await res.json();
      if (d?.status && d.status !== 'OK' && d.status !== 'ZERO_RESULTS') { row.error = String(d.status); continue; }
      for (const c of d?.candidates || []) {
        const cname = String(c.name || '');
        // Places searches globally: a same-name profile in another city is not this provider.
        const caddr = String(c.formatted_address || '').toLowerCase();
        const cityOk = !expected.city || caddr.includes(String(expected.city).toLowerCase());
        const stateOk = !expected.state || new RegExp(`\\b${String(expected.state).toUpperCase()}\\b`).test(String(c.formatted_address || ''));
        if (caddr && !(cityOk || stateOk)) continue;
        const personOk = namesMatch(expected.name, cname) === 'match';
        const pn = (practiceName || '').toLowerCase().trim();
        const practiceOk = i === 1 && pn.length > 3 && cname.toLowerCase().includes(pn.slice(0, Math.min(pn.length, 18)));
        if (personOk || practiceOk) { best = { name: cname, address: String(c.formatted_address || ''), placeId: String(c.place_id || '') }; usedPracticeName = !personOk; break; }
      }
    } catch (e: any) { row.error = 'timeout'; } finally { clearTimeout(t); }
    if (best) break;
  }
  if (!best) return { ...row, note: 'No Business Profile matched this name or practice.' };
  let phone: string | undefined; let website: string | undefined;
  try {
    const du = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${best.placeId}&fields=formatted_phone_number,website,url&key=${key}`;
    const res = await fetch(du, { cache: 'no-store' });
    const d = await res.json();
    phone = d?.result?.formatted_phone_number || undefined;
    website = d?.result?.url || undefined;
  } catch { /* details are optional */ }
  const done = finish(row, expected, { name: best.name, phone, address: best.address });
  return { ...done, nameMatch: usedPracticeName ? 'unknown' : done.nameMatch, foundUrl: website || `https://www.google.com/maps/place/?q=place_id:${best.placeId}`, note: usedPracticeName ? 'Matched by practice name; confirm this is your profile.' : undefined };
}

// ---------------------------------------------------------------------------
// Verify a known profile URL (member pasted it or staff marked live) — works for
// every publisher that serves HTML to a normal browser request.
// ---------------------------------------------------------------------------
export async function verifyProfileUrl(publisher: string, url: string, expected: NapExpected): Promise<EvidenceRow> {
  const row = baseRow(publisher, 'url');
  let target: URL;
  try { target = new URL(url.startsWith('http') ? url : `https://${url}`); } catch { return { ...row, checked: false, error: 'Invalid URL' }; }
  const pub: Publisher | undefined = PUBLISHER_BY_SLUG[publisher];
  const hostPath = (target.hostname.replace(/^www\./, '') + target.pathname).toLowerCase();
  if (pub && !pub.domains.some((d) => hostPath.includes(d.toLowerCase()))) {
    return { ...row, checked: true, found: false, foundUrl: target.toString(), note: `This link is not on ${pub.name} (${pub.domains[0]}).` };
  }
  const res = await fetchHtml(target.toString());
  if (!res.ok) {
    if (res.status === 404 || res.status === 410) return { ...row, found: false, foundUrl: target.toString(), note: 'The page no longer exists (HTTP 404).' };
    return { ...row, checked: false, foundUrl: target.toString(), error: `HTTP ${res.status || 'timeout'}`, note: 'The directory blocked or did not answer an automated request. Staff can attach a screenshot instead.' };
  }
  const $ = cheerio.load(res.html);
  const title = $('title').first().text() || '';
  const h1 = $('h1').first().text() || '';
  const body = $('body').text().replace(/\s+/g, ' ');
  const last = lastName(expected.name);
  const hay = `${title} ${h1} ${body.slice(0, 20000)}`.toLowerCase();
  if (!last || !hay.includes(last)) {
    return { ...row, found: false, foundUrl: res.finalUrl, note: 'Page loaded but the provider name is not on it (profile removed or link points elsewhere).' };
  }
  const nameGuess = (h1.trim() || title.split(/[|\-–]/)[0].trim());
  const phone = firstPhone(body);
  const expectedPhone = normalizePhone(expected.phone);
  // Prefer a phone that matches the expected one if several appear on the page.
  const allPhones = Array.from(body.matchAll(/\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}\b/g)).map((m) => m[0]);
  const matchedPhone = expectedPhone ? allPhones.find((p) => normalizePhone(p) === expectedPhone) : undefined;
  const done = finish(row, expected, { name: nameGuess, phone: matchedPhone || phone });
  return { ...done, nameMatch: done.nameMatch === 'mismatch' ? 'match' : done.nameMatch, foundUrl: res.finalUrl };
}

// ---------------------------------------------------------------------------
// Orchestrator
// ---------------------------------------------------------------------------
export interface DirectAuditInput extends NapExpected {
  practiceName?: string | null;
  knownUrls?: Record<string, string>; // publisher slug -> URL the member/staff already stored
  publishers?: string[];              // restrict to these slugs (e.g. 'Verify now' on one row)
}

export async function runDirectAudit(input: DirectAuditInput): Promise<{ evidence: EvidenceRow[]; npi: NpiRecord | null; queries: number }> {
  const slugs = input.publishers?.length ? input.publishers : PUBLISHERS.map((p) => p.slug);
  const npiPromise = lookupNpi(input.name, input.state);
  const expected: NapExpected = { name: input.name, phone: input.phone, address: input.address, city: input.city, state: input.state, zip: input.zip };
  let queries = 1; // NPI

  const tasks = slugs.map(async (slug): Promise<EvidenceRow> => {
    const known = input.knownUrls?.[slug];
    if (known) { queries++; return verifyProfileUrl(slug, known, expected); }
    if (slug === 'psychologytoday') { queries += 2; return checkPsychologyToday(expected); }
    if (slug === 'healthgrades') { queries++; return checkHealthgrades(expected); }
    if (slug === 'google') { queries += 2; return checkGooglePlaces(expected, input.practiceName); }
    return { ...baseRow(slug, 'direct'), checked: false, note: UNCHECKABLE_REASON[slug] || 'No automated check available for this directory yet.' };
  });

  const [npi, ...evidence] = await Promise.all([npiPromise, ...tasks]);
  // Cross-check Google against the official NPI record: patients see Google, insurers/directories use NPI.
  const g = evidence.find((e) => e.publisher === 'google' && e.found);
  if (npi && g) {
    const issues: string[] = [];
    if (npi.phone && g.foundPhone && phonesMatch(npi.phone, g.foundPhone) === 'mismatch') issues.push(`phone (NPI ${npi.phone})`);
    if (npi.address && g.foundAddress && addressSimilarity(npi.address, g.foundAddress.split(',')[0]) < 0.5) issues.push(`address (NPI ${npi.address})`);
    if (issues.length) g.note = [g.note, `Google differs from your NPI Registry record on ${issues.join(' and ')} — update whichever is out of date.`].filter(Boolean).join(' ');
  }
  return { evidence, npi, queries };
}
