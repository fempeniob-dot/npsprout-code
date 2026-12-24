// One agent step. Persists the user goal / assistant reply on the conversation.
import { requireCopilotUser, copilotJson, copilotOptions } from '@/lib/copilot/auth';
import { StepRequestSchema, runStep } from '@/lib/copilot/step';
import { isInternalEmail } from '@/lib/internal-access';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export async function OPTIONS() { return copilotOptions(); }

export async function POST(req: Request) {
  const gate = await requireCopilotUser(req);
  if (gate.response) return gate.response;
  const { user } = gate;
  const parsed = StepRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return copilotJson({ error: 'Invalid request', issues: parsed.error.issues.slice(0, 5) }, { status: 400 });
  const body = parsed.data;
  const internal = isInternalEmail(user.email);

  let conversationId = body.conversationId || null;
  if (conversationId) {
    const owned = await prisma.copilotConversation.findFirst({ where: { id: conversationId, userId: user.id }, select: { id: true } });
    if (!owned) conversationId = null;
  }

  try {
    const result = await runStep({ userId: user.id, role: user.role, internal, req: body, userLabel: user.name || user.email });
    const isFirstStep = !body.stepNumber;
    if (!conversationId) {
      const conv = await prisma.copilotConversation.create({ data: { userId: user.id, agentId: result.agentId, model: result.model, title: body.goal.slice(0, 80) } });
      conversationId = conv.id;
    }
    const writes = [] as Array<Promise<unknown>>;
    if (isFirstStep) writes.push(prisma.copilotMessage.create({ data: { conversationId, role: 'user', content: body.goal.slice(0, 4000), meta: { url: body.observation?.url || null } } }));
    if (result.decision.type !== 'action' || isFirstStep) {
      writes.push(prisma.copilotMessage.create({ data: { conversationId, role: 'assistant', content: result.decision.text.slice(0, 6000), meta: { type: result.decision.type, tool: result.decision.type === 'action' ? result.decision.tool : undefined, model: result.model, step: body.stepNumber ?? 0 } } }));
    }
    writes.push(prisma.copilotConversation.update({ where: { id: conversationId }, data: { model: result.model, agentId: result.agentId } }));
    await Promise.all(writes);
    return copilotJson({ conversationId, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The assistant failed.';
    return copilotJson({ error: message, conversationId }, { status: 502 });
  }
}
