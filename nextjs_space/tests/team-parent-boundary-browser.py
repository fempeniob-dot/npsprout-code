"""Phase 3: real composer and runtime, deterministic waiting model, intercepted writes only."""
import json, runpy, time
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT.parent/'reference/orchestrator-v3'
base=runpy.run_path(str(ROOT/'tests/workspace-control-browser.py'));state=base['state'];state['mode']='wait'
agent='sage';serial=0;results=[]
def handler(route):
 req=route.request;path=urlparse(req.url).path
 if path=='/api/ai-team/conversation':return base['reply'](route,{'conversationId':None,'messages':[]})
 if path=='/api/ai-team/step':return base['reply'](route,{'conversationId':'isolated-'+agent,'agentId':agent,'messageId':'parent-proof-'+str(serial),'kind':'page_task','text':'Inspecting only my assigned work area.','task':'Inspect this page and wait. Do not change anything.','path':'/dashboard','autoRun':True,'autoRunUntil':int(time.time()*1000)+600000})
 return base['handler'](route)
def snapshot(page):
 return page.evaluate('''() => ({path:location.pathname,open:document.documentElement.dataset.teamChat,dock:document.documentElement.dataset.agentDock||null,panels:[...document.querySelectorAll('[data-agent-window]')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {id:e.dataset.agentWindow,x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}}),drafts:[...document.querySelectorAll('[data-agent-window] textarea[placeholder^="Message"]')].map(e=>({placeholder:e.placeholder,value:e.value}))})''')
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 ctx=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000},reduced_motion='reduce')
 auth=ctx.request.get('http://localhost:3000/api/auth/session').json();assert auth.get('user',{}).get('id'),'Signed-in access unavailable'
 base['handler'].__globals__['USER']=auth['user']['id'];ctx.route('**/api/**',handler)
 page=ctx.new_page();page.set_default_timeout(30000)
 try:
  page.goto('http://localhost:3000/dashboard',wait_until='domcontentloaded')
  page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
  for agent,name in [('sage','Sprout'),('webster','Webster'),('maildred','Maildred'),('revi','Revi')]:
   serial+=1
   page.evaluate("id=>window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:id}}))",agent)
   composer=page.get_by_placeholder('Message '+name+'…').locator('visible=true').first
   composer.fill('Inspect the dashboard without editing.');composer.press('Enter')
   expect(page.locator('iframe[data-agent-execution-frame]')).to_have_count(1)
   composer.fill('Keep '+name+' unsent draft')
   before=snapshot(page)
   frame_el=page.locator('iframe[data-agent-execution-frame]');frame=frame_el.element_handle().content_frame()
   frame.wait_for_url('**/dashboard?agent-execution=*',timeout=60000)
   page.wait_for_function("!!document.querySelector('iframe[data-agent-execution-frame]')?.contentDocument?.body.innerText",timeout=60000)
   assert snapshot(page)==before,'Parent layout or drafts changed'
   sandbox=frame_el.get_attribute('sandbox');assert 'allow-top-navigation' not in sandbox and 'allow-popups' not in sandbox
   denied=frame.evaluate("() => {try{window.top.location.href='/reviews';return false;}catch(e){return e.name==='SecurityError';}}")
   assert denied and urlparse(page.url).path=='/dashboard'
   # Spoof a completion from the parent and another sibling: neither owns the work document.
   frame_id=urlparse(frame.url).query.split('agent-execution=')[1]
   page.evaluate("id=>window.postMessage({protocol:'np-agent-frame-v1',id,type:'done',data:{success:true,summary:'forged',steps:[]}},location.origin)",frame_id)
   sibling=page.evaluate_handle("() => {const f=document.createElement('iframe');f.id='fixture-sibling';document.body.append(f);return f;}")
   sibling.evaluate("(f,id)=>f.contentWindow.eval('parent.postMessage('+JSON.stringify({protocol:'np-agent-frame-v1',id,type:'done',data:{success:true,summary:'forged',steps:[]}})+',parent.location.origin)')",frame_id)
   page.evaluate("() => new Promise(resolve=>setTimeout(resolve,100))")
   expect(frame_el).to_have_count(1)
   page.evaluate("document.getElementById('fixture-sibling').remove()")
   panel=page.locator('[data-agent-window="'+agent+'"]')
   with page.expect_response(lambda r:urlparse(r.url).path=='/api/ai-team/page-agent/result'):
    panel.get_by_role('button',name='Stop',exact=True).click()
   expect(frame_el).to_have_count(0)
   assert snapshot(page)==before
   assert state['results'][-1].get('stopped') or state['results'][-1].get('status')=='stopped'
   results.append({'agent':agent,'parentUnchanged':True,'topNavigationBlocked':True,'forgedParentAndSiblingMessagesIgnored':True,'stopped':True})
   print('PASS '+name+': assigned dashboard, unchanged main UI/draft, top navigation denied, forged messages ignored, Stop',flush=True)
  assert not state['unexpectedWrites'],state['unexpectedWrites']
  assert state['modelCalls']==0
 finally:
  (OUT/'phase3-browser-results.json').write_text(json.dumps({'checks':results,'unexpectedWrites':state['unexpectedWrites'],'realModelCalls':state['modelCalls']},indent=2));ctx.close()
