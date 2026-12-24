import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openRemote, closeRemote, invalidateSnapshot, withRemotePage } from '../lib/browser-vision/remote-browser';
import { chromiumComputerDriver } from '../lib/browser-vision/chromium-computer-driver';
import { toolsForMode, computerTools, toBrowserAction } from '../lib/browser-vision/computer-protocol';
import { completeComputerTool } from '../lib/browser-vision/computer-use-engine';
import type { ComputerSessionState } from '../lib/browser-vision/computer-driver';

async function main(){
 for(const file of ['computer-use-engine.ts','computer-protocol.ts','computer-driver.ts']){
  const source=readFileSync(`lib/browser-vision/${file}`,'utf8');
  assert(!/from ['"].*(playwright|remote-browser|chromium-computer-driver)['"]/.test(source),`${file} must not depend on Chromium`);
 }
 assert(toolsForMode('visual').some(t=>t.function.name==='left_click'));
 assert(!toolsForMode('visual').some(t=>t.function.name==='browser_click'));
 assert(toolsForMode('browser').some(t=>t.function.name==='browser_click'));
 assert(!toolsForMode('browser').some(t=>t.function.name==='left_click'));
 assert(!computerTools.browser_click.safeParse({target:'body'}).success);
 const state:ComputerSessionState={goal:'test',steps:24,lastResult:'',toolHistory:Array.from({length:24},(_,i)=>({role:'tool',tool_call_id:String(i)})),pendingTool:{id:'latest',name:'screenshot',input:{}}};
 completeComputerTool(state,'captured');assert.equal(state.toolHistory!.length,25);assert.equal(state.toolHistory![0].tool_call_id,'0');
 const s=await openRemote({id:'driver-proof',userId:'isolated-driver-test',agentId:'team-sage',url:'https://example.com',origins:[],edit:true,goal:'Synthetic driver regression only'});
 try{
  await s.page.setContent('<button onclick="this.textContent=\'Clicked\'">Target</button><input aria-label="Draft"><select aria-label="Choice"><option>First</option><option>Second</option></select>');
  invalidateSnapshot(s);
  const driver=chromiumComputerDriver(s),page=s.page;
  const run=async(name:keyof typeof computerTools,input:Record<string,any>)=>withRemotePage(s,async()=>{
   const frame=await driver.screenshot();const a=toBrowserAction({id:crypto.randomUUID(),name,input:computerTools[name].parse(input)},frame);
   s.actionApproved=true;try{const result=await driver.execute(a);invalidateSnapshot(s);const after=await driver.screenshot();assert.equal(after.browser_session_id,s.id);assert.equal(after.task_id,s.id);assert.equal(after.agent_id,s.agentId);assert.equal(after.action_id,s.visibleAction?.id);assert.equal(after.action?.status,'completed');assert.equal(after.action?.executionId,s.id);assert(after.at >= (after.action?.at || 0));return result;}finally{s.actionApproved=false;}
  });
  const observed=await driver.inspect();
  const button=observed.elements.find(e=>e.role==='button')!,field=observed.elements.find(e=>e.role==='input')!,select=observed.elements.find(e=>e.role==='select')!;
  await run('browser_type',{target:field.target,text:'Safe fixture'});assert.equal(await page.locator('input').inputValue(),'Safe fixture');
  await run('browser_select',{target:select.target,label:'Second'});assert.equal(await page.locator('select').inputValue(),'Second');
  await run('browser_click',{target:button.target});assert.equal(await page.locator('button').innerText(),'Clicked');
  const bounds=await page.locator('input').boundingBox();assert(bounds);
  await run('left_click',{coordinate:[bounds.x+bounds.width/2,bounds.y+bounds.height/2]});
  await run('keypress',{key:'End'});await run('type',{text:'!'});assert.equal(await page.locator('input').inputValue(),'Safe fixture!');
  await run('mouse_move',{coordinate:[500,300]});assert.equal(s.cursor?.actor,'agent');
  await run('zoom',{coordinate:[0,0],width:200,height:100});assert(s.zoomImage?.image.startsWith('data:image/jpeg;base64,'));
  const viewport=JSON.parse(await run('get_viewport',{}));assert.equal(viewport.viewport.width,1280);
  await run('wait',{duration:1});assert.equal(s.page,page);assert.equal(driver.sessionId,s.id);
  console.log(JSON.stringify({passed:true,driver:'chromium',modes:['visual','browser'],samePage:true,nativeFill:true,nativeSelect:true,nativeClick:true,visualClickTypeKey:true,zoom:true,viewport:true,protocolIndependent:true,historyPreserved:true,actionScreenshotCorrelation:true,liveDatabaseWrites:0,modelCalls:0}));
 }finally{await closeRemote(s.id,s.userId);}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await(await(globalThis as any).npBrowser)?.close();});
