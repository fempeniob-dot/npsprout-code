'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera, Keyboard, MousePointer2, RotateCw } from 'lucide-react';
import { containRect, type BrowserSnapshot, type BrowserInput } from '@/lib/browser-vision/screenshot-contract';
import type { FeedAction, FeedCursor } from '@/lib/browser-vision/live-feed-types';

/** Pointer overlay in the agent's accent color. It glides to the announced target (220ms, disabled under
 *  prefers-reduced-motion), pulses on click, shows a scroll chevron and a key-cap chip; never typed text. */
export function SnapshotPointer({cursor,width,height,color='#23864f',action}:{cursor:FeedCursor;width:number;height:number;color?:string;action?:FeedAction|null}) {
  const ref=useRef<HTMLDivElement>(null),[box,setBox]=useState<{left:number;top:number;width:number;height:number}|null>(null);
  useEffect(()=>{const el=ref.current?.parentElement;if(!el)return;const update=()=>setBox(containRect({width:el.clientWidth,height:el.clientHeight},{width,height}));update();const observer=new ResizeObserver(update);observer.observe(el);return()=>observer.disconnect();},[width,height]);
  const live=action&&action.status==='started'&&Date.now()-action.at<8000?action:null;
  const user=cursor.actor==='user', ink=user?'#23864f':color;
  const Chevron=live?.kind==='scroll'?(live.direction==='up'?ArrowUp:live.direction==='left'?ArrowLeft:live.direction==='right'?ArrowRight:ArrowDown):null;
  return <div ref={ref} className="pointer-events-none absolute inset-0" aria-hidden>{box&&<div data-feed-cursor data-actor={cursor.actor||'agent'} data-action={live?.kind} style={{left:box.left+cursor.x*box.width,top:box.top+cursor.y*box.height,color:ink}} className="absolute z-10 motion-safe:transition-[left,top] motion-safe:duration-200 motion-safe:ease-out">
    {live?.kind==='click'&&<><span style={{borderColor:ink}} className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 opacity-70"/><span style={{borderColor:ink}} className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 motion-safe:animate-ping"/></>}
    {Chevron&&<span style={{backgroundColor:ink}} className="absolute -left-3 -top-3 flex h-6 w-6 items-center justify-center rounded-full text-white shadow"><Chevron className="h-3.5 w-3.5 motion-safe:animate-bounce"/></span>}
    <MousePointer2 style={{fill:ink}} className="relative h-5 w-5 stroke-white drop-shadow"/>
    {live&&(live.keys||live.kind==='type')&&<span style={{backgroundColor:ink}} className="absolute left-5 top-4 inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white shadow"><Keyboard className="h-3 w-3"/>{live.keys||'Typing (hidden)'}</span>}
    {live&&!live.keys&&live.kind!=='type'&&<span style={{backgroundColor:ink}} className="absolute left-5 top-4 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">{live.label}</span>}
  </div>}</div>;
}
export function BrowserSnapshotControls({frame,enabled,busy,onAction,onRefresh}:{frame:Partial<BrowserSnapshot>|null;enabled:boolean;busy:boolean;onAction:(e:BrowserInput)=>void;onRefresh:()=>void}) {
  const [url,setUrl]=useState('');
  useEffect(()=>{setUrl(frame?.url||'');},[frame?.url]);
  const button='rounded-lg p-1.5 text-[#14362a] hover:bg-[#e3f4ea] disabled:opacity-40';
  return <div data-browser-toolbar className="mb-2 rounded-xl border border-[#e7e1d6] bg-[#f6f7f5] p-2 text-xs text-[#14362a]">
    {!!frame?.tabs?.length && <div className="mb-2 flex gap-1 overflow-x-auto" aria-label="Website tabs">
      {frame.tabs.map((tab, i) => <button type="button" key={tab.id} title={tab.url || tab.title} aria-pressed={tab.active} disabled={!enabled || busy} onClick={() => onAction({kind:'switch_tab',tabId:tab.id})} className={`${button} shrink-0 border ${tab.active ? 'border-[#23864f] bg-white' : 'border-transparent'}`}>{i + 1} · {tab.title}</button>)}
      <button type="button" aria-label="Open address in new tab" title="Open the address below in a new tab" disabled={!enabled || busy || frame.tabs.length >= 5 || !url} onClick={() => onAction({kind:'open_tab',url})} className={`${button} shrink-0`}>＋ New tab</button>
      <button type="button" aria-label="Close active website tab" disabled={!enabled || busy || frame.tabs.length < 2} onClick={() => onAction({kind:'close_tab'})} className={`${button} shrink-0`}>× Close tab</button>
    </div>}
    <p className="mb-1 truncate font-semibold" title={frame?.page_title}>{frame?.page_title||'Browser Workspace'}</p>
    <div className="flex items-center gap-1"><button type="button" aria-label="Back" disabled={!enabled||busy} onClick={()=>onAction({kind:'back'})} className={button}><ArrowLeft size={14}/></button><button type="button" aria-label="Forward" disabled={!enabled||busy} onClick={()=>onAction({kind:'forward'})} className={button}><ArrowRight size={14}/></button><button type="button" aria-label="Reload page" disabled={!enabled||busy} onClick={()=>onAction({kind:'reload'})} className={button}><RotateCw size={14}/></button>
    <form className="flex min-w-0 flex-1" onSubmit={e=>{e.preventDefault();onAction({kind:'navigate',url});}}><input type="url" aria-label="Browser address" placeholder="https://example.com" value={url} onChange={e=>setUrl(e.target.value)} disabled={!enabled||busy} className="min-w-0 flex-1 rounded-l-md border border-[#e7e1d6] bg-white px-2 py-1.5 text-[#14362a] disabled:opacity-70" required/><button disabled={!enabled||busy} className="rounded-r-md bg-[#14362a] px-2 text-white disabled:opacity-40">Go</button></form>
    <button type="button" aria-label="Refresh screenshot" disabled={busy} onClick={onRefresh} className={button}><Camera size={14}/></button></div>
    <p className="mt-1 text-[10px] text-[#4a5a52]">{enabled?'You control this browser · navigation stays in this session':'Take Control to navigate or interact'}{frame?.sequence_number?` · Screenshot ${frame.sequence_number}`:''}</p>
  </div>;
}
