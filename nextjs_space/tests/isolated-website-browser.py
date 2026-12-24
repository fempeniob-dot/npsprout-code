"""Milestone 2: real signed-in editor + DOM/model runner, actual builder handlers with memory storage.
No member mutations: every API write intercepted. Existing authenticated editor page is read-only server access.
Start ISOLATED_WEBSITE_SERVER=1 yarn tsx tests/isolated-website-fixture.ts on loopback first.
"""
import json, os, re, runpy, time
from pathlib import Path
from urllib.parse import urlparse
import requests
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT.parent/'reference/orchestrator-v3'
base=runpy.run_path(str(ROOT/'tests/workspace-control-browser.py'))
state=base['state']; SITE=base['SITE']; mode='edit'; starts=[]; renders=[]; report=[]; serial=0
TASK='Change only the Website name to Isolated website proof. Wait until the toolbar says Saved and verify both the field and saved status. Do not publish.'
PUBLISH_TASK='Publish the current saved visual-builder draft. Open Publish, click Confirm publish and wait for the member approval in chat. After approval, verify the toolbar shows Published version before finishing. Do not edit anything.'
def task_text(): return TASK if mode=='edit' else PUBLISH_TASK if mode=='publish' else 'Inspect the editor and wait. Do not change anything.'
def record(name, **evidence):
 report.append({'check':name,**evidence});print('PASS '+name,flush=True)
def handler(route):
 req=route.request; path=urlparse(req.url).path
 if path=='/api/ai-team/conversation': return base['reply'](route,{'conversationId':None,'messages':[]})
 if path=='/api/ai-team/step':
  b=req.post_data_json
  return base['reply'](route,{'conversationId':'fixture-webster','agentId':'webster','messageId':'phase2-'+str(serial),'kind':'page_task','text':'Opening the isolated website work area.','task':task_text(),'path':f'/website-builder/{SITE}/stage','autoRun':True,'autoRunUntil':int(time.time()*1000)+600000})
 if path=='/api/agent/execution' and req.method=='POST':
  starts.append(req.post_data_json)
  if mode=='access-denied': return base['reply'](route,{'error':{'message':'Fixture authorization denied'}},403)
 if path==f'/api/visual-builder/{SITE}':
  body=req.post_data_json if req.method=='POST' else None
  if body and body.get('action')=='save' and mode=='save-denied':return base['reply'](route,{'error':'Fixture save permission denied'},403)
  response=requests.request(req.method,'http://127.0.0.1:3042/visual',json=body,timeout=20)
  data=response.json()
  # Fixture deliberately retains its own simple layout; do not offer import from real member settings.
  data.pop('sourceSettings',None)
  if body and body.get('action')=='render-saved': renders.append({'revision':data.get('revision'),'html':data.get('html')})
  return base['reply'](route,data,response.status_code)
 if path=='/api/agent/llm' and mode not in ['edit','publish']:
  return base['reply'](route,{'choices':[{'message':{'role':'assistant','content':None,'tool_calls':[{'id':'fixture-wait','type':'function','function':{'name':'AgentOutput','arguments':json.dumps({'action':{'wait':{'seconds':10}}})}}]},'finish_reason':'tool_calls'}]})
 return base['handler'](route)
def parent_state(page):
 return page.evaluate('''() => ({path:location.pathname,open:document.documentElement.dataset.teamChat,dock:document.documentElement.dataset.agentDock||null,panels:[...document.querySelectorAll('[data-agent-window]')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {id:e.dataset.agentWindow,x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}}),drafts:[...document.querySelectorAll('[data-agent-window] textarea[placeholder^="Message"]')].map(e=>({placeholder:e.placeholder,value:e.value}))})''')
def start(page):
 global serial
 serial+=1
 composer=page.get_by_placeholder('Message Webster…').locator('visible=true').first
 composer.fill(task_text())
 composer.press('Enter')
 expect(page.locator('iframe[data-agent-execution-frame]')).to_have_count(1,timeout=30000)
 return page.locator('iframe[data-agent-execution-frame]').element_handle().content_frame()
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000},reduced_motion='reduce')
 auth=context.request.get('http://localhost:3000/api/auth/session').json()
 assert auth.get('user',{}).get('id'),'BLOCKED: signed-in editor access unavailable; no fallback permitted'
 base['handler'].__globals__['USER']=auth['user']['id']
 context.route('**/api/**',handler);page=context.new_page();page.set_default_timeout(20000)
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded')
  page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
  page.evaluate("window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:'sage'}}))")
  sprout=page.get_by_placeholder('Message Sprout…').locator('visible=true').first;sprout.fill('Keep Sprout’s unsent draft')
  page.evaluate("window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:'webster'}}))")
  page.get_by_placeholder('Message Webster…').locator('visible=true').first.wait_for()
  if os.environ.get('PHASE2_CONTINUE'):
   report=json.loads((OUT/'phase2-browser-results.json').read_text())
   saved=requests.get('http://127.0.0.1:3042/state',timeout=10).json()
   assert saved['site']['draft']['name']=='Isolated website proof'
  else:
   before=parent_state(page)
   frame=start(page)
   frame.get_by_label('Website name',exact=True).wait_for(timeout=60000)
   page.get_by_placeholder('Message Webster…').locator('visible=true').first.fill('Keep Webster’s next unsent prompt')
   page.wait_for_function("!document.querySelector('iframe[data-agent-execution-frame]')",timeout=200000)
   assert state['results'] and state['results'][-1]['success'],state['results']
   saved=requests.get('http://127.0.0.1:3042/state',timeout=10).json()
   assert saved['site']['draft']['name']=='Isolated website proof',saved['saves']
   after=parent_state(page)
   assert after['path']==before['path']=='/workspace'
   assert after['panels']==before['panels'],(before['panels'],after['panels'])
   assert after['open']==before['open']=='open' and after['dock']==before['dock']
   assert {d['placeholder']:d['value'] for d in after['drafts']}=={'Message Sprout…':'Keep Sprout’s unsent draft','Message Webster…':'Keep Webster’s next unsent prompt'},after['drafts']
   record('Real model edited and saved only its own work document; parent URL, panels and unsent drafts unchanged',revision=saved['site']['revision'],modelCalls=state['modelCalls'],parent=after)
  # DOM geometry/draft evidence is recorded above; screenshot capture is not a proof gate.
  verify=context.new_page();verify.goto(f'http://localhost:3000/website-builder/{SITE}/stage',wait_until='domcontentloaded')
  expect(verify.get_by_label('Website name',exact=True)).to_have_value('Isolated website proof',timeout=60000)
  expect(verify.locator('.vb-title [role="status"]')).to_contain_text('Saved',timeout=30000)
  verify.get_by_role('button',name='Preview',exact=True).click()
  preview=verify.frame_locator('iframe[title="Website visitor preview"]')
  expect(preview.locator('h1')).to_have_text('A thoughtful next step, made simple.')
  assert verify.locator('iframe[title="Website visitor preview"]').element_handle().content_frame().title()=='Home · Isolated website proof'
  assert renders[-1]['revision']==saved['site']['revision']
  exact=requests.post('http://127.0.0.1:3042/visual',json={'action':'render-saved','revision':saved['site']['revision'],'pageId':'home'},timeout=20).json()
  assert renders[-1]['html']==exact['html']
  (OUT/'phase2-preview-comparison.json').write_text(json.dumps({'savedRevision':saved['site']['revision'],'previewRevision':renders[-1]['revision'],'exactSavedHtml':True},indent=2))
  # Preview DOM and title are inspected directly above, not inferred from a screenshot.
  record('Fresh authenticated editor load and real visitor renderer show the saved draft revision',revision=saved['site']['revision'],publishedRevision=saved['site']['publishedRevision'])
  verify.get_by_role('button',name='Back to editor',exact=True).click();mode='save-denied'
  verify.get_by_label('Website name',exact=True).fill('This must not be saved')
  expect(verify.locator('.vb-title [role="status"]')).to_contain_text('Save Failed',timeout=20000)
  assert requests.get('http://127.0.0.1:3042/state',timeout=10).json()['site']['revision']==saved['site']['revision']
  record('Denied save is visibly failed and leaves saved revision unchanged')
  verify.close(run_before_unload=False)
  # Clear only this disposable browser context's fixture recovery copies, not member data.
  page.evaluate("() => {for(const k of Object.keys(localStorage))if(k.startsWith('visual-recovery:'))localStorage.removeItem(k)}")
  mode='wait';frame=start(page)
  frame.get_by_label('Website name',exact=True).wait_for(timeout=60000)
  with page.expect_response(lambda r:urlparse(r.url).path=='/api/ai-team/page-agent/result',timeout=30000):
   page.get_by_role('button',name='Stop',exact=True).locator('visible=true').first.click()
  page.wait_for_function("!document.querySelector('iframe[data-agent-execution-frame]')",timeout=30000)
  assert state['results'][-1].get('stopped') or state['results'][-1].get('status')=='stopped'
  record('Stop removes the assigned work area without another save')
  frame=start(page);frame.get_by_label('Website name',exact=True).wait_for(timeout=60000)
  starts_before=len(starts)
  with page.expect_response(lambda r:urlparse(r.url).path=='/api/ai-team/page-agent/result',timeout=60000):
   frame.evaluate('location.reload()')
  page.wait_for_function("!document.querySelector('iframe[data-agent-execution-frame]')",timeout=60000)
  assert len(starts)==starts_before
  assert state['results'][-1].get('status')=='unverified',state['results'][-1]
  record('Work-document reload interrupts without replaying the task',status='unverified')
  mode='access-denied';calls_before=state['modelCalls']
  with page.expect_response(lambda r:urlparse(r.url).path=='/api/ai-team/page-agent/result',timeout=60000):
   frame=start(page)
  page.wait_for_function("!document.querySelector('iframe[data-agent-execution-frame]')",timeout=60000)
  assert state['results'][-1]['success'] is False
  assert state['modelCalls']==calls_before and urlparse(page.url).path=='/workspace'
  assert requests.get('http://127.0.0.1:3042/state',timeout=10).json()['site']['revision']==saved['site']['revision']
  assert not state['unexpectedWrites'],state['unexpectedWrites']
  record('Denied execution stops without model calls, parent fallback, publication or member-data writes')
  mode='publish';before=parent_state(page);frame=start(page)
  approve=page.get_by_role('button',name='Approve once',exact=True).locator('visible=true').first
  approve.wait_for(timeout=150000)
  unpublished=requests.get('http://127.0.0.1:3042/state',timeout=10).json()
  assert unpublished['site']['publishedRevision'] is None
  assert requests.get('http://127.0.0.1:3042/public',timeout=10).status_code==404
  approve.click()
  page.wait_for_function("!document.querySelector('iframe[data-agent-execution-frame]')",timeout=150000)
  publication=requests.get('http://127.0.0.1:3042/state',timeout=10).json()['site']
  assert publication['publishedRevision']==saved['site']['revision']
  assert publication['published']==publication['draft']
  assert state['results'][-1]['success'],state['results'][-1]
  after=parent_state(page);assert after['path']==before['path'] and after['panels']==before['panels']
  visitor=browser.new_context();public_page=visitor.new_page()
  public_page.goto('http://127.0.0.1:3042/public',wait_until='domcontentloaded')
  expect(public_page.locator('h1')).to_have_text('A thoughtful next step, made simple.')
  assert public_page.title()=='Home · Isolated website proof'
  visitor.close()
  assert not state['unexpectedWrites'],state['unexpectedWrites']
  record('Agent publishes from its isolated visual editor only after chat approval; signed-out visitor sees the exact saved publication',revision=publication['publishedRevision'],modelCalls=state['modelCalls'],persistence='memory-only fixture',parentUnchanged=True)
 except Exception:
  print(json.dumps({'mode':mode,'results':state['results'],'unexpectedWrites':state['unexpectedWrites'],'frames':[f.url for f in page.frames],'modelCalls':state['modelCalls']}),flush=True)
  # Never obscure the actual assertion error with a second screenshot timeout.
  raise
 finally:
  (OUT/'phase2-browser-results.json').write_text(json.dumps(report,indent=2))
  context.close()
