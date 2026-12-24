import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { isInternalEmail } from '@/lib/internal-access';
import { getFeatureAccess, routeToFeature } from '@/lib/feature-access';
import { browserAgentsFor } from '@/lib/copilot/agents';
import { allowMessage } from '@/lib/support/shared';
import { allowedPage, normalizeAppPath, VISION_POLICY } from './policy';
import { BROWSER_EVENT_LABELS } from './skill';
import { appendExecutionEvent } from '@/lib/ai-team/execution-ledger';
import { executionRefs } from '@/lib/ai-team/execution-context';

export class VisionError extends Error { constructor(public status: number, public code: string) { super(code); } }
export const fail = (status: number, code: string): never => { throw new VisionError(status, code); };
export function errorResponse(e: unknown) {
  const status = e instanceof VisionError ? e.status : 500;
  // Never log provider payloads, screenshots, user text, or raw exception bodies.
  console.error('[browser-vision]', e instanceof VisionError ? e.code : 'internal_error');
  return Response.json({ error: { message: e instanceof VisionError ? e.code : 'Browser tool unavailable', code: e instanceof VisionError ? e.code : 'internal_error' } }, { status, headers: { 'Cache-Control': 'no-store' } });
}
export async function principal(req: Request, write = true) {
  const s = await auth();
  if (!s?.user?.id) return fail(401, 'Sign in to use browser tools');
  if ((s.user as any).previewActor) return fail(403, 'Browser tools are disabled in account preview');
  if (write) {
    const origin = req.headers.get('origin');
    const target = new URL(req.url);
    const forwarded = req.headers.get('x-forwarded-host');
    const valid = origin && (origin === target.origin || (forwarded && new URL(origin).host === forwarded));
    if (!valid || req.headers.get('sec-fetch-site') === 'cross-site') return fail(403, 'Same-origin requests only');
  }
  const user = await prisma.user.findUnique({ where: { id: s.user.id }, select: { id: true, role: true, email: true } });
  if (!user) return fail(401, 'Session is no longer valid');
  const internal = user.role === 'admin' && isInternalEmail(user.email);
  return { userId: user.id, role: user.role, internal };
}
export type Principal = Awaited<ReturnType<typeof principal>>;
export function assertRequestPage(req: Request, page: unknown) {
  const ref = req.headers.get('referer');
  if (!ref || typeof page !== 'string') return fail(403, 'A same-page browser request is required');
  let url: URL; try { url = new URL(ref); } catch { return fail(403, 'Invalid page context'); }
  if (url.origin !== req.headers.get('origin') || url.pathname !== page) return fail(403, 'Browser page context does not match the approved task');
}
export async function checkPage(p: Principal, page: string) {
  if (!allowedPage(page)) return fail(403, 'This page is protected or has not been approved for browser inspection');
  const visualId = /^\/website-builder\/([A-Za-z0-9_-]+)\/stage$/.exec(page)?.[1];
  if (visualId && !await prisma.websiteSettings.findFirst({ where: { id: visualId, userId: p.userId }, select: { id: true } })) return fail(403, 'This website does not belong to your account');
  // Match the existing feature gate on parent routes too (visual editor, referral subpages).
  let parent = normalizeAppPath(page);
  let feature = routeToFeature(parent);
  while (!feature && parent.lastIndexOf('/') > 0) { parent = parent.slice(0, parent.lastIndexOf('/')); feature = routeToFeature(parent); }
  if (feature && !p.internal) {
    const access = await getFeatureAccess(p.userId);
    if (!access.unlocked.includes(feature) || access.journey?.lockedFeatures?.includes(feature)) return fail(403, 'This workspace feature is not available to your account');
  }
}
/** Viewer-page rule for watching/controlling an existing isolated session: any signed-in page that is not a protected root. */
export function viewerPageOk(page: unknown) {
  if (typeof page !== 'string' || !page.startsWith('/') || page.startsWith('//') || VISION_POLICY.protectedRoots.some(r => page === r || page.startsWith(r + '/'))) return fail(403, 'This page is protected or has not been approved for browser inspection');
}
export function permittedAgent(p: Principal, id: string) {
  const agent = browserAgentsFor(p.role, p.internal).find(a => a.id === id);
  if (!agent) return fail(403, 'Agent is unavailable or not permitted');
  return agent;
}
export async function readJson(req: Request, max = VISION_POLICY.maxRequestBytes): Promise<any> {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return fail(415, 'JSON required');
  if (Number(req.headers.get('content-length')) > max) return fail(413, 'Request too large');
  const reader = req.body?.getReader(); if (!reader) return fail(400, 'Missing body');
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > max) { await reader.cancel(); return fail(413, 'Request too large'); } chunks.push(value); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return fail(400, 'Invalid JSON'); }
}
export function throttle(p: Principal, kind: string, limit = 30) {
  if (!allowMessage(`browser:${kind}:${p.userId}`, limit)) fail(429, 'Too many requests; please wait');
}
export type Execution = { id: string; conversationId: string; agentId: string; meta: Record<string, any> };
export async function execution(p: Principal, id: unknown, page: unknown): Promise<Execution> {
  if (typeof id !== 'string' || typeof page !== 'string') return fail(400, 'Missing execution or page');
  await checkPage(p, page);
  const m = await prisma.copilotMessage.findFirst({ where: { id, conversation: { userId: p.userId } }, include: { conversation: true } });
  const meta = m?.meta as Record<string, any> | null;
  if (!m || meta?.kind !== 'browser_execution') return fail(404, 'Execution not found');
  permittedAgent(p, m.conversation.agentId);
  if (meta.page !== page) return fail(403, 'Execution is bound to a different page; start a new approved task');
  if (meta.status !== 'running' || Date.now() > meta.expiresAt) return fail(409, 'Execution is no longer active');
  return { id: m.id, conversationId: m.conversationId, agentId: m.conversation.agentId, meta };
}
/** CAS budget claim: persisted and atomic across tabs and server instances, no schema change. */
export async function consume(e: Execution, key: 'screenshots' | 'calls' | 'events', max: number) {
  const count = Number(e.meta[key] || 0);
  if (count >= max) return fail(429, `${key} limit reached for this task`);
  const next = { ...e.meta, [key]: count + 1 };
  const r = await prisma.copilotMessage.updateMany({ where: { id: e.id, meta: { equals: e.meta } }, data: { meta: next } });
  if (!r.count) return fail(409, 'Another tool is updating this task; retry after it finishes');
  e.meta = next;
}
/** Module 04 hook: use the existing CopilotActionLog/live feed, not another event store. */
/** Canonical execution event record (Module 04 CopilotActionLog). Every event carries the execution id,
 *  a per-execution sequence number (meta.events counter), the actor (agent/user/system) and the page. */
export async function activity(p: Principal, e: Execution, event: string, tool: string, durationMs = 0, errorCode?: string, extra: { actor?: 'agent' | 'user' | 'system'; actionId?: string; screenshotId?: string; sequence?: number; panelPoint?: {x:number;y:number}; coordinates?: {x:number;y:number}; /** Origin + path outside the app (isolated browser / web search). */ destination?: string; external?: boolean } = {}) {
  if (!(event in BROWSER_EVENT_LABELS)) return fail(400, 'Unknown activity event');
  const actor = extra.actor || (['user_intervention', 'user_resumed'].includes(event) ? 'user' : ['paused', 'resumed', 'stopped'].includes(event) ? 'system' : 'agent');
  await appendExecutionEvent({ userId: p.userId, conversationId: e.conversationId, agentId: e.agentId,
    ...executionRefs(e.meta), runId: executionRefs(e.meta).runId || e.id, sessionId: e.id, actor, summary: BROWSER_EVENT_LABELS[event],
    eventKey: `browser:${e.id}:${extra.sequence ?? e.meta.events ?? 0}:${event}:${extra.actionId || ''}`,
    tool: 'browser_' + event, outcome: ['failed', 'errored'].includes(event) ? 'failed' : event === 'finished' ? 'completed' : event === 'stopped' ? 'stopped' : ['paused', 'yielded', 'user_intervention'].includes(event) ? 'paused' : ['waiting', 'approval_requested'].includes(event) ? 'waiting' : 'ok',
    params: { executionId: e.id, tool: tool.slice(0, 50), status: event, actor, sequence: Number(e.meta.events || 0), page: typeof e.meta.page === 'string' ? e.meta.page.slice(0, 200) : undefined, ...extra, durationMs: Math.min(180000, Math.max(0, durationMs)), ...(errorCode ? { errorCode: errorCode.slice(0, 50) } : {}) },
  });
}
