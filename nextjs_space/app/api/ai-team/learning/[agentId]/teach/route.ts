export const dynamic = 'force-dynamic';
export const maxDuration = 120;
import { auth } from '@/auth';
import { z } from 'zod/v4';
import { skillTeaching, teachingAgent } from '@/lib/ai-team/skill-teaching';
import { LearningError } from '@/lib/ai-team/knowledge-learning';
import { turnResponse } from '@/lib/ai-team/turn-response';

// Bound simultaneous teaching requests without affecting normal chat/execution.
const inFlight = new Set<string>();
async function readBody(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) throw new LearningError('Describe the skill first.');
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.length;
      if (size > 64000) { await reader.cancel(); throw new LearningError('Teaching details are too long. Please shorten them.', 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new LearningError('Teaching details could not be read.'); }
}
export function POST(req: Request, { params }: { params: Promise<{ agentId: string }> }) {
  return turnResponse(req, async () => {
    let owner: string | undefined;
    try {
      const session = await auth();
      if (!session?.user?.id) throw new LearningError('Please sign in.', 401);
      const origin = req.headers.get('origin');
      const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host;
      if (!origin || new URL(origin).host !== host) throw new LearningError('Request origin is not allowed.', 403);
      const agent = teachingAgent((await params).agentId);
      if (inFlight.has(session.user.id)) throw new LearningError('A teaching request is already running. Wait for it to finish.', 429);
      owner = session.user.id; inFlight.add(owner);
      const result = await skillTeaching.execute({ userId: owner, agentId: agent.id }, await readBody(req));
      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      console.error('[skill-teaching]', error instanceof Error ? error.name : 'Error');
      return Response.json({ error: error instanceof LearningError ? error.message : error instanceof z.ZodError ? 'Check the field lengths and required details before continuing.' : 'The teaching request could not finish. Nothing was activated by this request.' }, { status: error instanceof LearningError ? error.status : error instanceof z.ZodError ? 400 : 500 });
    } finally { if (owner) inFlight.delete(owner); }
  }, 'skill-teaching');
}
