'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {WebsiteDocument} from '@/lib/visual-builder/types';
import type {RequestBuilderDialog} from './useBuilderDialog';
import {setWebsiteConflict,recoveryScope,recoveryBelongsTo} from '@/lib/visual-builder/work-conflict';
export class BuilderRequestError extends Error{constructor(message:string,public status:number){super(message);}}
export async function builderRequest(url:string,body?:unknown){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
 try{const r=await fetch(url,{...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),cache:'no-store',signal:controller.signal});let j;try{j=await r.json();}catch{throw new BuilderRequestError(`Unable to read the response (${r.status}). Your work is retained.`,r.status);}if(!r.ok)throw new BuilderRequestError(j.error||`Request failed (${r.status})`,r.status);return j;}finally{clearTimeout(timer);}
}
export function useWebsitePersistence(websiteId:string,capture:()=>WebsiteDocument,flushHistory:()=>void,requestDialog:RequestBuilderDialog){
 const revision=useRef(0),dirty=useRef(false),loaded=useRef(false),changes=useRef(0),pending=useRef<Promise<boolean>|null>(null),locked=useRef(false),conflicted=useRef(false),failures=useRef(0),localKey=useRef(''),operationRequest=useRef<{signature:string;id:string}|null>(null),snapshotPending=useRef(false);
 const timers=useRef<{save?:ReturnType<typeof setTimeout>;backup?:ReturnType<typeof setTimeout>;max?:ReturnType<typeof setTimeout>;retry?:ReturnType<typeof setTimeout>}>({});
 const [saveState,setSaveState]=useState('Loading…'),[saveError,setSaveError]=useState(''),[conflict,setConflict]=useState(false),[busy,setBusy]=useState(false),[storageError,setStorageError]=useState('');
 const runRef=useRef<()=>Promise<boolean>>(async()=>false);
 const backup=useCallback(()=>{if(!loaded.current||!dirty.current||!localKey.current)return;try{localStorage.setItem(localKey.current,JSON.stringify({revision:revision.current,document:capture(),updatedAt:Date.now()}));setStorageError('');}catch(e){console.error('[VisualBuilder] Recovery storage',e);setStorageError('Browser recovery storage is unavailable or full. Keep this tab open until the toolbar says Saved.');}},[capture]);
 const clearTimers=useCallback(()=>{Object.values(timers.current).forEach(clearTimeout);timers.current={};},[]);
 const save=useCallback(async():Promise<boolean>=>{
  if(!loaded.current||conflicted.current)return false;
  if(pending.current){await pending.current;if(!dirty.current)return true;return runRef.current();}
  if(!dirty.current&&revision.current>0)return true;
  clearTimeout(timers.current.save);clearTimeout(timers.current.max);clearTimeout(timers.current.retry);timers.current.max=undefined;timers.current.retry=undefined;
  let succeeded=false;
  flushHistory();const document=capture(),at=changes.current;backup();setSaveState('Saving...');setSaveError('');
  const job=(async()=>{try{
   const result=await builderRequest(`/api/visual-builder/${websiteId}`,{action:'save',document,revision:revision.current});revision.current=result.revision;failures.current=0;succeeded=true;
   if(at===changes.current){dirty.current=false;setSaveState('Saved');try{localStorage.removeItem(localKey.current);}catch(e){console.error('[VisualBuilder] Recovery cleanup',e);}}
   else{backup();setSaveState('Unsaved Changes');}return true;
  }catch(e){console.error('[VisualBuilder] Autosave',e);setSaveError((e as Error).message);setSaveState('Save Failed');backup();
   if(e instanceof BuilderRequestError&&e.status===409){conflicted.current=true;setConflict(true);setWebsiteConflict(websiteId,true);}
   else if(!(e instanceof BuilderRequestError&&[400,403,404,413,422].includes(e.status))){const delay=Math.min(30000,1500*2**Math.min(failures.current++,5));timers.current.retry=setTimeout(()=>void runRef.current(),delay);}
   return false;
  }finally{pending.current=null;if(succeeded&&dirty.current&&!conflicted.current&&!timers.current.retry)timers.current.save=setTimeout(()=>void runRef.current(),1800);}})();pending.current=job;return job;
 },[websiteId,capture,flushHistory,backup]);
 runRef.current=save;
 const mark=useCallback(()=>{if(!loaded.current)return;dirty.current=true;snapshotPending.current=true;changes.current++;setSaveState(conflicted.current?'Save Failed':'Unsaved Changes');
  // Throttle local writes; debounce remote writes with a maximum wait during continuous typing.
  if(!timers.current.backup)timers.current.backup=setTimeout(()=>{timers.current.backup=undefined;backup();},250);
  clearTimeout(timers.current.save);if(!locked.current&&!conflicted.current){timers.current.save=setTimeout(()=>void runRef.current(),1500);if(!timers.current.max)timers.current.max=setTimeout(()=>void runRef.current(),10000);}
 },[backup]);
 const initialize=useCallback(async(data:any)=>{
  revision.current=data.revision;const scope=recoveryScope(websiteId);localKey.current=scope+crypto.randomUUID();setWebsiteConflict(websiteId,false);
  let candidates:{key:string;document:WebsiteDocument;revision:number;updatedAt:number}[]=[];
  try{for(const key of Object.keys(localStorage)){if(recoveryBelongsTo(key,websiteId,scope)){try{const r=JSON.parse(localStorage.getItem(key)||'null');if(r?.document?.version===1&&Array.isArray(r.document.project?.pages))candidates.push({...r,key,updatedAt:r.updatedAt||0});}catch(e){console.error('[VisualBuilder] Read recovery record',e);}}}}catch(e){console.error('[VisualBuilder] Recovery unavailable',e);setStorageError('Browser recovery is unavailable. Keep this tab open until saving completes.');}
  candidates=candidates.filter(c=>JSON.stringify(c.document)!==JSON.stringify(data.document)).sort((a,b)=>b.updatedAt-a.updatedAt);
  const candidate=candidates[0];let document=data.document as WebsiteDocument;
  if(candidate){const use=await requestDialog({title:'Recover unsaved changes?',description:'This browser has unfinished work. Recover it into the editor, or continue with the saved draft. A stale recovery never overwrites a newer server draft automatically.',confirmLabel:'Recover draft',cancelLabel:'Use saved draft'});
   // Preserve every outstanding browser copy on the server, not just the most recent one.
   if(data.revision>0){for(const c of candidates){try{await builderRequest(`/api/visual-builder/${websiteId}`,{action:'recovery',document:c.document,requestId:`recovery-${c.key.split(':').pop()}-${c.updatedAt}`.slice(0,100)});localStorage.removeItem(c.key);}catch(e){console.error('[VisualBuilder] Preserve browser recovery',e);}}}
   if(use){document=candidate.document;dirty.current=true;if(candidate.revision!==data.revision){conflicted.current=true;setConflict(true);setWebsiteConflict(websiteId,true);setSaveError('Recovered work is older than the saved draft. Preserve it and load the latest draft, then use Version History to restore it if desired.');}}
  }
  return document;
 },[websiteId,requestDialog]);
 const start=useCallback(()=>{loaded.current=true;if(dirty.current||revision.current===0)mark();else setSaveState('Saved');},[mark]);
 const accept=useCallback((result:any)=>{revision.current=result.revision;dirty.current=false;conflicted.current=false;setConflict(false);changes.current++;setSaveError('');setSaveState('Saved');setWebsiteConflict(websiteId,false);try{localStorage.removeItem(localKey.current);}catch(e){console.error(e);}},[websiteId]);
 const perform=useCallback(async(body:any,apply?:(result:any)=>void)=>{
  const background=body.action==='snapshot'&&body.kind==='periodic';if(background&&!snapshotPending.current)return {ok:true};
  if(locked.current)throw new Error('Another website operation is in progress.');locked.current=true;const operationChange=changes.current;if(!background)setBusy(true);clearTimeout(timers.current.save);clearTimeout(timers.current.max);timers.current.max=undefined;
  const signature=JSON.stringify(body);if(operationRequest.current?.signature!==signature)operationRequest.current={signature,id:crypto.randomUUID()};
  try{
   if(pending.current)await pending.current;
   if(body.action==='resolve'){
    backup();await builderRequest(`/api/visual-builder/${websiteId}`,{action:'recovery',document:capture(),requestId:crypto.randomUUID()});
    const latest=await builderRequest(`/api/visual-builder/${websiteId}`);apply?.(latest);accept(latest);return latest;
   }
   if(conflicted.current)throw new Error('Resolve the save conflict before changing versions. Your local work is retained.');
   if(revision.current===0||(body.action!=='restore'&&body.action!=='rename'&&body.action!=='delete'&&body.action!=='settings')){
    for(let n=0;n<5&&(dirty.current||revision.current===0);n++){if(!(await save()))throw new Error('Save did not complete. Your work is retained; retry after resolving the save error.');}
    if(dirty.current)throw new Error('Please pause editing briefly and try again.');
   }
   const result=await builderRequest(`/api/visual-builder/${websiteId}`,{...body,revision:revision.current,requestId:body.requestId||operationRequest.current!.id,...(body.action==='restore'?{document:capture()}:{})});
   if(body.action==='restore'||body.action==='import'){apply?.(result);accept(result);}operationRequest.current=null;if(background&&operationChange===changes.current)snapshotPending.current=false;return result;
  }catch(e){console.error('[VisualBuilder] Version operation',e);if((e instanceof BuilderRequestError&&e.status===409)||(['restore','import'].includes(body.action)&&(!(e instanceof BuilderRequestError)||e.status>=500))){conflicted.current=true;setConflict(true);setWebsiteConflict(websiteId,true);dirty.current=true;backup();setSaveState('Save Failed');setSaveError(body.action==='restore'?'The restoration result could not be confirmed. Your local work is retained. Preserve it and load the latest draft before continuing.':(e as Error).message);}throw e;}
  finally{locked.current=false;if(!background)setBusy(false);if(dirty.current&&!conflicted.current)timers.current.save=setTimeout(()=>void runRef.current(),1500);}
 },[websiteId,save,capture,backup,accept]);
 useEffect(()=>{
  const leave=(e:BeforeUnloadEvent)=>{if(dirty.current){backup();e.preventDefault();e.returnValue='';}};
  const hide=()=>{if(!dirty.current)return;backup();if(!conflicted.current&&!pending.current)void runRef.current();};
  const visibility=()=>{if(document.visibilityState==='hidden')hide();};
  const online=()=>{if(dirty.current&&!conflicted.current)void runRef.current();};
  const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!locked.current)void runRef.current();}};
  window.addEventListener('beforeunload',leave);window.addEventListener('pagehide',hide);window.addEventListener('online',online);document.addEventListener('visibilitychange',visibility);window.addEventListener('keydown',key);
  return()=>{backup();loaded.current=false;clearTimers();window.removeEventListener('beforeunload',leave);window.removeEventListener('pagehide',hide);window.removeEventListener('online',online);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('keydown',key);};
 },[backup,clearTimers]);
 return {revision,dirty,saveState,saveError,storageError,conflict,busy,save,mark,initialize,start,perform,backup};
}
