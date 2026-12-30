import React from 'react';
import assert from 'node:assert/strict';
import {useWebsitePersistence} from '../components/WebsiteBuilder/useWebsitePersistence';
import {newDocument} from '../lib/visual-builder/catalog';
import {WEBSITE_CONFLICT_EVENT,websiteConflictAt,recoveryScope,recoveryBelongsTo} from '../lib/visual-builder/work-conflict';
const {create,act}=require('react-test-renderer');
(global as any).window=Object.assign(new EventTarget(),{location:{search:'?agent-execution=mail-task'}});
(global as any).document=Object.assign(new EventTarget(),{visibilityState:'visible'});
const storage:any={};Object.defineProperties(storage,{getItem:{value:(k:string)=>storage[k]??null},setItem:{value:(k:string,v:string)=>{storage[k]=v;}},removeItem:{value:(k:string)=>{delete storage[k];}}});(global as any).localStorage=storage;
const updates:any[]=[];window.addEventListener(WEBSITE_CONFLICT_EVENT,(e:any)=>updates.push(e.detail));
let doc=newDocument('Server shared draft'),hook:ReturnType<typeof useWebsitePersistence>,dialogs=0,root:any;
const capture=()=>structuredClone(doc),flush=()=>{},dialog=async()=>{dialogs++;return null;};
function Harness(){hook=useWebsitePersistence('shared-site',capture,flush,dialog);return null;}
const requests:any[]=[];let conflict=false;
(global as any).fetch=async(_url:string,init:any)=>{const body=init?.body?JSON.parse(init.body):null;requests.push(body);return {ok:!conflict,status:conflict?409:200,json:async()=>conflict?{error:'Shared revision changed'}:body?.action==='recovery'?{ok:true}:{revision:2,document:newDocument('Other editor committed')}};};
async function main(){
 storage['visual-recovery:shared-site:agent:web-task:copy']=JSON.stringify({revision:1,document:newDocument('Webster unsaved private work'),updatedAt:1});
 await act(async()=>{root=create(<Harness/>);});
 await act(async()=>{doc=await hook.initialize({revision:1,document:doc});hook.start();});
 assert.equal(dialogs,0);assert.equal(requests.length,0);assert.equal(doc.name,'Server shared draft');assert.equal(Object.keys(storage).length,1);
 assert.equal(recoveryScope('shared-site'),'visual-recovery:shared-site:agent:mail-task:');
 assert(!recoveryBelongsTo('visual-recovery:shared-site:agent:web-task:copy','shared-site',recoveryScope('shared-site')));
 conflict=true;await act(async()=>{doc.name='Maildred local edit';hook.mark();await hook.save();});
 assert(hook.conflict&&hook.dirty.current);assert(websiteConflictAt('/website-builder/shared-site/stage'));assert(!websiteConflictAt('/website-builder/another-site/stage'));
 const count=requests.length;await act(async()=>{await hook.save();});assert.equal(requests.length,count);
 assert(Object.keys(storage).some(k=>k.startsWith('visual-recovery:shared-site:agent:mail-task:')));
 conflict=false;await act(async()=>{await hook.perform({action:'resolve'},r=>{doc=r.document;});});
 assert.equal(doc.name,'Other editor committed');assert(!websiteConflictAt('/website-builder/shared-site/stage'));
 assert(requests.some(r=>r?.action==='recovery'&&r.document.name==='Maildred local edit'));
 assert(storage['visual-recovery:shared-site:agent:web-task:copy']);
 assert(updates.some(e=>e.active)&&updates.at(-1).active===false);
 await act(async()=>{root.unmount();});
 console.log('PASS actual persistence hook: independent recovery scopes; conflict signal; no overwrite retries; preserve loser before latest read; sibling recovery untouched. No real member writes.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
