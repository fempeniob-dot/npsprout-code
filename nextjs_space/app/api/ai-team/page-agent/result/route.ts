export const dynamic = 'force-dynamic';

// The browser-side Page Agent reports what it did for an approved page_task so
// the conversation, the live activity feed and Results stay truthful.
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { recordPageTaskResult, type PageTaskStep } from '@/lib/ai-team/engine';

export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const messageId = typeof body?.messageId === 'string' ? body.messageId : '';
  if (!messageId) return NextResponse.json({ error: 'Missing task' }, { status: 400 });
  const rawSteps: unknown[] = Array.isArray(body?.steps) ? body.steps : [];
  const steps: PageTaskStep[] = rawSteps
    .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object' && typeof (s as Record<string, unknown>).tool === 'string')
    .map((s) => ({ tool: String(s.tool).slice(0, 40), input: typeof s.input === 'string' ? s.input.slice(0, 300) : undefined, output: typeof s.output === 'string' ? s.output.slice(0, 300) : undefined, ok: s.ok === false ? false : true }));
  try {
    const out = await recordPageTaskResult({ userId, messageId, success: body?.success === true, status: body?.status, stopped: body?.stopped === true, summary: typeof body?.summary === 'string' ? body.summary : '', steps });
    if (!out) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(out, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[ai-team/page-agent/result]', e);
    return NextResponse.json({ error: 'Could not save the result' }, { status: 500 });
  }
}
