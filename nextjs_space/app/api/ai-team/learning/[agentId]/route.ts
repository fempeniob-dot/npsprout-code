export const dynamic = 'force-dynamic';
import { auth } from '@/auth';
import { NextRequest, NextResponse } from 'next/server';
import { knowledgeLearning, LearningError } from '@/lib/ai-team/knowledge-learning';

function err(e: unknown) {
  if (e instanceof LearningError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error('[learning]', e);
  return NextResponse.json({ error: 'Internal error' }, { status: 500 });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  try {
    const session = await auth(); if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { agentId } = await params;
    const data = await knowledgeLearning.list({ userId: session.user.id, agentId });
    return NextResponse.json(data);
  } catch (e) { return err(e); }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  try {
    const session = await auth(); if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { agentId } = await params;
    const body = await req.json();
    const s = { userId: session.user.id, agentId };

    switch (body.action) {
      case 'create': {
        const row = await knowledgeLearning.create(s, body.title, body.kind, body.spec);
        return NextResponse.json(row, { status: 201 });
      }
      case 'revise': {
        await knowledgeLearning.revise(s, body.id, body.expectedVersion, body.spec);
        return NextResponse.json({ ok: true });
      }
      case 'evaluate': {
        const result = await knowledgeLearning.evaluate(s, body.id, body.version);
        return NextResponse.json(result);
      }
      case 'activate': {
        await knowledgeLearning.activate(s, body.id, body.version, body.evidence);
        return NextResponse.json({ ok: true });
      }
      case 'control': {
        await knowledgeLearning.control(s, body.id, body.version, body.controlAction);
        return NextResponse.json({ ok: true });
      }
      case 'detail': {
        const detail = await knowledgeLearning.detail(s, body.id);
        return NextResponse.json(detail);
      }
      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }
  } catch (e) { return err(e); }
}
