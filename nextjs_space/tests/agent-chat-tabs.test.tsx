// Regression replacement for the rejected tab UI: real panel manager and persistent chat mounts.
import assert from 'node:assert/strict';
import Module from 'node:module';
import React, { useState } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AI_AGENTS } from '../lib/ai-team/agents';
import { avatarRelease, HOLD_DURATION, initialWorkspace, restoreWorkspace, workspaceGrid, workspaceReducer } from '../lib/ai-team/workspace-layout';
import { executionPlacement } from '../lib/ai-team/execution-placement';
let checks = 0;
function check(name: string, run: () => void) { run(); checks++; console.log(`PASS: ${name}`); }
check('Independent panel state: deduplicate, close, reopen, minimize and swap', () => {
 let s = initialWorkspace('sage');
 s = workspaceReducer(s, { type:'open', id:'webster' }); s = workspaceReducer(s, { type:'open', id:'webster' });
 assert.equal(s.panels.length,2);
 s = workspaceReducer(s, { type:'close',id:'sage' }); assert.equal(s.panels.length,2);
 s = workspaceReducer(s, { type:'open',id:'sage' }); assert.equal(s.panels.length,2);
 s = workspaceReducer(s, { type:'swap',id:'sage',target:'webster' }); assert.equal(s.panels[0].id,'webster');
 s = workspaceReducer(s, { type:'minimize',id:'sage' }); assert.equal(s.panels[1].visibility,'minimized');
 s = workspaceReducer(s, { type:'maximize',id:'webster' }); assert.equal(s.maximized,'webster');
 s = workspaceReducer(s, { type:'maximize',id:'webster' }); assert.equal(s.maximized,null);
 assert.deepEqual(restoreWorkspace(JSON.stringify(s),'sage'),s);
 assert.deepEqual(restoreWorkspace('invalid','sage'),initialWorkspace('sage'));
 assert.equal(restoreWorkspace(JSON.stringify({panels:[{id:'evil',visibility:'visible'}]}),'sage').panels.length,0);
});
check('Adaptive layout preserves readable minimums at desktop/tablet/phone widths', () => {
 assert.equal(workspaceGrid(2,900,650,420).columns,2);
 assert.equal(workspaceGrid(3,1200,650,420).columns,3);
 assert.equal(workspaceGrid(4,1500,850,420).columns,2);
 assert.equal(workspaceGrid(6,1200,650,420).columns,3);
 for (const width of [320,700,1024,1440]) for (const height of [220,420,540,1100]) for (let n=1;n<=12;n++) {
  const grid=workspaceGrid(n,width,height,800); assert.ok(grid.rowHeight<=height); assert.ok(grid.rowHeight>0);
 }
 assert.equal(workspaceGrid(5,1200,420,800).rowHeight,420);
 assert.equal(workspaceGrid(6,1200,1100,800).rowHeight,544);
 assert.equal(workspaceGrid(1,400,240,800).rowHeight,240);
});
check('Tap, interrupted hold, completed hold and drag are distinct', () => {
 assert.equal(HOLD_DURATION,1200); assert.equal(avatarRelease(80,false,false),'click');
 assert.equal(avatarRelease(600,false,false),'suppress'); assert.equal(avatarRelease(1200,false,true),'suppress');
 assert.equal(avatarRelease(80,true,false),'suppress');
});
check('Additional page tasks get isolated documents, not the active agent DOM', () => {
 assert.equal(executionPlacement('inline',[]),'inline'); assert.equal(executionPlacement('inline',['inline']),'iframe');
 assert.equal(executionPlacement('inline',['iframe','inline']),'iframe'); assert.equal(executionPlacement('iframe',[]),'iframe');
});
(globalThis as any).React=React;
const storage=new Map<string,string>();
(globalThis as any).localStorage={getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)};
const events = new EventTarget();
(globalThis as any).window={localStorage,addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events),matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}})};
(globalThis as any).requestAnimationFrame=(fn:()=>void)=>{fn();return 0;};
(globalThis as any).document={getElementById:()=>({focus(){},scrollIntoView(){}})};
const mounts=new Map<string,object>();
function FakeChat(props:any) {
 const [draft,setDraft]=useState(''); const [attachment,setAttachment]=useState('');
 const [token]=useState(()=>{const t={};mounts.set(props.agent.id,t);return t;});
 return <div data-chat-fixture={props.agent.id} data-visible={props.visible} data-attachment={attachment}><input value={draft} onChange={(e:any)=>setDraft(e.target.value)}/><button data-attach onClick={()=>setAttachment('fixture')}>Attach</button><span>{!!token}</span></div>;
}
const loader=Module as any, original=loader._load;
loader._load=function(id:string,...args:any[]) {
 if(id==='sonner') return {toast:()=>{}};
 if(id.endsWith('.module.css')) return {__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};
 if(id==='./agent-work-surface') return {__esModule:true,default:()=>null};
 if(id==='./agent-chat') return {__esModule:true,default:FakeChat};
 if(id==='@dnd-kit/core') return {DndContext:({children}:any)=>children,PointerSensor:{},KeyboardSensor:{},closestCenter:()=>{},useSensor:()=>{},useSensors:()=>[]};
 if(id==='@dnd-kit/sortable') return {SortableContext:({children}:any)=>children,useSortable:()=>({attributes:{},listeners:{},setNodeRef:()=>{}}),rectSwappingStrategy:()=>{},sortableKeyboardCoordinates:()=>{}};
 if(id==='./primitives') return {useAiTeam:()=>({state:{agents:[],approvals:0},refresh:async()=>{},statusOf:()=> 'ready'}),AgentAvatar:()=>null,AgentCard:()=>null,AgentRow:()=>null,StatusPill:()=>null,BottomTabs:({items,onTab}:any)=><div>{items.map((i:any)=><button key={i.id} data-bottom-tab={i.id} onClick={()=>onTab(i.id)}>{i.label}</button>)}</div>};
 if(id==='./embedded-live-feed') return {useVisualSessions:()=>[]};
 if(id==='./interface-control') return {useAgentJobs:()=>({jobs:[]})};
 if(id==='@/lib/ai-team/chat-presence') return {useChatPresence:()=>()=>false};
 if(id==='next/navigation') return {useRouter:()=>({push(){}})};
 if(id==='@/components/support/member-support-panel') return {__esModule:true,default:({onModeChange}:any)=><button data-return-ai onClick={()=>onModeChange('ava')}>Return</button>};
 return original.call(this,id,...args);
};
const TeamPanel=require('../components/ai-team/team-panel').default; loader._load=original;
let closed=0,props:any={userId:'memory-only',firstName:'Test',pathname:'/dashboard',initialMode:'ava',initialAgent:'sage',onClose:()=>closed++,bubbleNavigation:true,visible:true,chatRequest:0};
let tree:ReactTestRenderer;
const element=()=> <TeamPanel {...props}/> as unknown as Parameters<typeof create>[0];
act(()=>{tree=create(element());});
const root=()=>tree.root, fixture=(id:string)=>root().findByProps({'data-chat-fixture':id});
const click=(name:string)=>act(()=>root().findByProps({'aria-label':name}).props.onClick());
const open=(id:string)=>act(()=>{props={...props,initialAgent:id,chatRequest:props.chatRequest+1};tree.update(element());});
check('Six panels can coexist without any conversation tabs',()=>{
 act(()=>{fixture('sage').findByType('input').props.onChange({target:{value:'Unsent'}});fixture('sage').findByProps({'data-attach':true}).props.onClick();});
 for(const agent of AI_AGENTS)open(agent.id);
 assert.equal(root().findAllByProps({role:'tab'}).length,0);
 for(const agent of AI_AGENTS)assert.equal(fixture(agent.id).props['data-visible'],true);
});
check('Close, minimize, maximize, reorder and reopen preserve exact chat instances/drafts/attachments',()=>{
 const token=mounts.get('sage'); click('Close Sprout panel');assert.equal(fixture('sage').props['data-visible'],false);
 open('sage');click('Minimize Sprout');assert.equal(fixture('sage').props['data-visible'],false);click('Restore Sprout panel');
 click('Maximize Sprout'); assert.equal(fixture('webster').props['data-visible'],false);click('Restore Sprout');
 click('Swap Sprout with next panel');assert.equal(fixture('webster').props['data-visible'],true);
 assert.equal(mounts.get('sage'),token);assert.equal(fixture('sage').findByType('input').props.value,'Unsent');assert.equal(fixture('sage').props['data-attachment'],'fixture');
});
check('Header monitoring remains per-agent, preserves drafts and excludes standby/gated agents',()=>{
 const token=mounts.get('sage'); click('Toggle Sprout work view'); assert.equal(fixture('sage').props['data-visible'],true); assert.equal(fixture('webster').props['data-visible'],true);
 click('Toggle Sprout work view'); assert.equal(mounts.get('sage'),token); assert.equal(fixture('sage').findByType('input').props.value,'Unsent');
 assert.equal(root().findAllByProps({'aria-label':'Toggle Ava work view'}).length,0); assert.equal(root().findAllByProps({'aria-label':'Toggle Desi work view'}).length,0);
 assert.equal(root().findAllByProps({'aria-label':'Panel height'}).length,0);
 assert.equal(root().findAllByProps({'data-add-teammate':true}).length,1);
 for(const agent of AI_AGENTS) { const panel=root().findByProps({'data-agent-window':agent.id}); assert.equal(panel.props.style['--agent-tint'],agent.tint); assert.equal(panel.props.style['--agent-ink'],agent.ink); }
});
check('Human support, Home and whole-workspace hiding preserve mounted conversations',()=>{
 const token=mounts.get('sage');
 act(()=>root().findByProps({'data-bottom-tab':'home'}).props.onClick());assert.equal(fixture('sage').props['data-visible'],false);
 act(()=>root().findByProps({'data-bottom-tab':'chat'}).props.onClick());
 act(()=>{props={...props,initialMode:'team'};tree.update(element());});assert.equal(fixture('sage').props['data-visible'],false);
 act(()=>root().findByProps({'data-return-ai':true}).props.onClick());
 act(()=>{props={...props,visible:false};tree.update(element());});assert.equal(fixture('sage').props['data-visible'],false);
 act(()=>{props={...props,visible:true};tree.update(element());});assert.equal(mounts.get('sage'),token);
});
check('Closing final panel hides the workspace, never destroys its mounted chat',()=>{
 for(const a of AI_AGENTS)click(`Close ${a.name} panel`);assert.equal(closed,1);
 const token=mounts.get('webster');open('webster');assert.equal(mounts.get('webster'),token);assert.equal(fixture('webster').props['data-visible'],true);
});
act(()=>tree.unmount()); console.log(`PASS: ${checks} workspace test groups; no network or member writes.`);
