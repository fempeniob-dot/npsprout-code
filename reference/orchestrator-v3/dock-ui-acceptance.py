"""Signed-in, read-only UI acceptance. No member writes or model task submissions."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).parent
results=[]
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222')
 page=next(pg for c in b.contexts for pg in c.pages if pg.url=='http://localhost:3000/workspace')
 page.set_default_timeout(12000)
 old=page.viewport_size
 blocked=[];errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def guard(r):
  if r.request.method in ['GET','HEAD','OPTIONS']:r.continue_()
  else:blocked.append(r.request.url.split('?')[0]);r.abort()
 page.route('**/api/**',guard)
 def record(name,value=True):
  results.append({'check':name,'evidence':value});print('PASS',name,value,flush=True)
 def ids():return page.locator('[data-agent-window]:visible').evaluate_all('(es)=>es.map(e=>e.dataset.agentWindow)')
 def panel(id):return page.locator('[data-agent-window="'+id+'"]')
 def box(sel):return page.locator(sel).bounding_box()
 def click(name,scope=None):(scope or page).get_by_role('button',name=name,exact=True).click()
 def drag(sel,x,y):
  page.locator(sel).scroll_into_view_if_needed();r=box(sel)
  page.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2);page.mouse.down();page.mouse.move(x,y,steps=16);page.mouse.up();page.wait_for_timeout(500)
 def resize(w,h):
  page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(400)
  actual=page.evaluate('({w:innerWidth,h:innerHeight})')
  assert actual['w']==w,(actual,w)
 saved_draft=None
 try:
  page.bring_to_front();page.keyboard.press('Control+0');resize(1440,900)
  page.reload();page.locator('[data-agent-bubble="sage"]').wait_for()
  if not page.locator('[data-agent-chat-panel]:visible').count():
   page.locator('[data-agent-bubble="sage"]').click();page.wait_for_timeout(400)
   if not page.locator('[data-agent-chat-panel]:visible').count():page.locator('[data-agent-bubble="sage"]').click()
  page.locator('[data-agent-workspace]').wait_for();page.wait_for_timeout(350)
  if 'sage' not in ids():page.locator('[data-agent-bubble="sage"]').click()
  for id in ids():
   if id!='sage':click('Close '+{'webster':'Webster','maildred':'Maildred','revi':'Revi','ava':'Ava','desi':'Desi'}[id]+' panel')
  r=box('[data-agent-chat-panel]')
  assert r['x']<=9 and r['y']<=9 and r['x']+r['width']>=1430 and r['y']+r['height']>=890,r
  record('Workspace fills marked near-viewport bounds',r)
  assert not page.get_by_role('button',name='Stack agent bubbles',exact=True).count()
  dock=page.locator('[data-agent-rail] [data-mascot-drop="dock"]')
  glass=dock.evaluate('(e)=>({background:getComputedStyle(e).backgroundColor,blur:getComputedStyle(e).backdropFilter,scroll:e.scrollHeight>e.clientHeight})')
  assert glass['scroll'] and 'blur' in glass['blur'];record('Frosted scrollable dock without double-arrow',glass)
  d=dock.bounding_box();page.mouse.move(d['x']+d['width']/2,d['y']+100);page.mouse.wheel(0,280);page.wait_for_timeout(300)
  assert dock.evaluate('(e)=>e.scrollTop')>0;record('Wheel scroll reveals lower mascots',dock.evaluate('(e)=>e.scrollTop'))
  dock.evaluate('(e)=>e.scrollTop=0')
  drag('[data-agent-bubble="webster"]',700,360);assert set(ids())=={'sage','webster'},ids();record('Real drag opens two independent panels',ids())
  drag('[data-agent-bubble="maildred"]',950,360);assert set(ids())=={'sage','webster','maildred'},ids()
  rects=[panel(id).bounding_box() for id in ids()];assert max(r['y'] for r in rects)-min(r['y'] for r in rects)<2;record('Real drag opens three side-by-side panels',rects)
  field=panel('webster').get_by_role('textbox',name='Message Webster',exact=True);saved_draft=field.input_value();field.fill('Unsent layout acceptance')
  click('Maximize Webster');assert ids()==['webster'];assert dock.is_visible();record('Maximize leaves mascot dock available')
  click('Restore Webster');r=dock.bounding_box();drag('[aria-label="Drag Webster back to the team"]',r['x']+25,r['y']+50)
  assert 'webster' not in ids();page.locator('[data-agent-bubble="webster"]').click();assert field.input_value()=='Unsent layout acceptance';field.fill(saved_draft);saved_draft=None
  record('Drag back hides only one panel and preserves draft')
  for _ in range(2):
   page.locator('[data-agent-bubble="sage"]').dblclick();page.wait_for_timeout(400);assert page.locator('[data-agent-rail]').get_attribute('data-collapsed')=='true'
   page.locator('[data-agent-bubble="sage"]').click();page.wait_for_timeout(400);assert page.locator('[data-agent-rail]').get_attribute('data-collapsed')=='false'
  record('Double-click huddle and single-click expand twice')
  nav=page.locator('[data-chat-navigation]');drawer=page.locator('#chat-navigation-drawer')
  for _ in range(2):
   page.mouse.move(2,300);page.wait_for_timeout(400);assert nav.get_attribute('data-expanded')=='true';assert abs(drawer.bounding_box()['x'])<1
   page.mouse.move(700,500);page.wait_for_timeout(500);assert nav.get_attribute('data-expanded')=='false';assert drawer.evaluate('(e)=>e.inert && e.getBoundingClientRect().right<0')
  record('Edge hover opens; right-to-left slide hides drawer twice')
  click('Browser',panel('webster'));assert panel('webster').get_by_label('Webster browser session').is_visible();click('Chat',panel('webster'));record('Per-agent browser view opens and returns to mounted chat')
  page.screenshot(path=str(root/'dock-desktop-after.png'))
  for w,h in [(390,844),(320,740),(740,390)]:
   resize(w,h);assert len(ids())==1,ids()
   field=page.locator('[data-agent-window]:visible textarea');r=field.bounding_box();chat=box('[data-agent-chat-panel]')
   assert r and r['width']>=60 and r['x']>=chat['x'] and r['x']+r['width']<=chat['x']+chat['width'] and r['y']+r['height']<=h,(r,chat)
   record(f'Resized layout composer remains usable at {w}x{h}',r);page.screenshot(path=str(root/f'dock-{w}x{h}-after.png'))
  resize(1440,900);click('Hide workspace');page.wait_for_timeout(300)
  page.goto('http://localhost:3000/referrals');page.get_by_role('button',name='Search or jump to a tool',exact=True).wait_for()
  header=box('[data-member-header]');search=box('[data-header-search]');assert abs(search['x']+search['width']/2-header['x']-header['width']/2)<2
  assert 'Activate Reviews' not in page.locator('[data-member-header]').inner_text();record('Referral header search centered; next-step chip removed',{'header':header,'search':search})
  page.screenshot(path=str(root/'referrals-header-after.png'))
  page.locator('[data-agent-bubble="sage"]').click();page.wait_for_timeout(350)
  if not page.locator('[data-agent-chat-panel]:visible').count():page.locator('[data-agent-bubble="sage"]').click()
  assert page.locator('[data-agent-chat-panel]').is_visible();assert dock.is_visible();record('Workspace and dock reopen on referrals')
  assert not errors,errors;record('No uncaught page errors')
 except Exception as e:
  results.append({'failure':str(e)});page.screenshot(path=str(root/'dock-ui-failure.png'));raise
 finally:
  if saved_draft is not None:
   try:panel('webster').get_by_role('textbox',name='Message Webster',exact=True).fill(saved_draft)
   except Exception:pass
  page.unroute('**/api/**',guard)
  (root/'dock-ui-results.json').write_text(json.dumps({'checks':results,'blockedWrites':blocked,'errors':errors,'scope':'Signed-in UI; API writes blocked. Resized desktop browser, not physical phone or keyboard verification.'},indent=2))
