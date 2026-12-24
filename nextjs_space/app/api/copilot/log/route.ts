// Audit log of browser actions the extension carried out (or skipped).
import { z } from 'zod';
import { requireCopilotUser, copilotJson, copilotOptions } from '@/lib/copilot/auth';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

const Schema = z.object({
  entries: z.array(z.object({
    conversationId: z.string().max(60).optional(),
    agentId: z.string().max(40),
    url: z.string().max(2000).optional(),
    tool: z.string().max(30),
    params: z.record(z.string(), z.unknown()).optional(),
    outcome: z.string().max(400),
  })).min(1).max(50),
});

export async function OPTIONS() { return copilotOptions(); }

export async function POST(req: Request) {
  const gate = await requireCopilotUser(req);
  if (gate.response) return gate.response;
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return copilotJson({ error: 'Invalid request' }, { status: 400 });
  await prisma.copilotActionLog.createMany({
    data: parsed.data.entries.map((e) => ({
      userId: gate.user.id, conversationId: e.conversationId || null, agentId: e.agentId, url: e.url || null, tool: e.tool,
      // Never store typed values longer than a preview; passwords are refused client-side anyway.
      params: e.params ? JSON.parse(JSON.stringify(e.params, (k, v) => (typeof v === 'string' && v.length > 120 ? v.slice(0, 120) + '…' : v))) : undefined,
      outcome: e.outcome,
    })),
  });
  return copilotJson({ ok: true });
}

export async function GET(req: Request) {
  const gate = await requireCopilotUser(req);
  if (gate.response) return gate.response;
  const rows = await prisma.copilotActionLog.findMany({ where: { userId: gate.user.id }, orderBy: { createdAt: 'desc' }, take: 100 });
  return copilotJson({ entries: rows });
}
