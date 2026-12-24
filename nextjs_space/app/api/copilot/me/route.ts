// Extension bootstrap: who am I, which agents and models can I use.
import { requireCopilotUser, copilotJson, copilotOptions } from '@/lib/copilot/auth';
import { agentsFor, publicAgent } from '@/lib/copilot/agents';
import { listModels, DEFAULT_MODEL } from '@/lib/copilot/models';
import { isInternalEmail } from '@/lib/internal-access';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function OPTIONS() { return copilotOptions(); }

export async function GET(req: Request) {
  const gate = await requireCopilotUser(req);
  if (gate.response) return gate.response;
  const { user } = gate;
  const internal = isInternalEmail(user.email);
  const [models, practice] = await Promise.all([
    listModels(),
    prisma.practiceProfile.findUnique({ where: { userId: user.id }, select: { practiceName: true } }),
  ]);
  return copilotJson({
    user: { id: user.id, email: user.email, name: user.name, role: user.role, internal, practiceName: practice?.practiceName || null },
    agents: agentsFor(user.role, internal).map(publicAgent),
    models,
    defaultModel: models.find((m) => m.id === DEFAULT_MODEL)?.id || models[0]?.id,
    aiConfigured: Boolean(process.env.ABACUSAI_API_KEY),
  });
}
