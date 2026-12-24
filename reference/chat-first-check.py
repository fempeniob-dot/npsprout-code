import json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('/home/ubuntu/marketing_app/reference/chat-first-results.json')
results=[]
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222')
 page=next(pg for ctx in b.contexts for pg in ctx.pages if 'localhost:3000/workspace' in pg.url)
 def record(name, data=True):
  results.append({'check':name,'result':data}); out.write_text(json.dumps(results,indent=2)); print(name, data, flush=True)
 def box(sel): return page.locator(sel).bounding_box()
 def visible_ids(): return page.locator('[data-agent-window]:visible').evaluate_all('(els)=>els.map(e=>e.dataset.agentWindow)')
 def drag(sel,x,y,cancel=False):
  r=box(sel); page.mouse.move(r['x']+r['width']/2,r['y']+min(r['height'],58)/2); page.mouse.down(); page.mouse.move(x,y,steps=14)
  if cancel: page.keyboard.press('Escape')
  page.mouse.up(); page.wait_for_timeout(600)
 # No test requests may start/send/change live work.
 def guard(route):
  if route.request.method not in ['GET','HEAD','OPTIONS']: route.abort()
  else: route.continue_()
 page.route('**/api/**',guard)
 try:
  page.locator('[data-agent-bubble="sage"]').click(); page.wait_for_timeout(650)
  assert page.locator('[data-chat-navigation]').count()==1
  # Clean visible layout through hide-only UI, never destroy chats or jobs.
  for id in visible_ids():
   if id!='sage': page.locator(f'[data-agent-window="{id}"] button[aria-label^="Close "]').click()
  canvas=box('[data-agent-chat-panel]'); record('main-area chat occupies available canvas',canvas)
  before=box('[data-agent-rail]')
  drag('[data-agent-bubble="webster"]',canvas['x']+canvas['width']*.65,canvas['y']+canvas['height']*.4)
  assert set(visible_ids())=={'sage','webster'},visible_ids()
  after=box('[data-agent-rail]');assert abs(before['x']-after['x'])<1 and abs(before['y']-after['y'])<1
  panels=[box('[data-agent-window="'+id+'"]') for id in ['sage','webster']]
  assert abs(panels[0]['y']-panels[1]['y'])<2
  record('individual drag opens two side-by-side panels; team dock stays fixed',panels)
  field=page.get_by_role('textbox',name='Message Webster',exact=True);original=field.input_value();field.fill('Unsent interaction check')
  dock=box('[data-agent-bubble="webster"]')
  drag('[aria-label="Drag Webster back to the team"]',dock['x']+20,dock['y']+20)
  assert 'webster' not in visible_ids()
  page.locator('[data-agent-bubble="webster"]').click();page.wait_for_timeout(400)
  assert field.input_value()=='Unsent interaction check'
  field.fill(original);record('drag back hides only Webster; reopening preserves exact draft')
  before_ids=visible_ids()
  drag('[data-agent-bubble="revi"]',canvas['x']+300,canvas['y']+200,True)
  assert visible_ids()==before_ids;record('Escape cancels without adding teammate')
  drag('[data-agent-bubble="revi"]',page.viewport_size['width']/2 if page.viewport_size else 600,10)
  assert visible_ids()==before_ids;record('invalid drop leaves arrangement unchanged')
  nav=page.locator('[data-chat-navigation]')
  page.mouse.move(20,230);page.wait_for_timeout(350)
  assert nav.get_attribute('data-expanded')=='true'
  hoverbox=box('[data-agent-chat-panel]');assert abs(hoverbox['x']-canvas['x'])<1
  page.mouse.move(canvas['x']+450,canvas['y']+300);page.wait_for_timeout(350)
  assert nav.get_attribute('data-expanded')=='false'
  record('hover navigation opens/closes without shifting chats')
  page.get_by_role('button',name='Open navigation',exact=True).click()
  page.get_by_role('button',name='Keep menu open',exact=True).click();page.mouse.move(650,400);page.wait_for_timeout(300)
  assert nav.get_attribute('data-expanded')=='true'
  assert box('[data-agent-chat-panel]')['x']>canvas['x']
  page.get_by_role('button',name='Unpin menu',exact=True).click();page.get_by_role('button',name='Close navigation drawer').click()
  record('click and pin alternatives keep navigation accessible')
  page.locator('[data-agent-workspace] summary').filter(has_text='Add teammate').click()
  page.locator('[data-agent-workspace] details button').filter(has_text='Ava').click();page.wait_for_timeout(350)
  assert page.locator('[data-agent-window="ava"] textarea').count()==0
  page.get_by_role('button',name='Close Ava panel',exact=True).click();record('Add teammate supports Ava Standby only, no composer')
  # Use an existing saved message; no new conversation/task writes.
  source=page.locator('[data-agent-window="webster"] details').filter(has_text='Share text with a teammate').first
  if source.count():
   target=page.get_by_role('textbox',name='Message Sprout',exact=True);old=target.input_value();target.fill('Existing draft')
   source.locator('summary').click();source.get_by_role('button',name='Review with Sprout',exact=True).click();page.wait_for_timeout(300)
   assert target.input_value().startswith('Existing draft\n\nText shared from my conversation with Webster:')
   target.fill(old);record('explicit sharing appends selected text to existing draft without sending')
  else: record('explicit sharing browser check','not exercised: no saved source message')
  page.screenshot(path='/home/ubuntu/marketing_app/reference/chat-first-desktop.png')
 finally:
  page.unroute('**/api/**',guard)
