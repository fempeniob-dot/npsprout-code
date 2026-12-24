import type { CnCampaign, CnDraft } from '@prisma/client';
import { prisma } from '@/lib/db';
import { loadFacts, json, type Db } from '@/lib/content-studio/server';
import { StudioError } from '@/lib/content-studio/contracts';
import { networkTransition, presentNetworkDraft, sourceHash, type NetworkCommand } from './review';

export async function presentCampaign(campaign: CnCampaign & { drafts: CnDraft[] }, ownerId: string, db: Db = prisma) {
  const facts = await loadFacts(ownerId, db);
  return { ...campaign, sourceToken: sourceHash(campaign), drafts: campaign.drafts.map(d => presentNetworkDraft(d, campaign, facts)), practice: { ownerId, name: facts.practiceName, source: facts.provenance }, dispatchEnabled: false };
}
export async function applyNetworkCommand(db: Db, cid: string, channel: string, command: NetworkCommand, actorId: string) {
  // Campaign lock serializes source edits, generation and draft review across admins.
  await db.$queryRaw`SELECT id FROM "CnCampaign" WHERE id = ${cid} FOR UPDATE`;
  const campaign = await db.cnCampaign.findUnique({ where: { id: cid }, include: { network: true } });
  if (!campaign) throw new StudioError(404, 'Campaign not found.');
  if (campaign.network.archived) throw new StudioError(409, 'Restore the network before editing its drafts.');
  await db.$queryRaw`SELECT id FROM "User" WHERE id = ${campaign.network.createdBy} FOR SHARE`;
  await db.$queryRaw`SELECT id FROM "PracticeProfile" WHERE "userId" = ${campaign.network.createdBy} FOR SHARE`;
  const draft = await db.cnDraft.findUnique({ where: { campaignId_channel: { campaignId: cid, channel } } });
  if (!draft) throw new StudioError(404, 'No draft yet for this channel.');
  const facts = await loadFacts(campaign.network.createdBy, db);
  const next = networkTransition(draft, campaign, facts, command, actorId, new Date().toISOString());
  const updated = await db.cnDraft.update({ where: { id: draft.id }, data: { ...next, complianceFlags: json(next.complianceFlags) } });
  return presentNetworkDraft(updated, campaign, facts);
}
