import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { presentCampaign } from '@/lib/content-network/server';
import { StudioError } from '@/lib/content-studio/contracts';
import { studioFailure } from '@/lib/content-studio/server';
export const dynamic = 'force-dynamic';
const date = z.string().refine(v => Number.isFinite(Date.parse(v))).nullable();
const updateSchema = z.object({ expectedUpdatedAt: z.string(), name: z.string().trim().min(1).max(140).optional(), title: z.string().max(300).optional(), bodyHtml: z.string().max(60000).optional(), sourceUrl: z.string().max(2000).optional(), author: z.string().max(160).optional(), publishedAt: date.optional(), images: z.array(z.string().max(2000)).max(12).optional(), publishMode: z.enum(['schedule', 'now']).optional(), scheduledFor: date.optional(), timezone: z.string().max(80).optional() }).strict();

export async function GET(_req: Request, { params }: { params: Promise<{ cid: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { cid } = await params;
    const campaign = await prisma.cnCampaign.findUnique({ where: { id: cid }, include: { drafts: true, network: true } });
    if (!campaign) throw new StudioError(404, 'Campaign not found.');
    return NextResponse.json({ campaign: await presentCampaign(campaign, campaign.network.createdBy) });
  } catch (error) { return studioFailure(error); }
}
export async function PATCH(req: Request, { params }: { params: Promise<{ cid: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { cid } = await params;
    const { expectedUpdatedAt, ...input } = updateSchema.parse(await req.json());
    const campaign = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "CnCampaign" WHERE id = ${cid} FOR UPDATE`;
      const existing = await tx.cnCampaign.findUnique({ where: { id: cid }, include: { network: true } });
      if (!existing) throw new StudioError(404, 'Campaign not found.');
      if (existing.network.archived) throw new StudioError(409, 'Restore the network first.');
      if (expectedUpdatedAt !== existing.updatedAt.toISOString()) throw new StudioError(409, 'Campaign changed. Keep your text and reload before saving.');
      const data = { ...input, ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt ? new Date(input.publishedAt) : null } : {}), ...(input.scheduledFor !== undefined ? { scheduledFor: input.scheduledFor ? new Date(input.scheduledFor) : null } : {}) };
      // Source edits never rewrite drafts/approvals. Their source-bound review goes stale on read/use.
      const updated = await tx.cnCampaign.update({ where: { id: cid }, data, include: { drafts: true } });
      return presentCampaign(updated, existing.network.createdBy, tx);
    });
    return NextResponse.json({ campaign });
  } catch (error) { return studioFailure(error); }
}
