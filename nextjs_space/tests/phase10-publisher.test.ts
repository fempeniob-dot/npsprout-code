import assert from 'node:assert/strict';
import Module from 'node:module';
const loader=Module as any, original=loader._load;
const channels:any[]=[],commands:string[]=[],authorizations:any[]=[];
class Channel { onmessage:any; sent:any[]=[]; constructor(public name:string){channels.push(this);} postMessage(p:any){this.sent.push(p);} close(){} }
(global as any).BroadcastChannel=Channel;
(global as any).location={pathname:'/dashboard'};
loader._load=function(id:string,...args:any[]){if(id==='./visionTool')return {
 assertCapturePage:()=>{},captureScreen:async()=>({image:'data:image/jpeg;base64,synthetic',width:100,height:100}),
 postJson:async(_url:string,b:any)=>{authorizations.push(b);return {userId:'fixture-owner',channel:'channel-'+b.executionId};}
};return original.call(this,id,...args);};
const {publishLiveFeed}=require('../lib/browser-vision/live-feed-publisher');loader._load=original;
async function main(){
 const publishers=['webster','maildred'].map((id,i)=>publishLiveFeed({context:{executionId:'task-'+i,page:'/dashboard',maxScreenshots:0},agentId:'team-'+id,userId:'fixture-owner',channel:'channel-task-'+i,command:async(c:string)=>{commands.push(id+':'+c);}}));
 const a=channels[0],b=channels[1];
 const deliver=(c:any,data:any)=>c.onmessage({data});
 await deliver(a,{type:'command',command:'stop',requestId:'wrong-agent',executionId:'task-0',agentId:'team-maildred'});
 await deliver(a,{type:'command',command:'stop',requestId:'wrong-task',executionId:'task-1',agentId:'team-webster'});
 await deliver(a,{type:'watch',viewerId:'forged',width:800});
 assert.equal(commands.length,0);assert.equal(authorizations.length,0);
 await deliver(a,{type:'watch',viewerId:'viewer-a',width:800,executionId:'task-0',agentId:'team-webster'});
 await deliver(b,{type:'watch',viewerId:'viewer-b',width:800,executionId:'task-1',agentId:'team-maildred'});
 await Promise.all(publishers.map((p:any)=>p.snapshot()));
 for(let i=0;i<2;i++){const frames=channels[i].sent.filter((p:any)=>p.type==='frame');assert.equal(frames.length,1);assert.equal(frames[0].browser_session_id,'task-'+i);assert.equal(frames[0].executionId,'task-'+i);assert.equal(frames[0].agent_id,i?'team-maildred':'team-webster');}
 const valid={type:'command',command:'pause',requestId:'one-action',executionId:'task-0',agentId:'team-webster'};
 await deliver(a,valid);await deliver(a,valid);assert.deepEqual(commands,['webster:pause']);
 await deliver(b,{...valid,command:'stop',requestId:'other-action',executionId:'task-1',agentId:'team-maildred'});
 assert.deepEqual(commands,['webster:pause','maildred:stop']);
 assert.equal(a.sent.filter((p:any)=>p.type==='ack').length,1);
 publishers.forEach((p:any)=>p.dispose());
 console.log('PASS actual publishers: wrong/missing agent-session packets ignored before authorization; captures attributed separately; controls independent and deduplicated. Synthetic capture/authorization, no real data.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
