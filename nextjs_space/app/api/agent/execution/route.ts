export const dynamic = 'force-dynamic';
import { prisma } from '@/lib/db';
import { interventionText } from '@/lib/browser-vision/intervention';
import { saveTeamMessage } from '@/lib/ai-team/execution-ledger';
import { executionRefs } from '@/lib/ai-team/execution-context';
import { browserAgentsFor } from '@/lib/copilot/agents';
import { DEFAULT_MODEL } from '@/lib/copilot/models';
import { browserVisionSkill } from '@/lib/browser-vision/skill';
import { remoteBrowserSkill } from '@/lib/browser-vision/remote-tools';
import { principal, assertRequestPage, readJson, checkPage, permittedAgent, execution, consume, activity, throttle, fail, errorResponse } from '@/lib/browser-vision/server';
import { VISION_POLICY, hasSensitiveRequest } from '@/lib/browser-vision/policy';

export async function GET(req: Request) {
  try { const p = await principal(req, false); return Response.json({ agents: browserAgentsFor(p.role,p.internal).map(a => ({ id:a.id, name:a.name, description:a.description })), skill: browserVisionSkill, remoteSkill:remoteBrowserSkill, allowedPaths: VISION_POLICY.allowedPaths }, { headers:{'Cache-Control':'no-store'} }); } catch(e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const p = await principal(req); throttle(p,'start',8); const b = await readJson(req,12000);
    if (b.approved !== true || typeof b.task !== 'string' || !b.task.trim() || b.task.length > 3000 || typeof b.page !== 'string') fail(400,'Approve a specific task first');
    if (hasSensitiveRequest(b.task,b.page)) fail(403,'Do not include personal, patient or credential information');
    assertRequestPage(req,b.page); await checkPage(p,b.page); const a = permittedAgent(p,b.agentId);
    let conversationId: string;
    let refs: ReturnType<typeof executionRefs> = {};
    if (b.messageId) {
      const m = await prisma.copilotMessage.findFirst({where:{id:b.messageId,conversation:{userId:p.userId,agentId:a.id}},select:{conversationId:true,meta:true}});
      const meta = m?.meta as any;
      if (!m || meta?.kind !== 'page_task' || meta.task !== b.task || meta.status !== 'pending') fail(403,'Task is not pending for this account and agent');
      if (meta.autoRun === true && Number(meta.autoRunUntil) <= Date.now()) fail(409,'This automatic task expired. Ask the agent to continue with a fresh task.');
      const claim = await prisma.copilotMessage.updateMany({where:{id:b.messageId,meta:{equals:meta}},data:{meta:{...meta,status:'running',browserExecution:true}}});
      if (!claim.count) fail(409,'This task has already been started');
      conversationId = m!.conversationId;
      refs = { ...executionRefs(meta), taskId: executionRefs(meta).taskId || b.messageId };
    } else {
      const c = await prisma.copilotConversation.create({data:{userId:p.userId,agentId:a.id,model:DEFAULT_MODEL,title:'Approved browser task'}});
      conversationId = c.id;
    }
    const m = await saveTeamMessage({data:{conversationId,role:'system',content:'Approved browser task',meta:{...refs,kind:'browser_execution',page:b.page,status:'running',feedChannel:'np-feed-'+crypto.randomUUID(),feedPaused:false,screenshots:0,calls:0,events:0,maxScreenshots:browserVisionSkill.maxScreenshots,expiresAt:Date.now()+VISION_POLICY.taskTtlMs}}});
    const e = {id:m.id,conversationId,agentId:a.id,meta:m.meta as Record<string,any>};
    await activity(p,e,'started','page_task');
    return Response.json({executionId:m.id,conversationId,agentId:a.id,userId:p.userId,feedChannel:(m.meta as any).feedChannel,maxScreenshots:browserVisionSkill.maxScreenshots,instructions:a.instructions,readOnly:['support','onboarding'].includes(a.id)},{headers:{'Cache-Control':'no-store'}});
  } catch(e) { return errorResponse(e); }
}
export async function PATCH(req: Request) {
  try {
    const p = await principal(req); const b = await readJson(req,6000); assertRequestPage(req,b.page); const e = await execution(p,b.executionId,b.page);
    if (e.agentId !== b.agentId) fail(403, 'Agent does not own this task');
    if (b.event === 'redirected') {
      if (e.agentId !== b.agentId || e.meta.adapter === 'headless') fail(403, 'Wrong task or adapter');
      let text: string;
      try { text = interventionText(b.text, b.page); } catch (error) { fail(400, error instanceof Error ? error.message : 'Invalid correction'); }
      if (!e.meta.feedPaused) fail(409, 'Pause this task before correcting it');
      await saveTeamMessage({ data: { conversationId: e.conversationId, role: 'user', content: text!, meta: { ...executionRefs(e.meta), kind: 'task_correction', executionId: e.id } } });
      await activity(p, e, 'reassessing', 'page_task');
      return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (b.event === 'navigate') {
      if (e.meta.adapter === 'headless') fail(403, 'Use the isolated browser controls');
      if (typeof b.destination !== 'string') fail(400, 'Missing destination');
      await checkPage(p, b.destination);
      const count = Number(e.meta.navigations || 0);
      if (count >= 12) fail(429, 'Navigation limit reached');
      const updated = await prisma.copilotMessage.updateMany({ where: { id: e.id, meta: { equals: e.meta } }, data: { meta: { ...e.meta, page: b.destination, navigations: count + 1 } } });
      if (!updated.count) fail(409, 'Task state changed; navigation was not authorized');
      await activity(p, e, 'navigated', 'navigate');
      return Response.json({ ok: true, page: b.destination }, { headers: { 'Cache-Control': 'no-store' } });
    }
    await consume(e,'events',120);
    const events=['inspecting','captured','identified','clicking','typed','selected','scrolled','navigated','verifying','verified','failed','finished','stopped','paused','resumed','waiting','errored','user_intervention','yielded','user_resumed','reassessing'];
    if (!events.includes(b.event)) fail(400,'Invalid event');
    // Client supplies only enumerated metadata and opaque correlation IDs, never screenshot bytes or typed values.
    const refs: {actionId?:string;screenshotId?:string} = {};
    for (const key of ['actionId','screenshotId'] as const) if (typeof b[key] === 'string' && /^[a-f0-9-]{36}$/i.test(b[key])) refs[key]=b[key];
    await activity(p,e,b.event,['look_at_screen','click_element_by_index','input_text','select_dropdown_option','scroll','navigate','verify_action','page_task'].includes(b.tool)?b.tool:'page_task',Number(b.durationMs)||0,b.event==='failed'?'tool_failed':undefined,refs);
    if (['paused','resumed','finished','stopped','errored','user_intervention','user_resumed'].includes(b.event)) {
      const terminal = ['finished','stopped','errored'].includes(b.event);
      const control = b.event === 'user_intervention' ? { feedPaused: true, userControl: true } : b.event === 'user_resumed' || b.event === 'resumed' ? { feedPaused: false, userControl: false } : { feedPaused: b.event === 'paused' };
      await prisma.copilotMessage.updateMany({where:{id:e.id,meta:{equals:e.meta}},data:{meta:{...e.meta,...(terminal ? {status:b.event === 'errored' ? 'failed' : b.event} : control)}}});
    }
    return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
  } catch(e) { return errorResponse(e); }
}
