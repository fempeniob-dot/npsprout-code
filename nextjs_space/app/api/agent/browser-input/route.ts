export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
import { principal, assertRequestPage, viewerPageOk, permittedAgent, readJson, throttle, fail, errorResponse } from '@/lib/browser-vision/server';
import { getRemote, withRemotePage } from '@/lib/browser-vision/remote-browser';
import { authorizeRemote, remoteEvent } from '@/lib/browser-vision/remote-execution';
import { chromiumComputerDriver } from '@/lib/browser-vision/chromium-computer-driver';
import { BoundInputSchema, ScreenshotConflict } from '@/lib/browser-vision/screenshot-contract';

export async function POST(req: Request) {
  try {
    const p = await principal(req), b = await readJson(req, 8000);
    assertRequestPage(req,b.viewerPage); viewerPageOk(b.viewerPage);
    if (typeof b.executionId !== 'string' || typeof b.agentId !== 'string') fail(400,'Missing execution');
    permittedAgent(p,b.agentId); throttle(p,'browser-input',300);
    const s=getRemote(b.executionId,p.userId);
    if(s.agentId!==b.agentId)fail(403,'Agent does not own this session');
    await authorizeRemote(s);
    const driver=chromiumComputerDriver(s);
    if(!s.humanControl||s.status!=='paused')fail(409,'Take control before sending input');
    const parsed=BoundInputSchema.safeParse(b); if(!parsed.success)return fail(400,'Invalid screenshot-bound action');
    const {actionId,screenshotId,sequence,event,panelPoint}=parsed.data;
    return await withRemotePage(s,async()=>{
      await authorizeRemote(s);
      if(!s.humanControl||s.status!=='paused')fail(409,'Control changed');
      s.inputReceipts ||= new Map();
      const prior=s.inputReceipts.get(actionId);
      if(prior) return Response.json({ok:prior.state==='completed',duplicate:true,state:prior.state},{headers:{'Cache-Control':'no-store'}});
      if(s.inputReceipts.size>=2000)fail(429,'Session action limit reached');
      if(event.kind!=='release')driver.assertSnapshot(screenshotId,sequence);
      s.inputReceipts.set(actionId,{state:'started'}); s.lastActionId=actionId;
      try {
        await driver.input(event);
        s.inputReceipts.set(actionId,{state:'completed'}); // Never replay if capture/logging fails afterwards.
        await remoteEvent(s,'human_action',event.kind,{actor:'user',actionId,screenshotId,sequence,panelPoint,...('x' in event?{coordinates:{x:event.x,y:event.y}}:{})});
        let frame; try { frame=await driver.screenshot(); } catch { /* action ran; explicit refresh is safe, replay is not */ }
        await authorizeRemote(s);
        return Response.json({ok:true,frame,screenshotPending:!frame},{headers:{'Cache-Control':'no-store'}});
      } catch(e) {
        if(s.inputReceipts.get(actionId)?.state==='started')s.inputReceipts.set(actionId,{state:'failed'});
        await remoteEvent(s,'failed',event.kind,{actor:'user',actionId}).catch(()=>{});
        throw e;
      }
    });
  }catch(e){if(e instanceof ScreenshotConflict)return errorResponse(new (await import('@/lib/browser-vision/server')).VisionError(409,e.message));return errorResponse(e);}
}
