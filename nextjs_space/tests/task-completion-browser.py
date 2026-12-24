"""Actual app/runtime in the visible browser; isolated execution and draft writes."""
import json, re, runpy, sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
base=runpy.run_path(str(ROOT/'tests/workspace-control-browser.py'))
state=base['state']; SITE=base['SITE']; fixture=base['fixture']
mode=sys.argv[1] if len(sys.argv)>1 else 'before'
calls=[]
TASK=base['TASK'] if mode=='live' else 'Inspect the website name field without changing it, then report the observed name.'
def reply(route,data): base['reply'](route,data)
def handler(route):
 req=route.request;path=urlparse(req.url).path
 if path=='/api/ai-team/conversation':
  return reply(route,{'conversationId':'qa-webster','messages':[{'id':'qa-task-webster','role':'assistant','content':'Inspect the website name field without changing it.','kind':'page_task','task':TASK,'path':f'/website-builder/{SITE}/stage','taskStatus':'pending','createdAt':'2026-12-21T00:00:00Z'}]})
 if path=='/api/agent/llm':
  body=req.post_data_json;calls.append(body)
  if mode=='live': return base['handler'](route)
  if mode=='blocked': action={'finish_task':{'status':'blocked','text':'Publishing requires your approval; no publish was attempted.','checks':[]}}
  elif mode=='unverified': action={'finish_task':{'status':'completed','text':'Done.','checks':[{'selector':'input[aria-label="Website name"]','expect':'value','value':'wrong name'}]}}
  elif mode=='stopped': action={'wait':{'seconds':10}}
  elif len(calls)==1:
   action={'verify_action':{'selector':'text=Website name','expect':'visible'}}
  elif mode=='before': action={'done':{'text':'Inspected the page.','success':True}}
  elif len(calls)==2: action={'finish_task':{'status':'completed','text':'Inspected the website name.','checks':[]}}
  else: action={'finish_task':{'status':'completed','text':'Verified the website name field without changing it.','checks':[{'selector':'input[aria-label="Website name"]','expect':'value','value':fixture['name']}]}}
  return reply(route,{'choices':[{'message':{'role':'assistant','content':None,'tool_calls':[{'id':'qa-'+str(len(calls)),'type':'function','function':{'name':'AgentOutput','arguments':json.dumps({'action':action})}}]},'finish_reason':'tool_calls'}]})
 return base['handler'](route)
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222');context=browser.contexts[0]
 base['handler'].__globals__['USER']=context.request.get('http://localhost:3000/api/auth/session').json()['user']['id']
 context.route('**/api/**',handler);page=context.new_page()
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded')
  page.get_by_role('tab',name=re.compile('^Webster')).first.click()
  page.get_by_role('button',name='Run in my app',exact=True).locator('visible=true').first.click(timeout=60000)
  if mode=='stopped':
   page.wait_for_function("document.querySelectorAll('iframe[data-agent-execution-frame]').length > 0",timeout=30000)
   page.get_by_role('button',name='Stop',exact=True).locator('visible=true').first.click()
  page.wait_for_function("document.querySelector('[data-testid=interface-control]')?.textContent.includes('Agent task result')",timeout=240000)
  page.wait_for_timeout(1000)
  result=state['results'][-1] if state['results'] else {}
  print(json.dumps({'mode':mode,'result':result,'events':state['events'],'calls':len(calls),'unexpectedWrites':state['unexpectedWrites']}),flush=True)
  (ROOT/f'tests/task-completion-{mode}.json').write_text(json.dumps({'result':result,'events':state['events'],'calls':len(calls),'unexpectedWrites':state['unexpectedWrites']}))
  page.screenshot(path=str(ROOT/f'tests/task-completion-{mode}.png'))
  assert not state['unexpectedWrites']
  if mode=='before': assert result.get('success') is False and 'not verified' in result.get('summary','')
  elif mode in ['blocked','unverified','stopped']:
   assert result.get('success') is False and result.get('status')==mode
   assert page.locator(f'[data-task-outcome="{mode}"]:visible').count()>0
  elif mode=='live':
   assert result.get('success') is True and fixture['name']=='Interface control check' and state['saved']==['Interface control check']
   verify=context.new_page();verify.goto(f'http://localhost:3000/website-builder/{SITE}/stage',wait_until='domcontentloaded')
   verify.wait_for_function("document.querySelector('input[aria-label=\"Website name\"]')?.value==='Interface control check'",timeout=30000);verify.close()
   print('PASS: real model edited, saved once, verified and read back the isolated draft.',flush=True)
  else:
   assert result.get('success') is True and len(calls)==3
   assert page.locator('[data-task-outcome="done"]:visible').inner_text()=='Completed and verified'
 finally:
  context.unroute('**/api/**',handler)
