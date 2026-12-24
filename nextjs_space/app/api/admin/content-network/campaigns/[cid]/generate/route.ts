import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin/auth';
import { prisma } from '@/lib/db';
import { CHANNEL_MAP } from '@/lib/content-network/channels';
import { generateChannelDraft } from '@/lib/content-network/generate';
import { sourceHash } from '@/lib/content-network/review';
import { presentCampaign } from '@/lib/content-network/server';
import { hash, json, loadFacts, studioFailure } from '@/lib/content-studio/server';
import { StudioError } from '@/lib/content-studio/contracts';
import { inputProblem } from '@/lib/content-studio/safety';
import { withGenerationBudget } from '@/lib/content-studio/generation-guard';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: Promise<{ cid: string }> }) {
  const gate = await requireAdmin();
  if (gate.response) return gate.response;
  try {
    const { cid } = await params;
    const input = z.object({ requestId: z.string().uuid(), sourceToken: z.string().length(64) }).strict().parse(await req.json());
    const campaign = await prisma.cnCampaign.findUnique({ where: { id: cid }, include: { drafts: true, network: { include: { destinations: true } } } });
    if (!campaign) throw new StudioError(404, 'Campaign not found.');
    if (campaign.network.archived) throw new StudioError(409, 'Restore the network first.');
    if (sourceHash(campaign) !== input.sourceToken) throw new StudioError(409, 'The source changed. Save and reload before generating.');
    if (!campaign.title.trim() || !campaign.bodyHtml.trim()) throw new StudioError(400, 'Add an article title and text first.');
    const problem = inputProblem(JSON.stringify({ title: campaign.title, article: campaign.bodyHtml, author: campaign.author, source: campaign.sourceUrl }));
    if (problem) throw new StudioError(422, problem);
    const enabled = campaign.network.destinations.filter(d => d.enabled && CHANNEL_MAP[d.channel]);
    if (!enabled.length) throw new StudioError(400, 'Select at least one destination.');
    const results: Array<{ channel: string; ok: boolean; skipped?: boolean; pass?: boolean; error?: string; score?: number; engineStatus?: string; engineBlocking?: boolean }> = [];
    const pending = enabled.filter(d => {
      if (campaign.drafts.some(saved => saved.channel === d.channel)) { results.push({ channel: d.channel, ok: true, skipped: true }); return false; }
      return true;
    });
    const facts = await loadFacts(campaign.network.createdBy);
    if (pending.length) await withGenerationBudget(gate.admin.id, 'network', { cid, sourceToken: input.sourceToken, channels: pending.map(d => d.channel) }, async () => {
      let cursor = 0;
      const worker = async () => {
        while (cursor < pending.length) {
          const dest = pending[cursor++];
          try {
            const { body, compliance, engine } = await generateChannelDraft({ channel: CHANNEL_MAP[dest.channel], title: campaign.title, articleHtml: campaign.bodyHtml, sourceUrl: campaign.sourceUrl, author: campaign.author, facts }, req.signal);
            await prisma.$transaction(async tx => {
              await tx.$queryRaw`SELECT id FROM "CnCampaign" WHERE id = ${cid} FOR UPDATE`;
              const current = await tx.cnCampaign.findUnique({ where: { id: cid }, include: { network: { include: { destinations: true } } } });
              if (req.signal.aborted || process.env.CONTENT_STUDIO_GENERATION_ENABLED === 'false') throw new StudioError(409, 'Generation stopped before saving.');
              if (!current || current.network.archived || sourceHash(current) !== input.sourceToken || hash(await loadFacts(campaign.network.createdBy, tx)) !== hash(facts) || !current.network.destinations.some(d => d.channel === dest.channel && d.enabled)) throw new StudioError(409, 'Source, facts or destination changed. No replacement was saved.');
              // Create only: the unique campaign/channel key prevents concurrent overwrites.
              await tx.cnDraft.create({ data: { campaignId: cid, channel: dest.channel, body, status: 'needs_review', complianceFlags: json({ schema: 1, revision: 0, approval: null, revisions: [], legacyFlags: compliance.flags, engine }) } });
            });
            results.push({ channel: dest.channel, ok: true, pass: compliance.pass, score: engine.score, engineStatus: engine.status, engineBlocking: engine.blocking });
          } catch (error) {
            console.error('[content-network] draft failed', error instanceof StudioError ? error.status : 'generation_error');
            results.push({ channel: dest.channel, ok: false, error: error instanceof StudioError ? error.message : 'Draft could not be saved. Reload before retrying; existing drafts were retained.' });
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(3, pending.length) }, worker));
    }, input.requestId);
    const fresh = await prisma.cnCampaign.findUnique({ where: { id: cid }, include: { drafts: true } });
    if (!fresh) throw new StudioError(404, 'Campaign not found.');
    return NextResponse.json({ campaign: await presentCampaign(fresh, campaign.network.createdBy), results });
  } catch (error) { return studioFailure(error); }
}
