/** Opt-in keep-alive transport; non-stream callers retain the existing JSON contract. */
export function turnResponse(req: Request, operation: (emit: (event: object) => void) => Promise<Response>, label: string): Promise<Response> | Response {
  const run = async (emit: (event: object) => void = () => {}) => {
    try { return await operation(emit); }
    catch (error) {
      console.error(`[${label}]`, error);
      return Response.json({ error: "The agent couldn't complete this request. Please try again in a moment." }, { status: 502 });
    }
  };
  if (!req.headers.get('accept')?.includes('text/event-stream')) return run();
  const encoder = new TextEncoder();
  let closed = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  return new Response(new ReadableStream({
    start(controller) {
      const send = (text: string) => { if (!closed) controller.enqueue(encoder.encode(text)); };
      send(': connected\n\n');
      timer = setInterval(() => send(': working\n\n'), 10000);
      void (async () => {
        try {
          const result = await run(event => send(`data: ${JSON.stringify(event)}\n\n`));
          const data = await result.json();
          send(`data: ${JSON.stringify({ type: 'result', status: result.status, data })}\n\n`);
        } catch (error) {
          console.error(`[${label}/response]`, error);
          send(`data: ${JSON.stringify({ type: 'result', status: 502, data: { error: 'The agent could not return its result. Reopen the conversation to check its status.' } })}\n\n`);
        } finally { clearInterval(timer); if (!closed) { closed = true; controller.close(); } }
      })();
    },
    cancel() { closed = true; clearInterval(timer); },
  }), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' } });
}
