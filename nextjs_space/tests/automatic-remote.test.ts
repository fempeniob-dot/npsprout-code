import assert from 'node:assert/strict';
import { openRemote, closeRemote, inspectRemote, isRoutineBrowserAction, needsApproval, actRemote } from '../lib/browser-vision/remote-browser';
async function main(){
 const s=await openRemote({id:'qa-automatic-research',userId:'synthetic',agentId:'team-webster',url:'https://example.com',origins:[],edit:true,goal:'Read public research',autoRunRoutine:true});
 try {
  await s.page.setContent('<h1>Research fixture</h1><form method="get" role="search"><input type="search" aria-label="Search topics"><button>Search</button></form><a href="https://example.org/">Read source</a><button>Publish</button><button>Unknown action</button>');
  const obs=await inspectRemote(s); const input=obs.elements.find(e=>e.role==='input')!.target; const source=obs.elements.find(e=>e.name==='Read source')!.target;
  assert(await isRoutineBrowserAction(s,{tool:'type_text',target:input,value:'clinics'}));
  await actRemote(s,{tool:'type_text',target:input,value:'clinics'});
  assert.equal(await s.page.locator(input).inputValue(),'clinics');
  assert(await isRoutineBrowserAction(s,{tool:'click_element',target:source}));
  for(const name of ['Publish','Unknown action'])assert(!await isRoutineBrowserAction(s,{tool:'click_element',target:obs.elements.find(e=>e.name===name)!.target}));
  assert(!needsApproval(s,{tool:'open_tab',url:'https://example.org/'}));
  await actRemote(s,{tool:'open_tab',url:'https://example.org/'});assert.equal(new URL(s.page.url()).hostname,'example.org');
  assert(!s.actionApproved); // never grant blanket mutation permission for browsing
  console.log('PASS real isolated browser: automatic safe field input, public-link classification and new-domain tab navigation; publish/unknown controls still require approval. Synthetic data only.');
 } finally {await closeRemote(s.id,s.userId);await(await(globalThis as any).npBrowser)?.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
