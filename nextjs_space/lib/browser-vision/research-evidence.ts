import { redact } from './policy';

/** Observations, never model-invented citations. Stored in the existing execution/message metadata. */
export type ResearchSource = { url: string; queryOmitted: boolean; status: 'inspected' | 'incomplete'; title: string; excerpt: string; reason: string; at: string };
export type ResearchEvidence = { executionId: string; agentId: string; sources: ResearchSource[] };
const LIMIT = 35;

/** Do not persist query strings/fragments or offer credential/private-network links. No fetching here. */
export function researchLink(raw: unknown): { url: string; queryOmitted: boolean } | null {
  if (typeof raw !== 'string' || raw.length > 4000) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') || !u.hostname.includes('.') || /^(?:\d{1,3}\.){3}\d{1,3}$/.test(u.hostname) || /(?:^|\.)(?:localhost|local|internal|test)$/.test(u.hostname)) return null;
    const url = u.origin + u.pathname;
    if (url.length > 2000 || redact(url) !== url || /\/(?:oauth|callback|reset-password|verify-email)(?:\/|$)/i.test(u.pathname)) return null;
    return { url, queryOmitted: !!u.search || !!u.hash };
  } catch { return null; }
}
const text = (value: unknown, limit: number) => typeof value === 'string' ? redact(value).replace(/\s+/g, ' ').trim().slice(0, limit) : '';

export function recordResearchSource(holder: { id: string; agentId: string; research?: ResearchEvidence }, raw: string, observation: { text?: string; title?: string; reason?: string }, at = new Date().toISOString()) {
  const link = researchLink(raw);
  if (!link) return;
  const excerpt = observation.reason ? '' : text(observation.text, 360);
  const source: ResearchSource = { ...link, status: excerpt ? 'inspected' : 'incomplete', title: excerpt ? text(observation.title, 120) : '', excerpt, reason: excerpt ? '' : text(observation.reason || 'No readable page text was returned.', 200), at };
  const prior = holder.research?.executionId === holder.id && holder.research.agentId === holder.agentId ? holder.research.sources : [];
  // Reinspection replaces that page's evidence. A later blocked read must not leave stale findings.
  holder.research = { executionId: holder.id, agentId: holder.agentId, sources: [...prior.filter(s => s.url !== source.url), source].slice(-LIMIT) };
}

/** Validate again at API/UI boundaries; never promote an arbitrary URL or search snippet to inspected. */
export function readResearchEvidence(value: unknown, executionId?: string, agentId?: string): ResearchEvidence | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as Partial<ResearchEvidence>;
  if (typeof v.executionId !== 'string' || !v.executionId || typeof v.agentId !== 'string' || !v.agentId || (executionId && v.executionId !== executionId) || (agentId && v.agentId !== agentId) || !Array.isArray(v.sources)) return undefined;
  const sources: ResearchSource[] = [];
  for (const s of v.sources.slice(-LIMIT)) {
    if (!s || typeof s !== 'object' || !['inspected', 'incomplete'].includes(s.status)) continue;
    const link = researchLink(s.url);
    if (!link || typeof s.at !== 'string' || !Number.isFinite(Date.parse(s.at))) continue;
    const excerpt = s.status === 'inspected' ? text(s.excerpt, 360) : '';
    sources.push({ ...link, queryOmitted: link.queryOmitted || s.queryOmitted === true, status: excerpt ? 'inspected' : 'incomplete', title: excerpt ? text(s.title, 120) : '', excerpt, reason: excerpt ? '' : text(s.reason || 'Source inspection is incomplete.', 200), at: new Date(s.at).toISOString() });
  }
  return { executionId: v.executionId, agentId: v.agentId, sources };
}
