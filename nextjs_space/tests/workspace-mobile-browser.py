"""Focused mobile/agent-switch checks. Uses real work areas/capture; fixture storage/model."""
import importlib.util,re
from pathlib import Path
from playwright.sync_api import sync_playwright
spec=importlib.util.spec_from_file_location('fixture',Path(__file__).with_name('workspace-control-browser.py'));qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)
qa.state['mode']='wait'
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':390,'height':844})
 qa.USER=context.request.get('http://localhost:3000/api/auth/session').json()['user']['id'];context.route('**/api/**',qa.handler)
 page=context.new_page()
 def picker_visible():
  box=page.locator('[data-mobile-agent-picker]').bounding_box();assert box and box['y']>=0 and box['y']+box['height']<844
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded')
  picker=page.locator('[data-mobile-agent-picker]')
  for name in ['Webster','Maildred','Sage','Revi']:
   qa.choose(page,name);picker.get_by_role('button',name='Chat',exact=True).click()
   page.get_by_role('button',name='Run in my app',exact=True).locator('visible=true').first.click(timeout=45000)
   picker.get_by_role('button',name='Live Feed',exact=True).click()
   qa.feed(page,name).get_by_alt_text(name+"'s current redacted browser viewport").wait_for(timeout=30000)
   picker_visible();print('PASS mobile: '+name+' work area / real redacted preview / picker within viewport',flush=True)
  assert page.locator('iframe[data-agent-execution-frame]').count()==4
  for name in ['Webster','Maildred','Webster']:
   qa.choose(page,name);qa.feed(page,name).get_by_alt_text(name+"'s current redacted browser viewport").wait_for(timeout=20000);picker_visible()
  page.screenshot(path=str(qa.ROOT/'tests/workspace-mobile-verified.png'))
  picker.get_by_role('button',name='Chat',exact=True).click();qa.choose(page,'Maildred')
  composer=page.get_by_placeholder('Message Maildred…');composer.fill('My next draft');qa.choose(page,'Webster');qa.choose(page,'Maildred');assert composer.input_value()=='My next draft'
  page.evaluate("window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:'maildred'}}))")
  widget=page.locator('[data-concierge-widget]').filter(has=page.get_by_placeholder('Message Maildred…')).last
  widget.get_by_alt_text("Maildred's current redacted browser viewport").wait_for(timeout=20000)
  widget.get_by_role('tab',name=re.compile('^Webster')).click();widget.get_by_alt_text("Webster's current redacted browser viewport").wait_for(timeout=20000)
  page.screenshot(path=str(qa.ROOT/'tests/widget-mobile-verified.png'))
  widget.get_by_role('button',name='Close',exact=True).click()
  picker.get_by_role('button',name='Live Feed',exact=True).click()
  for index,name in enumerate(['Webster','Maildred','Sage','Revi']):
   qa.choose(page,name);f=qa.feed(page,name);f.get_by_role('button',name='Stop task',exact=True).click();f.get_by_role('button',name='Stop this task',exact=True).click()
   page.wait_for_function('(n)=>document.querySelectorAll("iframe[data-agent-execution-frame]").length===n',arg=3-index,timeout=15000)
  assert not qa.state['saved'] and not qa.state['unexpectedWrites']
  print('PASS: four concurrent agents, repeated matching preview switches, retained chat draft, widget preview switching, independent Stop, zero business writes.',flush=True)
 except Exception:
  page.screenshot(path=str(qa.ROOT/'tests/workspace-mobile-failure.png'));print({'url':page.url,'controls':page.get_by_test_id('interface-control').all_text_contents(),'writes':qa.state['unexpectedWrites']},flush=True);raise
 finally:context.close()
