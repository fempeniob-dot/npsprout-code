"""Read-only acceptance on the existing signed-in preview; no tasks submitted."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).parent
results=[]
def record(name,detail=True):
 results.append({'check':name,'result':detail});print('PASS',name,detail,flush=True)
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222')
 page=next(pg for c in b.contexts for pg in c.pages if pg.url=='http://localhost:3000/workspace')
 page.set_default_timeout(15000)
 old=page.viewport_size or {'width':1440,'height':900};errors=[];blocked=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def guard(route):
  if route.request.method not in ['GET','HEAD','OPTIONS']:
   blocked.append(route.request.url.split('?')[0]);route.abort()
  else:route.continue_()
 page.route('**/api/**',guard)
 def panel(id):return page.locator(f'[data-agent-window="{id}"]')
 def click(name,scope=None):(scope or page).get_by_role('button',name=name,exact=True).click()
 def add(name):
  existing=page.get_by_role('button',name='Select '+name,exact=True)
  menu=page.locator('[data-add-teammate]')
  if existing.count():
   if menu.get_attribute('open') is not None:menu.locator('summary').click()
   existing.click();return
  if menu.get_attribute('open') is None:menu.locator('summary').click()
  click('Add '+name,menu)
 draft=None
 try:
  if not page.locator('[data-agent-workspace]:visible').count():
   page.get_by_role('button',name='Chat with Sprout',exact=True).first.click()
  else:add('Sprout')
  panel('sage').wait_for(state='visible')
  field=panel('sage').get_by_role('textbox',name='Message Sprout',exact=True);draft=field.input_value();field.fill('Acceptance unsent draft')
  box=page.locator('[data-team-chat-panel]').count()
  assert page.locator('[data-agent-window]:visible').count()==1
  record('Agent click opens focused panel')
  add('Webster');assert panel('webster').is_visible();assert page.locator('[data-agent-window]:visible').count()==1
  click('Select Sprout');assert field.input_value()=='Acceptance unsent draft'
  click('Split view');assert page.locator('[data-agent-window]:visible').count()==2
  click('Select Webster');assert page.locator('[data-agent-window]:visible').count()==1
  record('Focus, explicit split, and preserved unsent draft')
  nav=page.locator('[data-chat-navigation]');click('Open navigation',nav)
  drawer=page.locator('#chat-navigation-drawer');page.wait_for_timeout(250)
  start=drawer.evaluate('(e)=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,transform:getComputedStyle(e).transform})')
  click('Close navigation drawer',nav);page.mouse.move(700,500);page.wait_for_timeout(300)
  end=drawer.evaluate('(e)=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,inert:e.inert})')
  assert start['x']==0 and start['y']==end['y'] and end['x']<0 and end['inert'],(start,end)
  record('Menu slides horizontally and closed drawer is inert',{'open':start,'closed':end})
  click('Browsers',panel('webster'));assert panel('webster').get_by_label('Webster browser session').is_visible()
  assert panel('webster').get_by_text('Only actual session screenshots appear here.',exact=False).is_visible()
  record('Real browser empty state; no fabricated activity')
  click('Show website preview',panel('webster'))
  iframe=panel('webster').frame_locator('iframe[title="Your saved website draft"]')
  iframe.locator('body').wait_for()
  preview=iframe.locator('body').inner_text()
  assert len(preview)>0
  record('Existing saved-draft renderer embedded beside browser',{'emptyDraft': 'No premium draft yet' in preview, 'textLength':len(preview)})
  click('History',panel('webster'))
  panel('webster').get_by_text('Loading history…',exact=False).wait_for(state='hidden')
  assert panel('webster').get_by_role('button',name='Refresh',exact=True).is_visible()
  record('Agent history surface loads')
  click('Chat',panel('webster'));add('Ava');assert panel('ava').locator('textarea').count()==0;assert panel('ava').locator('nav').count()==0
  record('Ava remains standby without chat or browser controls')
  page.locator('[data-add-teammate]>summary').click();assert page.get_by_role('button',name='Add Desi',exact=True).is_disabled();page.locator('[data-add-teammate]>summary').click()
  record('Desi availability gate preserved')
  click('Select Sprout');page.screenshot(path=str(root/'workspace-desktop.png'))
  scale=page.evaluate('innerWidth')/old['width']
  for w,h in [(390,844),(320,740),(740,390)]:
   page.set_viewport_size({'width':round(w/scale),'height':round(h/scale)});page.wait_for_timeout(250)
   assert page.locator('[data-agent-window]:visible').count()==1
   r=field.bounding_box();v=page.evaluate('({w:innerWidth,h:visualViewport.height})')
   assert r and r['x']>=0 and r['x']+r['width']<=v['w']+1 and r['y']>=0 and r['y']+r['height']<=v['h']+1,(r,v)
   record(f'Narrow layout composer fits {w}x{h}',v)
   page.screenshot(path=str(root/f'workspace-{w}x{h}.png'))
  record('No uncaught page errors',errors);assert not errors
 except Exception as e:
  results.append({'failure':str(e)});page.screenshot(path=str(root/'workspace-failure.png'));raise
 finally:
  if draft is not None:
   try:field.fill(draft)
   except Exception:pass
  page.set_viewport_size(old);page.unroute('**/api/**',guard)
  (root/'workspace-acceptance-results.json').write_text(json.dumps({'checks':results,'blockedWrites':blocked,'scope':'Real signed-in UI, read-only. No model/browser task executions. Resized layout, not physical-phone testing.'},indent=2))
