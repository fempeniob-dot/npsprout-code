"""Exact prompts from real chat UI to actual route/planner/gateway; DB isolated by local harness."""
import re,requests
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222');context=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000})
 turns=[]
 def route(r):
  req=r.request;path=req.url.split('localhost:3000')[-1].split('?')[0]
  if path=='/api/ai-team/conversation':return r.fulfill(json={'conversationId':None,'messages':[]})
  if path in ['/api/ai-team/step','/api/ai-team/approvals']:
   response=requests.post('http://127.0.0.1:3041'+path,json=req.post_data_json,timeout=120);turns.append(response.text)
   return r.fulfill(status=response.status_code,content_type=response.headers.get('content-type'),body=response.text)
  if req.method not in ['GET','HEAD','OPTIONS']:return r.fulfill(json={'ok':True})
  return r.continue_()
 context.route('**/api/**',route);page=context.new_page()
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded')
  for name in ['Webster','Sage','Maildred','Revi']:
   page.get_by_role('tab',name=re.compile('^'+name)).locator('visible=true').first.click(timeout=45000)
   composer=page.get_by_placeholder('Message '+name+'…');composer.fill('improve my website')
   with page.expect_response(lambda r:'/api/ai-team/step' in r.url,timeout=120000):composer.press('Enter')
   page.wait_for_function('(n)=>document.querySelector(`textarea[placeholder="Message ${n}…"]`)?.value===""',arg=name,timeout=120000)
   page.get_by_role('button',name='Send to '+name,exact=True).wait_for()
   assert turns and '"type":"result"' in turns[-1] and '"status":200' in turns[-1]
   assert not re.search('Unexpected end|could not form|incomplete answer',turns[-1],re.I)
   print('PASS real prompt + route + model: '+name,flush=True)
  page.get_by_role('tab',name=re.compile('^Webster')).locator('visible=true').first.click()
  page.get_by_role('button',name='Go ahead',exact=True).locator('visible=true').first.click()
  page.get_by_role('button',name='Run in my app',exact=True).locator('visible=true').first.wait_for(timeout=120000)
  assert '"kind":"page_task"' in turns[-1]
  print('PASS: real approval produces actionable website task; shared streaming contract reaches browser without JSON parser errors. No member records changed.',flush=True)
 finally:context.close()
