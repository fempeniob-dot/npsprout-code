import { z } from 'zod';
import { safePublicUrl, EmailEvidence } from './core';
import { LeadGenerationError } from './worker';

// Persistent app integration uses the Apify REST API with a long-lived API token
// (process.env.APIFY_API_TOKEN). The hosted MCP server is not used here: its OAuth
// tokens are short-lived and cannot power a deployed server. This is the same
// integration path the actor documents for the JavaScript/Python clients.
export const PT_ACTOR_ID = 'voyn/psychologytoday-scraper-therapist-psychiatrist-leads';
const PT_ACTOR_PATH = PT_ACTOR_ID.replace('/', '~');
const API = 'https://api.apify.com/v2';

export function apifyConfigured() { return !!process.env.APIFY_API_TOKEN; }

const FULL_STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
  CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky',
  LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};
// Psychology Today / the actor address states by lowercase, hyphenated slug (e.g. "new-york").
export const PT_STATE_CODES = Object.keys(FULL_STATE_NAMES);
export const slugForState = (code: string) => FULL_STATE_NAMES[code]?.toLowerCase().replace(/ /g, '-') ?? null;
const stateFromAbbrev = (v: string) => (v && FULL_STATE_NAMES[v.toUpperCase()] ? v.toUpperCase() : '');

export const PT_CATEGORIES = ['therapists', 'psychiatrists', 'groups', 'treatment-rehab'] as const;

export const PtScrapeInput = z.object({
  category: z.enum(PT_CATEGORIES).default('psychiatrists'),
  // 1-5 US state codes; converted to actor slugs before the run.
  states: z.array(z.string().trim().toUpperCase().refine(v => PT_STATE_CODES.includes(v), 'Choose valid states.')).min(1).max(5),
  // Details mode is required to capture therapist-site emails; list-only has no emails.
  scrapeMode: z.enum(['LIST_ONLY', 'LIST_AND_DETAILS']).default('LIST_AND_DETAILS'),
  // Billed per lead; capped to bound cost of a single run.
  maxItems: z.number().int().min(1).max(1000).default(100),
  maxPagesPerState: z.number().int().min(1).max(50).default(20),
});
export type PtScrapeFilters = z.infer<typeof PtScrapeInput>;

export type PtLead = {
  npi: string; name: string; entityType: string; credential: string; taxonomy: string;
  address: string; city: string; state: string; postalCode: string; phone: string;
  registryUrl: string; website: string | null; emails: EmailEvidence[];
  signals: string[]; opportunityScore: number; enrichment: Record<string, unknown>;
};

async function apifyRequest(path: string, { method = 'GET', body, timeout = 30000 }: { method?: string; body?: unknown; timeout?: number } = {}): Promise<any> {
  if (!apifyConfigured()) throw new LeadGenerationError('Apify is not connected. Add APIFY_API_TOKEN to enable Psychology Today lead scraping.', 503);
  try {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${process.env.APIFY_API_TOKEN}`, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(timeout),
    });
    const text = await response.text();
    if (!response.ok) throw new LeadGenerationError(`Apify request failed (${response.status}). No run was marked successful.`, response.status === 429 ? 429 : 502);
    if (text.length > 20_000_000) throw new LeadGenerationError('Apify response exceeded the allowed size.');
    return text ? JSON.parse(text) : {};
  } catch (e) {
    if (e instanceof LeadGenerationError) throw e;
    console.error('[lead-generation] Apify request failed', e instanceof Error ? e.name : 'unknown');
    throw new LeadGenerationError('Apify did not respond successfully. Check the job status before retrying.');
  }
}

export async function startPtActor(filters: PtScrapeFilters): Promise<{ runId: string; datasetId: string; status: string }> {
  const input = {
    category: filters.category,
    states: filters.states.map(slugForState).filter(Boolean),
    scrapeMode: filters.scrapeMode,
    maxItems: filters.maxItems,
    maxPagesPerState: filters.maxPagesPerState,
    minDelayMs: 1500, maxDelayMs: 3000,
    proxyConfiguration: { useApifyProxy: true },
  };
  const data = await apifyRequest(`/acts/${PT_ACTOR_PATH}/runs`, { method: 'POST', body: input });
  const runId = data?.data?.id; const datasetId = data?.data?.defaultDatasetId; const status = data?.data?.status;
  if (typeof runId !== 'string' || typeof datasetId !== 'string') throw new LeadGenerationError('Apify did not return a valid run.');
  return { runId, datasetId, status: String(status || 'RUNNING') };
}

export async function getPtRun(runId: string): Promise<{ status: string; datasetId: string | null }> {
  const data = await apifyRequest(`/actor-runs/${encodeURIComponent(runId)}`);
  return { status: String(data?.data?.status || ''), datasetId: data?.data?.defaultDatasetId ?? null };
}

export async function getPtDatasetItems(datasetId: string, offset: number, limit: number): Promise<any[]> {
  const data = await apifyRequest(`/datasets/${encodeURIComponent(datasetId)}/items?clean=true&format=json&offset=${offset}&limit=${limit}`);
  if (!Array.isArray(data)) throw new LeadGenerationError('Apify returned an invalid dataset page.');
  return data;
}

// Map Apify run lifecycle states onto the app's job statuses.
export function mapPtRunStatus(status: string): 'running' | 'completed' | 'failed' {
  if (status === 'SUCCEEDED') return 'completed';
  if (['FAILED', 'ABORTED', 'TIMED-OUT', 'TIMING-OUT', 'ABORTING'].includes(status)) return 'failed';
  return 'running';
}

const str = (v: unknown) => typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';

export function normalizePtRecord(raw: any, category: string): PtLead | null {
  if (!raw || typeof raw !== 'object') return null;
  const detailsUrl = safePublicUrl(raw.detailsUrl);
  if (!detailsUrl) return null;
  // Stable unique key: the trailing numeric Psychology Today profile id.
  const segments = new URL(detailsUrl).pathname.split('/').filter(Boolean);
  const profileId = segments[segments.length - 1];
  if (!/^\d{3,}$/.test(profileId || '')) return null;
  const name = str(raw.name);
  if (!name) return null;
  const website = safePublicUrl(raw.website);
  // Parse "City, ST 12345" from locations, falling back to the address line.
  const locationText = str(raw.locations) || str(raw.address);
  const match = locationText.match(/([A-Za-z.\s'-]+),\s*([A-Za-z]{2})\b\s*(\d{5})?/);
  const state = match ? stateFromAbbrev(match[2]) : '';
  const city = match ? str(match[1]) : '';
  const postalCode = match && match[3] ? match[3] : '';
  const emails: EmailEvidence[] = [...new Set(str(raw.emails).split(',').map(e => e.trim().toLowerCase()).filter(e => z.string().email().safeParse(e).success))]
    .slice(0, 20)
    .map(email => ({ email, sourceUrl: website || detailsUrl, status: 'unchecked' as const, checkedAt: null, reason: null }));
  const signals: string[] = ['Sourced from Psychology Today'];
  let score = 0;
  if (!website) { signals.push('No practice website on listing'); score += 40; }
  if (!emails.length) { signals.push('No public email found'); score += 15; }
  const enrichment: Record<string, unknown> = {
    source: 'psychology-today', category,
    ptProfileUrl: detailsUrl,
    ptWebsiteUrl: safePublicUrl(raw.psychologytoday_website),
    image: safePublicUrl(raw.image),
    shortDescription: str(raw.shortDescription).slice(0, 1000),
    topSpecialties: str(raw.topSpecialties).slice(0, 2000),
    expertise: str(raw.expertise).slice(0, 4000),
    clientFocus: str(raw.clientFocus).slice(0, 2000),
    treatmentApproach: str(raw.treatmentApproach).slice(0, 2000),
    insurances: str(raw.insurances).slice(0, 2000),
    qualifications: str(raw.qualifications).slice(0, 2000),
  };
  return {
    npi: `pt:${profileId}`, name,
    entityType: `PT-${category}`,
    credential: str(raw.title).slice(0, 300),
    taxonomy: 'PT',
    address: str(raw.address), city, state, postalCode,
    phone: str(raw.phone),
    registryUrl: detailsUrl, website,
    emails, signals, opportunityScore: score, enrichment,
  };
}
