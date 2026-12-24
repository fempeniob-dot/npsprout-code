export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { z } from 'zod/v4';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { allowMessage } from '@/lib/support/shared';
import { analyzeAgentScreenshot } from '@/lib/ai-team/vision-server';
import { VISION_MAX_IMAGE_CHARS, VISION_MAX_REQUEST_BYTES, redactVisionText, visionPageAllowed } from '@/lib/ai-team/vision-policy';

const schema = z.object({
  question: z.string().trim().min(1).max(1000),
  image: z.string().max(VISION_MAX_IMAGE_CHARS).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/),
  page: z.string().max(300),
  messageId: z.string().min(1).max(200),
});
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return json({ error: 'Please sign in.' }, 401);
  const origin = req.headers.get('origin');
  if (!origin || origin !== new URL(req.url).origin) return json({ error: 'Only requests from this app are allowed.' }, 403);
  if (!allowMessage(`ai-team-vision:${session.user.id}`, 6)) return json({ error: 'Too many visual checks. Please wait a minute.' }, 429);
  if (Number(req.headers.get('content-length')) > VISION_MAX_REQUEST_BYTES) return json({ error: 'Screenshot request is too large.' }, 413);

  // Bound the body while reading, rather than buffering arbitrarily large images.
  const reader = req.body?.getReader();
  if (!reader) return json({ error: 'Missing screenshot request.' }, 400);
  let raw = ''; let bytes = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > VISION_MAX_REQUEST_BYTES) { await reader.cancel(); return json({ error: 'Screenshot request is too large.' }, 413); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } catch { return json({ error: 'Could not read screenshot request.' }, 400); }
  let parsed;
  try { parsed = schema.safeParse(JSON.parse(raw)); } catch { return json({ error: 'Invalid screenshot request.' }, 400); }
  if (!parsed.success) return json({ error: 'Invalid screenshot, question or task.' }, 400);
  const { question, image, page, messageId } = parsed.data;
  if (!visionPageAllowed(page)) return json({ error: 'Screenshots are disabled on this page for privacy.' }, 403);

  // Caller-supplied page names are not proof of screenshot content. Capture-side
  // exclusions and a default-deny route list are additional safeguards, not PHI detection.
  const task = await prisma.copilotMessage.findFirst({
    where: { id: messageId, role: 'assistant', conversation: { userId: session.user.id } }, select: { meta: true },
  });
  const meta = task?.meta as Record<string, unknown> | null;
  if (!meta || meta.kind !== 'page_task' || !['pending', 'running'].includes(String(meta.status))) return json({ error: 'This page task is missing, finished or belongs to another account.' }, 403);
  if (!process.env.ABACUSAI_API_KEY) return json({ error: 'Vision is not configured on the server.' }, 503);
  try {
    const answer = await analyzeAgentScreenshot(redactVisionText(question), image, req.signal);
    return json({ answer: redactVisionText(answer) });
  } catch (error) {
    // Never log request bodies, screenshots, questions or provider response bodies.
    console.error('[ai-team/vision] Provider analysis failed');
    return json({ error: error instanceof Error && error.message.startsWith('Vision provider') ? error.message : 'Vision analysis was interrupted or timed out.' }, 502);
  }
}
