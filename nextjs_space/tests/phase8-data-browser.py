"""Real chat + actual memory-backed planner/engine/conversation routes; no provider or member writes."""
import json
from pathlib import Path
from urllib.parse import urlparse
import requests
from playwright.sync_api import sync_playwright, expect
OUT=Path(__file__).resolve().parents[2]/'reference/orchestrator-v3'; BASE='http://127.0.0.1:3044'
checks=[];errors=[];unexpected=[];browser_calls=[];passed=False

def call(path,body=None):
 r=requests.request('POST' if body is not None else 'GET',BASE+path,json=body,timeout=60);r.raise_for_status();return r.json()
def reply(route,data,status=200):route.fulfill(status=status,content_type='application/json',body=json.dumps(data))
def proxy(route,path,body=None):
 r=requests.request(route.request.method,BASE+path,json=body,timeout=60);route.fulfill(status=r.status_code,content_type='application/json',body=r.text)
def record(name):checks.append(name);print('PASS '+name,flush=True)
def handler(route):
 req=route.request;u=urlparse(req.url);p=u.path
 body=req.post_data_json if req.method not in ['GET','HEAD'] and req.headers.get('content-type','').startswith('application/json') else {}
 if p=='/api/ai-team/conversation':return proxy(route,'/conversation?'+u.query)
 if p=='/api/ai-team/step':return proxy(route,'/step',body)
 if p=='/api/agent/live-feed' and req.method=='GET':return reply(route,{'sessions':[]})
 if p.startswith('/api/agent/') or '/llm' in p:
  browser_calls.append(p);return reply(route,{'error':'No browser/model requests expected'},403)
 if req.method not in ['GET','HEAD','OPTIONS']:
  if p in ['/api/events','/api/errors','/api/streak']:return reply(route,{'ok':True})
  unexpected.append(p);return reply(route,{'error':'Member writes blocked'},403)
 return route.continue_()
def bounds(panel):return panel.evaluate('e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)}')
def usable(panel):return panel.evaluate('''e=>{const p=e.getBoundingClientRect(),c=e.querySelector('[data-agent-composer]').getBoundingClientRect(),m=e.querySelector('[data-agent-messages]').getBoundingClientRect();return c.bottom<=p.bottom+1&&c.top>=p.top&&m.height>=60&&e.scrollWidth<=e.clientWidth+1}''')
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222');ctx=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000},reduced_motion='reduce')
 auth=ctx.request.get('http://localhost:3000/api/auth/session').json();assert auth.get('user',{}).get('id'),'Existing signed-in session required; no signup fallback'
 call('/owner',{'userId':auth['user']['id']});ctx.route('**/api/**',handler)
 ctx.route('https://example.com/**',lambda route:route.fulfill(content_type='text/html',body='<h1>Synthetic returned record website</h1>'))
 page=ctx.new_page();page.set_default_timeout(30000);page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded');page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
  for agent in ['sage','maildred']:page.evaluate("id=>window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:id}}))",agent)
  panel=page.locator('[data-agent-window="maildred"]');composer=panel.get_by_placeholder('Message Maildred…');composer.fill('Keep my unsent draft')
  other=page.get_by_placeholder('Message Sprout…');other.fill('Keep Sprout separate')
  work=panel.locator('[data-chat-work]');expect(work).to_have_attribute('data-open','false')
  receipt=panel.locator('[data-data-operation="np_discover_referrals"]').last;expect(receipt).to_have_count(1);assert not receipt.evaluate('e=>e.open')
  assert panel.locator('[data-feed-preview], [data-website-preview], iframe').count()==0 and usable(panel)
  record('Saved data-only result starts compact inside chat without a browser, screenshot or website preview')
  before=call('/stats');start=bounds(panel);url=page.url
  receipt.locator('summary').click();expect(receipt).to_contain_text('2 records returned');expect(receipt).to_contain_text('Harbor Practice');expect(receipt).to_contain_text('not inspected')
  with page.expect_popup() as opened:receipt.locator('a[href="https://example.com/harbor"]').click()
  popup=opened.value;popup.wait_for_load_state('domcontentloaded');assert popup.url=='https://example.com/harbor';popup.close()
  for _ in range(3):
   work.get_by_role('button',name='Show work',exact=True).click();expect(work).to_contain_text('data operations, not browser steps');work.get_by_role('button',name='Hide work',exact=True).click()
  assert call('/stats')==before and bounds(panel)==start and page.url==url
  assert composer.input_value()=='Keep my unsent draft' and other.input_value()=='Keep Sprout separate'
  record('Repeated Show/Hide and result links preserve panel geometry and drafts with no repeated data calls or browser allocation')
  conversation_id=call('/conversation?agent=maildred')['conversationId']
  composer.fill('Prepare enrichment');panel.get_by_role('button',name='Send to Maildred',exact=True).click()
  staged=panel.locator('[data-data-operation="np_enrich_referrals"]').last;expect(staged).to_have_attribute('data-data-status','needs_approval',timeout=60000)
  staged.locator('summary').click();expect(staged).to_contain_text('not evidence');expect(panel.get_by_role('button',name='Approve & Execute',exact=True)).to_have_count(1)
  assert call('/stats')['launches']==0 and other.input_value()=='Keep Sprout separate'
  record('Actual composer/engine turn shows enrichment as prepared for approval, never completed or automatically approved')
  assert call('/conversation?agent=maildred')['conversationId']==conversation_id
  before_reload=call('/stats')
  for attempt in range(3):
   # Remove only this isolated browser context's chat cache: receipts must come from the server history.
   page.evaluate("() => Object.keys(localStorage).filter(k=>k.startsWith('np-ai-team-v1:')).forEach(k=>localStorage.removeItem(k))")
   page.reload(wait_until='domcontentloaded');page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
   page.evaluate("window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:'maildred'}}))")
   receipt=page.locator('[data-agent-window="maildred"] [data-data-operation="np_discover_referrals"]').last
   receipt.locator('summary').click();expect(receipt).to_contain_text('Harbor Practice');expect(receipt.locator('a[href="https://example.com/harbor"]')).to_have_count(1)
   expect(panel.locator('[data-data-operation="np_enrich_referrals"]').last).to_have_attribute('data-data-status','needs_approval')
   assert call('/stats')==before_reload
  record('Three cache-free reloads restore both discovery records/links and pending enrichment without repeating operations')
  page.set_viewport_size({'width':390,'height':844});page.get_by_label('Current teammate',exact=True).select_option('maildred')
  expect(panel).to_be_visible()
  page.wait_for_function('''()=>{const e=document.querySelector('[data-agent-window="maildred"]');if(!e)return false;const p=e.getBoundingClientRect(),c=e.querySelector('[data-agent-composer]').getBoundingClientRect(),m=e.querySelector('[data-agent-messages]').getBoundingClientRect();return c.bottom<=p.bottom+1&&c.top>=p.top&&m.height>=60&&e.scrollWidth<=e.clientWidth+1}''')
  assert usable(panel)
  assert not errors,errors;assert not unexpected,unexpected;assert not browser_calls,browser_calls
  record('Phone-sized chat keeps its composer usable; no page errors, unexpected writes or browser/model requests')
  passed=True
 finally:
  (OUT/'phase8-browser-results.json').write_text(json.dumps({'passed':passed,'checks':checks,'pageErrors':errors,'unexpectedWrites':unexpected,'browserOrModelRequests':browser_calls,'scope':'Real app chat with memory-only actual planner/engine/conversation routes; synthetic tool outputs, no provider calls; phone viewport not physical device'},indent=2));ctx.close()
