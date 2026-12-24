export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { after } from 'next/server';
import { principal, assertRequestPage, checkPage, viewerPageOk, permittedAgent, readJson, throttle, fail, errorResponse } from '@/lib/browser-vision/server';
import { getRemote, remoteFrame, withRemotePage, navigateRemote } from '@/lib/browser-vision/remote-browser';
import { runRemote, controlRemote, authorizeRemote } from '@/lib/browser-vision/remote-execution';
import { launchRemoteSession } from '@/lib/browser-vision/remote-launch';
import type { ApprovalMode } from '@/lib/ai-team/execution-policy';

const headers = { 'Cache-Control': 'no-store' };

function parseApprovalMode(raw: unknown): ApprovalMode {
  if (raw === 'MANUAL' || raw === 'AUTO' || raw === 'SKIP') return raw;
  return 'AUTO';
}

export async function POST(req: Request) {
  try {
    const p = await principal(req);
    const b = await readJson(req, 10000);
    assertRequestPage(req, b.viewerPage);
    if (b.action === 'open') {
      await checkPage(p, b.viewerPage);
      throttle(p, 'open-browser', 5);
      permittedAgent(p, b.agentId);
      if (b.approved !== true || typeof b.goal !== 'string') {
        fail(400, 'Approve a specific non-sensitive task and destination first');
      }
      const launched = await launchRemoteSession({
        p,
        agentId: b.agentId,
        url: b.url,
        goal: b.goal,
        origins: b.origins,
        edit: b.edit === true,
        page: b.viewerPage,
        source: 'launcher',
        mode: b.mode,
        approvalMode: parseApprovalMode(b.approvalMode),
        manual: b.manual === true,
      });
      if (b.manual === true) {
        launched.session.status = 'paused';
        launched.session.humanControl = true;
      } else {
        after(() => runRemote(launched.session));
      }
      return Response.json({ executionId: launched.executionId, url: launched.origin }, { headers });
    }
    viewerPageOk(b.viewerPage);
    if (typeof b.executionId !== 'string' || typeof b.agentId !== 'string') fail(400, 'Missing execution');
    const s = getRemote(b.executionId, p.userId);
    if (s.agentId !== b.agentId) fail(403, 'Agent does not own this session');
    await authorizeRemote(s);
    if (b.action === 'navigate') {
      if (typeof b.url !== 'string') fail(400, 'URL required');
      const frame = await withRemotePage(s, () => navigateRemote(s, b.url));
      return Response.json({ ok: true, state: s.status, frame }, { headers });
    }
    if (b.action === 'frame') {
      if (s.busy) return Response.json({ busy: true }, { headers });
      throttle(p, 'browser-frames', 30);
      return await withRemotePage(s, async () => {
        const frame = await remoteFrame(s, b.refresh === true);
        await authorizeRemote(s);
        return Response.json(frame, { headers });
      });
    }
    await controlRemote(s, b.action, b.approvalId, b.text);
    if (s.status === 'running') after(() => runRemote(s));
    return Response.json({ ok: true, state: s.status, frame: s.snapshot }, { headers });
  } catch (e) {
    return errorResponse(e);
  }
}
