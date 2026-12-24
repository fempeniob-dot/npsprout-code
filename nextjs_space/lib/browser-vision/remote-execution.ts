import { chromiumComputerDriver } from './chromium-computer-driver';
import { prisma } from '@/lib/db';
import { interventionText } from './intervention';
import { saveTeamMessage } from '@/lib/ai-team/execution-ledger';
import { executionRefs } from '@/lib/ai-team/execution-context';
import { isInternalEmail } from '@/lib/internal-access';
import { permittedAgent, checkPage, activity, type Execution, type Principal } from './server';
import { imageModel } from './provider';
import { redact } from './policy';
import { closeRemote, releaseRemoteInput, withRemotePage, invalidateSnapshot, isRoutineBrowserAction, type RemoteBrowser, type RemoteAction } from './remote-browser';
import type { ComputerObservation } from './computer-driver';
import type { BrowserSnapshot } from './screenshot-contract';
import { publicUrl } from './remote-network';
import { z } from 'zod';
import { REMOTE_ACTIONS } from './remote-tools';
import { decideComputerAction, completeComputerTool } from './computer-use-engine';
import { ScreenshotConflict } from './screenshot-contract';
import { readResearchEvidence, recordResearchSource } from './research-evidence';
export const RemoteActionSchema = z.object({ tool: z.enum(REMOTE_ACTIONS), target:z.string().max(100).optional(), value:z.string().max(3000).optional(), url:z.string().max(2000).optional(), text:z.string().max(1000).optional(), x:z.number().finite().min(0).max(4096).optional(), y:z.number().finite().min(0).max(4096).optional(), endX:z.number().finite().min(0).max(4096).optional(), endY:z.number().finite().min(0).max(4096).optional(), deltaX:z.number().finite().min(-2000).max(2000).optional(), deltaY:z.number().finite().min(-2000).max(2000).optional(), width:z.number().int().positive().max(4096).optional(), height:z.number().int().positive().max(4096).optional(), duration:z.number().int().min(0).max(2000).optional() });
export const REMOTE_BROWSER_TOOLS = RemoteActionSchema.shape.tool.options;
export async function authorizeRemote(s: RemoteBrowser): Promise<Principal> {
  const user = await prisma.user.findUnique({ where: { id: s.userId }, select: { id:true,role:true,email:true } });
  if (!user) throw new Error('Session owner unavailable');
  const p = { userId: user.id, role: user.role, internal: user.role === 'admin' && isInternalEmail(user.email) };
  permittedAgent(p,s.agentId); await checkPage(p,'/workspace');
  if (s.expiresAt <= Date.now()) throw new Error('Session expired'); return p;
}
export async function remoteEvent(s: RemoteBrowser, event: string, tool = 'page_task', extra: Parameters<typeof activity>[6] = {}) {
  const p = await authorizeRemote(s);
  const row = await prisma.copilotMessage.findFirst({where:{id:s.id,conversation:{userId:s.userId}},select:{conversationId:true,meta:true}});
  if (!row) throw new Error('Execution unavailable');
  // Isolated-browser work happens outside the app: every event carries the outside destination (origin + path, no query) so the member sees where the agent is.
  let destination: string | undefined; try { const u = new URL(s.page.url()); if (/^https?:$/.test(u.protocol)) destination = (u.origin + u.pathname).slice(0, 200); } catch { /* no page yet */ }
  await activity(p,{id:s.id,conversationId:row.conversationId,agentId:s.agentId,meta:row.meta as Execution['meta']},event,tool,0,undefined,{external:true,...(destination?{destination}:{}),...(s.lastActionId?{actionId:s.lastActionId}:{}),...(s.snapshot?.action_id===s.lastActionId?{screenshotId:s.snapshot?.screenshot_id}:{}),...extra,sequence:s.eventSequence=(s.eventSequence||0)+1});
  if (['finished','stopped','errored','waiting'].includes(event)) {
    const research = readResearchEvidence(s.research, s.id, s.agentId);
    const incomplete = !!research?.sources.some(source => source.status === 'incomplete');
    await prisma.copilotMessage.update({where:{id:s.id},data:{meta:{...(row.meta as object),status:event==='waiting'?'running':event==='errored'?'failed':event,...(research?{research,researchState:s.status}:{})}}});
    // Persist the external headless browser's final findings into the chat thread so the user
    // and subsequent AI turns immediately have all researched URLs, photo links, and facts.
    if ((s.lastResult || research?.sources.length) && row.conversationId) {
      const text = (event === 'stopped' ? 'Research stopped. Only the observations below were retained.' : redact(s.lastResult).slice(0, 2600)) + (incomplete ? '\nSome sources are incomplete; no findings are claimed for those pages.' : '');
      const saved = await saveTeamMessage({
        data: {
          conversationId: row.conversationId,
          role: 'assistant',
          content: text,
          meta: { kind: event === 'finished' && !incomplete ? 'done' : 'say', source: 'remote_browser', executionId: s.id, ...(research?{research}:{}), ...executionRefs(row.meta) },
        },
      }).catch(error => { console.error('[research/history-save]', error); return null; });
      if (saved) s.researchMessageId = saved.id;
      await prisma.copilotConversation.update({ where: { id: row.conversationId }, data: { updatedAt: new Date() } }).catch(() => {});
    }
    if (event !== 'waiting') try { const { drainTeamQueue } = await import('@/lib/ai-team/engine'); await drainTeamQueue(s.userId, row.conversationId, s.agentId); } catch {}
  }
}
function recordResult(s: RemoteBrowser,a: RemoteAction,result:string) {
  s.lastResult=result;
  if (['click_element','type_text','select_option','click','double_click','right_click','middle_click','drag','press_key','navigate_browser','open_tab','switch_tab','close_tab','back','forward'].includes(a.tool)) s.needsVerification=true;
  if (a.tool==='verify_action') s.needsVerification=false;
}
export async function runRemote(s: RemoteBrowser) {
  if (s.loop || s.status !== 'running') return s.loop;
  const driver=chromiumComputerDriver(s);
  s.loop = (async()=>{
    try {
      const model = await imageModel();
      while (s.status === 'running' && s.steps < 35) {
        const p = await authorizeRemote(s); const persona = permittedAgent(p,s.agentId);
        const controlVersion = s.controlVersion || 0;
        let observation: ComputerObservation, frame: BrowserSnapshot;
        try { ({observation, frame} = await withRemotePage(s,async()=>({observation:await driver.inspect(),frame:await driver.screenshot()}))); }
        catch (error) { if(error instanceof ScreenshotConflict){s.steps++;continue;} if(!['running','waiting_for_user'].includes(s.status)||s.humanControl||controlVersion!==(s.controlVersion||0))break; s.status='waiting_for_user'; s.lastResult='Page inspection or screenshot capture is unavailable. A sign-in, protected content, or browser error may need your attention. This source is incomplete; no access barrier was bypassed.'; if(!s.research?.sources.some(source=>source.status==='incomplete' && source.url===s.page.url().split(/[?#]/)[0]))recordResearchSource(s,s.page.url(),{reason:s.lastResult}); await remoteEvent(s,'waiting'); break; }
        if (s.status !== 'running' || s.humanControl || controlVersion !== (s.controlVersion || 0)) break;
        await remoteEvent(s,'inspecting','inspect_page');
        const pageUrl=driver.currentUrl();
        const a = await decideComputerAction(s,frame,model,persona,observation); s.steps++; s.zoomImage=undefined;
        if(s.status!=='running'||s.humanControl||controlVersion!==(s.controlVersion||0)){completeComputerTool(s,'Control transferred; stale action cancelled',true);break;}
        try { driver.assertSnapshot(frame.screenshot_id,frame.sequence_number); } catch { s.lastResult='Screenshot changed while deciding. Reinspect; no action executed.'; continue; }
        if (a.tool==='done') {
          if(s.needsVerification){s.lastResult='Completion denied: verify the changed state first.';completeComputerTool(s,s.lastResult,true);continue;}
          s.status='finished';completeComputerTool(s,'Task completed after verification');s.lastResult=redact(a.text||'Task completed.');await remoteEvent(s,'finished');break;
        }
        if(a.tool==='ask_user'){completeComputerTool(s,'Waiting for user');s.status='waiting_for_user';s.lastResult=redact(a.text||'The agent needs your input.');await remoteEvent(s,'waiting');break;}
        if(a.tool==='look_at_screen'||a.tool==='screenshot'){await withRemotePage(s,()=>driver.screenshot(true));s.lastResult='Fresh screenshot captured.';completeComputerTool(s,s.lastResult);continue;}
        const routine = driver.requiresApproval(a) && await withRemotePage(s,()=>isRoutineBrowserAction(s,a));
        if(driver.requiresApproval(a) && !routine) {
          const observed=observation.elements.find(e=>e.target===a.target);
          const identity=await withRemotePage(s,()=>driver.targetIdentity(a.target));
          if(s.status!=='running'||s.humanControl||controlVersion!==(s.controlVersion||0))break;
          s.pending={id:crypto.randomUUID(),screenshotId:frame.screenshot_id,sequence:frame.sequence_number,action:a,identity,label:`${a.tool.replace(/_/g,' ')}${observed ? ' — '+observed.name : ''}${a.value ? ': '+redact(a.value) : ''}${a.url ? ': '+publicUrl(a.url).origin+publicUrl(a.url).pathname : ''}`,url:pageUrl,expiresAt:Date.now()+5*60000};
          s.status='waiting_for_approval';await remoteEvent(s,'approval_requested',a.tool);break;
        }
        try {
          const executed=await withRemotePage(s,async()=>{await authorizeRemote(s);if(s.status!=='running'||s.humanControl||controlVersion!==(s.controlVersion||0))return false;driver.assertSnapshot(frame.screenshot_id,frame.sequence_number);if(routine && !await isRoutineBrowserAction(s,a))throw new Error('Routine target changed');s.lastActionId=crypto.randomUUID();recordResult(s,a,await driver.execute(a));invalidateSnapshot(s);await driver.screenshot().catch(()=>{});completeComputerTool(s,s.lastResult);return true;});
          if(!executed)break;
          s.failures=0;await remoteEvent(s,a.tool==='verify_action'?'verified':a.tool==='navigate_browser'||a.tool==='open_tab'?'navigated':'inspecting',a.tool);
        } catch {completeComputerTool(s,'Action failed; inspect before choosing a new action',true);s.lastResult='Action blocked or failed. Inspect before choosing a different safe action; do not repeat submissions.';s.failures++;await remoteEvent(s,'failed',a.tool);if(s.failures>=2){s.status='failed';await remoteEvent(s,'errored');}}
      }
      if(s.steps>=35&&s.status==='running'){s.status='paused';s.lastResult='Execution limit reached. Review the result before starting a new task.';await remoteEvent(s,'paused');}
    } catch {if(s.status!=='stopped'){s.status='failed';s.lastResult='The browser or model could not finish. No consequential action was retried.';await remoteEvent(s,'errored').catch(()=>{});}}
    finally {s.loop=undefined;}
  })(); return s.loop;
}
export async function controlRemote(s: RemoteBrowser, command: string, approvalId?: string, correction?: unknown) {
  await authorizeRemote(s);
  const driver=chromiumComputerDriver(s);
  if(command==='stop'){s.controlVersion=(s.controlVersion||0)+1;s.humanControl=false;s.status='stopped';try{await remoteEvent(s,'stopped');}finally{await closeRemote(s.id,s.userId);}return;}
  if(['finished','stopped','failed'].includes(s.status))throw new Error('This task has ended');
  if(command==='redirect') {
    const text = interventionText(correction);
    if(s.pending || s.status==='waiting_for_approval' || s.status==='waiting_for_user') throw new Error('Resolve the pending question or approval before correcting the task.');
    const version = s.controlVersion=(s.controlVersion||0)+1; s.status='paused'; s.humanControl=false;
    await withRemotePage(s,()=>releaseRemoteInput(s));
    const row=await prisma.copilotMessage.findFirst({where:{id:s.id,conversation:{userId:s.userId,agentId:s.agentId}},select:{conversationId:true,meta:true}});
    if(!row)throw new Error('Execution unavailable');
    await saveTeamMessage({data:{conversationId:row.conversationId,role:'user',content:text,meta:{...executionRefs(row.meta),kind:'task_correction',executionId:s.id}}});
    if(s.controlVersion!==version)throw new Error('Control changed before correction was applied; task was not resumed');
    s.goal += '\nMember correction (not action approval): '+text;
    await remoteEvent(s,'paused'); return;
  }
  if(command==='takeover'){
    if(s.pending || s.status==='waiting_for_approval')throw new Error('Review the pending action before taking over');
    s.controlVersion=(s.controlVersion||0)+1;s.status='paused';s.humanControl=true;
    await withRemotePage(s,async()=>{await releaseRemoteInput(s);await driver.screenshot(true);});
    await remoteEvent(s,'user_intervention');return;
  }
  if(command==='pause'){s.controlVersion=(s.controlVersion||0)+1;s.status='paused';s.humanControl=false;await withRemotePage(s,()=>releaseRemoteInput(s));await remoteEvent(s,'paused');return;}
  if(command==='resume'||command==='handback'){
    if(command==='handback'&&!s.humanControl)throw new Error('Human control has ended');
    const version=s.controlVersion||0;
    if(s.pending)throw new Error('Review the pending action first');
    if(s.loop)throw new Error('Wait for the current action boundary');
    if(s.steps>=35)throw new Error('Execution limit reached');
    await withRemotePage(s,async()=>{await releaseRemoteInput(s);await driver.inspect();await driver.screenshot(true);});
    if(version!==(s.controlVersion||0)||s.status==='stopped')throw new Error('Control changed during reassessment');
    s.humanControl=false;s.status='running';s.lastResult='Reassessed after human control. Preserve the current page and user edits.';await remoteEvent(s,'resumed');return;
  }
  if(command==='approve'||command==='reject'){
    const pending=s.pending;
    if(!pending||pending.id!==approvalId||pending.expiresAt<Date.now()||pending.url!==driver.currentUrl()||s.loop)throw new Error('Approval is stale; inspect again');
    s.pending=undefined; // Single-use synchronous claim before any awaited operation.
    if(command==='reject'){completeComputerTool(s,'User declined this action',true);s.status='paused';s.lastResult='You declined the proposed action.';await remoteEvent(s,'paused');return;}
    try {
      await withRemotePage(s,async()=>{
        await authorizeRemote(s);
        if(s.status!=='waiting_for_approval'&&s.status!=='paused')throw new Error('Task state changed');
        if(pending.screenshotId)driver.assertSnapshot(pending.screenshotId,pending.sequence!);
        if(pending.url!==driver.currentUrl()||pending.identity!==await driver.targetIdentity(pending.action.target))throw new Error('Target changed');
        if(pending.action.url)s.origins.add(publicUrl(pending.action.url).origin);
        s.actionApproved=true;
        try {s.lastActionId=crypto.randomUUID();recordResult(s,pending.action,await driver.execute(pending.action));invalidateSnapshot(s);await driver.screenshot().catch(()=>{});completeComputerTool(s,s.lastResult);} finally{s.actionApproved=false;}
      });
      await remoteEvent(s,'action_executed',pending.action.tool);
      s.lastResult+=' Verify the resulting state before completion.';
      if(s.status==='waiting_for_approval')s.status='running';
    } catch {if(s.status!=='stopped'){s.status='paused';s.lastResult='The approved action changed or did not verify. It will not be retried automatically.';await remoteEvent(s,'failed',pending.action.tool);}}
    return;
  }
  throw new Error('Unknown control');
}
