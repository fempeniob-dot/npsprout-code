import json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(__file__).parent; results=[]
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222')
 page=next(pg for c in b.contexts for pg in c.pages if pg.url=='http://localhost:3000/workspace')
 page.set_default_timeout(15000)
 page.emulate_media(reduced_motion='reduce')
 page.locator('[data-agent-bubble="sage"]').wait_for(timeout=45000)
 def guard(r):
  if r.request.method in ['GET','HEAD','OPTIONS']:r.continue_()
  else:r.abort()
 page.route('**/api/**',guard)
 rail=page.locator('[data-agent-rail]');dock=page.locator('[data-agent-rail] [data-mascot-drop="dock"]')
 def bubble(id):return page.locator('[data-agent-bubble="'+id+'"]')
 def visible():return page.locator('[data-agent-window]:visible').evaluate_all('(es)=>es.map(e=>e.dataset.agentWindow).sort()')
 def expand():
  if rail.get_attribute('data-collapsed')=='true':bubble('sage').press('Enter');page.wait_for_timeout(750)
 def record(name):results.append(name);print('PASS',name,flush=True)
 try:
  expand()
  for name in ['Webster','Maildred','Revi']:
   close=page.get_by_role('button',name='Close '+name+' panel',exact=True)
   if close.is_visible():close.click()
  for id in ['webster','maildred','revi','webster','ava','desi']:
   expand();before=visible();bubble(id).dblclick(delay=100);page.wait_for_timeout(800)
   assert rail.get_attribute('data-collapsed')=='true',id
   assert visible()==before,(id,before,visible())
  record('Six mouse double-click trials huddle without opening any panel (including Ava and Desi)')
  expand();before=visible();bubble('webster').click()
  assert page.locator('[data-mascot-pending="webster"]').count()==1
  assert visible()==before
  page.wait_for_timeout(800);assert 'webster' in visible();assert not page.locator('[data-mascot-pending]').count()
  record('Single click shows pending indicator, then opens Webster exactly once')
  before=visible();page.get_by_role('button',name='Drag Webster back to the team',exact=True).dblclick();page.wait_for_timeout(700)
  assert rail.get_attribute('data-collapsed')=='true' and visible()==before
  record('Panel-header double-click huddles without changing open panels')
  expand();cdp=page.context.new_cdp_session(page)
  page.evaluate("() => {window.tapTimes=[]; document.addEventListener('click', e => {if(e.pointerType==='touch') window.tapTimes.push({at:e.timeStamp,id:e.target.closest('[data-agent-bubble]')?.dataset.agentBubble})},true)}")
  cdp.send('Emulation.setTouchEmulationEnabled',{'enabled':True,'maxTouchPoints':1})
  for _ in range(2):
   expand();before=visible();r=bubble('maildred').bounding_box();point={'x':r['x']+r['width']/2,'y':r['y']+r['height']/2}
   for n in range(2):
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[point]});cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(100)
   page.wait_for_timeout(800);print('TOUCH',page.evaluate('window.tapTimes'),flush=True);assert rail.get_attribute('data-collapsed')=='true';assert visible()==before
  cdp.send('Emulation.setTouchEmulationEnabled',{'enabled':False})
  record('Two browser-emulated touch double-taps huddle with no extra panel')
  expand();r=dock.bounding_box()
  assert dock.evaluate('(e)=>getComputedStyle(e).overflowY')=='visible'
  for id in ['sage','webster','maildred','revi','desi','ava']:
   a=bubble(id).bounding_box();assert a['y']>=r['y'] and a['y']+a['height']<=r['y']+r['height']
  record('All six agents fit inside expanded frosted dock without scrolling')
  page.screenshot(path=str(out/'huddle-click-after.png'))
  old=page.viewport_size;page.set_viewport_size({'width':1100,'height':300});page.wait_for_timeout(800)
  assert dock.evaluate('(e)=>getComputedStyle(e).overflowY')=='auto';assert dock.evaluate('(e)=>e.scrollHeight>e.clientHeight')
  record('Scrolling enabled only when shortened viewport cannot fit the team')
  page.set_viewport_size(old or {'width':1440,'height':900})
 finally:
  page.context.new_cdp_session(page).send('Emulation.setTouchEmulationEnabled',{'enabled':False})
  page.unroute('**/api/**',guard)
  (out/'huddle-click-results.json').write_text(json.dumps(results,indent=2))
