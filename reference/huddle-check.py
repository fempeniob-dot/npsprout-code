import json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('/home/ubuntu/marketing_app/reference')
results=[]
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222')
 page=next(pg for ctx in b.contexts for pg in ctx.pages if 'localhost:3000/workspace' in pg.url)
 def guard(route):
  if route.request.method not in ['GET','HEAD','OPTIONS']: route.abort()
  else: route.continue_()
 page.route('**/api/**',guard)
 try:
  page.reload(); page.locator('[data-agent-bubble="sage"]').wait_for()
  rail=page.locator('[data-agent-rail]')
  for agent in ['sage','webster','maildred','revi','desi','ava']:
   if rail.get_attribute('data-collapsed')=='true': page.get_by_role('button',name='Expand agent bubbles',exact=True).click()
   page.wait_for_timeout(600)
   page.locator('[data-agent-bubble="'+agent+'"]').dblclick(delay=120)
   page.wait_for_timeout(600)
   assert rail.get_attribute('data-collapsed')=='true', agent
   results.append({'agent':agent,'double_click_huddles':True})
  page.get_by_role('button',name='Expand agent bubbles',exact=True).click(); page.wait_for_timeout(600)
  page.locator('[data-agent-bubble="webster"]').click(); page.wait_for_timeout(400)
  field=page.get_by_role('textbox',name='Message Webster',exact=True)
  original=field.input_value(); field.fill('Unsent huddle acceptance')
  before=page.locator('[data-agent-window]:visible').count()
  page.get_by_role('button',name='Drag Webster back to the team',exact=True).dblclick()
  page.wait_for_timeout(500)
  assert rail.get_attribute('data-collapsed')=='true'
  assert field.input_value()=='Unsent huddle acceptance'
  assert page.locator('[data-agent-window]:visible').count()==before
  field.fill(original)
  assert page.locator('[data-agent-window="ava"] textarea').count()==0
  results.append({'header_huddle_preserves_panels_and_draft':True,'ava_has_no_composer':True})
  page.screenshot(path=str(out/'huddle-desktop.png'))
 finally:
  page.unroute('**/api/**',guard)
  (out/'huddle-results.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
