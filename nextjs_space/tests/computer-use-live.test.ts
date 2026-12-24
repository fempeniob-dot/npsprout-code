import assert from 'node:assert/strict';
import Module from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { openRemote, closeRemote, remoteFrame, executeHumanAction, withRemotePage } from '../lib/browser-vision/remote-browser';
const loader=Module as any, original=loader._load;const logs:any[]=[];
const db={user:{findUnique:async()=>({id:'live-proof-owner',role:'member',email:'fixture@example.test'})},copilotMessage:{findFirst:async()=>({conversationId:'fixture',meta:{kind:'browser_execution',adapter:'headless',status:'running'}}),update:async()=>({})},copilotActionLog:{create:async({data}:any)=>{logs.push(data);return data;}}};
const stubs:any={'@/lib/db':{prisma:db},'@/lib/internal-access':{isInternalEmail:()=>false},'@/lib/feature-access':{routeToFeature:()=> 'dashboard',getFeatureAccess:async()=>({unlocked:['dashboard'],journey:{lockedFeatures:[]}})},'@/lib/ai-team/engine':{drainTeamQueue:async()=>{}}};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args);};
const {runRemote,controlRemote}=require('../lib/browser-vision/remote-execution');
loader._load=original;
let s:any;const trace:any[]=[];
const out='../reference/visible-browser-kit/proof';mkdirSync(out,{recursive:true});
async function capture(label:string){const f=await remoteFrame(s);writeFileSync(`${out}/${label}.jpg`,Buffer.from(f.image.split(',')[1],'base64'));trace.push({label,screenshotId:f.screenshot_id,sequence:f.sequence_number,url:f.url,status:s.status});}
async function main(){
 s=await openRemote({id:'live-computer-use-proof',userId:'live-proof-owner',agentId:'team-sage',url:'https://docs.python.org/3/',origins:[],edit:true,goal:'On the Python documentation website, use the search box to search for the phrase dataclasses, then click the relevant documentation result. Verify the destination is the dataclasses documentation. This is public documentation browsing only. Do not change accounts, send messages or submit private information.'});
 await capture('initial');
 // Exercise human input through the same driver/session, then resume the real model.
 await controlRemote(s,'takeover');const page=s.page;
 await withRemotePage(s,()=>executeHumanAction(s,{kind:'scroll',x:1100,y:700,deltaX:0,deltaY:120}));
 await capture('human-takeover');assert.equal(s.page,page);await controlRemote(s,'handback');
 for(let i=0;i<20;i++){
  await runRemote(s);await capture(`step-${i}`);
  if(s.pending){const p=s.pending;trace.push({toolCall:s.pendingTool,action:p.action,approval:'test-only public documentation action',screenshotId:p.screenshotId});console.log('MODEL_TOOL',JSON.stringify({name:s.pendingTool?.name,input:s.pendingTool?.input,status:s.status}));
   // Test fixture approval is restricted to this public documentation task, never product auto-approval.
   if(p.action.url)assert.equal(new URL(p.action.url).hostname,'docs.python.org');
   await controlRemote(s,'approve',p.id);
  }else break;
 }
 trace.push({status:s.status,result:s.lastResult,toolHistory:s.toolHistory,usage:s.modelUsage,events:logs.map(l=>({status:l.status,params:l.params}))});
 writeFileSync(`${out}/trace.json`,JSON.stringify(trace,null,2));
 assert.equal(s.status,'finished',s.lastResult);assert(s.page.url().includes('/library/dataclasses.html'),s.page.url());
 console.log(JSON.stringify({realModel:true,realChromium:true,sameSessionTakeover:true,status:s.status,url:s.page.url(),usage:s.modelUsage,liveDatabaseWrites:0,limitations:'Actual model and public website; isolated database, separate from app UI verification'}));
}
main().catch(e=>{writeFileSync(`${out}/trace.json`,JSON.stringify([...trace,{status:s?.status,result:s?.lastResult,toolHistory:s?.toolHistory,error:e.message}],null,2));console.error(e.message);process.exitCode=1;}).finally(async()=>{if(s)await closeRemote(s.id,s.userId);await(await(globalThis as any).npBrowser)?.close();});
