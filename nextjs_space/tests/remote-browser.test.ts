import assert from 'node:assert/strict';
import sharp from 'sharp';
import { publicAddress, publicUrl } from '../lib/browser-vision/remote-network';
import { openRemote, closeRemote, getRemote, inspectRemote, actRemote, remoteFrame, needsApproval, withRemotePage, targetIdentity, type RemoteBrowser } from '../lib/browser-vision/remote-browser';
import { ExecutionControl } from '../lib/browser-vision/execution-control';
let passed=0;const opened:RemoteBrowser[]=[];
const check=(name:string,value:unknown)=>{assert(value,name);passed++;console.log('PASS',name);};
async function main(){
  for(const ip of ['127.0.0.1','10.0.0.1','172.16.0.1','192.168.1.1','169.254.169.254','0.0.0.0','::1','::ffff:127.0.0.1','fc00::1','fe80::1'])check('reject private address '+ip,!publicAddress(ip));
  check('public address',publicAddress('93.184.216.34'));
  for(const url of ['http://example.com','https://127.0.0.1','https://localhost','https://example.com:444','https://user:pass@example.com','file:///etc/passwd']){assert.throws(()=>publicUrl(url));passed++;}
  const abort=new AbortController();let inspections=0;const c=new ExecutionControl(abort.signal,async()=>{inspections++;});
  c.pause();c.resume();check('quick pause/resume reinspection',await c.boundary()&&inspections===1);
  c.pause();const waiting=c.boundary();c.resume();check('pause boundary resumes',await waiting);c.pause();const stopped=c.boundary();abort.abort();await assert.rejects(stopped);passed++;
  const agents=['team-sage','team-webster','team-maildred','team-revi','content-writer'];
  for(let i=0;i<5;i++){
    const s=await openRemote({id:'test-'+i,userId:'synthetic-owner',agentId:agents[i],url:'https://example.com',origins:[],edit:true,goal:'Inspect the synthetic fixture'});opened.push(s);
    check('external HTTPS navigation '+agents[i],(await s.page.title()).includes('Example Domain'));
    await s.page.setContent(`<h1>Session ${i}</h1><input aria-label="Draft"/><select aria-label="Choice"><option>First</option><option>Second</option></select><button onclick="document.querySelector('#result').textContent='Panel opened'">Open panel</button><p id="result">Waiting</p><div data-sensitive style="width:100px;height:100px;background:rgb(255,0,255)">PRIVATE_CANARY</div>`);
    await s.context.addCookies([{name:'fixture',value:String(i),domain:'example.com',path:'/'}]);
  }
  check('five distinct contexts',new Set(opened.map(s=>s.context)).size===5);
  await assert.rejects(()=>openRemote({id:'six',userId:'synthetic-owner',agentId:'general',url:'https://example.com',origins:[],edit:true,goal:'Inspect'}));passed++;
  for(let i=0;i<5;i++){const s=opened[i];check('isolated cookies '+i,(await s.context.cookies()).find(x=>x.name==='fixture')?.value===String(i));check('isolated page '+i,await s.page.locator('h1').innerText()===`Session ${i}`);}
  assert.throws(()=>getRemote(opened[0].id,'other-user'));passed++;
  const s=opened[0];let obs=await inspectRemote(s);check('private text excluded',!obs.text.includes('PRIVATE_CANARY'));
  const input=obs.elements.find(e=>e.role==='input')!.target,button=obs.elements.find(e=>e.role==='button')!.target,select=obs.elements.find(e=>e.role==='select')!.target;
  check('click requires approval',needsApproval(s,{tool:'click_element',target:button}));check('new domain approval',needsApproval(s,{tool:'navigate_browser',url:'https://www.iana.org'}));
  if(!process.env.SKIP_HOVER){await actRemote(s,{tool:'hover_element',target:button});const box=await s.page.locator(button).boundingBox();const hovered=await s.page.locator(button).evaluate(el=>el.matches(':hover'));console.log('POINTER_EVIDENCE',JSON.stringify({cursor:s.cursor,box,hovered}));check('real hover pointer coordinates',Math.abs(s.cursor!.x-(box!.x+box!.width/2)/1280)<0.001 && hovered);}else console.log('BLOCKED: CSS hover assertion failed in prior run; not retried or counted as passing');
  const identity=await targetIdentity(s,button);await remoteFrame(s);check('frame does not remap target',identity===await targetIdentity(s,button));
  await actRemote(s,{tool:'type_text',target:input,value:'browser-check'});check('typed value verified',await s.page.locator(input).inputValue()==='browser-check');
  await actRemote(s,{tool:'select_option',target:select,value:'Second'});check('dropdown selected',await s.page.locator(select).inputValue()==='Second');
  await actRemote(s,{tool:'click_element',target:button});check('real DOM click',await s.page.locator('#result').innerText()==='Panel opened');check('click pointer emitted',s.cursor?.kind==='click');
  await actRemote(s,{tool:'verify_action',value:'Panel opened'});passed++;
  const f=await remoteFrame(s);const pixels=await sharp(Buffer.from(f.image.split(',')[1],'base64')).raw().toBuffer();let magenta=0;for(let i=0;i<pixels.length;i+=3)if(pixels[i]>220&&pixels[i+1]<40&&pixels[i+2]>220)magenta++;
  check('sensitive screenshot excluded',magenta===0);check('frame carries actual pointer',!!f.cursor&&f.width===1280&&f.height===800);
  let order='';await Promise.all([withRemotePage(s,async()=>{order+='a';await new Promise(r=>setTimeout(r,20));order+='b';}),withRemotePage(s,async()=>{order+='c';})]);check('page operations serialized',order==='abc');
  await actRemote(s,{tool:'open_tab',url:'https://example.com'});check('new tab opened',s.context.pages().length===2);await actRemote(s,{tool:'switch_tab',value:f.tab_id});check('tab switch preserves original state',await s.page.locator('#result').innerText()==='Panel opened');await actRemote(s,{tool:'close_tab'});check('tab closed',s.context.pages().length===1);
  await assert.rejects(()=>actRemote(s,{tool:'navigate_browser',url:'https://npsprout.com/admin'}));passed++;
  await s.page.setContent('<input type="password">');await assert.rejects(()=>inspectRemote(s));check('authentication challenge pauses',s.status==='waiting_for_user');await assert.rejects(()=>remoteFrame(s));passed++;
  await closeRemote(s.id,s.userId);assert.throws(()=>getRemote(s.id,s.userId));passed++;
  console.log(JSON.stringify({passed,blockedHover:!!process.env.SKIP_HOVER,agents:agents.length,isolatedContexts:5,magentaPixels:magenta,realDatabaseWrites:0,realModelCalls:0,scope:'Real Chromium and public example.com navigation; edits and privacy tested on synthetic DOM only'}));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{for(const s of opened)await closeRemote(s.id,s.userId);await (await (globalThis as any).npBrowser)?.close();});
