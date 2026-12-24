"""Real composer and page runner; synthetic responses and memory-only writes."""
import json,re,runpy,time
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
base=runpy.run_path(str(ROOT/'tests/workspace-control-browser.py'))
state=base['state'];SITE=base['SITE'];fixture=base['fixture'];current='sage';starts=[];replies={}
def handler(route):
 req=route.request;path=urlparse(req.url).path
 if path=='/api/ai-team/conversation': return base['reply'](route,{'conversationId':None,'messages':[]})
 if path=='/api/ai-team/step':
  b=req.post_data_json;a=b['agentId'];replies[a]=replies.get(a,0)+1
  return base['reply'](route,{'conversationId':'qa-'+a,'agentId':a,'messageId':'auto-'+a,'kind':'page_task','text':'Inspecting the requested field now.','task':'Inspect the website name field without changing it and verify its value.','path':f'/website-builder/{SITE}/stage','autoRun':True,'autoRunUntil':int(time.time()*1000)+600000})
 if path=='/api/agent/execution' and req.method=='POST': starts.append(req.post_data_json['messageId'])
 if path=='/api/agent/llm':
  action={'finish_task':{'status':'completed','text':'Verified the field without editing it.','checks':[{'selector':'input[aria-label="Website name"]','expect':'value','value':fixture['name']}]}}
  return base['reply'](route,{'choices':[{'message':{'role':'assistant','content':None,'tool_calls':[{'id':'auto-call','type':'function','function':{'name':'AgentOutput','arguments':json.dumps({'action':action})}}]},'finish_reason':'tool_calls'}]})
 return base['handler'](route)
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222');context=browser.contexts[0]
 base['handler'].__globals__['USER']=context.request.get('http://localhost:3000/api/auth/session').json()['user']['id']
 context.route('**/api/**',handler);page=context.new_page()
 try:
  page.goto('http://localhost:3000/workspace?auto-test=1',wait_until='domcontentloaded')
  for current in ['sage','webster','maildred','revi']:
   page.get_by_role('tab',name=re.compile('^'+current,re.I)).first.click()
   composer=page.get_by_placeholder(re.compile('Message '+current,re.I)).locator('visible=true').first;composer.fill('Inspect the website name field and verify it.');composer.press('Enter')
   page.wait_for_function('Array.from(document.querySelectorAll("[data-task-outcome=done]")).some(e=>e.getClientRects().length>0)',timeout=90000)
   page.wait_for_timeout(700)
   assert starts.count('auto-'+current)==1,(current,starts)
   assert replies[current]==1
   assert page.get_by_role('button',name='Run in my app',exact=True).count()==0
   print('PASS '+current+': one message → automatic work area → verified result, no Run click',flush=True)
  assert not state['unexpectedWrites'],state['unexpectedWrites']
  assert len(state['results'])==4 and all(r['success'] for r in state['results'])
  page.screenshot(path=str(ROOT/'tests/automatic-execution-browser.png'))
  print(json.dumps({'starts':starts,'results':len(state['results']),'unexpectedWrites':state['unexpectedWrites']}),flush=True)
 finally: context.unroute('**/api/**',handler)
