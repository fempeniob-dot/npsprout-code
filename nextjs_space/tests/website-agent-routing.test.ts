import assert from 'node:assert/strict';
import Module from 'node:module';
// Exercise the real data tool and team turn; isolate persistence and model decisions.
const loader=Module as any, original=loader._load;
let website:any={id:'qa-site',slug:'qa'};
let params:any={task:'Set the About section to the approved biography and save the draft.',path:'/website'};
let remoteCalls=0;const saved:any[]=[];
let visual:any=null;
const db={visualWebsite:{findFirst:async()=>visual},agentKnowledgeChunk:{findMany:async()=>[]},websiteSettings:{findUnique:async()=>website},copilotConversation:{create:async()=>({id:'qa-conversation'}),update:async()=>({})},copilotMessage:{findFirst:async()=>null,findUnique:async({where}:any)=>({id:where.id,...saved[+where.id.slice(3)-1],conversation:{userId:'qa',agentId:'team-webster'}}),findMany:async()=>[],create:async({data}:any)=>{saved.push(data);return {id:'qa-'+saved.length,...data}}}};
// One request at a time: its own test covers the line itself.
function memoryJobs(){
 return {advance:async()=>{const row=saved.at(-1);if(row?.role!=='user')return null;row.meta.job.state='running';return 'qa-'+saved.length},
  changeJob:async(id:string,change:any)=>{const meta=saved[+id.slice(3)-1].meta,next=change(meta.job,meta);if(next)meta.job=next;return next},
  markMessage:async()=>{},cutOffText:()=>'',ownJob:async()=>true,runningMessage:async()=>null};
}
const stubs:any={
 '@/lib/db':{prisma:db},
 './job-store':memoryJobs(),
 './execution-ledger':{saveTeamMessage:async(args:any)=>db.copilotMessage.create(args),appendExecutionEvent:async()=>({}),appendExecutionEvents:async()=>[]},
 './knowledge-learning':{knowledgeLearning:{context:async()=>''}},
 '@/lib/copilot/step':{runStep:async()=>({decision:{type:'action',tool:'page_task',params,text:'I will edit your draft.'},serverToolResults:[],model:'test-model'})},
 '@/lib/copilot/models':{DEFAULT_MODEL:'test-model'},
 '@/lib/browser-vision/server':{VisionError:class extends Error{}},
 '@/lib/browser-vision/remote-launch':{launchRemoteSession:async()=>{remoteCalls++;throw new Error('Unexpected remote launch')}},
 '@/lib/browser-vision/remote-execution':{runRemote:async()=>{}},
 'next/server':{after:()=>{}},
};
loader._load=function(id:string,...args:any[]){return id in stubs?stubs[id]:original.call(this,id,...args)};
require('../lib/ai-team/website-authority');
const {runServerTool}=require('../lib/copilot/tools');
const {teamTurn}=require('../lib/ai-team/engine');
loader._load=original;
async function main(){
 let out=await runServerTool('qa','np_get_website',{});assert.equal(out.website.editorUrl,'/my-website');
 out=await runServerTool('qa','np_edit_website_draft',{heroTitle:'Forbidden'});assert.equal(out.changed,false);
 website=null;out=await runServerTool('qa','np_get_website',{});assert.equal(out.website,null);assert(out.note);
 website={id:'qa-site',slug:'qa'};
 const input={userId:'qa',agentId:'webster',message:'Go ahead',page:{url:'https://np.test/dashboard'}};
 // The website is changed on the server, never by clicking on the member's screen.
 out=await teamTurn({...input,role:'user'});assert.equal(out.kind,'say');assert.match(out.text,/older editor/);
 visual={id:'qa-site'};out=await teamTurn({...input,role:'user'});assert.equal(out.kind,'say');assert.match(out.text,/put it in your draft/);
 params={...params,path:undefined,url:'https://np.test/website'};
 out=await teamTurn({...input,role:'user'});assert.equal(out.kind,'say');
 for(const path of ['/practice-info','/settings','/referrals/outreach','/reviews','/listings']){
  params={...params,path,url:undefined};out=await teamTurn({...input,role:'user'});assert.equal(out.kind,'page_task',path);assert.equal(out.path,path);
 }
 // The inbox can hold patient messages, so agents never work on that screen.
 params={...params,path:'/inbox',url:undefined};out=await teamTurn({...input,role:'user'});assert.equal(out.kind,'say');
 assert.equal(remoteCalls,0);console.log('PASS: website data lookup, website tasks stay off the screen and five member screens stay in the signed-in tab. No database writes.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
