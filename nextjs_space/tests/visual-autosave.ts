// Hook-level tests with real React rendering, controlled timers/storage/network. No browser or database writes.
import React from 'react';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {useWebsitePersistence} from '../components/WebsiteBuilder/useWebsitePersistence';
import {newDocument} from '../lib/visual-builder/catalog';
import {clone} from '../lib/visual-builder/types';
const {create,act}=require('react-test-renderer');
const realSet=global.setTimeout,realClear=global.clearTimeout;
let clock=0,nextTimer=0,checks=0;const timers=new Map<number,{at:number;fn:()=>void}>();
(global as any).setTimeout=(fn:()=>void,ms:number)=>{const id=++nextTimer;timers.set(id,{at:clock+ms,fn});return id;};
(global as any).clearTimeout=(id:number)=>timers.delete(id);
(global as any).window=new EventTarget();(global as any).document=Object.assign(new EventTarget(),{visibilityState:'visible'});if(!global.crypto)(global as any).crypto=webcrypto;
const storage:any={};Object.defineProperties(storage,{getItem:{value:(k:string)=>storage[k]??null},setItem:{value:(k:string,v:string)=>{storage[k]=v;}},removeItem:{value:(k:string)=>{delete storage[k];}}});(global as any).localStorage=storage;
const check=(v:unknown,m:string)=>{assert.ok(v,m);checks++;console.log('PASS '+m);};
async function tick(ms:number){const end=clock+ms;while(true){const due=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;clock=due[1].at;timers.delete(due[0]);await act(async()=>{due[1].fn();for(let i=0;i<10;i++)await Promise.resolve();});}clock=end;}
let hook:ReturnType<typeof useWebsitePersistence>,doc=newDocument('Hook fixture'),root:any;const capture=()=>clone(doc),flush=()=>{};let choose:string|null='confirmed';const dialog=async()=>choose;
function Harness(){hook=useWebsitePersistence('hook-test',capture,flush,dialog);return null;}
let requests:any[]=[],handler:(b:any)=>Promise<any>=async()=>({revision:2});
(global as any).fetch=async(_url:string,opts:any)=>{const b=opts?.body?JSON.parse(opts.body):null;requests.push(b);const r=await handler(b);return {ok:!r.status||r.status<400,status:r.status||200,json:async()=>r.body||r};};
async function mount(revision=1){await act(async()=>{root=create(React.createElement(Harness));});await act(async()=>{doc=await hook.initialize({revision,document:doc});hook.start();});}
async function unmount(){await act(async()=>root.unmount());}
async function main(){
 await mount();check(hook.saveState==='Saved','loaded saved draft shows Saved');
 await act(async()=>{for(let i=0;i<20;i++){doc.name=`Change ${i}`;hook.mark();}});check(hook.saveState==='Unsaved Changes','edits show Unsaved Changes');await tick(250);check(Object.keys(storage).length===1,'unfinished work is persisted in a per-session browser recovery copy');check(requests.length===0,'rapid edits do not issue per-keystroke saves');await tick(1250);check(requests.length===1&&requests[0].document.name==='Change 19'&&hook.saveState==='Saved','debounced autosave writes the latest complete document');check(Object.keys(storage).length===0,'confirmed saves clear only their own recovery copy');
 let finish:(v:any)=>void=()=>{};handler=()=>new Promise(resolve=>finish=resolve);
 await act(async()=>{doc.name='First edit';hook.mark();});await tick(1500);check(hook.saveState==='Saving...','pending request shows Saving');
 await act(async()=>{doc.name='Edit during save';hook.mark();finish({revision:3});});check(hook.dirty.current&&hook.saveState==='Unsaved Changes','in-flight save cannot mark newer edits as saved');handler=async()=>({revision:4});await tick(1800);check(!hook.dirty.current&&requests.at(-1).document.name==='Edit during save','edits made during saving are queued and persisted');
 let fail=true;handler=async()=>fail?{status:503,body:{error:'Simulated connection interruption'}}:{revision:5};await act(async()=>{doc.name='Offline edit';hook.mark();});await tick(1500);check(hook.saveState==='Save Failed'&&hook.dirty.current,'failed save retains work and displays Save Failed');check(Object.keys(storage).some(k=>storage[k].includes('Offline edit')),'failed save keeps a complete browser recovery copy');fail=false;await tick(1500);check(hook.saveState==='Saved'&&!hook.dirty.current,'transient failures automatically retry and recover');
 handler=async()=>({status:409,body:{error:'Simulated newer remote revision'}});await act(async()=>{doc.name='Conflicting local work';hook.mark();});await tick(1500);const count=requests.length;check(hook.conflict&&hook.dirty.current,'concurrent revision conflict pauses autosave without losing work');await tick(60000);check(requests.length===count,'conflicts never trigger repeated overwrite attempts');
 let preserved=false;handler=async b=>{if(b?.action==='recovery'){preserved=b.document.name==='Conflicting local work';return {versionId:'recovery'};}return {revision:9,document:{...doc,name:'Remote winner'}};};await act(async()=>{await hook.perform({action:'resolve'},r=>{doc=r.document;});});check(preserved&&!hook.conflict&&doc.name==='Remote winner','conflict resolution preserves local work before loading the remote draft');
 handler=async()=>{throw Error('Simulated lost restore response');};await act(async()=>{try{await hook.perform({action:'restore',versionId:'old',confirm:true},r=>{doc=r.document;});}catch{}});const afterLost=requests.length;check(hook.conflict&&hook.dirty.current,'ambiguous restoration outcome freezes autosave and retains local work');await tick(60000);check(requests.length===afterLost,'lost restore response cannot overwrite an already-restored server draft');
 await unmount();check(Object.keys(storage).length>0,'unmount retains unsaved recovery state');
 // Fresh instance simulates reload. Preserve old browser copy as a durable recovery version.
 const old=clone(doc);old.name='Work recovered after reload';for(const k of Object.keys(storage))delete storage[k];storage['visual-recovery:hook-test:old']=JSON.stringify({revision:8,document:old,updatedAt:1});doc.name='Latest server draft';let recoveryWrites=0;handler=async b=>{if(b?.action==='recovery')recoveryWrites++;return {revision:10,versionId:'recovered'};};await mount(10);check(doc.name==='Work recovered after reload'&&hook.conflict,'reload recovers stale local work without silently replacing newer server data');check(recoveryWrites===1,'reload also preserves the browser copy as a persistent recovery version');await unmount();
 for(const k of Object.keys(storage))delete storage[k];doc=newDocument('Continuous editing');handler=async b=>({revision:(b?.revision||1)+1});requests=[];await mount();for(let i=0;i<12;i++){await act(async()=>{doc.name=`Continuous ${i}`;hook.mark();});await tick(1000);}check(requests.some(r=>r.action==='save'),'maximum wait saves during continuous typing');await unmount();
 console.log(`${checks} autosave and recovery checks passed.`);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{global.setTimeout=realSet;global.clearTimeout=realClear;});
