"""Real UI + real model, isolated persistence/execution fixtures. No member writes."""
import json, os, re
from pathlib import Path
import requests
from dotenv import dotenv_values
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
env=dotenv_values(ROOT/'.env')
fixture=json.loads((ROOT/'tests/interface-document.json').read_text())
state={'revision':1,'saved':[], 'events':[], 'modelCalls':0,'results':[], 'unexpectedWrites':[]}
SITE='cmu94c3im0027q88nfb7oi0po'
TASK='Open My Website, follow the Visual website builder link, change the Website name field to Interface control check, wait until the Saved status appears, and verify that name and saved status. Do not publish or change any other field.'

def reply(route,data,status=200):route.fulfill(status=status,content_type='application/json',body=json.dumps(data))
def handler(route):
 req=route.request;path=req.url.split('localhost:3000')[-1].split('?')[0]
 body=req.post_data_json if req.method not in ['GET','HEAD'] and req.headers.get('content-type','').startswith('application/json') else {}
 if path=='/api/ai-team/conversation':
  return reply(route,{'conversationId':'qa-conversation','messages':[{'id':'qa-task','role':'assistant','content':'I will do this in your signed-in tab.','kind':'page_task','task':TASK,'path':'/website','taskStatus':'pending','createdAt':'2026-12-21T00:00:00Z'}]})
 if path=='/api/ai-team/page-agent/result':
  state['results'].append(body);return reply(route,{'text':body['summary'],'messageId':'qa-result'})
 if path=='/api/agent/execution':
  if req.method=='POST':return reply(route,{'executionId':'qa-execution','userId':'qa-user','feedChannel':'qa-feed','maxScreenshots':0,'readOnly':False,'instructions':'Carry out the exact approved UI task. Navigate through the signed-in app using navigate_app and visible controls. Use DOM inspection only. Never invent a saved result.'})
  state['events'].append(body.get('event'));return reply(route,{'ok':True,'page':body.get('destination')})
 if path=='/api/agent/llm':
  state['modelCalls']+=1
  if state['modelCalls']>20:return reply(route,{'error':{'message':'Test step budget reached'}},429)
  body.update(model=env.get('COPILOT_DEFAULT_MODEL') or 'gemini-3.8-flash',stream=False,max_tokens=2200)
  r=requests.post('https://apps.abacus.ai/v1/chat/completions',headers={'Authorization':'Bearer '+env['ABACUSAI_API_KEY']},json=body,timeout=90)
  if r.status_code!=200:print('Model HTTP status',r.status_code,flush=True)
  return route.fulfill(status=r.status_code,content_type='application/json',body=r.text)
 if path==f'/api/visual-builder/{SITE}':
  if req.method=='GET':return reply(route,{'document':fixture,'revision':state['revision'],'publishedRevision':None,'settings':{'minutes':5,'structure':False,'ai':False},'slug':'qa-interface'})
  if body.get('action')=='save':
   fixture.update(body['document']);state['revision']+=1;state['saved'].append(fixture['name']);return reply(route,{'ok':True,'revision':state['revision']})
  state['unexpectedWrites'].append(path+':'+str(body.get('action')));return reply(route,{'error':'Not permitted in this test'},403)
 if req.method not in ['GET','HEAD','OPTIONS']:
  if path in ['/api/events','/api/errors']:return reply(route,{'ok':True})
  state['unexpectedWrites'].append(path);return reply(route,{'error':'Test blocks member writes'},403)
 return route.continue_()

with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000})
 context.route('**/api/**',handler)
 page=context.new_page()
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded')
  page.get_by_role('button',name='Run in my app',exact=True).first.wait_for(timeout=60000)
  page.get_by_role('button',name='Run in my app',exact=True).first.click()
  page.wait_for_function("document.querySelector('[data-testid=interface-control]')?.textContent.includes('Agent task result')",timeout=240000)
  control=page.get_by_test_id('interface-control').inner_text()
  print(json.dumps({'url':page.url,'control':control,'state':state}),flush=True)
  assert page.url.endswith('/stage'),'Agent did not navigate to visual editor'
  assert fixture['name']=='Interface control check','Agent did not save requested draft name'
  assert state['saved']==['Interface control check'],'Unexpected save sequence'
  assert not state['unexpectedWrites'],'Unexpected mutation attempted'
  assert 'Completed:' in control,'Agent did not verify completion'
  assert 'navigate' in state['events'],'No authorized navigation recorded'
  assert page.get_by_label('Website name',exact=True).input_value()=='Interface control check'
  page.reload(wait_until='domcontentloaded')
  page.get_by_label('Website name',exact=True).wait_for(timeout=30000)
  page.wait_for_function("document.querySelector('input[aria-label=\"Website name\"]')?.value === 'Interface control check'",timeout=30000)
  print('PASS: legacy /website task → canonical website builder → visual editor → typed value → saved → verified → reloaded. Real model; persistence isolated.',flush=True)
  # A deterministic waiting model keeps this cancellation check free of new edits.
  context.route('**/api/agent/llm',lambda r: reply(r,{'choices':[{'message':{'role':'assistant','content':None,'tool_calls':[{'id':'qa-wait','type':'function','function':{'name':'AgentOutput','arguments':json.dumps({'action':{'wait':{'seconds':10}}})}}]},'finish_reason':'tool_calls'}]}))
  saved_before=len(state['saved'])
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded')
  page.get_by_role('button',name='Run in my app',exact=True).first.click(timeout=30000)
  page.wait_for_url('**/website-builder',timeout=30000)
  with page.expect_response(lambda response: '/api/ai-team/page-agent/result' in response.url,timeout=30000):
   page.get_by_test_id('interface-control').get_by_role('button',name='Stop',exact=True).click()
  page.wait_for_function("document.querySelector('[data-testid=interface-control]')?.textContent.includes('Stopped:')",timeout=30000)
  assert len(state['saved'])==saved_before,'A save happened after cancellation'
  assert state['results'][-1]['success'] is False,'Stopped task claimed success'
  print('PASS: visible Stop survived navigation and cancelled the task without a save.',flush=True)
 finally:
  context.close()
