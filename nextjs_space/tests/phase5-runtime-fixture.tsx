import React from 'react';
import {createRoot} from 'react-dom/client';
import EmbeddedLiveFeed from '../components/ai-team/embedded-live-feed';
import {runBrowserTask} from '../lib/browser-vision/runtime';
const w=window as any;
const session={executionId:'phase5-task',agentId:'team-webster',page:'/dashboard',adapter:'tab' as const,state:'running' as const,startedAt:'2026-12-23T00:00:00Z'};
if(location.search.includes('agent-execution')){
 document.body.innerHTML='<main style="padding:40px;background:#edf6ef;min-height:1800px"><h1>Isolated action fixture</h1><button id="review" onclick="document.getElementById(\'result\').textContent=\'Reviewed\'">Review fixture</button><label>Draft title<input aria-label="Draft title" id="title"></label><p id="result">Not reviewed</p><div data-sensitive>PRIVATE FIXTURE</div><h2 style="margin-top:950px">Lower page section</h2></main>';
 w.start=()=>{w.handle=runBrowserTask({task:'Navigate to /referrals/outreach, review the fixture, enter a draft title, scroll and wait. Do not save or send anything.',agentId:'team-webster',spotlight:false,maxSteps:15,navigate:async path=>{history.replaceState({},'',path+'?agent-execution=phase5');document.querySelector('h1')!.textContent='Outreach fixture';}});w.handle.done.then((r:any)=>w.result=r);};
}else{
 w.packets=[];w.receiver=new BroadcastChannel('phase5-channel');w.receiver.onmessage=(e:MessageEvent)=>w.packets.push(e.data);
 createRoot(document.getElementById('root')!).render(<EmbeddedLiveFeed userId="fixture-user" agentId="webster" onAgent={()=>{}} onClose={()=>{}} sessions={[session]} executionId={session.executionId}/> as unknown as Parameters<ReturnType<typeof createRoot>['render']>[0]);
 const frame=document.createElement('iframe');frame.src='/dashboard?agent-execution=phase5';frame.style.cssText='position:absolute;left:-1100px;top:0;width:1000px;height:800px';document.body.appendChild(frame);
}
w.ready=true;
