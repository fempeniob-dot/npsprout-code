// Conversation history for the extension (list, read one, delete).
import { requireCopilotUser, copilotJson, copilotOptions } from '@/lib/copilot/auth';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function OPTIONS() { return copilotOptions(); }

export async function GET(req: Request) {
  const gate = await requireCopilotUser(req);
  if (gate.response) return gate.response;
  const id = new URL(req.url).searchParams.get('id');
  if (id) {
    const conv = await prisma.copilotConversation.findFirst({ where: { id, userId: gate.user.id }, include: { messages: { orderBy: { createdAt: 'asc' }, take: 200 } } });
    if (!conv) return copilotJson({ error: 'Not found' }, { status: 404 });
    return copilotJson({ conversation: conv });
  }
  const rows = await prisma.copilotConversation.findMany({ where: { userId: gate.user.id }, orderBy: { updatedAt: 'desc' }, take: 50, select: { id: true, title: true, agentId: true, model: true, updatedAt: true } });
  return copilotJson({ conversations: rows });
}

export async function DELETE(req: Request) {
  const gate = await requireCopilotUser(req);
  if (gate.response) return gate.response;
  const id = new URL(req.url).searchParams.get('id');
  if (id) await prisma.copilotConversation.deleteMany({ where: { id, userId: gate.user.id } });
  else await prisma.copilotConversation.deleteMany({ where: { userId: gate.user.id } });
  return copilotJson({ ok: true });
}
