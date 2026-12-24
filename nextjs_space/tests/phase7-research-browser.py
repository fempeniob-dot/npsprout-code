"""Phase 7: real chat/viewer against actual route handlers and Chromium evidence in memory.
All API mutations intercepted; no provider requests or member-data writes.
"""
import json, time
from pathlib import Path
from urllib.parse import urlparse
import requests
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT.parent/'reference/orchestrator-v3'; BASE='http://127.0.0.1:3043'
checks=[]; errors=[]; unexpected=[]; model_calls=[]; passed=False

def call(path,body=None):
 r=requests.request('POST' if body is not None else 'GET',BASE+path,json=body,timeout=60);r.raise_for_status();return r.json()
def record(name):checks.append(name);print('PASS '+name,flush=True)
def reply(route,data,status=200):route.fulfill(status=status,content_type='application/json',body=json.dumps(data))
def proxy(route,path,body=None):
 r=requests.request(route.request.method,BASE+path,json=body,timeout=60);route.fulfill(status=r.status_code,content_type='application/json',body=r.text)
def handler(route):
 req=route.request;u=urlparse(req.url);path=u.path;body=req.post_data_json if req.method not in ['GET','HEAD'] and req.headers.get('content-type','').startswith('application/json') else {}
 if path=='/api/ai-team/conversation':return proxy(route,'/conversation?'+u.query)
 if path=='/api/agent/live-feed':return proxy(route,'/feed',body if req.method=='POST' else None)
 if path=='/api/agent/browser-stream':return route.fulfill(status=200,content_type='text/event-stream',body='data: {"ended":true}\n\n')
 if path=='/api/agent/browser':
  if body.get('action')=='frame':return reply(route,call('/frame'))
  if body.get('action')=='stop':return proxy(route,'/control',body)
  unexpected.append(path+':'+str(body.get('action')));return reply(route,{'error':'No unplanned browser actions'},403)
 if '/llm' in path or path=='/api/ai-team/step':model_calls.append(path);return reply(route,{'error':'No real model calls allowed'},403)
 if req.method not in ['GET','HEAD','OPTIONS']:
  if path in ['/api/events','/api/errors','/api/streak']:return reply(route,{'ok':True})
  unexpected.append(path);return reply(route,{'error':'Member writes blocked'},403)
 return route.continue_()
def bounds(panel):return panel.evaluate('e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)}')
def usable(panel):return panel.evaluate('''e=>{const p=e.getBoundingClientRect(),c=e.querySelector('[data-agent-composer]').getBoundingClientRect(),m=e.querySelector('[data-agent-messages]').getBoundingClientRect(),w=e.querySelector('[data-chat-work]').getBoundingClientRect();return c.bottom<=p.bottom+1&&c.top>=p.top&&m.height>=60&&w.height<=p.height*.55&&e.scrollWidth<=e.clientWidth+1}''')
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222');ctx=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000},reduced_motion='reduce')
 auth=ctx.request.get('http://localhost:3000/api/auth/session').json();assert auth.get('user',{}).get('id'),'Existing signed-in session required; no signup fallback'
 call('/owner',{'userId':auth['user']['id']});ctx.route('**/api/**',handler)
 ctx.route('https://research.example.com/**',lambda route:route.fulfill(content_type='text/html',body='<h1>Fixture public research</h1><p>Office hours are Monday to Friday.</p>'))
 page=ctx.new_page();page.set_default_timeout(30000);page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded');page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
  for agent in ['maildred','sage']:page.evaluate("id=>window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:id}}))",agent)
  panel=page.locator('[data-agent-window="sage"]');other=page.get_by_placeholder('Message Maildred…');other.fill('Preserve other chat')
  composer=panel.get_by_placeholder('Message Sprout…');composer.fill('Keep research correction unsent')
  work=panel.locator('[data-chat-work]');expect(work).to_have_attribute('data-open','true',timeout=60000)
  sources=work.locator('[data-research-sources]');expect(sources).to_have_count(1,timeout=60000)
  expect(sources).to_contain_text('Office hours are Monday to Friday.');expect(sources.locator('[data-source-status="incomplete"]')).to_contain_text('Incomplete')
  expect(work.locator('[data-feed-evidence]')).to_have_count(0)
  expect(work.locator('[data-frame-evidence]')).to_have_attribute('data-execution',call('/state')['id'])
  assert work.locator('[data-website-preview]').count()==0 and usable(panel)
  start=bounds(panel);url=page.url
  record('Real research session opens by default in bounded chat with actual source screenshot, excerpt and incomplete barrier label')
  with page.expect_popup() as opened:sources.locator('a[href="https://research.example.com/hours"]').click()
  popup=opened.value;popup.wait_for_load_state('domcontentloaded');assert popup.url=='https://research.example.com/hours';popup.close()
  assert page.url==url and bounds(panel)==start and composer.input_value()=='Keep research correction unsent' and other.input_value()=='Preserve other chat'
  record('Inspected-source link opens separately without replacing parent chat or its unsent drafts')
  for _ in range(2):
   work.get_by_role('button',name='Hide work',exact=True).click();expect(work).to_have_attribute('data-open','false')
   work.get_by_role('button',name='Show work',exact=True).click();expect(sources).to_contain_text('Monday to Friday')
  work.get_by_role('button',name='Larger view',exact=True).click();assert usable(panel) and bounds(panel)==start
  work.get_by_role('button',name='Compact view',exact=True).click();assert not model_calls and not unexpected
  record('Repeated show/hide and expansion preserve exact session, panel geometry and drafts without restarting research')
  call('/finish',{})
  thread=panel.locator('[data-agent-messages]');expect(thread.locator('[data-research-sources]').last.locator('a[href="https://research.example.com/updated"]')).to_have_count(1,timeout=30000)
  expect(thread.locator('[data-task-outcome="unverified"]')).to_have_count(1)
  assert composer.input_value()=='Keep research correction unsent'
  record('New persisted result automatically reaches the same conversation with linked observations and incomplete—not successful—research status')
  call('/revoke',{'locked':True});expect(work.locator('[data-research-sources]')).to_have_count(0,timeout=20000)
  expect(work).to_contain_text('unavailable',timeout=20000)
  call('/revoke',{'locked':False});expect(work.locator('[data-research-sources]')).to_have_count(1,timeout=20000)
  record('Revoked live-source authorization clears the viewer; restoring access returns only the exact authorized session')
  page.set_viewport_size({'width':390,'height':844});page.get_by_label('Current teammate',exact=True).select_option('sage');assert usable(panel)
  page.get_by_label('Current teammate',exact=True).select_option('maildred');assert other.input_value()=='Preserve other chat'
  page.get_by_label('Current teammate',exact=True).select_option('sage');assert composer.input_value()=='Keep research correction unsent'
  record('Phone-sized layout keeps conversation and composer usable and preserves separate teammate drafts')
  page.reload(wait_until='domcontentloaded');page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
  page.evaluate("window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:'sage'}}))")
  expect(page.locator('[data-agent-window="sage"] [data-agent-messages] [data-research-sources]').last.locator('a[href="https://research.example.com/updated"]')).to_have_count(1,timeout=30000)
  record('Reload restores saved source observations from the existing conversation')
  assert not errors,errors;assert not model_calls,model_calls;assert not unexpected,unexpected;passed=True
 finally:
  (OUT/'phase7-browser-results.json').write_text(json.dumps({'passed':passed,'checks':checks,'pageErrors':errors,'unexpectedWrites':unexpected,'realModelCalls':len(model_calls),'scope':'Real app chat/viewer with actual memory-only routes and synthetic Chromium evidence; resized phone viewport, not physical device'},indent=2));ctx.close()
