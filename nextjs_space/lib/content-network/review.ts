import type { CnCampaign, CnDraft } from '@prisma/client';
import { z } from 'zod';
import type { PracticeFacts } from '@/lib/advanced/mock-data';
import { canApprove, type ContentItem } from '@/lib/advanced/content';
import { liveChecks, StudioError } from '@/lib/content-studio/contracts';
import { hash } from '@/lib/content-studio/server';
import { citationUrls, safeManualUrl } from '@/lib/content-studio/safety';
import { CHANNEL_MAP } from './channels';
import type { EngineReport } from '@/lib/content-engine/types';

type Approval = { by: string; at: string; attested: true; contentHash: string; sourceHash: string; factsHash: string; warningReason: string; citations: string[] };
type Revision = { at: string; actor: string; action: string; body: string; status: string; publishedUrl: string | null; approval: Approval | null };
type ReviewData = { schema: 1; revision: number; approval: Approval | null; revisions: Revision[]; legacyFlags: unknown; engine?: EngineReport };
export function reviewData(draft: CnDraft): ReviewData {
  const v = draft.complianceFlags as unknown as Partial<ReviewData> | null;
  return v?.schema === 1 && Array.isArray(v.revisions) ? v as ReviewData : { schema: 1, revision: 0, approval: null, revisions: [], legacyFlags: draft.complianceFlags };
}
export const sourceHash = (campaign: CnCampaign) => hash({ title: campaign.title, bodyHtml: campaign.bodyHtml, sourceUrl: campaign.sourceUrl, author: campaign.author, images: campaign.images, publishedAt: campaign.publishedAt });
const contentHash = (draft: CnDraft) => hash({ body: draft.body, channel: draft.channel });
export const reviewToken = (draft: CnDraft, campaign: CnCampaign, facts: PracticeFacts) => hash({ draft, source: sourceHash(campaign), facts });
export function networkChecks(draft: Pick<CnDraft, 'id' | 'channel' | 'body'>, campaign: Pick<CnCampaign, 'title'>, facts: PracticeFacts) {
  const def = CHANNEL_MAP[draft.channel];
  const item: ContentItem = { id: draft.id, body: draft.body, title: campaign.title, channel: def?.longform ? 'blog' : draft.channel === 'gbp' ? 'gbp' : draft.channel === 'linkedin' ? 'linkedin' : 'facebook', kind: def?.longform ? 'article' : 'social', status: 'needs_review', version: 1, scheduledFor: '', source: 'manual', dismissed: {}, history: [] };
  const flags = liveChecks(item, facts);
  if (!draft.body.trim()) flags.push({ rule: 'empty', severity: 'blocker', title: 'Empty draft', detail: 'Write the draft before review.' });
  if (!def) flags.push({ rule: 'channel', severity: 'blocker', title: 'Unsupported channel', detail: 'Choose a supported manual channel.' });
  if (def?.longform) {
    if (!/not medical advice|informational purposes|educational purposes/i.test(draft.body)) flags.push({ rule: 'disclaimer', severity: 'blocker', title: 'Missing disclaimer', detail: 'Include an educational, not medical advice disclaimer.' });
    if (citationUrls(draft.body).length < 2) flags.push({ rule: 'citations', severity: 'blocker', title: 'Add two evidence sources', detail: 'Include at least two distinct CDC/NIH/NIMH/PubMed HTTPS sources. Links are not verified automatically; check them during review.' });
  }
  return flags;
}
export function approvalCurrent(draft: CnDraft, campaign: CnCampaign, facts: PracticeFacts) {
  const a = reviewData(draft).approval;
  return !!a?.attested && a.contentHash === contentHash(draft) && a.sourceHash === sourceHash(campaign) && a.factsHash === hash(facts);
}
export function presentNetworkDraft(draft: CnDraft, campaign: CnCampaign, facts: PracticeFacts) {
  const flags = networkChecks(draft, campaign, facts);
  const metadata = reviewData(draft);
  const manual = ['published', 'manually_posted'].includes(draft.status);
  const stale = draft.status === 'approved' && !approvalCurrent(draft, campaign, facts);
  return { ...draft, status: manual ? 'manually_posted' : stale ? 'needs_review' : draft.status, storedStatus: draft.status,
    complianceFlags: flags.map(f => ({ code: f.rule, severity: f.severity === 'blocker' ? 'block' : 'warn', message: `${f.title}: ${f.detail}` })),
    reviewToken: reviewToken(draft, campaign, facts), reviewRequired: stale, approval: metadata.approval,
    revisions: metadata.revisions, engine: metadata.engine ?? null, providerConfirmed: false, publishedUrl: draft.publishedUrl && safeManualUrl(draft.publishedUrl) ? draft.publishedUrl : null };
}
const base = { expectedToken: z.string().length(64) };
export const networkCommandSchema = z.discriminatedUnion('action', [
  z.object({ ...base, action: z.literal('edit'), body: z.string().trim().min(1).max(20000) }).strict(),
  z.object({ ...base, action: z.literal('approve'), attested: z.literal(true), warningReason: z.string().trim().max(1000).optional() }).strict(),
  z.object({ ...base, action: z.literal('record_manual'), attested: z.literal(true), publishedUrl: z.string().max(2000).refine(safeManualUrl, 'Use a public HTTPS link without credentials.') }).strict(),
  z.object({ ...base, action: z.literal('copy') }).strict(),
  z.object({ ...base, action: z.literal('export') }).strict(),
]);
export type NetworkCommand = z.infer<typeof networkCommandSchema>;
export function networkTransition(draft: CnDraft, campaign: CnCampaign, facts: PracticeFacts, command: NetworkCommand, actor: string, at: string) {
  if (command.expectedToken !== reviewToken(draft, campaign, facts)) throw new StudioError(409, 'Draft, source or practice information changed. Reload before retrying; keep your unsaved text.');
  if (['published', 'manually_posted'].includes(draft.status)) throw new StudioError(409, 'Manual-post history is read-only. Create a new campaign to reuse it.');
  const metadata = reviewData(draft);
  const flags = networkChecks(draft, campaign, facts);
  let approval = metadata.approval, body = draft.body, status = draft.status, publishedUrl = draft.publishedUrl;
  if (command.action === 'edit') { body = command.body; status = 'needs_review'; approval = null; }
  else {
    const reason = command.action === 'approve' ? command.warningReason || '' : approval?.warningReason || '';
    const dismissed = reason.trim().length >= 10 ? Object.fromEntries(flags.filter(f => f.severity === 'warning').map(f => [f.rule, reason])) : {};
    const gate = canApprove(flags, dismissed, command.action === 'approve' ? command.attested : true);
    if (!gate.ok) throw new StudioError(422, gate.reason);
    if (command.action === 'approve') {
      approval = { by: actor, at, attested: true, contentHash: contentHash(draft), sourceHash: sourceHash(campaign), factsHash: hash(facts), warningReason: reason, citations: citationUrls(draft.body) };
      status = 'approved';
    } else {
      if (draft.status !== 'approved' || !approvalCurrent(draft, campaign, facts)) throw new StudioError(409, 'Review and approve the current text, source and practice facts first.');
      if (command.action === 'record_manual') { status = 'manually_posted'; publishedUrl = command.publishedUrl; }
    }
  }
  if (metadata.revisions.length >= 100) throw new StudioError(409, 'This draft has reached its history limit. Keep it and create a new campaign; no history was removed.');
  const snapshot = (action: string, b: string, s: string, a: Approval | null, url: string | null): Revision => ({ at, actor, action, body: b, status: s, approval: a, publishedUrl: url });
  const revisions = metadata.revisions.length ? metadata.revisions : [snapshot('Preserved original', draft.body, draft.status, metadata.approval, draft.publishedUrl)];
  return { body, status, publishedUrl, complianceFlags: { ...metadata, revision: metadata.revision + 1, approval, revisions: [...revisions, snapshot(command.action, body, status, approval, publishedUrl)] } };
}
