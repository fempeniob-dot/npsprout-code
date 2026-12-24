export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// Server-Sent Events: streams privacy-masked captures of an isolated session to its owner.
import { principal, viewerPageOk, permittedAgent, throttle, fail, errorResponse } from '@/lib/browser-vision/server';
import { getRemote, subscribeSnapshots } from '@/lib/browser-vision/remote-browser';
import { authorizeRemote } from '@/lib/browser-vision/remote-execution';

/** EventSource GETs carry no Origin header, so bind the request to the same-origin viewer page via Referer + Fetch Metadata. */
function assertSameOriginViewer(req: Request, viewerPage: string) {
  if (req.headers.get('sec-fetch-site') && req.headers.get('sec-fetch-site') !== 'same-origin') fail(403, 'Same-origin requests only');
  const ref = req.headers.get('referer'); if (!ref) fail(403, 'A same-page browser request is required');
  let url: URL; try { url = new URL(ref!); } catch { return fail(403, 'Invalid page context'); }
  const target = new URL(req.url); const forwarded = req.headers.get('x-forwarded-host');
  if (!(url.origin === target.origin || (forwarded && url.host === forwarded))) fail(403, 'Same-origin requests only');
  if (url.pathname !== viewerPage) fail(403, 'Browser page context does not match the approved task');
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const executionId = url.searchParams.get('executionId') || '';
    const agentId = url.searchParams.get('agentId') || '';
    const viewerPage = url.searchParams.get('viewerPage') || '';
    if (!executionId || !agentId) fail(400, 'Missing params');
    assertSameOriginViewer(req, viewerPage);
    viewerPageOk(viewerPage);
    const p = await principal(req, false);
    throttle(p, 'browser-stream', 10);
    permittedAgent(p, agentId);
    const s = getRemote(executionId, p.userId);
    if (s.agentId !== agentId) fail(403, 'Agent does not own this session');
    await authorizeRemote(s);

    const enc = new TextEncoder();
    let unsub: (() => void) | undefined;
    let closed = false, authorizedUntil = Date.now() + 12000, checking = false;
    let timer: ReturnType<typeof setTimeout> | undefined, ping: ReturnType<typeof setInterval> | undefined;
    const stream = new ReadableStream<Uint8Array>({
      async start(ctrl) {
        const close = () => { if (closed) return; closed = true; clearTimeout(timer); clearInterval(ping); unsub?.(); try { ctrl.close(); } catch {} };
        const write = (chunk: string) => { if (closed) return; if (s.expiresAt <= Date.now()) { close(); return; } if (Date.now() >= authorizedUntil || (ctrl.desiredSize !== null && ctrl.desiredSize <= 0)) return; try { ctrl.enqueue(enc.encode(chunk)); } catch { close(); } };
        req.signal.addEventListener('abort', close, { once: true });
        if (req.signal.aborted) { close(); return; }
        write(': connected\n\n');
        ping = setInterval(() => {
          if (checking || closed) return;
          checking = true;
          void (async () => {
            try { const current = await principal(req, false); if (current.userId !== s.userId) throw new Error('Session changed'); await authorizeRemote(s); authorizedUntil = Date.now() + 12000; write(': ping\n\n'); }
            catch { close(); }
            finally { checking = false; }
          })();
        }, 10000);
        timer = setTimeout(close, 15 * 60 * 1000);
        try { unsub = await subscribeSnapshots(s, { send: f => write('data: ' + JSON.stringify(f) + '\n\n'), close }); }
        catch { write('data: ' + JSON.stringify({ blocked: true, message: 'Screenshot notifications are unavailable. Use Refresh screenshot.' }) + '\n\n'); close(); return; }
        if (closed) unsub();
      },
      cancel() { closed = true; clearTimeout(timer); clearInterval(ping); unsub?.(); },
    });
    return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-store, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' } });
  } catch (e) { return errorResponse(e); }
}
