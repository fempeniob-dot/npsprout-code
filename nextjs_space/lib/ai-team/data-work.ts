import { z } from 'zod';
import { redact } from '@/lib/browser-vision/policy';

const DATA_TOOLS: Record<string, string> = {
  np_discover_referrals: 'Referral discovery', np_get_referrals: 'Saved referral lookup',
  np_enrich_referrals: 'Contact enrichment', np_manage_referral: 'Referral update',
  np_get_practice: 'Practice lookup', np_update_practice_info: 'Practice update',
  np_get_listings: 'Listing lookup',
};
const Row = z.object({ name: z.string().max(160), detail: z.string().max(220), url: z.string().max(2000).optional() });
const Evidence = z.object({ version: z.literal(1), tool: z.string(), label: z.string().max(80), status: z.enum(['returned', 'needs_approval', 'failed']), summary: z.string().max(300), rows: z.array(Row).max(25) });
export type DataWorkEvidence = z.infer<typeof Evidence>;
export type TeamToolResult = { tool: string; ok: boolean; data?: DataWorkEvidence };
const text = (v: unknown, max = 160) => typeof v === 'string' ? redact(v).replace(/\s+/g, ' ').slice(0, max) : '';
/** Returned business websites are links, NOT inspected-source citations. Omit queries and credentials. */
function website(value: unknown): string | undefined {
  try {
    if (typeof value !== 'string' || value.length > 2000) return;
    const u = new URL(value);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.port || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) || /(^|\.)(localhost|local|internal|test|invalid)$/i.test(u.hostname)) return;
    return u.origin + u.pathname;
  } catch { return; }
}
/** Built from returned server fields only. Never model prose, raw payloads, email, phone or notes. */
export function dataWorkEvidence(tool: string, value: unknown): DataWorkEvidence | undefined {
  if (!DATA_TOOLS[tool] || !value || typeof value !== 'object') return;
  const r = value as Record<string, any>;
  const failed = !!r.error || r.ok === false;
  const staged = !failed && !!r.pendingAction;
  const items = !failed && !staged ? (tool === 'np_discover_referrals' ? r.partners : tool === 'np_get_referrals' ? r.referrals : []) : [];
  const rows = Array.isArray(items) ? items.slice(0, 25).map((p: any) => ({
    name: text(p?.practiceName || p?.name) || 'Returned record',
    detail: [p?.specialty, p?.city, p?.state].map(v => text(v, 65)).filter(Boolean).join(' · ').slice(0, 220),
    ...(website(p?.website) ? { url: website(p.website) } : {}),
  })) : [];
  const summary = failed ? 'The data operation failed. No completed result is claimed.'
    : staged ? 'Prepared for approval at this step; this is not evidence that enrichment or another action ran.'
    : Array.isArray(items) && ['np_discover_referrals', 'np_get_referrals'].includes(tool)
      ? `${items.length} record${items.length === 1 ? '' : 's'} returned${tool === 'np_discover_referrals' ? '; discovery alone does not save contacts' : ''}.`
      : 'The data operation returned. This is not browser activity or proof of a later send, publication or enrichment.';
  return { version: 1, tool, label: DATA_TOOLS[tool], status: failed ? 'failed' : staged ? 'needs_approval' : 'returned', summary, rows };
}
export function readDataWork(value: unknown, tool: string): DataWorkEvidence | undefined {
  const parsed = Evidence.safeParse(value);
  if (!parsed.success || parsed.data.tool !== tool || !DATA_TOOLS[tool]) return;
  return { ...parsed.data, label: DATA_TOOLS[tool], rows: parsed.data.rows.map(r => ({ name: text(r.name), detail: text(r.detail, 220), ...(website(r.url) ? { url: website(r.url) } : {}) })) };
}
/** Keep old boolean receipts compatible; accept bounded evidence only on its matching tool. */
export function readToolResults(value: unknown): TeamToolResult[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 32).filter(v => v && typeof v.tool === 'string' && typeof v.ok === 'boolean').map(v => ({ tool: v.tool.slice(0, 100), ok: v.ok, ...(readDataWork(v.data, v.tool) ? { data: readDataWork(v.data, v.tool) } : {}) }));
}
/** Presentation policy only; it never allocates or starts a browser. */
export function optionalWorkDisplay(page?: string, task?: string) {
  return /^\/(referrals|market-intelligence|practice-info|listings|settings)(\/|\?|$)/.test(page || '') || /\b(enrich(?:ment|ing)?|refin(?:e|ement|ing)|lead discovery|discover (?:local |referral )?(?:leads|partners|contacts)|find (?:referral |local )?(?:partners|leads|contacts))\b/i.test(task || '');
}
