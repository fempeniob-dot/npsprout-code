import assert from 'node:assert/strict';
import { readApiResponse } from '../lib/api-response';
import { turnResponse } from '../lib/ai-team/turn-response';
import { completionResponse } from '../lib/copilot/completion-response';
let passed=0;
const check=(name:string)=>{passed++;console.log('PASS',name)};
async function main(){
 for(const status of [200,502,504]){await assert.rejects(readApiResponse(new Response('',{status})),/empty response/);check('empty HTTP '+status)}
 for(const body of ['{"text":','<html>Bad gateway</html>']){await assert.rejects(readApiResponse(new Response(body)),/incomplete or unreadable/);check('malformed/non-JSON response')}
 await assert.rejects(readApiResponse(new Response('',{status:401})),/sign in again/);check('expired session');
 for(const error of ['Member message',{message:'Member message'}]){await assert.rejects(readApiResponse(Response.json({error},{status:403})),/Member message/);check('error envelope')}
 const reply={kind:'ask',text:'Would you like to improve your website?'};
 let executions=0,resolve!:()=>void;const blocked=new Promise<void>(r=>resolve=r);
 const req=new Request('https://np.test/api/ai-team/step',{headers:{accept:'text/event-stream'}});
 const stream=await turnResponse(req,async()=>{executions++;await blocked;return Response.json(reply)},'test');
 const reader=stream.body!.getReader();const first=await reader.read();assert(new TextDecoder().decode(first.value).includes(': connected'));resolve();
 const rest=new Response(new ReadableStream({async start(c){while(true){const x=await reader.read();if(x.done)break;c.enqueue(x.value)}c.close()}}),{headers:{'content-type':'text/event-stream'}});
 assert.deepEqual(await readApiResponse(rest),reply);assert.equal(executions,1);check('headers/heartbeat before model, complete result, no turn replay');
 const wire=': working\r\n\r\ndata: '+JSON.stringify({type:'result',status:200,data:{text:'Let’s improve your website'}})+'\r\n\r\n';
 const bytes=new TextEncoder().encode(wire);
 assert.equal((await readApiResponse(new Response(new ReadableStream({start(c){for(const b of bytes)c.enqueue(new Uint8Array([b]));c.close()}}),{headers:{'content-type':'text/event-stream'}}))).text,'Let’s improve your website');check('split UTF-8/event chunks');
 await assert.rejects(readApiResponse(new Response(': connected\n\n',{headers:{'content-type':'text/event-stream'}})),/connection ended/);check('interrupted stream never succeeds');
 await assert.rejects(readApiResponse(await turnResponse(req,async()=>Response.json({error:'Unavailable'},{status:502}),'test')),/Unavailable/);check('streamed service error');
 const normal=await turnResponse(new Request('https://np.test'),async()=>Response.json(reply),'test');assert.equal(normal.headers.get('content-type'),'application/json');assert.deepEqual(await normal.json(),reply);check('legacy JSON compatibility');
 const failed=await turnResponse(new Request('https://np.test'),async()=>{throw new Error('Synthetic lookup failure')},'test');assert.equal(failed.status,502);await assert.rejects(readApiResponse(failed),/couldn't complete/);check('lookup failures return structured errors');
 const valid={choices:[{finish_reason:'stop',message:{content:'{"type":"ask","text":"Review?"}'}}]};
 for(const body of ['', '{"choices":', JSON.stringify({choices:[{message:{content:''}}]}),JSON.stringify({choices:[{finish_reason:'length',message:{content:'partial'}}]})]){
  let calls=0;const out=await completionResponse(async()=>++calls===1?new Response(body):Response.json(valid));assert.deepEqual(out,valid);assert.equal(calls,2);check('incomplete model answer recovers once');
 }
 let calls=0;await assert.rejects(completionResponse(async()=>{calls++;return new Response('')}),/twice/);assert.equal(calls,2);check('model retry budget');
 calls=0;await assert.rejects(completionResponse(async()=>{calls++;return new Response('',{status:429})}),/busy/);assert.equal(calls,1);check('rate limit not retried');
 const tools={choices:[{message:{content:null,tool_calls:[{id:'1',function:{name:'AgentOutput',arguments:'{}'}}]},finish_reason:'tool_calls'}]};assert.deepEqual(await completionResponse(async()=>Response.json(tools)),tools);check('browser tool-call response retained');
 console.log(JSON.stringify({passed,realDatabaseWrites:0,realModelCalls:0}));
}
main().catch(e=>{console.error(e);process.exitCode=1});

// A broken connection to the AI is the AI not answering. Any other fault keeps its own reason.
void (async () => {
  const { completionResponse: ask, aiGaveNoAnswer } = await import('../lib/copilot/completion-response');
  const reason = (request: () => Promise<Response>) => ask(request).then(() => null, error => error);
  assert.equal(aiGaveNoAnswer(await reason(async () => { throw new TypeError('fetch failed'); })), true, 'the AI cannot be reached');
  assert.equal(aiGaveNoAnswer(await reason(async () => new Response(new ReadableStream({ start: stream => stream.error(new TypeError('terminated')) })))), true, 'the connection breaks in the middle');
  const slow = Object.assign(new Error('too slow'), { name: 'TimeoutError' }), other = new Error('not set up');
  assert.equal(await reason(async () => { throw slow; }), slow); assert.equal(aiGaveNoAnswer(slow), true, 'too slow');
  assert.equal(await reason(async () => { throw other; }), other); assert.equal(aiGaveNoAnswer(other), false, 'another fault is not blamed on the AI');
  assert.equal(aiGaveNoAnswer(new TypeError('fetch failed')), false, 'a page that could not be read is not the AI');
  console.log('agent-responses: a broken connection is named');
})().catch(error => { console.error(error); process.exitCode = 1; });
