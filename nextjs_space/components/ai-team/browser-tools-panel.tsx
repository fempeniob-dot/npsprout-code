'use client';
import RemoteBrowserLauncher from './remote-browser-launcher';
import { useEffect, useRef, useState } from 'react';
import type { PageTaskHandle } from '@/lib/browser-vision/runtime';
import { useInterfaceControl } from './interface-control';
import { readApiResponse } from '@/lib/api-response';
/** One shared entry point for registry agents with a live browser. No separate agent engine. */
export default function BrowserToolsPanel() {
  const [agents,setAgents]=useState<Array<{id:string;name:string}>>([]);
  const [agentId,setAgentId]=useState('general');const [task,setTask]=useState('');const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);const [lines,setLines]=useState<string[]>([]);const [answer,setAnswer]=useState('');
  const run=useRef<PageTaskHandle|null>(null);
  const runBrowserTask = useInterfaceControl();
  useEffect(()=>{
    fetch('/api/agent/execution',{cache:'no-store'}).then(async r=>{const d=await readApiResponse(r);if(!r.ok)throw new Error(d.error?.message||'Browser tools unavailable');setAgents(d.agents);}).catch(e=>setAnswer(e.message));
    // The root controller owns the work area after this panel closes.
  },[]);
  async function start() {
    if(busy||!consent||!task.trim())return;
    setBusy(true);setAnswer('');setLines([]);
    try {
    run.current=runBrowserTask({agentId,task,initialPath:location.pathname,onActivity:a=>{
      if(a.type==='executing')setLines(p=>[...p.slice(-5),a.tool.replace(/_/g,' ')]);
      if(a.type==='error')setLines(p=>[...p.slice(-5),a.message]);
    }});
    const out=await run.current.done;setAnswer(`${out.success?'Completed':'Not completed'}: ${out.summary}`);
    } catch(e) { console.error('[browser-tools]',e);setAnswer(e instanceof Error?e.message:'The work area could not start.'); }
    finally {setBusy(false);run.current=null;}
  }
  return <details data-browser-console className="mt-4 rounded-[20px] border border-[#e7e1d6] bg-white p-4">
    <summary className="cursor-pointer font-semibold text-[#14362a]">Shared browser tools · all eligible agents</summary>
    <div className="mt-3 space-y-3 text-sm text-[#4a5a52]">
      <p>Inspect visuals or carry out a task on this approved page. Private screens and sensitive elements are excluded. Up to two screenshots per task; nothing is stored as an image.</p>
      <label className="block">Agent<select aria-label="Browser tool agent" disabled={busy} value={agentId} onChange={e=>setAgentId(e.target.value)} className="ml-3 rounded-lg border p-2 text-[#14362a]">{agents.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <textarea aria-label="Browser task" disabled={busy} value={task} onChange={e=>setTask(e.target.value)} maxLength={3000} className="w-full rounded-xl border p-3 text-[#14362a]" placeholder="Inspect the layout of this page and describe any visual problems." />
      <label className="flex items-start gap-2"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/>I approve this task and allow redacted screenshots to be analyzed. I have checked that this page contains no patient information.</label>
      <div className="flex gap-2"><button type="button" disabled={busy||!consent||!task.trim()||!agents.length} onClick={()=>void start()} className="rounded-full bg-[#23864f] px-4 py-2 font-semibold text-white disabled:opacity-50">Run on this page</button>{busy&&<button type="button" onClick={()=>run.current?.stop()} className="rounded-full border px-4 py-2">Stop</button>}</div>
      <div aria-live="polite">{lines.map((s,i)=><p key={i}>{s}</p>)}{answer&&<p className="mt-2 whitespace-pre-wrap text-[#14362a]">{answer}</p>}</div>
      <RemoteBrowserLauncher agents={agents} />
    </div>
  </details>;
}
