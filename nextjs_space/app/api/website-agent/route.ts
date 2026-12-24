export const dynamic = 'force-dynamic';

/**
 * Site Agent — the one route that powers the website assistant's free
 * navigation. It takes a plain-language request plus the current draft and:
 *   1. runs a deterministic pre-pass (scheduler link in the text -> probe +
 *      booking action; a video link -> video.add; "what can you do" -> list),
 *   2. asks RouteLLM (model "route-llm", automatic model selection) to PLAN up
 *      to 6 steps as {tool, params, why},
 *   3. validates every step against the capability registry (one retry with the
 *      errors fed back), runs server-side steps (embed probe) here, and returns
 *      an ordered action list the client executor applies as ONE undo entry.
 *
 * Guardrails live in the registry (validateStep / guardActions): the agent can
 * only ever write a capability's declared fields, never testimonials, the
 * provider headshot, slug, domain or publish state, and only embeds probe-
 * approved scheduler URLs or allow-listed video hosts.
 */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { runWebsiteAgent as run } from '@/lib/website-agent-run';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;
    const body = await req.json().catch(() => ({}));

    // Streaming mode: plan → step … → done as server-sent events. The final
    // "done" payload is byte-identical to the non-streaming JSON response, so
    // the client applies it exactly as before (one undo entry).
    if (body?.stream === true) {
      const enc = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const send = (event: string, data: unknown) => { try { controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); } catch { /* closed */ } };
          try {
            const r = await run(body, userId, send);
            send(r.status >= 400 ? 'error' : 'done', r.json);
          } catch (error) {
            console.error('website-agent stream error:', error);
            send('error', { error: 'Something went wrong. Please try rephrasing.' });
          }
          try { controller.close(); } catch { /* closed */ }
        },
      });
      return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' } });
    }

    const r = await run(body, userId, null);
    return NextResponse.json(r.json, { status: r.status });
  } catch (error) {
    console.error('website-agent error:', error);
    return NextResponse.json({ error: 'Something went wrong. Please try rephrasing.' }, { status: 500 });
  }
}
