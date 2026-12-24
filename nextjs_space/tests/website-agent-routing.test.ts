import assert from 'node:assert/strict';
import Module from 'node:module';
// Exercise the real data tool and team turn; isolate persistence and model decisions.
const loader=Module as any, original=loader._load;
let website:any={id:'qa-site',slug:'qa'};
let params:any={task:'Set the About section to the approved biography and save the draft.',path:'/website'};
let remoteCalls=0;const saved:any[]=[];
const db={visualWebsite:{findFirst:async()=>null},agentKnowledgeChunk:{findMany:async()=>[]},websiteSettings:{findUnique:async()=>website},copilotConversation:{create:async()=>({id:'qa-conversation'}),update:async()=>({})},copilotMessage:{findFirst:async()=>null,findMany:async()=>[],create:async({data}:any)=>{saved.push(data);return {id:'qa-'+saved.length,...data}}}};
const stubs:any={
 '@/lib/db':{prisma:db},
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
 let out=await runServerTool('qa','np_get_website',{});assert.equal(out.website.editorUrl,'/website-builder/qa-site/stage');
 out=await runServerTool('qa','np_edit_website_draft',{heroTitle:'Forbidden'});assert.equal(out.changed,false);
 website=null;out=await runServerTool('qa','np_get_website',{});assert(out.note.includes('Never use the basic editor'));
 website={id:'qa-site',slug:'qa'};
 const input={userId:'qa',agentId:'webster',message:'Go ahead',page:{url:'https://np.test/dashboard'}};
 out=await teamTurn(input);assert.equal(out.kind,'page_task');assert.equal(out.path,'/website-builder/qa-site/stage');assert.equal(saved.at(-1).meta.path,'/website-builder/qa-site/stage');
 params={...params,path:undefined,url:'https://np.test/website'};
 out=await teamTurn(input);assert.equal(out.kind,'page_task');assert.equal(out.path,'/website-builder/qa-site/stage');
 for(const path of ['/practice-info','/settings','/inbox','/referrals/outreach','/reviews','/listings']){
  params={...params,path,url:undefined};out=await teamTurn(input);assert.equal(out.kind,'page_task',path);assert.equal(out.path,path);
 }
 assert.equal(remoteCalls,0);console.log('PASS: website data lookup, legacy /website task, same-app URL and six member screens stay in the signed-in tab. No database writes.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
