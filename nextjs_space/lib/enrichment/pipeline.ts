/**
 * enrichContact — find a referral partner's contact details (spec stages 3-4,
 * adapted to partners):
 *   1. identity  — free NPI Registry lookup (location must agree)
 *   2. site      — check the saved website first (free); otherwise ≤2 Serper
 *                  searches → bucket → rank → open top 3 → verify
 *   3. extract   — read up to 6 pages of the verified site (contact/about/team)
 *   4. score     — label + MX-check emails, set confidence per field
 *   5. save      — store every candidate with evidence; auto-fill ONLY a
 *                  high-confidence, mail-accepting, non-suppressed email into an
 *                  EMPTY email field. Nothing the member typed is overwritten.
 */
import type { ReferralContact } from '@prisma/client';
import { prisma } from '@/lib/db';
import { emailHash } from '@/lib/outreach/rules';
import { formatPhone, splitAddress } from '@/lib/listings/nap';
import { getEnrichmentSettings, MAX_CANDIDATE_SITES, MAX_PAGES_PER_SITE, REENRICH_AFTER_DAYS, SERPER_COST_PER_SEARCH } from './config';
import { serperSearch, type SerperResult } from './serper';
import { fetchPage, toSiteUrl, baseDomain } from './safe-fetch';
import { extractPage, type PageExtract } from './extract';
import { classifyUrl, looksLikeListingPath } from './classify-url';
import { classifyEmail, emailNamesPerson, emailPreference, EMAIL_TYPE_LABEL, type EmailType, type RoleKind } from './email-classify';
import { domainAcceptsMail } from './mx';
import { buildSubject, findPeopleAtAddress, lookupNpi, practiceFocus, sameStreet, streetKey, unitOf, type Subject, type NpiMatch, type PracticePerson } from './identity';
import { computeLeadGrade, type GradeEmail } from './grade';
import { findSharedLead, readFacts, saveSharedLead, shareableFacts, sharedLeadKey, type PublicFacts } from './shared-lead';
import { poolKeysFor, writeEnrichmentToPool } from '@/lib/lead-pool/enrichment-writeback';

export type Trigger = 'manual' | 'bulk' | 'auto';
export type Confidence = 'high' | 'medium' | 'low';
export type FieldName = 'email' | 'phone' | 'website' | 'address' | 'npi';

export interface FoundField {
  field: FieldName;
  value: string;
  source: 'npi_registry' | 'serper' | 'website';
  sourceUrl: string | null;
  confidence: Confidence;
  emailType?: EmailType;
  mxValid?: boolean | null;
  status: 'verified' | 'review' | 'applied';
  evidence: Record<string, unknown>;
}

export interface EnrichSummary {
  status: 'done' | 'partial' | 'skipped' | 'failed';
  reason?: string;
  searches: number;
  pagesFetched: number;
  costUsd: number;
  website: { url: string; verified: boolean; how: 'existing' | 'search' } | null;
  directories: string[];
  found: FoundField[];
  appliedEmail: { email: string; type: EmailType } | null;
  searchSkipped: 'no_key' | 'cap_reached' | 'error' | null;
  notes: string[];
  /** Details came from the shared lead library (no new search, no spend). */
  reused: boolean;
  /** Practices: providers at the same address, doctors and NPs first. */
  people: PracticePerson[];
  peopleTotal: number;
  grade: number | null;
  gradeNotes: string[];
}

const HEALTH_TERMS = ['patient', 'appointment', 'clinic', 'medical', 'medicine', 'health', 'care', 'physician', 'doctor', 'provider', 'practice', 'therapy', 'treatment', 'pediatric', 'primary care', 'counseling', 'nurse practitioner', 'insurance', 'referral', 'psychiatr', 'behavioral', 'wellness', 'obstetric', 'gynecolog'];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordIn = (text: string, w: string) => new RegExp(`\\b${esc(w.toLowerCase())}\\b`).test(text);

interface Verify { verified: boolean; score: number; personHits: number; orgHits: number; location: boolean; phoneMatch: boolean; health: number; listing: boolean }

function verifyPage(page: PageExtract, url: URL, s: Subject, how: 'existing' | 'search', npi: NpiMatch | null, isHome: boolean): Verify {
  const text = `${page.title} ${page.text}`.toLowerCase();
  const personHits = s.personTokens.filter((t) => wordIn(text, t)).length;
  const personOk = Boolean(s.last && wordIn(text, s.last) && (s.personTokens.length < 2 || personHits >= 2));
  const orgKey = s.orgKeyTokens.length ? s.orgKeyTokens : s.orgTokens;
  const orgHits = orgKey.filter((t) => wordIn(text, t)).length;
  const orgOk = orgKey.length > 0 && orgHits === orgKey.length;
  const host = url.hostname.toLowerCase();
  const domainHasName = [s.last, ...s.orgKeyTokens].some((t) => t && t.length >= 4 && host.includes(t));
  const phones = new Set([s.phone, npi?.phone].filter(Boolean) as string[]);
  const phoneMatch = page.phones.some((p) => phones.has(p.e164));
  const zips = [s.zip, npi?.zip].filter(Boolean) as string[];
  const cities = [s.city, npi?.city].filter(Boolean) as string[];
  const location = phoneMatch || zips.some((z) => text.includes(z)) || cities.some((c) => wordIn(text, c));
  const health = HEALTH_TERMS.filter((t) => text.includes(t)).length;
  const listing = looksLikeListingPath(url);
  const verified = !listing && (how === 'existing'
    ? personOk || orgOk || phoneMatch || domainHasName
    : (personOk || orgOk) && location && health >= 2);
  const score = (verified ? (isHome ? 60 : 45) : 0) + personHits * 5 + orgHits * 5 + (phoneMatch ? 15 : 0) + (location ? 5 : 0);
  return { verified, score, personHits, orgHits, location, phoneMatch, health, listing };
}

function buildQueries(s: Subject, specialty: string | null): string[] {
  const where = [s.city, s.state].filter(Boolean).join(' ');
  const qs: string[] = [];
  if (s.personName && s.orgName) {
    qs.push(`"${s.personTokens.join(' ')}" ${s.orgName} ${where}`.trim());
    qs.push(`"${s.orgName}" ${where} contact`.trim());
  } else if (s.personName) {
    qs.push(`"${s.personTokens.join(' ')}" ${specialty || ''} ${where}`.replace(/\s+/g, ' ').trim());
    qs.push(`"${s.personTokens.join(' ')}" ${where} practice office contact`.trim());
  } else if (s.orgName) {
    qs.push(`"${s.orgName}" ${where}`.trim());
    qs.push(`"${s.orgName}" ${where} contact email`.trim());
  }
  return qs.slice(0, 2);
}

interface Candidate { domain: string; link: string; score: number; queries: Set<number> }

function rankResults(lists: SerperResult[][], s: Subject, directories: Set<string>): Candidate[] {
  const tokens = [...new Set([...s.personTokens, ...(s.orgKeyTokens.length ? s.orgKeyTokens : s.orgTokens)])].filter((t) => t.length > 2);
  const byDomain = new Map<string, Candidate>();
  lists.forEach((results, qi) => {
    results.forEach((r, idx) => {
      const bucket = classifyUrl(r.link);
      if (bucket === 'directory') { directories.add(r.link); return; }
      if (bucket !== 'candidate') return;
      let url: URL;
      try { url = new URL(r.link); } catch { return; }
      const domain = baseDomain(url.hostname);
      const blob = `${r.title} ${r.snippet}`.toLowerCase();
      const hits = tokens.reduce((n, t) => n + (blob.match(new RegExp(`\\b${esc(t)}\\b`, 'g'))?.length || 0), 0);
      const inDomain = tokens.some((t) => t.length >= 4 && domain.includes(t));
      if (hits < 2 && !inDomain) return;
      const posBonus = Math.max(0, 20 - 2 * idx);
      const existing = byDomain.get(domain);
      if (existing) {
        if (!existing.queries.has(qi)) { existing.queries.add(qi); existing.score += 40; }
        existing.score += posBonus / 4;
      } else {
        byDomain.set(domain, { domain, link: url.href, score: posBonus + (inDomain ? 25 : 0), queries: new Set([qi]) });
      }
    });
  });
  return [...byDomain.values()].sort((a, b) => b.score - a.score).slice(0, MAX_CANDIDATE_SITES);
}

interface SitePage { url: URL; page: PageExtract; v: Verify; isHome: boolean }

async function readAndVerify(url: URL, s: Subject, how: 'existing' | 'search', npi: NpiMatch | null, counter: { pages: number }): Promise<SitePage | null> {
  try {
    counter.pages++;
    const fetched = await fetchPage(url);
    // A redirect can land on a directory / listing site: that is not the contact's site.
    if (classifyUrl(fetched.url.href) !== 'candidate') return null;
    const isHome = fetched.url.pathname === '/' || fetched.url.pathname === '';
    const page = extractPage(fetched.html, fetched.url);
    return { url: fetched.url, page, v: verifyPage(page, fetched.url, s, how, npi, isHome), isHome };
  } catch {
    return null;
  }
}

async function checkSite(link: string, s: Subject, how: 'existing' | 'search', npi: NpiMatch | null, counter: { pages: number }): Promise<{ best: SitePage | null; home: SitePage | null }> {
  const url = toSiteUrl(link);
  if (!url) return { best: null, home: null };
  const origin = new URL(url.origin);
  const isDeep = url.pathname.length > 1;
  const [home, deep] = await Promise.all([
    readAndVerify(origin, s, how, npi, counter),
    isDeep ? readAndVerify(url, s, how, npi, counter) : Promise.resolve(null),
  ]);
  const pages = [home, deep].filter((p): p is SitePage => Boolean(p));
  const best = pages.filter((p) => p.v.verified).sort((a, b) => b.v.score - a.v.score)[0] || null;
  return { best, home };
}

function emailConfidence(c: ReturnType<typeof classifyEmail>, ctx: { ownSite: boolean; onlyEmail: boolean; mx: boolean | null; namesProvider: boolean }): Confidence {
  if (ctx.mx === false) return 'low';
  if (c.freemail) return c.namesContact || (ctx.ownSite && ctx.onlyEmail) ? 'high' : 'medium';
  if (!c.onSiteDomain) return 'low';
  if (c.roleKind === 'low') return 'medium';
  if (c.namesContact || ctx.namesProvider) return 'high';
  if (c.roleKind) return ctx.ownSite ? 'high' : 'medium';
  return 'medium';
}

const statusFor = (c: Confidence): FoundField['status'] => (c === 'high' ? 'verified' : 'review');

type ContactRow = ReferralContact;

const NO_PEOPLE = { people: [] as PracticePerson[], total: 0 };

function contactStreet(contact: ContactRow, npi: NpiMatch | null): string {
  return splitAddress(contact.address).street || (npi?.address ? splitAddress(npi.address).street : '');
}

/** Practices only: individual providers at the same street address (free NPI Registry). */
async function peopleFor(contact: ContactRow, s: Subject, npi: NpiMatch | null) {
  if (s.personName) return NO_PEOPLE;
  const street = contactStreet(contact, npi);
  const zip = s.zip || npi?.zip;
  if (!street || !zip) return NO_PEOPLE;
  const focus = practiceFocus([contact.practiceType, contact.specialty, contact.practiceName, contact.name].filter(Boolean).join(' '));
  try { return await findPeopleAtAddress(street, zip, focus); } catch { return NO_PEOPLE; }
}

/** Fresh run: saved site or ≤2 searches, read the verified site, MX-check emails, look up who works there. */
async function gatherFacts(contact: ContactRow, s: Subject, npi: NpiMatch | null, settings: Awaited<ReturnType<typeof getEnrichmentSettings>>, summary: EnrichSummary): Promise<PublicFacts> {
  const counter = { pages: 0 };
  const directories = new Set<string>();
  let site: { best: SitePage; home: SitePage | null; how: 'existing' | 'search' } | null = null;
  const savedSite = contact.website ? toSiteUrl(contact.website) : null;
  const savedBucket = savedSite ? classifyUrl(savedSite.href) : null;
  if (savedSite && savedBucket !== 'candidate') {
    // A directory / social / listing page is not the practice's own site: never read its emails.
    if (savedBucket === 'directory') directories.add(savedSite.href);
    summary.notes.push('Saved website is a directory or social page, not the practice’s own site');
  } else if (savedSite) {
    const r = await checkSite(savedSite.href, s, 'existing', npi, counter);
    if (r.best) site = { best: r.best, home: r.home, how: 'existing' };
    else summary.notes.push('Saved website could not be read or does not mention this contact');
  }
  if (!site) {
    const queries = buildQueries(s, contact.specialty);
    const lists: SerperResult[][] = [];
    for (const q of queries) {
      const out = await serperSearch(q, settings.monthlyCapUsd, settings.warnAtPct);
      if (!out.ok) { summary.searchSkipped = out.reason; break; }
      summary.searches++;
      summary.costUsd += SERPER_COST_PER_SEARCH;
      lists.push(out.results);
    }
    if (lists.length) {
      const candidates = rankResults(lists, s, directories);
      const checked = await Promise.all(candidates.map((c) => checkSite(c.link, s, 'search', npi, counter).then((r) => ({ c, r }))));
      const winner = checked.filter((x) => x.r.best).sort((a, b) => (b.r.best!.v.score + b.c.score / 10) - (a.r.best!.v.score + a.c.score / 10))[0];
      if (winner?.r.best) site = { best: winner.r.best, home: winner.r.home, how: 'search' };
      else if (candidates.length) summary.notes.push('Possible websites found but none could be verified — not saved');
    }
  }

  // extract
  const pages: SitePage[] = [];
  let ownSite = false;
  let website: PublicFacts['website'] = null;
  if (site) {
    ownSite = Boolean(site.home?.v.verified);
    const siteUrl = ownSite && site.home ? site.home.url : site.best.url;
    const v = site.best.v;
    website = { url: siteUrl.href, how: site.how, ownSite, bestUrl: site.best.url.href, phoneMatch: v.phoneMatch, location: v.location, personHits: v.personHits, orgHits: v.orgHits };
    pages.push(site.best);
    if (site.home && site.home !== site.best && ownSite) pages.push(site.home);
    // Crawl contact/about/team pages only on the contact's own site (not a big health-system site).
    if (ownSite) {
      const seen = new Set(pages.map((p) => p.url.href.replace(/\/$/, '')));
      const next = pages.flatMap((p) => p.page.links).filter((u) => { const k = u.href.replace(/\/$/, ''); if (seen.has(k)) return false; seen.add(k); return true; });
      const room = Math.max(0, MAX_PAGES_PER_SITE - pages.length);
      const extra = await Promise.all(next.slice(0, room).map(async (u) => {
        try { counter.pages++; const f = await fetchPage(u); return { url: f.url, page: extractPage(f.html, f.url), isHome: false } as const; } catch { return null; }
      }));
      for (const e of extra) if (e) pages.push({ ...e, v: site.best.v });
    }
  }
  summary.pagesFetched = counter.pages;

  const emailSources = new Map<string, { via: string; url: string }>();
  for (const p of pages) for (const e of p.page.emails) if (!emailSources.has(e.email)) emailSources.set(e.email, { via: e.via, url: p.url.href });
  const emails: PublicFacts['emails'] = [];
  for (const [email, src] of [...emailSources].slice(0, 8)) emails.push({ email, via: src.via, url: src.url, mx: await domainAcceptsMail(email.split('@')[1]) });
  const phones = new Map<string, string>();
  for (const p of pages) for (const ph of p.page.phones) if (!phones.has(ph.e164)) phones.set(ph.e164, p.url.href);
  const addresses = ownSite ? pages.flatMap((p) => p.page.addresses.map((a) => ({ value: a, url: p.url.href }))).slice(0, 3) : [];
  const people = await peopleFor(contact, s, npi);
  return {
    npi, website, emails, addresses, people: people.people, peopleTotal: people.total,
    phones: [...phones].map(([e164, url]) => ({ e164, url })),
    directories: [...directories].slice(0, 8),
  };
}

/** Turn public facts into suggestions for THIS contact (only what is missing or different). */
function buildFound(contact: ContactRow, s: Subject, facts: PublicFacts, reused: boolean): FoundField[] {
  const found: FoundField[] = [];
  const npi = facts.npi;
  const ownSite = Boolean(facts.website?.ownSite);
  const siteHost = facts.website ? new URL(facts.website.url).hostname : null;
  const shared = reused ? { sharedLibrary: true } : {};
  const emails = facts.emails.slice(0, 8);
  for (const e of emails) {
    const c = classifyEmail(e.email, { siteHost, first: s.first, last: s.last });
    // At a practice, an email naming one of its providers beats a role inbox (office@, manager@).
    const provider = !c.namesContact && !c.roleKind ? facts.people.find((p) => emailNamesPerson(e.email.split('@')[0], p.first, p.last)) : undefined;
    const confidence = emailConfidence(c, { ownSite, onlyEmail: emails.length === 1, mx: e.mx, namesProvider: Boolean(provider && c.onSiteDomain) });
    const emailType: EmailType = provider && !c.freemail ? 'business_named' : c.type;
    found.push({ field: 'email', value: e.email, source: 'website', sourceUrl: e.url, confidence, emailType, mxValid: e.mx, status: statusFor(confidence), evidence: { via: e.via, roleKind: c.roleKind, namesContact: c.namesContact, ...(provider ? { namesProvider: provider.name } : {}), onSiteDomain: c.onSiteDomain, ownSite, siteFoundBy: facts.website?.how, ...shared } });
  }

  const sitePhones = new Map(facts.phones.map((p) => [p.e164, p.url] as const));
  const savedPhoneOnSite = s.phone ? sitePhones.has(s.phone) : false;
  if (!s.phone || (!savedPhoneOnSite && sitePhones.size)) {
    [...sitePhones].filter(([e164]) => e164 !== s.phone).slice(0, s.phone ? 1 : 2).forEach(([e164, url]) => {
      const confidence: Confidence = npi?.phone === e164 ? 'high' : 'medium';
      found.push({ field: 'phone', value: formatPhone(e164), source: 'website', sourceUrl: url, confidence, status: statusFor(confidence), evidence: { matchesNpi: npi?.phone === e164, differsFromSaved: Boolean(s.phone), ...shared } });
    });
  }
  if (!s.phone && npi?.phone && !sitePhones.has(npi.phone)) {
    found.push({ field: 'phone', value: formatPhone(npi.phone), source: 'npi_registry', sourceUrl: npi.url, confidence: npi.confidence, status: statusFor(npi.confidence), evidence: { npi: npi.npi } });
  }
  const w = facts.website;
  if (w && !contact.website && (w.how === 'search' || reused)) {
    const confidence: Confidence = ownSite && (w.phoneMatch || w.location) ? 'high' : 'medium';
    found.push({ field: 'website', value: w.url, source: 'serper', sourceUrl: w.bestUrl, confidence, status: statusFor(confidence), evidence: { personHits: w.personHits, orgHits: w.orgHits, phoneMatch: w.phoneMatch, location: w.location, ownSite, ...shared } });
  }
  if (!contact.address) {
    if (npi?.address) found.push({ field: 'address', value: npi.address, source: 'npi_registry', sourceUrl: npi.url, confidence: npi.confidence, status: statusFor(npi.confidence), evidence: { npi: npi.npi } });
    else if (facts.addresses[0] && ownSite) found.push({ field: 'address', value: facts.addresses[0].value, source: 'website', sourceUrl: facts.addresses[0].url, confidence: 'medium', status: 'review', evidence: { via: 'jsonld', ...shared } });
  }
  if (!contact.npi && npi) {
    found.push({ field: 'npi', value: npi.npi, source: 'npi_registry', sourceUrl: npi.url, confidence: npi.confidence, status: statusFor(npi.confidence), evidence: { name: npi.name, taxonomy: npi.taxonomy } });
  }
  return found;
}

function gradeFor(contact: ContactRow, s: Subject, facts: PublicFacts, found: FoundField[]) {
  const emailRows = found.filter((f) => f.field === 'email' && (f.status as string) !== 'rejected');
  const emails: GradeEmail[] = emailRows.map((f) => ({
    type: f.emailType ?? 'business_general',
    roleKind: (f.evidence.roleKind as RoleKind) ?? null,
    namesContact: Boolean(f.evidence.namesContact),
    namesProvider: Boolean(f.evidence.namesProvider),
    onSiteDomain: Boolean(f.evidence.onSiteDomain),
    mxValid: f.mxValid ?? null,
  }));
  const typed = contact.email?.trim().toLowerCase();
  const sitePhones = new Set(facts.phones.map((p) => p.e164));
  const npiPhone = facts.npi?.phone ?? null;
  const phoneConfirmed = Boolean((s.phone && (s.phone === npiPhone || sitePhones.has(s.phone))) || (npiPhone && sitePhones.has(npiPhone)));
  const addrConfirmed = Boolean(facts.npi?.zip && facts.npi.address && (s.zip ? facts.npi.zip === s.zip : facts.npi.confidence === 'high'));
  return computeLeadGrade({
    identity: facts.npi?.confidence ?? null,
    website: facts.website ? (facts.website.ownSite ? 'own' : 'verified') : null,
    emails,
    hasUnconfirmedEmail: Boolean(typed && !emailRows.some((f) => f.value.toLowerCase() === typed)),
    phone: phoneConfirmed ? 'confirmed' : s.phone || npiPhone || sitePhones.size ? 'present' : null,
    address: addrConfirmed ? 'confirmed' : contact.address || facts.npi?.address || facts.addresses.length ? 'present' : null,
  });
}

export async function enrichContact(contactId: string, opts: { trigger: Trigger; dryRun?: boolean; force?: boolean }): Promise<EnrichSummary> {
  const summary: EnrichSummary = { status: 'done', searches: 0, pagesFetched: 0, costUsd: 0, website: null, directories: [], found: [], appliedEmail: null, searchSkipped: null, notes: [], reused: false, people: [], peopleTotal: 0, grade: null, gradeNotes: [] };
  const settings = await getEnrichmentSettings();
  if (!settings.enabled) return { ...summary, status: 'skipped', reason: 'disabled' };

  const contact = await prisma.referralContact.findUnique({ where: { id: contactId } });
  if (!contact) return { ...summary, status: 'skipped', reason: 'not_found' };
  if (contact.isSample) return { ...summary, status: 'skipped', reason: 'sample' };
  const recent = contact.enrichmentStatus === 'done' && contact.enrichedAt && Date.now() - contact.enrichedAt.getTime() < REENRICH_AFTER_DAYS * 86400000;
  if (recent && !opts.force) return { ...summary, status: 'skipped', reason: 'recently_enriched' };

  const s = buildSubject(contact);
  if (!s.personTokens.length && !s.orgTokens.length) return { ...summary, status: 'skipped', reason: 'not_enough_info' };

  // 1. identity (free)
  let npi: NpiMatch | null = null;
  try { npi = await lookupNpi(contact, s); } catch { summary.notes.push('NPI Registry unavailable'); }

  // 2. shared lead library — a lead someone already enriched is reused, never searched again
  const key = sharedLeadKey(s, npi);
  let shared: Awaited<ReturnType<typeof findSharedLead>> | null = null;
  try { shared = key ? await findSharedLead(key, Boolean(opts.force)) : null; } catch { shared = null; }
  let facts: PublicFacts;
  let peopleWriteBack = false;
  if (shared?.reusable && shared.row) {
    const stored = readFacts(shared.row.facts);
    facts = { ...stored, npi: npi ?? stored.npi };
    summary.reused = true;
    summary.notes.push('Found in the shared lead library, so no new web search was needed');
    // People depend on the street: look them up again (free) when this contact sits at another address.
    const street = s.personName ? '' : contactStreet(contact, facts.npi);
    const unit = unitOf(street);
    if (street && (!facts.people.length || !sameStreet(streetKey(street), streetKey(facts.people[0]?.street)) || (unit && unit !== unitOf(facts.people[0]?.street)))) {
      const p = await peopleFor(contact, s, facts.npi);
      if (p.people.length) { peopleWriteBack = !stored.people.length; facts = { ...facts, people: p.people, peopleTotal: p.total }; }
    }
  } else {
    facts = await gatherFacts(contact, s, npi, settings, summary);
  }
  summary.website = facts.website ? { url: facts.website.url, verified: true, how: facts.website.how } : null;
  summary.directories = facts.directories;
  summary.people = facts.people;
  summary.peopleTotal = facts.peopleTotal;

  // 3. score
  const found = buildFound(contact, s, facts, summary.reused);
  const siteHost = facts.website ? new URL(facts.website.url).hostname : null;

  // 4. pick the email to auto-fill (empty field only)
  let autoEmail: FoundField | null = null;
  if (!contact.email?.trim()) {
    const eligible = found.filter((f) => f.field === 'email' && f.confidence === 'high' && f.mxValid === true);
    const ranked = eligible
      .map((f) => {
        const c = classifyEmail(f.value, { siteHost, first: s.first, last: s.last });
        return { f, pref: f.evidence.namesProvider && !c.freemail ? 0.5 : emailPreference(c) };
      })
      .sort((a, b) => a.pref - b.pref);
    for (const { f } of ranked) {
      const suppressed = await prisma.emailSuppression.findFirst({ where: { emailHash: emailHash(f.value), OR: [{ userId: contact.userId }, { userId: null }] }, select: { id: true } });
      if (!suppressed) { autoEmail = f; break; }
      f.evidence.suppressed = true;
    }
  }

  // No site and the search could not run (no key / cap / error) → partial, so it is retried later.
  summary.status = !summary.reused && !facts.website && summary.searchSkipped ? 'partial' : 'done';
  summary.found = found;

  if (opts.dryRun) {
    if (autoEmail) summary.appliedEmail = { email: autoEmail.value, type: autoEmail.emailType! };
    const g = gradeFor(contact, s, facts, found);
    summary.grade = g.grade;
    summary.gradeNotes = g.notes;
    return summary;
  }

  // 5. save
  for (const f of found) {
    const existing = await prisma.contactEnrichmentField.findUnique({ where: { contactId_field_value: { contactId, field: f.field, value: f.value } }, select: { id: true, status: true } });
    if (existing && (existing.status === 'rejected' || existing.status === 'applied')) { f.status = existing.status as FoundField['status']; continue; }
    const data = { source: f.source, sourceUrl: f.sourceUrl, confidence: f.confidence, emailType: f.emailType ?? null, status: f.status, evidence: f.evidence as any, mxValid: f.mxValid ?? null };
    if (existing) await prisma.contactEnrichmentField.update({ where: { id: existing.id }, data });
    else await prisma.contactEnrichmentField.create({ data: { ...data, contactId, userId: contact.userId, field: f.field, value: f.value } });
  }

  if (autoEmail) {
    const updated = await prisma.referralContact.updateMany({ where: { id: contactId, OR: [{ email: null }, { email: '' }] }, data: { email: autoEmail.value } });
    if (updated.count === 1) {
      autoEmail.status = 'applied';
      await prisma.contactEnrichmentField.update({ where: { contactId_field_value: { contactId, field: 'email', value: autoEmail.value } }, data: { status: 'applied' } });
      summary.appliedEmail = { email: autoEmail.value, type: autoEmail.emailType! };
    }
  }

  const g = gradeFor(summary.appliedEmail ? { ...contact, email: summary.appliedEmail.email } : contact, s, facts, found);
  summary.grade = g.grade;
  summary.gradeNotes = g.notes;

  // 6. shared library bookkeeping (fresh runs add/upgrade the shared record; reuses count a hit)
  let sharedLeadId: string | null = shared?.row?.id ?? null;
  try {
    if (key && !summary.reused) {
      const share = shareableFacts(facts);
      sharedLeadId = await saveSharedLead(key, {
        name: s.personName || s.orgName || contact.name,
        npi: facts.npi?.npi ?? null,
        zip: s.zip ?? facts.npi?.zip ?? null,
        status: share.complete && summary.status === 'done' ? 'done' : 'partial',
        facts: share.facts,
        grade: summary.grade,
        searches: summary.searches,
        costUsd: summary.costUsd,
      }, shared?.row ? { id: shared.row.id, status: shared.row.status } : null);
    } else if (summary.reused && shared?.row) {
      await prisma.sharedLead.update({
        where: { id: shared.row.id },
        data: { hits: { increment: 1 }, ...(peopleWriteBack ? { facts: { ...readFacts(shared.row.facts), people: facts.people, peopleTotal: facts.peopleTotal } as any } : {}) },
      });
    }
  } catch (e) {
    console.error('[enrichment] shared lead save failed:', e instanceof Error ? e.message : e);
  }

  await prisma.referralContact.update({ where: { id: contactId }, data: { enrichedAt: new Date(), enrichmentStatus: summary.status, leadGrade: summary.grade, sharedLeadId } });

  // 7. feed the shared Lead Pool (update-only) so Discover shows these details to the next search
  try {
    await writeEnrichmentToPool(poolKeysFor(contact, facts.npi?.npi ?? null), found, facts.website?.url ?? null);
  } catch (e) {
    console.error('[enrichment] lead pool write-back failed:', e instanceof Error ? e.message : e);
  }

  const counts = (['email', 'phone', 'website', 'address', 'npi'] as FieldName[]).map((k) => [k, found.filter((f) => f.field === k).length] as const).filter(([, n]) => n > 0);
  const parts = counts.map(([k, n]) => `${n} ${k === 'npi' ? 'NPI' : k}${n > 1 && k !== 'npi' ? (k === 'address' ? 'es' : 's') : ''}`);
  let description = parts.length ? `Contact details search found ${parts.join(', ')}.` : 'Contact details search found nothing new.';
  if (summary.appliedEmail) description += ` Added ${summary.appliedEmail.email} (${EMAIL_TYPE_LABEL[summary.appliedEmail.type]}).`;
  if (summary.reused) description += ' These came from the shared lead library, so no new web search was needed.';
  if (summary.status === 'partial') description += ' Web search is not available yet, so only the free sources were checked.';
  if (summary.grade !== null) description += ` Lead grade ${summary.grade}.`;
  await prisma.contactActivity.create({
    data: { contactId, type: 'enrichment', description, metadata: { trigger: opts.trigger, searches: summary.searches, website: summary.website?.url ?? null, appliedEmail: summary.appliedEmail?.email ?? null, searchSkipped: summary.searchSkipped, reused: summary.reused, grade: summary.grade } },
  });

  return summary;
}
