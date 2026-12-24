"""Phase 4: real chat, controller and viewer; intercepted writes and scripted wait only."""
import json, runpy, time
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT.parent/'reference/orchestrator-v3'
base=runpy.run_path(str(ROOT/'tests/workspace-control-browser.py')); state=base['state']; state['mode']='wait'
agent='webster'; serial=0; checks=[]
def handler(route):
 path=urlparse(route.request.url).path
 if path=='/api/ai-team/conversation':return base['reply'](route,{'conversationId':None,'messages':[]})
 if path=='/api/ai-team/step':return base['reply'](route,{'conversationId':'view-'+agent,'agentId':agent,'messageId':'view-proof-'+str(serial),'kind':'page_task','text':'Inspecting my assigned work area.','task':'Inspect this page and wait. Do not change anything.','path':'/dashboard','autoRun':True,'autoRunUntil':int(time.time()*1000)+600000})
 return base['handler'](route)
def bounds(panel):
 return panel.evaluate('(e)=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)}')
def usable(panel):
 return panel.evaluate('''e=>{const p=e.getBoundingClientRect(), c=e.querySelector('[data-agent-composer]').getBoundingClientRect(), m=e.querySelector('[data-agent-messages]').getBoundingClientRect(), w=e.querySelector('[data-chat-work]').getBoundingClientRect(); return {composer:c.height>0&&c.bottom<=p.bottom+1&&c.top>=p.top,conversation:m.height>=60,work:w.height<=p.height*.55,overflow:e.scrollWidth>e.clientWidth+1}}''')
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 ctx=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000},reduced_motion='reduce')
 auth=ctx.request.get('http://localhost:3000/api/auth/session').json(); assert auth.get('user',{}).get('id')
 base['handler'].__globals__['USER']=auth['user']['id'];ctx.route('**/api/**',handler)
 page=ctx.new_page();page.set_default_timeout(30000)
 try:
  page.goto('http://localhost:3000/dashboard',wait_until='domcontentloaded')
  page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
  for agent,name in [('webster','Webster'),('maildred','Maildred')]:
   serial+=1
   page.evaluate("id=>window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:id}}))",agent)
   panel=page.locator('[data-agent-window="'+agent+'"]'); composer=panel.get_by_placeholder('Message '+name+'…')
   before=bounds(panel);composer.fill('Inspect the dashboard without editing.');composer.press('Enter');composer.fill('Keep '+name+' draft')
   work=panel.locator('[data-chat-work]');expect(work).to_have_attribute('data-open','true')
   expect(work).to_have_attribute('data-work-execution','qa-'+str(serial),timeout=60000)
   expect(work.locator('[data-live-feed]')).to_be_visible(timeout=60000)
   assert bounds(panel)==before,'Task changed outer panel geometry'
   ids=list(state['sessions']);frames=page.locator('iframe[data-agent-execution-frame]').count()
   for _ in range(2):
    work.get_by_role('button',name='Hide work',exact=True).click();expect(work).to_have_attribute('data-open','false')
    assert composer.is_visible() and composer.input_value()=='Keep '+name+' draft'
    work.get_by_role('button',name='Show work',exact=True).click()
    work.get_by_role('button',name='Larger view',exact=True).click()
    metrics=usable(panel);assert metrics['composer'] and metrics['conversation'] and metrics['work'] and not metrics['overflow'],metrics
    assert bounds(panel)==before
    work.get_by_role('button',name='Compact view',exact=True).click()
   assert list(state['sessions'])==ids and page.locator('iframe[data-agent-execution-frame]').count()==frames
   panel.get_by_role('button',name='Close '+name+' panel',exact=True).click()
   assert page.locator('iframe[data-agent-execution-frame]').count()==frames
   page.evaluate("id=>window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:id}}))",agent)
   assert composer.input_value()=='Keep '+name+' draft'
   expect(work).to_have_attribute('data-work-execution','qa-'+str(serial))
   checks.append({'agent':agent,'desktopBounded':True,'collapseExpandRepeated':True,'hideReopenKeptTaskAndDraft':True,'exactSession':True})
   print('PASS desktop '+name+': bounded work/conversation/composer, repeated collapse/expand, hidden panel retains task and draft',flush=True)
  page.set_viewport_size({'width':390,'height':844})
  for agent,name in [('webster','Webster'),('maildred','Maildred')]:
   page.get_by_label('Current teammate',exact=True).select_option(agent)
   panel=page.locator('[data-agent-window="'+agent+'"]');work=panel.locator('[data-chat-work]')
   expect(panel).to_be_visible();work.get_by_role('button',name='Larger view',exact=True).click()
   metrics=usable(panel);assert metrics['composer'] and metrics['conversation'] and metrics['work'] and not metrics['overflow'],metrics
   assert panel.get_by_placeholder('Message '+name+'…').input_value()=='Keep '+name+' draft'
   work.get_by_role('button',name='Compact view',exact=True).click()
   work.get_by_role('button',name='Hide work',exact=True).click()
   page.get_by_label('Current teammate',exact=True).select_option('maildred' if agent=='webster' else 'webster')
   page.get_by_label('Current teammate',exact=True).select_option(agent)
   expect(work).to_have_attribute('data-open','false');work.get_by_role('button',name='Show work',exact=True).click()
   checks.append({'agent':agent,'phoneViewportBounded':True,'switchKeptCollapsedStateAndDraft':True})
  for agent,name in [('webster','Webster'),('maildred','Maildred')]:
   page.get_by_label('Current teammate',exact=True).select_option(agent)
   panel=page.locator('[data-agent-window="'+agent+'"]')
   with page.expect_response(lambda r:urlparse(r.url).path=='/api/ai-team/page-agent/result'):
    panel.locator('[data-agent-messages]').get_by_role('button',name='Stop',exact=True).click()
  expect(page.locator('iframe[data-agent-execution-frame]')).to_have_count(0)
  assert not state['unexpectedWrites'],state['unexpectedWrites'];assert state['modelCalls']==0
  print('PASS phone viewport: conversation/composer remain usable, independent selection/collapse/drafts, Stop; no member writes or model calls',flush=True)
 finally:
  (OUT/'phase4-browser-results.json').write_text(json.dumps({'checks':checks,'unexpectedWrites':state['unexpectedWrites'],'realModelCalls':state['modelCalls']},indent=2));ctx.close()
