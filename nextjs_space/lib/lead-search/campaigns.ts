import { prisma } from '@/lib/db';

/** Sources a lead-search campaign stores results for. */
export type CampaignSource = 'npi' | 'google' | 'ai';

export type CampaignSummary = {
  id: string;
  name: string;
  zip: string;
  city: string;
  state: string;
  searchedAt: string;
  updatedAt: string;
  npiCount: number;
  googleCount: number;
  aiCount: number;
  total: number;
};

export type CampaignFull = CampaignSummary & {
  npiResults: any[];
  googleResults: any[];
  aiResults: any[];
};

export const CAMPAIGN_NAME_MAX = 80;
export const CAMPAIGN_RESULTS_MAX = 400;

export function cleanCampaignName(raw: unknown): string {
  return String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, CAMPAIGN_NAME_MAX);
}

/** Human label for where a campaign searched, e.g. "Los Angeles, CA 90012". */
export function campaignLocationLabel(c: { city?: string; state?: string; zip?: string }): string {
  const cityState = [c.city, c.state].filter(Boolean).join(', ');
  return [cityState, c.zip].filter(Boolean).join(' ') || 'Your practice area';
}

/** Default campaign name: location + date, e.g. "Los Angeles, CA 90012 · Dec 8". */
export function defaultCampaignName(c: { city?: string; state?: string; zip?: string }, when = new Date()): string {
  const date = when.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `${campaignLocationLabel(c)} · ${date}`.slice(0, CAMPAIGN_NAME_MAX);
}

function asArray(v: unknown): any[] { return Array.isArray(v) ? v.slice(0, CAMPAIGN_RESULTS_MAX) : []; }

export function toSummary(row: any): CampaignSummary {
  return {
    id: row.id, name: row.name, zip: row.zip, city: row.city, state: row.state,
    searchedAt: row.searchedAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    npiCount: row.npiCount, googleCount: row.googleCount, aiCount: row.aiCount,
    total: row.npiCount + row.googleCount + row.aiCount,
  };
}

export function toFull(row: any): CampaignFull {
  return { ...toSummary(row), npiResults: asArray(row.npiResults), googleResults: asArray(row.googleResults), aiResults: asArray(row.aiResults) };
}

/** Sanitised result payload for a partial update (only the sources provided). */
export function resultsPatch(body: any) {
  const data: Record<string, any> = {};
  if (Array.isArray(body?.npi)) { data.npiResults = asArray(body.npi); data.npiCount = data.npiResults.length; }
  if (Array.isArray(body?.google)) { data.googleResults = asArray(body.google); data.googleCount = data.googleResults.length; }
  if (Array.isArray(body?.ai)) { data.aiResults = asArray(body.ai); data.aiCount = data.aiResults.length; }
  return data;
}

export async function ownedCampaign(userId: string, id: string) {
  return prisma.discoveryCampaign.findFirst({ where: { id, userId } });
}

/** Flatten a campaign into export rows (one per lead), tagged with campaign + source. */
export function campaignRows(c: CampaignFull, verifiedOnly: (p: any) => boolean = () => true) {
  const date = c.searchedAt.slice(0, 10);
  const tag = (p: any, source: string) => ({ ...p, _campaign: c.name, _source: source, _searchedAt: date });
  return [
    ...c.npiResults.map((p) => tag(p, 'NPI Registry')),
    ...c.googleResults.map((p) => tag(p, 'Google Maps')),
    ...c.aiResults.map((p) => tag(p, 'Partner type')),
  ].filter(verifiedOnly);
}
