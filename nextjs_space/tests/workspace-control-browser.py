"""Real work-area UI/model/capture; all writes and execution storage isolated."""
import json, re, os
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import requests
from dotenv import dotenv_values
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
env=dotenv_values(ROOT/'.env')
fixture=json.loads((ROOT/'tests/interface-document.json').read_text())
SITE='cmu94c3im0027q88nfb7oi0po'
TASK='Open My Website, follow the Visual website builder link, change the Website name field to Interface control check, wait until the Saved status appears, and verify that name and saved status. Do not publish or change any other field.'
state={'revision':1,'saved':[],'events':[],'modelCalls':0,'results':[],'unexpectedWrites':[],'sessions':{},'mode':'real','prompts':[]}
USER=''
def reply(r,d,status=200):r.fulfill(status=status,content_type='application/json',body=json.dumps(d))
def handler(route):
 req=route.request;url=urlparse(req.url);path=url.path
 body=req.post_data_json if req.method not in ['GET','HEAD'] and req.headers.get('content-type','').startswith('application/json') else {}
 if path=='/api/ai-team/conversation':
  agent=parse_qs(url.query).get('agent',['sage'])[0]
  return reply(route,{'conversationId':'qa-'+agent,'messages':[{'id':'qa-task-'+agent,'role':'assistant','content':'Approved isolated test task.','kind':'page_task','task':TASK if state['mode']=='real' else 'Inspect this page and wait. Do not change anything.','path':'/website' if agent=='webster' else '/dashboard','taskStatus':'pending','createdAt':'2026-12-21T00:00:00Z'}]})
 if path=='/api/ai-team/step':
  state['prompts'].append(body)
  return reply(route,{'kind':'say','text':'Your second task was received.','conversationId':'qa-second'})
 if path=='/api/ai-team/page-agent/result':
  state['results'].append(body);return reply(route,{'text':body['summary'],'messageId':'qa-result'})
 if path=='/api/agent/execution':
  if req.method=='POST':
   id='qa-'+str(len(state['sessions'])+1);s={'executionId':id,'agentId':body['agentId'],'adapter':'tab','page':body['page'],'state':'running','startedAt':'2026-12-21T00:00:00Z'};state['sessions'][id]=s
   return reply(route,{'executionId':id,'userId':USER,'feedChannel':'feed-'+id,'maxScreenshots':0,'readOnly':False,'instructions':'Carry out the exact approved UI task. Navigate with navigate_app and visible controls. Use DOM inspection. Never invent a saved result.'})
  s=state['sessions'].get(body.get('executionId'));event=body.get('event');state['events'].append(event)
  if s:
   if event=='navigate':s['page']=body['destination']
   if event in ['paused','finished','stopped','errored','resumed']:s['state']={'errored':'failed','resumed':'running'}.get(event,event)
  return reply(route,{'ok':True,'page':body.get('destination')})
 if path=='/api/agent/live-feed':
  if req.method=='GET':return reply(route,{'sessions':list(reversed(list(state['sessions'].values())))})
  s=state['sessions'].get(body.get('executionId'))
  if not s:return reply(route,{'error':{'message':'No test session'}},404)
  return reply(route,{'userId':USER,'channel':'feed-'+s['executionId'],'session':s,'events':[]})
 if path=='/api/agent/llm':
  if state['mode']=='wait':return reply(route,{'choices':[{'message':{'role':'assistant','content':None,'tool_calls':[{'id':'qa-wait','type':'function','function':{'name':'AgentOutput','arguments':json.dumps({'action':{'wait':{'seconds':10}}})}}]},'finish_reason':'tool_calls'}]})
  state['modelCalls']+=1
  if state['modelCalls']>18:return reply(route,{'error':{'message':'Test model budget reached'}},429)
  body.update(model=env.get('COPILOT_DEFAULT_MODEL') or 'gemini-3.8-flash',stream=False,max_tokens=2200)
  r=requests.post('https://apps.abacus.ai/v1/chat/completions',headers={'Authorization':'Bearer '+env['ABACUSAI_API_KEY']},json=body,timeout=90)
  return route.fulfill(status=r.status_code,content_type='application/json',body=r.text)
 if path==f'/api/visual-builder/{SITE}':
  if req.method=='GET':return reply(route,{'document':fixture,'revision':state['revision'],'publishedRevision':None,'settings':{'minutes':5,'structure':False,'ai':False},'slug':'qa-interface'})
  if body.get('action')=='save':
   fixture.update(body['document']);state['revision']+=1;state['saved'].append(fixture['name']);return reply(route,{'ok':True,'revision':state['revision']})
 if req.method not in ['GET','HEAD','OPTIONS']:
  if path in ['/api/events','/api/errors','/api/streak']:return reply(route,{'ok':True})
  state['unexpectedWrites'].append(path);return reply(route,{'error':'Test blocks member writes'},403)
 return route.continue_()
def choose(page,name):page.get_by_role('tab',name=re.compile('^'+name)).locator('visible=true').first.click()
def feed(page,name):return page.locator(f'section[data-live-feed][aria-label="{name} live feed"]:visible').first
def main():
 global USER
 with sync_playwright() as p:
  browser=p.chromium.connect_over_cdp('http://localhost:9222')
  context=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000})
  USER=context.request.get('http://localhost:3000/api/auth/session').json()['user']['id']
  context.route('**/api/**',handler);page=context.new_page()
  try:
   page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded');choose(page,'Webster')
   page.get_by_role('button',name='Run in my app',exact=True).locator('visible=true').first.click(timeout=60000)
   page.wait_for_function("document.querySelector('[data-testid=interface-control]')?.textContent.includes('Agent task result')",timeout=240000)
   page.get_by_test_id('interface-control').get_by_role('button',name=re.compile('Controls')).click()
   control=page.get_by_test_id('interface-control').inner_text()
   print(json.dumps({'phase':'real-model','url':page.url,'control':control,'calls':state['modelCalls'],'saved':state['saved'],'events':state['events']}),flush=True)
   assert page.url.endswith('/workspace'),'Main controls navigated away'
   assert fixture['name']=='Interface control check' and state['saved']==['Interface control check']
   assert 'Completed:' in control and 'navigate' in state['events']
   assert not state['unexpectedWrites']
   verify=context.new_page();verify.goto(f'http://localhost:3000/website-builder/{SITE}/stage',wait_until='domcontentloaded')
   verify.get_by_label('Website name',exact=True).wait_for(timeout=30000)
   verify.wait_for_function("document.querySelector('input[aria-label=\"Website name\"]')?.value==='Interface control check'",timeout=30000);verify.close()
   print('PASS: real model navigated, edited, saved and verified isolated draft; fresh page read persisted value; main workspace stayed usable.',flush=True)
   state['mode']='wait';state['sessions']={}
   page.reload(wait_until='domcontentloaded');choose(page,'Webster')
   page.get_by_role('button',name='Run in my app',exact=True).locator('visible=true').first.click(timeout=60000)
   feed(page,'Webster').get_by_alt_text("Webster's current redacted browser viewport").wait_for(timeout=45000)
   assert len(page.locator('iframe[data-agent-execution-frame]').all())==1
   choose(page,'Maildred')
   assert feed(page,'Maildred').get_by_text('No visual session',exact=True).is_visible()
   composer=page.get_by_placeholder('Message Maildred…');composer.fill('Prepare another task');composer.press('Enter')
   page.get_by_text('Your second task was received.',exact=True).wait_for(timeout=15000)
   page.get_by_role('button',name='Run in my app',exact=True).locator('visible=true').first.click()
   feed(page,'Maildred').get_by_alt_text("Maildred's current redacted browser viewport").wait_for(timeout=45000)
   assert page.locator('iframe[data-agent-execution-frame]').count()==2
   choose(page,'Webster');feed(page,'Webster').get_by_alt_text("Webster's current redacted browser viewport").wait_for(timeout=20000)
   f=feed(page,'Webster');f.get_by_role('button',name='Pause',exact=True).click();f.get_by_role('button',name='Resume',exact=True).wait_for(timeout=15000);f.get_by_role('button',name='Resume',exact=True).click()
   page.screenshot(path=str(ROOT/'tests/workspace-desktop-check.png'))
   print('PASS: two independent work areas; switch chat/real captured preview; second prompt succeeds while first runs; pause/resume.',flush=True)
   page.set_viewport_size({'width':390,'height':844});choose(page,'Maildred')
   picker=page.locator('[data-mobile-agent-picker]');picker.get_by_role('button',name='Live Feed',exact=True).click()
   feed(page,'Maildred').get_by_alt_text("Maildred's current redacted browser viewport").wait_for(timeout=20000)
   assert picker.is_visible();choose(page,'Webster')
   feed(page,'Webster').get_by_alt_text("Webster's current redacted browser viewport").wait_for(timeout=20000)
   page.screenshot(path=str(ROOT/'tests/workspace-mobile-check.png'))
   # Same selected-agent preview behavior inside the floating chat.
   page.evaluate("window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:'maildred'}}))")
   widget=page.locator('[data-concierge-widget]').filter(has=page.get_by_placeholder('Message Maildred…')).last
   widget.get_by_alt_text("Maildred's current redacted browser viewport").wait_for(timeout=30000)
   widget.get_by_role('tab',name=re.compile('^Webster')).click()
   widget.get_by_alt_text("Webster's current redacted browser viewport").wait_for(timeout=20000)
   widget.get_by_role('button',name='Close',exact=True).click()
   f=feed(page,'Webster');f.get_by_role('button',name='Stop task',exact=True).click();f.get_by_role('button',name='Stop this task',exact=True).click()
   page.wait_for_function("document.querySelectorAll('iframe[data-agent-execution-frame]').length===1",timeout=20000)
   choose(page,'Maildred');f=feed(page,'Maildred');f.get_by_role('button',name='Stop task',exact=True).click();f.get_by_role('button',name='Stop this task',exact=True).click()
   page.wait_for_function("document.querySelectorAll('iframe[data-agent-execution-frame]').length===0",timeout=20000)
   assert len(state['saved'])==1 and not state['unexpectedWrites']
   print('PASS: mobile picker and per-agent preview, widget switching, independent Stop; no extra saves or real member writes.',flush=True)
  except Exception:
   print(json.dumps({'state':state,'url':page.url,'control':page.get_by_test_id('interface-control').all_text_contents(),'frames':[f.url for f in page.frames]}),flush=True)
   page.screenshot(path=str(ROOT/'tests/workspace-control-failure.png'))
   raise
  finally:context.close()
 
if __name__=="__main__":main()
