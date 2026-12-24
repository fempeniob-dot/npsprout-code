"""Actual DOM runner, capture, channel and viewer. Scripted planner; all API writes intercepted."""
import json,re
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]; OUT=ROOT/'reference/orchestrator-v3'
bundle=(OUT/'phase5-fixture.js').read_text()
state={'calls':0,'events':[],'unexpectedWrites':[],'targetDiagnostics':[]}; report={'checks':[],'realModelCalls':0,'memberWrites':0}
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222');ctx=browser.new_context(viewport={'width':1200,'height':900},reduced_motion='reduce')
 def handle(route):
  req=route.request;path=urlparse(req.url).path
  body=req.post_data_json if req.method in ['POST','PATCH'] else {}
  if path=='/fixture.js':return route.fulfill(body=bundle,content_type='text/javascript')
  if path=='/api/agent/execution':
   if req.method=='POST':return route.fulfill(json={'executionId':'phase5-task','userId':'fixture-user','feedChannel':'phase5-channel','maxScreenshots':0,'readOnly':False,'instructions':'Use the approved fixture only.'})
   state['events'].append(body);return route.fulfill(json={'ok':True})
  if path=='/api/agent/live-feed':return route.fulfill(json={'userId':'fixture-user','channel':'phase5-channel','session':{'executionId':'phase5-task','agentId':'team-webster','adapter':'tab','page':'/dashboard','state':'running'},'events':[]})
  if path=='/api/agent/llm':
   state['calls']+=1;n=state['calls'];text='\n'.join(str(m.get('content','')) for m in body['messages'])
   if n==1:action={'navigate_app':{'path':'/referrals/outreach'}}
   elif n in [2,3]:
    label='Review fixture' if n==2 else 'Draft title'
    # Use the latest observed browser state and the correct control type, not its wrapping label.
    observed=text.rsplit('<browser_state>',1)[-1]
    tag='button' if n==2 else 'input'
    match=re.search(r'\[(\d+)\]<'+tag+r'\b[^\n]*'+re.escape(label),observed)
    if not match:
     (OUT/'phase5-fixture-prompt.txt').write_text(text);raise AssertionError('No observed fixture index for '+label)
    state['targetDiagnostics'].append({'tool':'click' if n==2 else 'type','matched':match.group(0)})
    (OUT/('phase5-observed-step-'+str(n)+'.txt')).write_text(text)
    action={'click_element_by_index':{'index':int(match.group(1))}} if n==2 else {'input_text':{'index':int(match.group(1)),'text':'Fixture title'}}
   elif n==4:
    (OUT/'phase5-input-feedback.txt').write_text(text)
    action={'scroll':{'down':True,'num_pages':1}}
   else:action={'wait':{'seconds':10}}
   return route.fulfill(json={'choices':[{'message':{'role':'assistant','content':None,'tool_calls':[{'id':'action-'+str(n),'type':'function','function':{'name':'AgentOutput','arguments':json.dumps({'action':action})}}]},'finish_reason':'tool_calls'}]})
  if path in ['/workspace','/dashboard','/referrals/outreach']:
   return route.fulfill(body='<html><head><style>body{font:14px Arial;color:#14362a;margin:0}section{padding:12px;max-width:900px}button{padding:6px}svg{width:18px;height:18px}[data-feed-preview]{position:relative;height:380px;width:700px}[data-feed-preview] img{object-fit:contain}[data-feed-strip]{display:flex}[data-feed-strip] button{position:relative;height:45px;width:65px}</style></head><body><div id="root"></div><script>window.process={env:{}};</script><script src="/fixture.js"></script></body></html>',content_type='text/html')
  if req.method not in ['GET','HEAD','OPTIONS']:state['unexpectedWrites'].append(path)
  route.abort()
 ctx.route('**/*',handle);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto('http://localhost:3000/workspace');page.wait_for_function('window.ready')
  source=page.frames[1];source.wait_for_function('window.ready');source.evaluate('window.start()')
  page.wait_for_function("window.packets.some(p=>p.type==='frame'&&p.action?.kind==='scroll'&&p.action.status==='completed')",timeout=120000)
  packets=page.evaluate('window.packets');frames=[x for x in packets if x['type']=='frame'];actions=[x['action'] for x in packets if x['type']=='action']
  for kind in ['navigate','click','type','scroll']:
   a=next(x for x in actions if x['kind']==kind and x['status']=='started')
   completed=[x for x in actions if x['id']==a['id'] and x['status']=='completed']
   assert completed,{'missingCompletedAction':kind,'targetDiagnostics':state['targetDiagnostics']}
   done=completed[0]
   f=next(x for x in frames if x.get('action_id')==a['id'] and x.get('action',{}).get('status')=='completed')
   assert done['sequence']==a['sequence'] and f['at']>=done['at']
   assert f['browser_session_id']=='phase5-task' and f['agent_id']=='team-webster' and f['url']=='/referrals/outreach'
   assert any(e.get('screenshotId')==f['screenshot_id'] and e.get('actionId')==a['id'] for e in state['events'])
  assert source.locator('#result').inner_text()=='Reviewed';assert source.locator('#title').input_value()=='Fixture title';assert source.evaluate('window.scrollY')>0
  report['checks'].append('real navigation/click/type/scroll: start and completion IDs match after-action images and intercepted ledger references')
  assert not any('Fixture title' in str(a) for a in actions)
  expect(page.locator('[data-frame-evidence]')).to_contain_text('/referrals/outreach')
  # Stop ongoing input without stopping the publisher, so replay/transport tests have a stable basis.
  source.evaluate('window.handle.pause()')
  page.wait_for_function("window.packets.some(p=>p.type==='frame'&&p.label==='Paused work area')",timeout=30000)
  last=page.evaluate("window.packets.filter(p=>p.type==='frame').at(-1)")
  page.wait_for_function('(id)=>document.querySelector("[data-frame-evidence]")?.dataset.frameId===id',arg=last['screenshot_id'])
  for patch in [{'executionId':'wrong'},{'agentId':'team-revi'},{'browser_session_id':'wrong'},{'publisherId':'retired'},{'sequence':1,'sequence_number':1,'at':last['at']+9000}]:
   forged={**last,**patch,'screenshot_id':'forged'};page.evaluate('p=>window.receiver.postMessage(p)',forged)
  page.wait_for_timeout(200)
  assert page.locator('[data-frame-evidence]').get_attribute('data-frame-id')==last['screenshot_id']
  report['checks'].append('wrong session/agent/document and delayed sequence frames rejected')
  page.locator('[data-feed-strip] button').first.click();expect(page.locator('[data-frame-evidence]')).to_contain_text('Earlier capture')
  replay_id=page.locator('[data-frame-evidence]').get_attribute('data-frame-id')
  replay=next(f for f in page.evaluate("window.packets.filter(p=>p.type==='frame')") if f['screenshot_id']==replay_id)
  expect(page.locator('[data-frame-evidence]')).to_contain_text(replay['url'])
  expect(page.locator('[data-frame-evidence]')).to_contain_text(replay['captured_at'][11:19]+' UTC')
  assert page.locator('[data-frame-evidence]').get_attribute('data-action-id')==replay.get('action_id')
  assert page.locator('[data-feed-cursor]').count()==0
  page.get_by_role('button',name='Latest screenshot',exact=True).click()
  report['checks'].append('replay retains its own URL/time/action and hides live pointer')
  # Actual protected-page capture failure must erase image and replay, not display stale private content.
  source.evaluate("document.querySelector('main').setAttribute('data-sensitive-page','')")
  page.get_by_role('button',name='Refresh',exact=True).click()
  page.wait_for_function('!document.querySelector("[data-feed-preview] img")',timeout=30000)
  assert page.locator('[data-feed-strip]').count()==0
  expect(page.locator('[data-feed-badge]')).to_have_text('BLOCKED')
  report['checks'].append('protected-page capture clears images/replay and reports blocked')
  source.evaluate("document.querySelector('main').removeAttribute('data-sensitive-page')")
  page.get_by_role('button',name='Refresh',exact=True).click()
  page.wait_for_function('document.querySelector("[data-feed-preview] img")?.naturalWidth>0',timeout=30000)
  page.locator('iframe').evaluate('(e)=>e.remove()')
  expect(page.locator('[data-feed-badge]')).to_have_text('DISCONNECTED',timeout=20000)
  expect(page.locator('[data-frame-evidence]')).to_contain_text('last received screenshot')
  assert page.locator('[data-feed-cursor]').count()==0
  report['checks'].append('closed work document reports disconnected without claiming fresh activity')
  assert not errors,errors;assert not state['unexpectedWrites'],state['unexpectedWrites']
  report['passed']=True
 finally:
  report['events']=state['events'];report['errors']=errors;report['unexpectedWrites']=state['unexpectedWrites'];report['targetDiagnostics']=state['targetDiagnostics']
  (OUT/'phase5-browser-results.json').write_text(json.dumps(report,indent=2));print(json.dumps(report),flush=True);ctx.close()
