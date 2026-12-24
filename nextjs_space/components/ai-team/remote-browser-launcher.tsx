'use client';
import { useState } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { postJson } from '@/lib/browser-vision/visionTool';
export default function RemoteBrowserLauncher({agents,manual=false}:{agents:Array<{id:string;name:string}>;manual?:boolean}) {
  const [agentId,setAgentId]=useState(agents[0]?.id||'general'),[url,setUrl]=useState(''),[goal,setGoal]=useState('');
  const [mode,setMode]=useState<'visual'|'browser'>('browser');
  const [edit,setEdit]=useState(false),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function open(){
    if(busy||!consent)return;setBusy(true);setMessage('');
    try{
      await postJson('/api/agent/browser',{action:'open',viewerPage:location.pathname,agentId,url,goal,edit,approved:true,manual,mode});
      window.dispatchEvent(new CustomEvent('np:browser-activity'));
      window.dispatchEvent(new CustomEvent('np:open-browser-feed',{detail:{agentId}}));
      setMessage('Browser opened. Watch progress and review requested actions in Browser Workspace below.');
    }catch(e){setMessage(e instanceof Error?e.message:'Browser unavailable');}
    finally{setBusy(false);}
  }
  return <div data-sensitive className="mt-5 space-y-3 border-t border-[#e7e1d6] pt-4">
    <h3 className="flex items-center gap-2 font-semibold text-[#14362a]"><ExternalLink className="h-4 w-4"/>Separate browser</h3>
    <p className="text-xs leading-relaxed">Agents open a separate browser automatically from chat when a task needs one. Team agents follow public research links and use safe search controls without repeated prompts. Consequential or unknown interactions still need approval. You can also start a session manually here.</p>
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs">Agent<select aria-label="Separate browser agent" value={agentId} disabled={busy} onChange={e=>setAgentId(e.target.value)} className="mt-1 block w-full rounded-lg border border-[#e7e1d6] bg-white p-2 text-[#14362a]">{agents.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label><label className="text-xs">Starting website<input aria-label="Starting website" type="url" placeholder="https://example.com" value={url} disabled={busy} onChange={e=>{setUrl(e.target.value);setConsent(false);}} className="mt-1 block w-full rounded-lg border border-[#e7e1d6] p-2 text-[#14362a]"/></label></div>
    <label className="block text-xs">Execution mode<select aria-label="Computer-use mode" value={mode} disabled={busy} onChange={e=>{setMode(e.target.value as 'visual'|'browser');setConsent(false);}} className="mt-1 block w-full rounded-lg border border-[#e7e1d6] bg-white p-2 text-[#14362a]"><option value="visual">A · Screenshot computer use</option><option value="browser">Elements + accessibility tree + screenshots (recommended)</option></select></label>
    <p className="text-[11px] leading-relaxed">Both modes use the same browser session and interactive screenshot screen. Visual mode uses mouse and keyboard actions; browser-native mode uses inspected page elements and navigation. Neither is a video feed.</p>
    <label className="block text-xs">Task<textarea aria-label="Separate browser task" maxLength={3000} value={goal} disabled={busy} onChange={e=>{setGoal(e.target.value);setConsent(false);}} placeholder="Describe the exact task and expected result. Do not include credentials or patient information." className="mt-1 block w-full rounded-xl border border-[#e7e1d6] p-3 text-[#14362a]"/></label>
    <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={edit} disabled={busy} onChange={e=>{setEdit(e.target.checked);setConsent(false);}}/>Allow browser interactions. Routine team browsing runs automatically; consequential or unknown actions still require approval.</label>
    <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/>I authorize this task on the starting website and allow redacted page content and screenshots after each browser action to be analyzed. No patient information or secrets are included.</label>
    <p className="text-[11px] leading-relaxed">Up to five isolated sessions and five tabs per session; 15-minute lifetime and 35-step limit. Sessions do not share your login. Authentication challenges pause the agent. Credential login, file transfers and desktop control are not available in this adapter. Closing the feed does not stop the task; use Stop task to close its browser.</p>
    <button type="button" disabled={busy||!consent||!goal.trim()||!url.trim()||!agents.length} onClick={()=>void open()} className="inline-flex items-center gap-2 rounded-full bg-[#23864f] px-4 py-2 font-semibold text-white disabled:opacity-40">{busy&&<Loader2 className="h-4 w-4 animate-spin"/>}{busy?'Opening browser…':'Open separate browser'}</button>
    {message&&<p role="status" className="text-xs leading-relaxed text-[#14362a]">{message}</p>}
  </div>;
}
