export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { integrationService, IntegrationError } from '@/lib/ai-team/integration-service';
import { knowledgeAgent } from '@/lib/ai-team/knowledge-policy';
import { z } from 'zod/v4';

const connectSchema = z.object({
  action: z.literal('connect'),
  kind: z.enum(['connector', 'mcp', 'plugin']),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  endpoint: z.string().max(2000).optional(),
  tools: z.array(z.string().max(100)).max(50).optional(),
  config: z.string().max(5000).optional(),
});

const disconnectSchema = z.object({
  action: z.enum(['disconnect', 'remove']),
  connectionId: z.string().min(1).max(100),
});

const assignSchema = z.object({
  action: z.literal('assign'),
  connectionId: z.string().min(1).max(100),
  toolNames: z.array(z.string().max(100)).max(50).optional(),
});

const updateAssignmentSchema = z.object({
  action: z.enum(['enable_assignment', 'disable_assignment', 'revoke_assignment', 'remove_assignment']),
  assignmentId: z.string().min(1).max(100),
});

async function principal(params: Promise<{ agentId: string }>) {
  const session = await auth();
  if (!session?.user?.id) throw new IntegrationError('Please sign in.', 401);
  const { agentId } = await params;
  return { userId: session.user.id, agentId: knowledgeAgent(agentId).id };
}

function failure(error: unknown) {
  console.error('[integrations/API]', error instanceof Error ? error.message : 'Error');
  return NextResponse.json(
    { error: error instanceof IntegrationError ? error.message : error instanceof z.ZodError ? 'Check the input and try again.' : 'Request could not finish.' },
    { status: error instanceof IntegrationError ? error.status : error instanceof z.ZodError ? 400 : 500 }
  );
}

export async function GET(req: Request, { params }: { params: Promise<{ agentId: string }> }) {
  try {
    const own = await principal(params);
    const [connections, assignments] = await Promise.all([
      integrationService.listConnections(own.userId),
      integrationService.listAssignments(own.userId, own.agentId),
    ]);
    return NextResponse.json({ connections, assignments }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return failure(e); }
}

export async function POST(req: Request, { params }: { params: Promise<{ agentId: string }> }) {
  try {
    const own = await principal(params);
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).host !== (req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host)) {
      throw new IntegrationError('Request origin is not allowed.', 403);
    }
    const json = await req.json();
    const action = json?.action;

    if (action === 'connect') {
      const data = connectSchema.parse(json);
      const result = await integrationService.connect(own.userId, data);
      return NextResponse.json(result, { status: 201 });
    }
    if (action === 'disconnect' || action === 'remove') {
      const data = disconnectSchema.parse(json);
      if (action === 'disconnect') await integrationService.disconnect(own.userId, data.connectionId);
      else await integrationService.remove(own.userId, data.connectionId);
      return NextResponse.json({ ok: true });
    }
    if (action === 'assign') {
      const data = assignSchema.parse(json);
      const result = await integrationService.assign(own.userId, own.agentId, data.connectionId, data.toolNames || []);
      return NextResponse.json({ ok: true, count: result.length });
    }
    if (action === 'enable_assignment' || action === 'disable_assignment' || action === 'revoke_assignment' || action === 'remove_assignment') {
      const data = updateAssignmentSchema.parse(json);
      if (action === 'remove_assignment') {
        await integrationService.removeAssignment(own.userId, data.assignmentId);
      } else {
        const statusMap = { enable_assignment: 'active', disable_assignment: 'disabled', revoke_assignment: 'revoked' } as const;
        await integrationService.updateAssignment(own.userId, data.assignmentId, statusMap[action as keyof typeof statusMap]);
      }
      return NextResponse.json({ ok: true });
    }

    throw new IntegrationError('Unknown action.');
  } catch (e) { return failure(e); }
}
