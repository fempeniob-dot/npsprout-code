import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

const NPI_API = 'https://npiregistry.cms.hhs.gov/api/';

type CheckStatus = 'verified' | 'not_found' | 'unchecked';

export interface VisibilityCheckItem {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
  fix?: { label: string; href: string };
}

export interface VisibilityCheckResult {
  checkedAt: string;
  input: { name: string; state: string; zip: string };
  npiMatch: null | { npi: string; name: string; credential: string; city: string; state: string; zip: string; taxonomy: string };
  radius: { therapists: number | null; primaryCare: number | null; capped: boolean };
  items: VisibilityCheckItem[];
  fixes: VisibilityCheckItem[];
}

// Simple in-memory rate limit: 10 runs / 10 minutes per IP (best-effort per instance).
const hits = new Map<string, { n: number; reset: number }>();
function rateLimited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) { hits.set(ip, { n: 1, reset: now + 10 * 60 * 1000 }); return false; }
  h.n += 1;
  return h.n > 10;
}

async function npiFetch(params: Record<string, string>) {
  const p = new URLSearchParams({ version: '2.1', ...params });
  const res = await fetch(`${NPI_API}?${p.toString()}`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  if (!res.ok) throw new Error(`NPI ${res.status}`);
  return res.json();
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s\-'])\S/g, (m) => m.toUpperCase());

function pickProvider(r: any) {
  const basic = r.basic || {};
  const addr = r.addresses?.find((a: any) => a.address_purpose === 'LOCATION') || r.addresses?.[0] || {};
  const tax = r.taxonomies?.find((t: any) => t.primary) || r.taxonomies?.[0] || {};
  return {
    npi: String(r.number || ''),
    name: titleCase(`${basic.first_name || ''} ${basic.last_name || ''}`.trim()),
    credential: basic.credential || '',
    city: titleCase(addr.city || ''),
    state: addr.state || '',
    zip: String(addr.postal_code || '').slice(0, 5),
    taxonomy: tax.desc || '',
  };
}

async function findNpi(first: string, last: string, state: string, npi?: string) {
  if (npi && /^\d{10}$/.test(npi)) {
    const d = await npiFetch({ number: npi });
    const r = d?.results?.[0];
    return r ? pickProvider(r) : null;
  }
  const d = await npiFetch({ first_name: first, last_name: last, state, enumeration_type: 'NPI-1', limit: '20' });
  const results: any[] = d?.results || [];
  if (results.length === 0) return null;
  // Prefer psychiatric / mental-health / nurse practitioner taxonomies.
  const scored = results.map((r) => {
    const p = pickProvider(r);
    const t = (r.taxonomies || []).map((x: any) => String(x.desc || '')).join(' ').toLowerCase();
    let score = 0;
    if (t.includes('psychiatric') || t.includes('mental health')) score += 3;
    if (t.includes('nurse practitioner')) score += 2;
    return { p, score };
  }).sort((a, b) => b.score - a.score);
  return scored[0].p;
}

async function countByTaxonomy(taxonomy: string, zip: string): Promise<{ count: number | null; capped: boolean }> {
  try {
    const d = await npiFetch({ taxonomy_description: taxonomy, postal_code: zip.slice(0, 3) + '*', limit: '200' });
    const n = Number(d?.result_count || 0);
    return { count: n, capped: n >= 200 };
  } catch {
    return { count: null, capped: false };
  }
}

async function ourPracticePage(first: string, last: string) {
  const ws = await prisma.websiteSettings.findFirst({
    where: {
      published: true,
      user: { OR: [
        { AND: [{ firstName: { equals: first, mode: 'insensitive' } }, { lastName: { equals: last, mode: 'insensitive' } }] },
        // Display names are often stored as "Dr. Maya Chen, PMHNP-BC" — match both parts.
        { AND: [{ name: { contains: first, mode: 'insensitive' } }, { name: { contains: last, mode: 'insensitive' } }] },
      ] },
    },
    select: { slug: true },
  });
  return ws?.slug || null;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json({ error: 'Too many checks from this connection. Please try again in a few minutes.' }, { status: 429 });
  }

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }); }

  const first = String(body.firstName || '').trim().slice(0, 60);
  const last = String(body.lastName || '').trim().slice(0, 60);
  const state = String(body.state || '').trim().toUpperCase().slice(0, 2);
  const zip = String(body.zip || '').replace(/\D/g, '').slice(0, 5);
  const city = String(body.city || '').trim().slice(0, 80);
  const npiInput = String(body.npi || '').replace(/\D/g, '');

  if (!first || !last || state.length !== 2 || zip.length !== 5) {
    return NextResponse.json({ error: 'First name, last name, 2-letter state, and a 5-digit ZIP are required.' }, { status: 400 });
  }

  const items: VisibilityCheckItem[] = [];

  // 1. NPI registry
  let npiMatch: VisibilityCheckResult['npiMatch'] = null;
  let npiStatus: CheckStatus = 'unchecked';
  try {
    npiMatch = await findNpi(first, last, state, npiInput);
    npiStatus = npiMatch ? 'verified' : 'not_found';
  } catch {
    npiStatus = 'unchecked';
  }
  items.push({
    id: 'npi',
    label: 'NPI registry record',
    status: npiStatus,
    detail: npiMatch
      ? `Found ${npiMatch.name}${npiMatch.credential ? `, ${npiMatch.credential}` : ''} (NPI ${npiMatch.npi}) · ${npiMatch.taxonomy || 'taxonomy not listed'} · ${npiMatch.city}, ${npiMatch.state}`
      : npiStatus === 'not_found'
        ? `No individual NPI record found for ${first} ${last} in ${state}. Insurers, referral sources, and directories all key off this record.`
        : 'The NPI registry did not respond. Nothing to fix on your side; try again shortly.',
    fix: npiStatus === 'not_found' ? { label: 'Check your NPPES record', href: 'https://nppes.cms.hhs.gov/' } : undefined,
  });

  // 2. NPI location consistency
  if (npiMatch) {
    const zipOk = npiMatch.zip.slice(0, 3) === zip.slice(0, 3);
    const stateOk = npiMatch.state.toUpperCase() === state;
    const cityOk = !city || npiMatch.city.toLowerCase() === city.toLowerCase();
    const ok = zipOk && stateOk && cityOk;
    items.push({
      id: 'npi_location',
      label: 'NPI practice location matches where you see patients',
      status: ok ? 'verified' : 'not_found',
      detail: ok
        ? `Your NPI lists ${npiMatch.city}, ${npiMatch.state} ${npiMatch.zip}, consistent with what you entered.`
        : `Your NPI lists ${npiMatch.city || '—'}, ${npiMatch.state || '—'} ${npiMatch.zip || ''}; you entered ${city || '—'}, ${state} ${zip}. Mismatched addresses confuse insurers and referral sources.`,
      fix: ok ? undefined : { label: 'Update your NPPES address', href: 'https://nppes.cms.hhs.gov/' },
    });
  }

  // 3. Practice page on our platform
  let slug: string | null = null;
  try { slug = await ourPracticePage(first, last); } catch { slug = null; }
  items.push({
    id: 'practice_site',
    label: 'A practice website you own',
    status: slug ? 'verified' : 'not_found',
    detail: slug
      ? `You have a live practice site on NP Sprout (/practice/${slug}).`
      : 'We only checked sites built here (we do not guess about other websites). Without a site you control, every search for your name lands on a directory you rent.',
    fix: slug ? undefined : { label: 'Build your free practice website', href: '/?intent=website&getstarted=1' },
  });

  // 4. Referral radius
  const [ther, psych, sw, fam, im] = await Promise.all([
    countByTaxonomy('Counselor', zip),
    countByTaxonomy('Psychologist', zip),
    countByTaxonomy('Social Worker', zip),
    countByTaxonomy('Family Medicine', zip),
    countByTaxonomy('Internal Medicine', zip),
  ]);
  const sum = (xs: Array<{ count: number | null }>) => xs.every((x) => x.count === null) ? null : xs.reduce((a, x) => a + (x.count || 0), 0);
  const therapists = sum([ther, psych, sw]);
  const primaryCare = sum([fam, im]);
  const capped = [ther, psych, sw, fam, im].some((x) => x.capped);
  const fmt = (n: number | null, c: boolean) => (n === null ? 'unavailable' : c ? `${n}+` : String(n));
  items.push({
    id: 'radius',
    label: 'Referral sources in your area',
    status: therapists === null && primaryCare === null ? 'unchecked' : 'verified',
    detail:
      therapists === null && primaryCare === null
        ? 'The NPI registry did not respond for your area.'
        : `In the ${zip.slice(0, 3)}xx ZIP area the NPI registry lists ${fmt(therapists, capped)} therapists, psychologists, and social workers and ${fmt(primaryCare, capped)} family and internal medicine providers. Each one is a potential referral relationship you own.`,
    fix: { label: 'Open your Referral Network', href: '/?intent=referrals&getstarted=1' },
  });

  // 5–7. Things we deliberately do not guess about
  items.push(
    {
      id: 'gbp',
      label: 'Google Business Profile',
      status: 'unchecked',
      detail: "We can't verify this without Google's data, so we don't guess. The Practice Website course's local SEO lesson covers claiming it and keeping your name, address, and phone consistent everywhere.",
      fix: { label: 'Local SEO lesson in the Academy', href: '/academy/practice-website' },
    },
    {
      id: 'pt',
      label: 'Psychology Today listing',
      status: 'unchecked',
      detail: "Couldn't check. We do not scrape directories. The Academy course covers what a listing that actually converts looks like.",
      fix: { label: 'Psychology Today course', href: '/academy/psychology-today' },
    },
    {
      id: 'reviews',
      label: 'Patient reviews',
      status: 'unchecked',
      detail: "Couldn't check. Review platforms are not part of this scan. The Academy covers a compliant way to ask.",
      fix: { label: 'Getting reviews course', href: '/academy/getting-reviews' },
    },
  );

  const fixes = items.filter((i) => i.status === 'not_found' && i.fix);

  const result: VisibilityCheckResult = {
    checkedAt: new Date().toISOString(),
    input: { name: `${first} ${last}`, state, zip },
    npiMatch,
    radius: { therapists, primaryCare, capped },
    items,
    fixes,
  };

  try {
    await prisma.userEvent.create({
      data: {
        eventType: 'marketing',
        eventName: 'visibility_check_run',
        page: '/visibility-check',
        metadata: JSON.stringify({ state, zip3: zip.slice(0, 3), npiFound: !!npiMatch, siteFound: !!slug, fixes: fixes.map((f) => f.id) }),
      },
    });
  } catch { /* logging must never fail the check */ }

  return NextResponse.json(result);
}
