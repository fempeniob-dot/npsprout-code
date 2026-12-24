"""Independent narrow-layout acceptance; mouse/keyboard in existing signed-in chat, not touch-launch certification."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path('/home/ubuntu/marketing_app/reference');results=[]
def record(name,detail=True):
 results.append({'check':name,'result':detail});(root/'mobile-layout-results.json').write_text(json.dumps(results,indent=2));print('PASS',name,detail,flush=True)
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222');page=next(pg for c in b.contexts for pg in c.pages if pg.url=='http://localhost:3000/workspace')
 old=page.viewport_size or {'width':390,'height':844};page.set_viewport_size(old);scale=page.evaluate('innerWidth')/old['width'];errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def guard(route):
  if route.request.method not in ['GET','HEAD','OPTIONS']:route.abort()
  else:route.continue_()
 page.route('**/api/**',guard)
 def panel(id):return page.locator(f'[data-agent-window="{id}"]')
 def click(name,scope=None):(scope or page).get_by_role('button',name=name,exact=True).click()
 def current(id):
  page.get_by_label('Current teammate',exact=True).select_option(id);page.wait_for_timeout(100);assert panel(id).is_visible();assert page.locator('[data-agent-window]:visible').count()==1
 def add(name):
  page.locator('[data-add-teammate]>summary').click();click('Add '+name,page.locator('[data-add-teammate]'))
 original=None
 try:
  current('sage');field=panel('sage').get_by_role('textbox',name='Message Sprout',exact=True);original=field.input_value();field.fill('Mobile unsent draft check')
  current('webster');current('sage');assert field.input_value()=='Mobile unsent draft check'
  current('webster');click('Close Webster panel',panel('webster'));add('Webster');current('sage');assert field.input_value()=='Mobile unsent draft check'
  record('Switch, close, reopen and draft preservation')
  for w,h in [(320,740),(390,844),(430,932),(740,390),(390,460)]:
   page.set_viewport_size({'width':round(w/scale),'height':round(h/scale)});page.wait_for_timeout(250)
   field.click();r=field.bounding_box();v=page.evaluate('({w:innerWidth,h:visualViewport.height})')
   assert r['x']>=0 and r['x']+r['width']<=v['w']+1,(r,v)
   assert r['y']>=0 and r['y']+r['height']<=v['h']+1,(r,v)
   assert page.locator('[data-agent-window]:visible').count()==1
   send=panel('sage').get_by_role('button',name='Send to Sprout',exact=True).bounding_box();assert send['width']>=43 and send['height']>=43
   assert page.locator('[data-agent-rail]:visible').count()==0
   record(f'CSS viewport {w}x{h}: composer fits, one chat, 44px send',v)
   page.screenshot(path=str(root/f'mobile-layout-{w}x{h}.png'))
  page.set_viewport_size({'width':round(390/scale),'height':round(844/scale)});page.wait_for_timeout(250)
  click('Chat options',panel('sage'));assert panel('sage').get_by_label('Approval mode',exact=True).is_visible();click('Chat options',panel('sage'));assert not panel('sage').get_by_label('Approval mode',exact=True).is_visible();record('Chat options disclosure retains approval control')
  nav=page.locator('[data-chat-navigation]');click('Open navigation',nav);assert nav.get_attribute('data-expanded')=='true';click('Close navigation drawer',nav);assert nav.get_attribute('data-expanded')=='false';record('Navigation opens and closes with explicit buttons')
  current('webster');source=panel('webster').locator('details').filter(has=page.locator('summary',has_text='Share text with a teammate')).first
  source.locator('summary').click();click('Review with Sprout',source);assert panel('sage').is_visible();assert field.input_value().startswith('Mobile unsent draft check\n\nText shared from my conversation with Webster:');field.fill(original);record('Sharing appends to draft, selects recipient, never sends')
  add('Ava');assert panel('ava').locator('textarea').count()==0;click('Close Ava panel',panel('ava'));record('Ava Standby has no composer')
  page.locator('[data-add-teammate]>summary').click();assert page.get_by_role('button',name='Add Desi',exact=True).is_disabled();page.locator('[data-add-teammate]>summary').click();record('Desi remains unavailable')
  current('sage');nav.get_by_role('button',name='Open navigation',exact=True).focus();page.keyboard.press('Enter');page.keyboard.press('Tab');page.keyboard.press('Escape');assert nav.get_attribute('data-expanded')=='false';record('Keyboard navigation Escape')
  assert not errors,errors;record('No uncaught page errors')
 finally:
  if original is not None:
   try: current('sage');field.fill(original)
   except Exception: pass
  page.set_viewport_size(old);page.unroute('**/api/**',guard)
