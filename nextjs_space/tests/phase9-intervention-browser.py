"""Real two-chat UI, execution frames and runtime; scripted model and intercepted persistence only."""
import json, runpy, time
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT.parent/'reference/orchestrator-v3'
base=runpy.run_path(str(ROOT/'tests/workspace-control-browser.py')); state=base['state'];state['mode']='wait'
checks=[]; corrections=[]; packets=[]; model_inputs=[]; agent='webster'; serial=0; passed=False
# Simulated tools take ten seconds; control acknowledgements wait for settlement.
expect.set_options(timeout=45000)

def handler(route):
 path=urlparse(route.request.url).path;req=route.request
 body=req.post_data_json if req.method not in ['GET','HEAD'] and req.headers.get('content-type','').startswith('application/json') else {}
 if path=='/api/ai-team/conversation':return base['reply'](route,{'conversationId':None,'messages':[]})
 if path=='/api/ai-team/step':return base['reply'](route,{'conversationId':'intervene-'+agent,'agentId':agent,'messageId':'intervene-'+str(serial),'kind':'page_task','text':'Inspecting my assigned work area.','task':'Inspect this page and wait. Do not change anything.','path':'/dashboard','autoRun':True,'autoRunUntil':int(time.time()*1000)+600000})
 if path=='/api/agent/execution' and req.method=='PATCH':
  packets.append(body)
  if body.get('event')=='redirected':corrections.append(body)
 if path=='/api/agent/llm':model_inputs.append(json.dumps(body))
 return base['handler'](route)

def record(text):checks.append(text);print('PASS '+text,flush=True)
def bounded(panel):
 return panel.evaluate('e=>{const p=e.getBoundingClientRect(),c=e.querySelector("[data-agent-composer]").getBoundingClientRect();return c.bottom<=p.bottom+1&&c.top>=p.top&&c.height>0}')
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 ctx=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000},reduced_motion='reduce')
 auth=ctx.request.get('http://localhost:3000/api/auth/session').json();assert auth.get('user',{}).get('id')
 base['handler'].__globals__['USER']=auth['user']['id'];ctx.route('**/api/**',handler)
 page=ctx.new_page();page.set_default_timeout(45000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded');page.bring_to_front()
  page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
  page.evaluate("window.phase9activity=[];addEventListener('message',e=>{if(e.data?.protocol==='np-agent-frame-v1'&&e.data.type==='activity')phase9activity.push({id:e.data.id,...e.data.data})})")
  for agent,name in [('webster','Webster'),('maildred','Maildred')]:
   serial+=1;page.evaluate("id=>window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:id}}))",agent)
   panel=page.locator('[data-agent-window="'+agent+'"]');composer=panel.get_by_placeholder('Message '+name+'…');composer.fill('Inspect and wait without editing.');composer.press('Enter');composer.fill('Keep '+name+' draft')
   expect(panel.locator('[data-chat-work]')).to_have_attribute('data-work-execution','qa-'+str(serial),timeout=60000)
  web=page.locator('[data-agent-window="webster"]');mail=page.locator('[data-agent-window="maildred"]');work=web.locator('[data-chat-work]');thread=web.locator('[data-agent-messages]');url=page.url
  thread.get_by_role('button',name='Pause',exact=True).click();expect(thread).to_contain_text('Paused by you')
  assert mail.locator('[data-agent-messages]').get_by_role('button',name='Pause',exact=True).is_visible()
  record('Pause is confined to Webster while Maildred keeps running and both drafts remain intact')
  thread.get_by_role('button',name='Resume',exact=True).click();expect(thread.get_by_role('button',name='Pause',exact=True)).to_be_visible()
  # Synthetic input only, inside the actual execution document. Never submit member data.
  frame=page.locator('iframe[data-agent-execution-frame]').first
  doc=frame.content_frame
  doc.locator('body').evaluate('e=>{const i=document.createElement("input");i.id="phase9-input";i.setAttribute("aria-label","Isolated intervention input");i.style="position:fixed;top:20px;left:20px;width:200px;z-index:2147483647;background:white;color:black";e.append(i);window.phase9Document="same-document"}')
  work.get_by_role('button',name='Take control',exact=True).click();expect(work.locator('[data-takeover-slot]')).to_be_visible(timeout=45000)
  expect(frame).to_have_attribute('aria-hidden','false');assert doc.locator('#phase9-input').is_visible()
  doc.get_by_label('Isolated intervention input').fill('Human correction stays here')
  assert doc.locator('body').evaluate('()=>window.phase9Document')=='same-document';assert bounded(web) and page.url==url
  before=sum(x.get('event')=='user_resumed' for x in packets)
  page.wait_for_function("phase9activity.some(p=>p.type==='resumed'&&p.mode==='reassess')",timeout=22000)
  assert sum(x.get('event')=='user_resumed' for x in packets)>before
  assert doc.get_by_label('Isolated intervention input').input_value()=='Human correction stays here'
  doc.get_by_label('Isolated intervention input').evaluate('e=>e.focus()')
  page.keyboard.type('MUST NOT TYPE AFTER RESUME')
  assert doc.get_by_label('Isolated intervention input').input_value()=='Human correction stays here'
  record('Takeover edits the SAME assigned document; quiet-period return re-inspects without replacing the human edit or moving the parent chat')
  work.get_by_role('button',name='Take control',exact=True).click();expect(work.get_by_role('button',name='Keep paused',exact=True)).to_be_visible()
  work.get_by_role('button',name='Keep paused',exact=True).click();expect(thread).to_contain_text('Paused by you')
  baseline=page.evaluate("phase9activity.filter(p=>p.type==='resumed').length")
  page.wait_for_function("before=>new Promise((resolve,reject)=>{const start=Date.now(),t=setInterval(()=>{if(phase9activity.filter(p=>p.type==='resumed').length!==before){clearInterval(t);reject(Error('Unexpected resume'))}else if(Date.now()-start>16000){clearInterval(t);resolve(true)}},100)})",arg=baseline,timeout=20000)
  record('Keep paused inhibits resumption for a full quiet interval')
  composer=web.get_by_placeholder('Message Webster…');composer.fill('Use the new heading; preserve my edits.');composer.press('Enter')
  expect(thread).to_contain_text('Correction saved for this task.')
  assert len(corrections)==1 and corrections[0]['executionId']=='qa-1' and corrections[0]['agentId']=='team-webster'
  assert mail.get_by_placeholder('Message Maildred…').input_value()=='Keep Maildred draft'
  start=len(model_inputs);thread.get_by_role('button',name='Resume',exact=True).click()
  page.wait_for_function("phase9activity.filter(p=>p.type==='resumed').length>"+str(baseline),timeout=15000)
  # Wait for an actual next model request after the skipped stale action.
  deadline=time.monotonic()+45
  while not any('Use the new heading; preserve my edits.' in v for v in model_inputs[start:]):
   if time.monotonic()>deadline:raise AssertionError('Correction did not reach resumed model input')
   page.wait_for_timeout(200)
  assert any(x.get('event')=='inspecting' for x in packets[packets.index(corrections[0])+1:])
  record('Typed correction routes to the running Webster task, reaches its next planner input after inspection, and leaves Maildred unchanged')
  page.set_viewport_size({'width':390,'height':844});page.get_by_label('Current teammate',exact=True).select_option('webster')
  assert bounded(web);work.get_by_role('button',name='Take control',exact=True).click();expect(work.locator('[data-takeover-slot]')).to_be_visible();assert bounded(web)
  with page.expect_response(lambda r:urlparse(r.url).path=='/api/ai-team/page-agent/result'):
   thread.get_by_role('button',name='Stop',exact=True).click()
  expect(page.locator('iframe[data-agent-execution-frame]')).to_have_count(1)
  page.get_by_label('Current teammate',exact=True).select_option('maildred');assert mail.get_by_placeholder('Message Maildred…').input_value()=='Keep Maildred draft'
  with page.expect_response(lambda r:urlparse(r.url).path=='/api/ai-team/page-agent/result'):
   mail.locator('[data-agent-messages]').get_by_role('button',name='Stop',exact=True).click()
  expect(page.locator('iframe[data-agent-execution-frame]')).to_have_count(0)
  assert not state['unexpectedWrites'] and not errors and state['modelCalls']==0
  record('Phone viewport preserves composer and separate drafts; Stop removes only the selected task, then each task stops with no unexpected writes or page errors')
  passed=True
 finally:
  (OUT/'phase9-browser-results.json').write_text(json.dumps({'passed':passed,'checks':checks,'pageErrors':errors,'unexpectedWrites':state['unexpectedWrites'],'realModelCalls':state['modelCalls'],'scope':'Actual in-app runtime/frames/composers with scripted model and intercepted persistence; synthetic input; phone viewport not physical device'},indent=2));ctx.close()
