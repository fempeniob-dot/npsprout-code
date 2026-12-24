"""Actual runner and DOM, deterministic model boundary, isolated persistence only."""
import json, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
MODE=sys.argv[1] if len(sys.argv)>1 else 'before'
bundle=(ROOT/'reference/feedback-loop/runtime-fixture.js').read_text()
report=[]
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.new_context(viewport={'width':1100,'height':850})
 page=context.new_page()
 state={'calls':0,'actions':[],'events':[],'writes':[],'modelHistory':[]}
 def reply(route,data):route.fulfill(json=data)
 def handle(route):
  req=route.request; path=req.url.split('localhost:3000')[-1].split('?')[0]
  body=req.post_data_json if req.method=='POST' or req.method=='PATCH' else {}
  if path=='/fixture.js':return route.fulfill(body=bundle,content_type='text/javascript')
  if path=='/api/agent/execution':
   if req.method=='POST':return reply(route,{'executionId':'test-task','userId':'fixture-user','feedChannel':'test-outcome-channel','maxScreenshots':0,'readOnly':False,'instructions':'Save the referral draft and verify that the Saved status appears. Do not send anything.'})
   state['events'].append(body.get('event'));return reply(route,{'ok':True})
  if path=='/api/agent/live-feed':return reply(route,{'userId':'fixture-user','channel':'test-outcome-channel','session':{'executionId':'test-task','agentId':'team-maildred','page':'/referrals/outreach','state':'running'},'events':[]})
  if path=='/api/agent/llm':
   state['calls']+=1
   content='\n'.join(str(m.get('content','')) for m in body['messages'])
   state['modelHistory'].append(content)
   if state['calls']==1:
    match=re.search(r'\[(\d+)\][^\n]*Save draft',content)
    if not match:
     match=re.search(r'(\d+)\[:\][^\n]*Save draft',content)
    if not match:
     (ROOT/'reference/feedback-loop/fixture-prompt.txt').write_text(content)
     raise AssertionError('Fixture Save draft index not found; inspect fixture-prompt.txt')
    action={'click_element_by_index':{'index':int(match.group(1))}}
   elif state['calls']==2:action={'done':{'success':True,'text':'Referral draft saved.'}}
   elif state['calls']==3 and MODE!='no-check':action={'verify_action':{'selector':'#save-status','expect':'text','value':'Saved'}}
   else:action={'done':{'success':True,'text':'Referral draft saved and checked.'}}
   state['actions'].append(next(iter(action)))
   return reply(route,{'choices':[{'message':{'role':'assistant','content':None,'tool_calls':[{'id':f'call-{state["calls"]}','type':'function','function':{'name':'AgentOutput','arguments':json.dumps({'action':action})}}]},'finish_reason':'tool_calls'}]})
  if path=='/referrals/outreach':return route.fulfill(body='''<!doctype html><html><head><style>body{font:16px Arial;color:#14362a;padding:40px}button{padding:16px}main{max-width:600px}</style></head><body><main><h1>Referral draft</h1><p>Isolated test work area. No patient or member data.</p><button type="button" onclick="window.saves=(window.saves||0)+1;document.querySelector('#save-status').textContent='Saving';setTimeout(()=>document.querySelector('#save-status').textContent='Saved',1500)">Save draft</button><p id="save-status" role="status">Draft not saved</p></main><script>window.process={env:{}};</script><script src="/fixture.js"></script></body></html>''',content_type='text/html')
  if req.method not in ['GET','HEAD','OPTIONS']:state['writes'].append(path)
  route.abort()
 context.route('**/*',handle)
 try:
  page.goto('http://localhost:3000/referrals/outreach');page.wait_for_function('window.fixtureReady')
  page.evaluate("window.startOutcomeTest('Save this referral draft, wait for Saved and verify the saved result. Do not send it.')")
  page.wait_for_function('window.testResult',timeout=90000)
  result=page.evaluate('window.testResult')
  output={'mode':MODE,'result':result,'calls':state['calls'],'actions':state['actions'],'events':state['events'],'saves':page.evaluate('window.saves||0'),'unexpectedWrites':state['writes']}
  (ROOT/f'reference/feedback-loop/{MODE}.json').write_text(json.dumps(output,indent=2))
  print(json.dumps(output),flush=True)
  if MODE=='before':assert not result['success'] and 'intended result was not verified' in result['summary']
  elif MODE=='no-check':
   assert not result['success'] and result['status']=='blocked',result
   assert state['calls']==5
   assert page.evaluate('window.saves')==1
  else:
   assert result['success'],result
   assert state['calls']>=4
   assert page.evaluate('window.saves')==1
   assert page.locator('#save-status').inner_text()=='Saved'
  assert not state['writes']
 finally:context.close()
