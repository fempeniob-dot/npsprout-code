import { tool, type PageAgentCore } from '@page-agent/core';
import { z } from 'zod/v4';
import type { TaskOutcomeStatus } from './task-outcome';
export const DOM_CHECK_SCHEMA = z.object({selector:z.string().min(1).max(300),expect:z.enum(['visible','text','value','expanded']),value:z.string().max(500).optional()});
export type DomCheck = z.infer<typeof DOM_CHECK_SCHEMA>;
export type CheckResult = {ok:boolean;reason:string};
export type Completion = {status:TaskOutcomeStatus;summary:string};
/** Read-only bounded reinspection. Never retry a write to manufacture evidence. */
export async function checkDom(input:DomCheck, signal:AbortSignal, protectedSelector:string, timeoutMs=3000):Promise<CheckResult> {
  const end=Date.now()+timeoutMs;
  do {
    signal.throwIfAborted();
    let elements:Element[];
    try { elements=Array.from(document.querySelectorAll(input.selector)); }
    catch { return {ok:false,reason:'Invalid CSS selector. Inspect again and use standard CSS, not text= or :has-text().'}; }
    const safe=elements.filter(el=>!el.closest(protectedSelector));
    if(elements.length&&!safe.length)return {ok:false,reason:'The verification target is protected. Member action is required.'};
    const ok=safe.some(el=>{
      const style=getComputedStyle(el);
      const visible=el.getClientRects().length>0&&style.visibility!=='hidden'&&style.display!=='none';
      if(!visible)return false;
      if(input.expect==='visible')return true;
      if(input.expect==='expanded')return el.getAttribute('aria-expanded')==='true';
      if(input.expect==='value')return input.value!==undefined&&'value' in el&&String((el as HTMLInputElement).value)===input.value;
      return !!input.value&&!!el.textContent?.includes(input.value);
    });
    if(ok)return {ok:true,reason:'Expected visible state confirmed.'};
    if(Date.now()>=end)break;
    await new Promise<void>((resolve,reject)=>{
      const stop=()=>{clearTimeout(timer);reject(signal.reason);};
      const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve();},150);
      signal.addEventListener('abort',stop,{once:true});
    });
  } while(true);
  return {ok:false,reason:'The expected visible state was not found after waiting. Inspect the current page; correct the unfinished work or report the specific blocker.'};
}
/** The SDK's built-in done exits unconditionally. Replace it with a checked terminal tool.
 * Failed checks return to the SAME loop/history; a confirmed terminal outcome stops the SDK
 * cooperatively (never await stop inside a tool). The runtime owns the resulting status. */
export function installCompletion(agent:PageAgentCore, options:{check:(input:DomCheck)=>Promise<CheckResult>;finish:(result:Completion)=>void;hasEdits:()=>boolean;/** Work the agent still has to do before finishing, or an empty string. */pending?:()=>string}) {
  agent.tools.delete('done');
  let rejected=0,reminded=0;
  agent.tools.set('finish_task',tool({
    description:'Finish the ENTIRE approved task, not just opening its page or inspecting a form. For completed provide checks for every requested result; changed forms also need a saved status or resulting record in the list. Checks are re-read now. Failed checks keep you working in this same run. Use blocked for a missing permission, required member action or unavailable feature; failed for an execution error. Describe precisely what remains. Never claim completion from a click or typed field alone.',
    inputSchema:z.object({status:z.enum(['completed','blocked','failed']),text:z.string().min(1).max(3000),checks:z.array(DOM_CHECK_SCHEMA).max(12).default([])}),
    execute:async function(input) {
      if(input.status!=='completed') {options.finish({status:input.status,summary:input.text});void this.stop();return 'Task ended: '+input.status;}
      const waiting=options.pending?.()||'';
      // Bounded retries may end unverified, but must never turn missing evidence into success.
      if(waiting){
        reminded++;
        if(reminded>=3){options.finish({status:'unverified',summary:'Required review is still incomplete. '+waiting});void this.stop();}
        return 'Completion deferred: '+waiting;
      }
      let reason='';
      if(!input.checks.length)reason='Provide observable checks for the requested outcome before completing.';
      else if(options.hasEdits()&&!input.checks.some(c=>c.expect!=='value'))reason='A typed value is not a saved result. Also check a saved status or the resulting record.';
      else for(const check of input.checks){const result=await options.check(check);if(!result.ok){reason=result.reason;break;}}
      if(reason){
        rejected++;
        if(rejected>=3){options.finish({status:'unverified',summary:'Could not verify the requested result after three completion checks. '+reason+' Changes were not automatically repeated.'});void this.stop();}
        return 'Completion deferred: '+reason+' Continue from the current state without repeating already successful saves or submissions.';
      }
      options.finish({status:'completed',summary:input.text});void this.stop();return 'Requested outcome verified.';
    },
  }));
}
