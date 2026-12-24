export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/db';
import { browserAgentsFor } from '@/lib/copilot/agents';
import { principal, checkPage, viewerPageOk, permittedAgent, readJson, fail, errorResponse, assertRequestPage } from '@/lib/browser-vision/server';
import { BROWSER_EVENT_LABELS } from '@/lib/browser-vision/skill';
import { VISION_POLICY } from '@/lib/browser-vision/policy';
import type { FeedSession, FeedEvent } from '@/lib/browser-vision/live-feed-types';
import { getRemote } from '@/lib/browser-vision/remote-browser';
import { readResearchEvidence } from '@/lib/browser-vision/research-evidence';
const headers = { 'Cache-Control': 'no-store' };
function session(row: any): FeedSession {
  const m = row.meta;
  return { executionId: row.id, agentId: row.conversation.agentId, page: m.page,
    state: m.status === 'running' ? (m.feedPaused ? 'paused' : 'running') : m.status === 'finished' ? 'finished' : m.status === 'stopped' ? 'stopped' : 'failed', userControl: m.status === 'running' && m.userControl === true, startedAt: row.createdAt.toISOString() };
}
// Existing owner/creation-time indexes bound these reads; no new store or image persistence.
export async function GET(req: Request) {
  try {
    const p = await principal(req, false);
    const ids = browserAgentsFor(p.role, p.internal).map(a => a.id);
    const rows = await prisma.copilotMessage.findMany({ where: { role: 'system', conversation: { userId: p.userId, agentId: { in: ids } }, createdAt: { gte: new Date(Date.now() - VISION_POLICY.taskTtlMs) }, meta: { path: ['kind'], equals: 'browser_execution' } }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, meta: true, createdAt: true, conversation: { select: { agentId: true } } } });
    const sessions: FeedSession[] = [];
    for (const row of rows) {
      const m = row.meta as any;
      if (m.expiresAt <= Date.now()) continue;
      try {
        await checkPage(p, m.adapter === 'headless' ? '/workspace' : m.page);
        const descriptor = session(row);
        descriptor.agentName = permittedAgent(p, descriptor.agentId).name;
        if (m.adapter === 'headless') { const s = getRemote(row.id,p.userId); descriptor.adapter='headless'; descriptor.state=s.status; descriptor.userControl=!!s.humanControl; }
        else if (!m.feedChannel || m.status !== 'running') continue;
        sessions.push(descriptor);
      } catch { /* no access or expired process: do not disclose the session */ }
    }
    return Response.json({ sessions }, { headers });
  } catch (e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const p = await principal(req); const b = await readJson(req, 3000);
    if (typeof b.executionId !== 'string' || typeof b.agentId !== 'string' || typeof b.viewerPage !== 'string') fail(400, 'Missing session context');
    assertRequestPage(req, b.viewerPage); viewerPageOk(b.viewerPage);
    const row = await prisma.copilotMessage.findFirst({ where: { id: b.executionId, conversation: { userId: p.userId, agentId: b.agentId } }, select: { id: true, conversationId: true, createdAt: true, meta: true, conversation: { select: { agentId: true } } } });
    const m = row?.meta as any;
    if (!row || m?.kind !== 'browser_execution') fail(404, 'Session not found');
    permittedAgent(p, b.agentId); await checkPage(p, m.adapter === 'headless' ? '/workspace' : m.page); // isolated sessions retain workspace permission from any non-protected viewer page
    if (Date.now() >= m.expiresAt) fail(409, 'Session expired');
    if (b.mode === 'publisher' && m.adapter === 'headless') fail(403, 'Headless sessions have no tab publisher');
    if (b.mode === 'publisher' && b.viewerPage !== m.page) fail(403, 'Publisher is not on the approved execution page');
    const active = m.status === 'running';
    if (!active && b.mode === 'publisher') fail(409, 'Session has ended');
    const logs = b.mode === 'publisher' ? [] : await prisma.copilotActionLog.findMany({ where: { userId: p.userId, conversationId: row!.conversationId, agentId: b.agentId, createdAt: { gte: row!.createdAt } }, orderBy: { createdAt: 'desc' }, take: 40, select: { id: true, tool: true, params: true, createdAt: true } });
    // Execution events plus any web search the same agent ran while this session was open: leaving the app is always visible in the feed.
    const events: FeedEvent[] = logs.filter(l => (l.tool === 'web_search' && l.createdAt >= row!.createdAt) || ((l.params as any)?.executionId === row!.id && l.tool.startsWith('browser_') && BROWSER_EVENT_LABELS[l.tool.slice(8)]))
      .map(l => { const q = (l.params || {}) as any; const status = l.tool === 'web_search' ? 'web_search' : l.tool.slice(8);
        return { actionId:typeof q.actionId==='string'?q.actionId:undefined, screenshotId:typeof q.screenshotId==='string'?q.screenshotId:undefined, id: l.id, at: l.createdAt.toISOString(), label: BROWSER_EVENT_LABELS[status], status, sequence: typeof q.sequence === 'number' ? q.sequence : undefined, actor: q.actor || 'agent', tool: typeof q.tool === 'string' ? q.tool : l.tool === 'web_search' ? 'web_search' : undefined, page: typeof q.page === 'string' ? q.page : undefined,
          destination: typeof q.destination === 'string' ? q.destination.slice(0, 200) : undefined, external: q.external === true || l.tool === 'web_search' || m.adapter === 'headless', durationMs: typeof q.durationMs === 'number' && q.durationMs > 0 ? q.durationMs : undefined }; }).reverse();
    const descriptor=session(row); descriptor.agentName=permittedAgent(p,b.agentId).name;
    let result: string | undefined, approval, research, researchMessageId;
    if(m.adapter==='headless') {
      const s=getRemote(row!.id,p.userId);descriptor.adapter='headless';descriptor.state=s.status;descriptor.userControl=!!s.humanControl;result=s.lastResult;
      research=readResearchEvidence(s.research, row!.id, b.agentId); researchMessageId=s.researchMessageId;
      if(s.pending)approval={id:s.pending.id,label:s.pending.label,destination:new URL(s.pending.url).origin+new URL(s.pending.url).pathname,expiresAt:s.pending.expiresAt};
    }
    return Response.json({ session: descriptor, userId: p.userId, channel: active && typeof m.feedChannel === 'string' ? m.feedChannel : null, events, result, approval, research, researchMessageId }, { headers });
  } catch (e) { return errorResponse(e); }
}
