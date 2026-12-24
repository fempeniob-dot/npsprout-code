"""Real UI and task runtime, deterministic model, intercepted persistence; no member writes."""
import json, runpy, time
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
base=runpy.run_path(str(ROOT/'tests/workspace-control-browser.py'))
state=base['state']; state['mode']='wait'
calls=[]; conversations={}; task_mode=False; model_calls={}

def handler(route):
 req=route.request; path=urlparse(req.url).path
 if path=='/api/agent/llm':
  execution=req.headers.get('x-browser-execution','unknown')
  model_calls[execution]=model_calls.get(execution,0)+1
 if path=='/api/ai-team/conversation':
  agent=parse_qs(urlparse(req.url).query).get('agent',['sage'])[0]
  return route.fulfill(json={'conversationId':'fixture-'+agent,'messages':conversations.get(agent,[])})
 if path=='/api/ai-team/step':
  b=req.post_data_json; calls.append(b); agent=b['agentId']; ident='fixture-'+agent+'-'+str(len(calls))
  if task_mode and 'inspect' in b['message'].lower():
   return route.fulfill(json={'conversationId':'fixture-'+agent,'agentId':agent,'messageId':ident,'kind':'page_task','text':'Inspecting this page in an isolated test.','task':'Inspect this page and wait. Do not edit or submit anything.','path':'/dashboard','autoRun':True,'autoRunUntil':int(time.time()*1000)+600000})
  text='Received by '+agent+': '+b['message']
  conversations.setdefault(agent,[]).extend([{'id':ident+'-u','role':'user','content':b['message'],'createdAt':'2026-12-22T00:00:00Z'},{'id':ident,'role':'assistant','kind':'say','content':text,'createdAt':'2026-12-22T00:00:01Z'}])
  return route.fulfill(json={'conversationId':'fixture-'+agent,'agentId':agent,'messageId':ident,'kind':'say','text':text})
 if path=='/api/ai-team/me':
  return route.fulfill(json={'agents':[],'approvals':0})
 return base['handler'](route)

def visible(page):return page.locator('[data-agent-window]:visible')
def panel(page,id):return page.locator('[data-agent-window="'+id+'"]')
def open_agent(page,id):
 rail=page.locator('[data-agent-rail]')
 if rail.get_attribute('data-collapsed')=='true':page.get_by_role('button',name='Expand agent bubbles',exact=True).click()
 page.locator('[data-agent-bubble="'+id+'"]').click()
 expect(panel(page,id)).to_be_visible()

def main():
 global task_mode
 with sync_playwright() as p:
  browser=p.chromium.connect_over_cdp('http://localhost:9222')
  context=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1100},reduced_motion='reduce')
  user=context.request.get('http://localhost:3000/api/auth/session').json()['user']['id'];base['handler'].__globals__['USER']=user
  context.route('**/api/**',handler); page=context.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   page.goto('http://localhost:3000/dashboard',wait_until='domcontentloaded')
   open_agent(page,'webster'); expect(visible(page)).to_have_count(1)
   panel(page,'webster').get_by_label('Message Webster',exact=True).fill('unsent Webster draft')
   # Early release cancels, with a real intermediate ring and no click activation.
   bubble=page.locator('[data-agent-bubble="maildred"]');box=bubble.bounding_box();page.mouse.move(box['x']+25,box['y']+25);page.mouse.down()
   expect(page.get_by_label('Adding Maildred',exact=True)).to_be_visible();page.wait_for_timeout(550);page.mouse.up()
   expect(visible(page)).to_have_count(1)
   page.mouse.down();page.wait_for_timeout(1300);page.mouse.up();expect(panel(page,'maildred')).to_be_visible();expect(visible(page)).to_have_count(2)
   a=panel(page,'webster').bounding_box();b=panel(page,'maildred').bounding_box();assert abs(a['y']-b['y'])<3 and b['x']>a['x']
   open_agent(page,'maildred');expect(visible(page)).to_have_count(2)
   print('PASS: click, cancelled hold, blue ring, completed 1.2s hold, deduplication and side-by-side panels',flush=True)
   panel(page,'maildred').get_by_label('Message Maildred',exact=True).fill('Maildred-only message');panel(page,'maildred').get_by_role('button',name='Send to Maildred').click()
   expect(panel(page,'maildred').get_by_text('Received by maildred: Maildred-only message',exact=True)).to_be_visible()
   assert 'Maildred-only message' not in panel(page,'webster').inner_text()
   expect(panel(page,'webster').get_by_label('Message Webster',exact=True)).to_have_value('unsent Webster draft')
   page.get_by_role('button',name='Close Webster panel',exact=True).click();open_agent(page,'webster')
   expect(panel(page,'webster').get_by_label('Message Webster',exact=True)).to_have_value('unsent Webster draft')
   page.get_by_role('button',name='Minimize Webster',exact=True).click();page.get_by_role('button',name='Restore Webster panel',exact=True).click()
   page.get_by_role('button',name='Maximize Webster',exact=True).click();expect(visible(page)).to_have_count(1)
   page.get_by_role('button',name='Restore Webster',exact=True).click();expect(visible(page)).to_have_count(2)
   # Pointer drag swaps stable keyed panels, not the chat components.
   source=page.get_by_role('button',name='Move Webster panel',exact=True).bounding_box();target=page.get_by_role('button',name='Move Maildred panel',exact=True).bounding_box()
   order=visible(page).evaluate_all('(els)=>els.map(e=>e.dataset.agentWindow)')
   page.mouse.move(source['x']+40,source['y']+15);page.mouse.down();page.mouse.move(target['x']+40,target['y']+15,steps=15);page.wait_for_timeout(200);page.mouse.up()
   page.wait_for_function('(old)=>JSON.stringify([...document.querySelectorAll("[data-agent-window]:not([hidden])")].map(e=>e.dataset.agentWindow))!==JSON.stringify(old)',arg=order)
   expect(panel(page,'webster').get_by_label('Message Webster',exact=True)).to_have_value('unsent Webster draft')
   # dnd-kit intentionally suppresses native clicks for 50ms after pointer-drop teardown.
   page.wait_for_timeout(60)
   open_agent(page,'revi');expect(visible(page)).to_have_count(3)
   open_agent(page,'sage');expect(visible(page)).to_have_count(4)
   boxes=visible(page).evaluate_all('(els)=>els.map(e=>({x:Math.round(e.getBoundingClientRect().x),y:Math.round(e.getBoundingClientRect().y),w:e.clientWidth,h:e.clientHeight}))')
   assert len(set(b['x'] for b in boxes))==2 and len(set(b['y'] for b in boxes))==2,boxes
   assert all(b['w']>=338 and b['h']>=358 for b in boxes)
   page.get_by_label('Panel height',exact=True).fill('500');expect(page.get_by_label('Panel height',exact=True)).to_have_value('500')
   page.get_by_label('Panel height',exact=True).fill('420')
   open_agent(page,'ava');assert panel(page,'ava').locator('textarea').count()==0
   open_agent(page,'desi');expect(visible(page)).to_have_count(6)
   assert panel(page,'ava').get_by_text('Standby',exact=True).count()>0
   assert page.locator('[data-agent-workspace] [role=tab]').count()==0
   saved=page.evaluate('(key)=>localStorage.getItem(key)','np:agent-workspace:v1:'+user)
   page.reload(wait_until='domcontentloaded');open_agent(page,'webster');expect(visible(page)).to_have_count(6)
   restored=page.evaluate('(key)=>localStorage.getItem(key)','np:agent-workspace:v1:'+user)
   assert [x['id'] for x in json.loads(saved)['panels']]==[x['id'] for x in json.loads(restored)['panels']]
   print('PASS: independent drafts/history, close/reopen, minimize/restore, maximize/restore, pointer swap, 3/4/6 panels, resizing, persisted order and Ava standby',flush=True)
   for width,height in [(1024,900),(834,900),(390,844)]:
    page.set_viewport_size({'width':width,'height':height})
    page.wait_for_timeout(200)
    assert page.locator('[data-agent-workspace]').evaluate('(e)=>e.getBoundingClientRect().right<=innerWidth+1')
    assert page.locator('[data-agent-workspace]').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
   page.set_viewport_size({'width':1440,'height':1100})
   for name in ['Ava','Desi','Sprout','Revi']:page.get_by_role('button',name=f'Close {name} panel',exact=True).click()
   # Two real task runners use deterministic wait actions and intercepted execution storage.
   task_mode=True
   for id,name in [('webster','Webster'),('maildred','Maildred')]:
    composer=panel(page,id).get_by_label('Message '+name,exact=True);composer.fill('Inspect this page and wait');composer.press('Enter')
    page.wait_for_function('(name)=>document.querySelector(`[data-agent-window="${name}"]`)?.textContent.includes("Pause")',arg=id,timeout=60000)
   # Pause controls render when a job is allocated, before its iframe handshake finishes.
   # Wait for the actual second execution registration rather than treating UI controls as proof.
   deadline=time.monotonic()+45
   while len(state['sessions'])<2 and time.monotonic()<deadline: page.wait_for_timeout(100)
   assert len(state['sessions'])==2,{'sessions':state['sessions'],'frames':[f.url for f in page.frames]}
   assert page.locator('iframe[data-agent-execution-frame]').count()==1
   deadline=time.monotonic()+30
   while len(model_calls)<2 and time.monotonic()<deadline: page.wait_for_timeout(100)
   assert len(model_calls)==2,model_calls
   print('PASS: two independent execution sessions reached the model loop',flush=True)
   page.get_by_role('button',name='Close Webster panel',exact=True).click()
   page.get_by_role('button',name='Hide workspace',exact=True).click()
   before=dict(model_calls)
   deadline=time.monotonic()+30
   while not all(model_calls.get(k,0)>v for k,v in before.items()) and time.monotonic()<deadline: page.wait_for_timeout(100)
   assert all(model_calls.get(k,0)>v for k,v in before.items()),model_calls
   assert not any(e in ['stopped','finished'] for e in state['events']),state['events']
   open_agent(page,'webster');open_agent(page,'maildred')
   expect(panel(page,'webster').get_by_role('button',name='Pause',exact=True)).to_be_visible()
   panel(page,'maildred').get_by_role('button',name='Pause',exact=True).click()
   expect(panel(page,'maildred').get_by_role('button',name='Resume',exact=True)).to_be_visible()
   expect(panel(page,'webster').get_by_role('button',name='Pause',exact=True)).to_be_visible()
   composer=panel(page,'webster').get_by_label('Message Webster',exact=True);composer.fill('Follow-up instruction while running');composer.press('Enter')
   expect(panel(page,'webster').get_by_text('Received by webster: Follow-up instruction while running',exact=True)).to_be_visible()
   panel(page,'maildred').get_by_role('button',name='Resume',exact=True).click()
   expect(panel(page,'maildred').get_by_role('button',name='Pause',exact=True)).to_be_visible()
   panel(page,'maildred').get_by_role('button',name='Stop',exact=True).click()
   expect(page.locator('iframe[data-agent-execution-frame]')).to_have_count(0,timeout=20000)
   expect(panel(page,'webster').get_by_role('button',name='Pause',exact=True)).to_be_visible()
   panel(page,'webster').get_by_role('button',name='Stop',exact=True).click()
   page.wait_for_function('!document.querySelector("[data-agent-window=webster]")?.textContent.includes("Pause")',timeout=20000)
   assert len(state['results'])==2 and all(r.get('stopped') for r in state['results']),state['results']
   assert not state['unexpectedWrites'],state['unexpectedWrites']
   assert not errors,errors
   page.screenshot(path=str(ROOT/'tests/multi-agent-workspace-browser.png'))
   print('PASS: responsive layouts, two concurrent real runtimes, close/hide without cancellation, independent Pause/Resume/Stop, follow-up instructions; all model/persistence intercepted',flush=True)
  except Exception:
   print(json.dumps({'url':page.url,'errors':errors,'events':state['events'],'sessions':len(state['sessions']),'frames':[f.url for f in page.frames],'unexpectedWrites':state['unexpectedWrites']}),flush=True)
   page.screenshot(path=str(ROOT/'tests/multi-agent-workspace-failure.png'));raise
  finally:context.close()
if __name__=='__main__':main()
