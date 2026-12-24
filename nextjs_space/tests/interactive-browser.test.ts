import assert from 'node:assert/strict';
import Module from 'node:module';
import sharp from 'sharp';
import { openRemote, closeRemote, remoteFrame, getRemote, type RemoteBrowser } from '../lib/browser-vision/remote-browser';
// Real route handlers, execution controls and Chromium. Only identity, database,
// model and after() scheduling boundaries are isolated; no live member writes.
const loader=Module as any, original=loader._load;
let user:string|null='stream-owner'; const logs:any[]=[];
const db={user:{findUnique:async()=>user?{id:user,role:'member',email:'fixture@example.test'}:null},copilotMessage:{findFirst:async()=>({conversationId:'fixture',meta:{kind:'browser_execution',adapter:'headless',status:'running'}}),update:async()=>({})},copilotActionLog:{create:async({data}:any)=>{logs.push(data);return data;}}};
const stubs:any={
 '@/auth':{auth:async()=>user?{user:{id:user}}:null},'@/lib/db':{prisma:db},'@/lib/internal-access':{isInternalEmail:()=>false},
 '@/lib/feature-access':{routeToFeature:()=> 'dashboard',getFeatureAccess:async()=>({unlocked:['dashboard'],journey:{lockedFeatures:[]}})},
 '@/lib/support/shared':{allowMessage:()=>true},'next/server':{after:()=>{}},
 './provider':{textModel:async()=> 'fixture',imageModel:async()=> 'fixture',provider:async()=>{throw new Error('No model calls allowed in this test');}},
};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args);};
const input=require('../app/api/agent/browser-input/route');
const stream=require('../app/api/agent/browser-stream/route');
const control=require('../app/api/agent/browser/route');
loader._load=original;
let s:RemoteBrowser, other:RemoteBrowser, passed=0;
function check(name:string,condition:unknown){assert(condition,name);passed++;console.log('PASS',name);}
const ctx=()=>({executionId:s.id,agentId:s.agentId,viewerPage:'/workspace'});
const request=(path:string,body?:any,extra:any={})=>new Request('https://np.test'+path,{method:body?'POST':'GET',headers:{origin:'https://np.test',referer:'https://np.test/workspace','content-type':'application/json',...extra},...(body?{body:JSON.stringify(body)}:{})});
async function status(name:string,r:Promise<Response>,expected:number){const response=await r;check(name,response.status===expected);if(response.status!==expected)throw new Error(await response.text());return response;}
const command=(action:string)=>control.POST(request('/api/agent/browser',{...ctx(),action}));
const bound=(event:any)=>({...ctx(),event,actionId:crypto.randomUUID(),screenshotId:s.snapshot?.screenshot_id||'missing',sequence:s.snapshot?.sequence_number||1});
const send=(event:any)=>input.POST(request('/api/agent/browser-input',bound(event)));
const fixture='<style>body{margin:0;height:2200px}button{position:absolute;left:30px;top:30px;width:140px;height:50px}input{position:absolute;left:30px;top:100px;width:200px;height:40px;background:magenta}#private{position:absolute;left:300px;top:30px;width:100px;height:100px;background:magenta}</style><button onclick="this.textContent=\'Clicked\'">Click me</button><input aria-label="Draft"><div id="private" data-sensitive>PRIVATE_CANARY</div><p style="position:absolute;top:200px">fixture@example.test</p>';
async function main(){
 s=await openRemote({id:'interactive-fixture',userId:'stream-owner',agentId:'team-sage',url:'https://example.com',origins:[],edit:true,goal:'Test only synthetic content'});
 await s.page.setContent(fixture);
 other=await openRemote({id:'interactive-other',userId:'stream-other',agentId:'team-webster',url:'https://example.com',origins:[],edit:true,goal:'Test isolation'});
 check('contexts isolated',s.context!==other.context);assert.throws(()=>getRemote(s.id,'stream-other'));passed++;
 await status('input denied before takeover',send({kind:'mousedown',x:.05,y:.05,button:'left'}),409);
 user=null;await status('unauthenticated input rejected',send({kind:'wheel',x:.1,y:.1,deltaY:5,deltaX:0}),401);user='stream-owner';
 await status('cross-origin input rejected',input.POST(request('/api/agent/browser-input',{...ctx(),event:{kind:'wheel',x:.1,y:.1}},{origin:'https://evil.test'})),403);
 await status('takeover accepted by server',command('takeover'),200);check('agent paused for human',s.status==='paused'&&s.humanControl);
 await status('bad coordinates rejected',send({kind:'click',x:'bad',y:0,button:'left'}),400);
 const click=bound({kind:'click',x:80,y:50,button:'left'});
 await status('screenshot-bound click',input.POST(request('/api/agent/browser-input',click)),200);
 check('real DOM clicked',await s.page.locator('button').innerText()==='Clicked');
 const duplicate=await(await input.POST(request('/api/agent/browser-input',click))).json();check('duplicate action is not replayed',duplicate.duplicate&&duplicate.state==='completed');
 await status('stale screenshot rejected',input.POST(request('/api/agent/browser-input',{...click,actionId:crypto.randomUUID()})),409);
 await remoteFrame(s,true);
 await status('focus input',send({kind:'click',x:80,y:120,button:'left'}),200);
 await remoteFrame(s,true);
 await status('typed input',send({kind:'type_text',text:'H'}),200);
 check('real input typed',await s.page.locator('input').inputValue()==='H');
 await send({kind:'release'});check('release leaves no held inputs',!s.heldInputs?.size);
 await remoteFrame(s,true);const stable=s.snapshotSequence;await s.page.waitForTimeout(900);await remoteFrame(s);check('idle does not capture another screenshot',s.snapshotSequence===stable);
 const path='/api/agent/browser-stream?'+new URLSearchParams(ctx()).toString();
 user='stream-other';const denied=await stream.GET(request(path));check('other owner cannot stream',denied.status!==200);user='stream-owner';
 await status('wrong page cannot stream',stream.GET(request(path,undefined,{referer:'https://np.test/settings'})),403);
 const response=await status('authorized stream opens',stream.GET(request(path)),200);
 const reader=response.body!.getReader();let accumulated='',image='';
 const deadline=setTimeout(()=>void reader.cancel(),12000);
 while(!image){const chunk=await reader.read();if(chunk.done)break;accumulated+=new TextDecoder().decode(chunk.value);for(const line of accumulated.split('\n'))if(line.startsWith('data: ')){const packet=JSON.parse(line.slice(6));if(packet.image)image=packet.image;}}
 clearTimeout(deadline);await reader.cancel();check('real frame delivered through SSE handler',image.startsWith('data:image/jpeg;base64,'));
 const pixels=await sharp(Buffer.from(image.split(',')[1],'base64')).removeAlpha().raw().toBuffer();let magenta=0;for(let i=0;i<pixels.length;i+=3)if(pixels[i]>220&&pixels[i+1]<40&&pixels[i+2]>220)magenta++;
 check('private block and input masked in SSE frame',magenta===0);
 await remoteFrame(s,true);await status('wheel dispatch',send({kind:'scroll',x:640,y:400,deltaX:0,deltaY:500}),200);
 await s.page.waitForFunction(()=>window.scrollY>0);check('real viewport scrolled',await s.page.evaluate(()=>window.scrollY)>0);
 await status('handback reinspection',command('handback'),200);check('human control released',!s.humanControl&&s.status==='running');
 await status('late queued input rejected',send({kind:'keydown',key:'x',code:'KeyX',text:'x'}),409);
 await command('takeover');await command('pause');check('keep paused revokes human input',s.status==='paused'&&!s.humanControl);
 s.pending={id:'pending',action:{tool:'click_element'},label:'Fixture',identity:'',url:s.page.url(),expiresAt:Date.now()+60000};
 const pending=await command('takeover');check('takeover cannot bypass pending approval',pending.status!==200);s.pending=undefined;
 await command('takeover');await s.page.setContent('<input type="password">');await assert.rejects(()=>remoteFrame(s));passed++;
 const blocked=await send({kind:'click',x:100,y:100,button:'left'});check('protected page input rejected',blocked.status!==200);
 check('events exclude screenshots and typed content',!JSON.stringify(logs).includes('base64')&&!JSON.stringify(logs).includes('PRIVATE_CANARY'));
 console.log(JSON.stringify({passed,magentaPixels:magenta,realChromium:true,realRoutes:true,liveDatabaseWrites:0,liveModelCalls:0,limitations:'Synthetic page and isolated identity/database; not production login or full UI acceptance'}));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(s)await closeRemote(s.id,s.userId);if(other)await closeRemote(other.id,other.userId);await(await(globalThis as any).npBrowser)?.close();});
