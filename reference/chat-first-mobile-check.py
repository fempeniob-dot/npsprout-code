"""Read-only mobile acceptance: real touch controls, no task sends or member writes."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path('/home/ubuntu/marketing_app/reference')
results=[]
def record(name, detail=True):
 results.append({'check':name,'result':detail});(ROOT/'mobile-acceptance-results.json').write_text(json.dumps(results,indent=2));print('PASS:',name,detail,flush=True)
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222')
 base=next(c for c in b.contexts if any(pg.url=='http://localhost:3000/workspace' for pg in c.pages))
 ctx=b.new_context(storage_state=base.storage_state(),viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
 page=ctx.new_page(); errors=[]; blocked=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 def guard(route):
  if route.request.method not in ['GET','HEAD','OPTIONS']:
   blocked.append(route.request.url.split('?')[0]);route.fulfill(status=200,content_type='application/json',body='{}')
  else:route.continue_()
 ctx.route('**/api/**',guard)
 def panel(id):return page.locator(f'[data-agent-window="{id}"]')
 def tap(name,scope=None): (scope or page).get_by_role('button',name=name,exact=True).tap()
 def add(id,name):
  page.locator('[data-add-teammate] > summary').tap();tap('Add '+name,page.locator('[data-add-teammate]'))
 def current(id):
  page.get_by_label('Current teammate',exact=True).select_option(id)
  page.wait_for_timeout(100)
  assert page.locator('[data-agent-window]:visible').count()==1
  assert panel(id).is_visible()
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded');page.locator('[data-agent-bubble="sage"]').wait_for(timeout=30000)
  page.wait_for_function("() => { const e=document.querySelector('[data-agent-bubble=\"sage\"]'); if(!e)return false;const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+29,r.y+29)); }")
  page.locator('[data-agent-bubble="sage"]').tap();page.wait_for_timeout(350)
  if not page.locator('[data-agent-workspace]:visible').count():page.locator('[data-agent-bubble="sage"]').tap()
  page.locator('[data-agent-workspace]:visible').wait_for()
  # Normalize only presentation state in this isolated browser context.
  names={'sage':'Sprout','webster':'Webster','maildred':'Maildred','revi':'Revi','ava':'Ava','desi':'Desi'}
  for _ in range(6):
   picker=page.get_by_label('Current teammate',exact=True)
   if not picker.count():break
   ids=picker.locator('option').evaluate_all('(es)=>es.map(e=>e.value)')
   extra=next((i for i in ids if i!='sage'),None)
   if not extra:break
   current(extra);tap(f'Close {names[extra]} panel',panel(extra))
  if not panel('sage').is_visible():add('sage','Sprout')
  assert page.locator('[data-agent-window]:visible').count()==1
  nav=page.locator('[data-chat-navigation]')
  tap('Open navigation',nav);assert nav.get_attribute('data-expanded')=='true'
  tap('Close navigation drawer',nav);assert nav.get_attribute('data-expanded')=='false'
  record('Touch navigation opens and closes')
  field=panel('sage').get_by_role('textbox',name='Message Sprout',exact=True);original=field.input_value();field.fill('Preserve this unsent phone draft')
  add('webster','Webster');assert panel('webster').is_visible();current('sage');assert field.input_value()=='Preserve this unsent phone draft'
  current('webster');tap('Close Webster panel',panel('webster'));assert not panel('webster').is_visible();add('webster','Webster');current('sage');assert field.input_value()=='Preserve this unsent phone draft'
  record('Add, switch, close and reopen preserve drafts; only one phone conversation is shown')
  for width,height in [(320,740),(390,844),(430,932),(740,390),(390,460)]:
   page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(250)
   field.tap();r=field.bounding_box();v=page.evaluate('({w:innerWidth,h:visualViewport.height})')
   assert r['x']>=0 and r['x']+r['width']<=v['w']+1,(r,v)
   assert r['y']>=0 and r['y']+r['height']<=v['h']+1,(r,v)
   assert page.locator('[data-agent-window]:visible').count()==1
   assert page.locator('[data-agent-rail]:visible').count()==0
   send=panel('sage').get_by_role('button',name='Send to Sprout',exact=True).bounding_box();assert send['width']>=43 and send['height']>=43
   page.screenshot(path=str(ROOT/f'mobile-{width}x{height}.png'))
   record(f'Composer and send target fit {width}×{height}',{'font':field.evaluate('(e)=>getComputedStyle(e).fontSize'),'sendWidth':send['width']})
  page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150)
  tap('Chat options',panel('sage'));assert panel('sage').get_by_label('Approval mode',exact=True).is_visible()
  tap('Chat options',panel('sage'));assert not panel('sage').get_by_label('Approval mode',exact=True).is_visible()
  record('Advanced controls are available behind Chat options; approval settings unchanged')
  current('webster')
  source=panel('webster').locator('details').filter(has=page.locator('summary',has_text='Share text with a teammate')).first
  if not source.count():raise AssertionError('No existing saved message available to test explicit sharing')
  source.locator('summary').tap();tap('Review with Sprout',source)
  assert panel('sage').is_visible();assert field.input_value().startswith('Preserve this unsent phone draft\n\nText shared from my conversation with Webster:')
  field.fill(original);record('Explicit message sharing switches teammate and appends to draft without sending')
  add('ava','Ava');assert panel('ava').is_visible();assert panel('ava').locator('textarea').count()==0
  tap('Close Ava panel',panel('ava'));record('Ava remains Standby without a composer')
  page.locator('[data-add-teammate] > summary').tap();assert page.get_by_role('button',name='Add Desi',exact=True).is_disabled();page.locator('[data-add-teammate] > summary').tap()
  record('Unavailable teammate stays disabled')
  current('sage');tap('Hide workspace');assert not page.locator('[data-agent-workspace]:visible').count()
  page.locator('[data-agent-bubble="sage"]').tap();page.wait_for_timeout(350)
  if not page.locator('[data-agent-workspace]:visible').count():page.locator('[data-agent-bubble="sage"]').tap()
  assert panel('sage').is_visible();assert field.input_value()==original
  record('Hide/reopen workspace retains conversations')
  nav.get_by_role('button',name='Open navigation',exact=True).focus();page.keyboard.press('Enter');page.keyboard.press('Tab');page.keyboard.press('Escape')
  assert nav.get_attribute('data-expanded')=='false';record('Keyboard navigation and Escape remain available')
  assert not errors,errors
  assert not any('/conversations/' in url or '/step' in url or '/chat' in url for url in blocked),blocked
  record('No uncaught page errors or task-send attempts',{'blockedNonReadRequests':len(blocked)})
 finally:
  ctx.close()
