import React from 'react';
import {createRoot} from 'react-dom/client';
import EmbeddedLiveFeed from '../components/ai-team/embedded-live-feed';
import {publishLiveFeed} from '../lib/browser-vision/live-feed-publisher';
const w=window as any;
const session={executionId:'snapshot-fixture',agentId:'team-maildred',page:'/referrals/outreach',state:'running' as const,startedAt:'2026-12-21T00:00:00Z'};
if(location.search.includes('source')){
 document.body.innerHTML='<main style="padding:48px;background:#edf6ef;min-height:700px"><h1>Maildred outreach work area</h1><p id="step">Inspecting referral draft</p><button id="draft">Review draft</button><p data-sensitive>PRIVATE CONTACT FIXTURE</p><input value="PRIVATE INPUT FIXTURE"></main>';
 w.publisher=publishLiveFeed({context:{executionId:session.executionId,page:session.page,maxScreenshots:2},agentId:session.agentId,userId:'fixture-user',channel:'snapshot-fixture-channel',command:async()=>{}});
 w.advance=()=>{document.getElementById('step')!.textContent='Draft reviewed';return w.publisher.snapshot?.('After reviewing draft');};
 void w.publisher.snapshot?.('Starting work area');
 w.ready=true;
}else{
 const root=createRoot(document.getElementById('root')!);
 root.render(<EmbeddedLiveFeed userId="fixture-user" agentId="maildred" onAgent={()=>{}} onClose={()=>{}} sessions={[session]}/> as Parameters<typeof root.render>[0]);
 w.ready=true;
}
