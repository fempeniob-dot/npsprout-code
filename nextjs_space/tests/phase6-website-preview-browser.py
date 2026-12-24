"""Phase 6 real chat/editor/preview with actual builder+preview routes over a memory fixture.
No real model calls; every app API mutation intercepted. Requires fixture on loopback 3042.
"""
import copy, json, runpy, time
from pathlib import Path
from urllib.parse import urlparse
import requests
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT.parent/'reference/orchestrator-v3'
base=runpy.run_path(str(ROOT/'tests/workspace-control-browser.py')); state=base['state']; state['mode']='wait'; SITE=base['SITE']
checks=[]; previews=[]; deny=False; save_denied=False

def record(name, **evidence):
 checks.append({'check':name,**evidence});print('PASS '+name,flush=True)
def memory():return requests.get('http://127.0.0.1:3042/state',timeout=20).json()['site']
def save(document,revision):
 r=requests.post('http://127.0.0.1:3042/visual',json={'action':'save','document':document,'revision':revision},timeout=20);r.raise_for_status();return r.json()['revision']
def handler(route):
 req=route.request; parsed=urlparse(req.url); path=parsed.path
 if path=='/agent-website-preview':
  previews.append(parsed.query)
  if deny:return base['reply'](route,{'error':'Fixture access revoked'},403)
  response=requests.get('http://127.0.0.1:3042/preview?'+parsed.query,timeout=20)
  return route.fulfill(status=response.status_code,content_type=response.headers.get('content-type','application/json'),body=response.text)
 if path=='/api/ai-team/conversation':return base['reply'](route,{'conversationId':None,'messages':[]})
 if path=='/api/ai-team/step':return base['reply'](route,{'conversationId':'phase6','agentId':'webster','messageId':'phase6-task','kind':'page_task','text':'Inspecting the visual builder in my work area.','task':'Inspect this editor and wait. Do not change anything.','path':f'/website-builder/{SITE}/stage','autoRun':True,'autoRunUntil':int(time.time()*1000)+600000})
 if path==f'/api/visual-builder/{SITE}':
  body=req.post_data_json if req.method=='POST' else None
  if save_denied and body and body.get('action')=='save':return base['reply'](route,{'error':'Fixture save denied'},403)
  response=requests.request(req.method,'http://127.0.0.1:3042/visual',json=body,timeout=20);data=response.json();data.pop('sourceSettings',None)
  return base['reply'](route,data,response.status_code)
 return base['handler'](route)
def bounds(panel):return panel.evaluate('(e)=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)}')
def usable(panel):return panel.evaluate('''e=>{const p=e.getBoundingClientRect(),c=e.querySelector('[data-agent-composer]').getBoundingClientRect(),m=e.querySelector('[data-agent-messages]').getBoundingClientRect(),w=e.querySelector('[data-chat-work]').getBoundingClientRect();return c.bottom<=p.bottom+1&&c.top>=p.top&&m.height>=60&&w.height<=p.height*.55&&e.scrollWidth<=e.clientWidth+1}''')
requests.post('http://127.0.0.1:3042/reset',timeout=20).raise_for_status()
site=memory();document=copy.deepcopy(site['draft']);about=copy.deepcopy(document['project']['pages'][0]);about.update(id='second',name='Second page',slug='second');document['project']['pages'].append(about);revision=save(document,site['revision'])
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 ctx=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000},reduced_motion='reduce')
 auth=ctx.request.get('http://localhost:3000/api/auth/session').json();assert auth.get('user',{}).get('id'),'Signed-in session required; no live-data fallback'
 base['handler'].__globals__['USER']=auth['user']['id'];ctx.route('**/api/**',handler);ctx.route('**/agent-website-preview*',handler)
 page=ctx.new_page();page.set_default_timeout(30000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));passed=False
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded');page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
  for agent in ['sage','webster']:page.evaluate("id=>window.dispatchEvent(new CustomEvent('np:open-ai-team',{detail:{agent:id}}))",agent)
  sprout=page.get_by_placeholder('Message Sprout…');sprout.fill('Preserve Sprout draft')
  panel=page.locator('[data-agent-window="webster"]');composer=panel.get_by_placeholder('Message Webster…');composer.fill('Preserve Webster draft')
  work=panel.locator('[data-chat-work]');preview=work.locator('[data-website-preview]');expect(work).to_have_attribute('data-open','true');expect(preview).to_have_attribute('data-draft-revision',str(revision),timeout=60000)
  initial_bounds=bounds(panel);assert usable(panel);assert preview.locator('iframe').get_attribute('sandbox')=='allow-same-origin'
  record('Website preview opens by default inside bounded chat',revision=revision)
  # Direct committed revision refresh uses the real save/renderer contract, not a fake event payload.
  site=memory();document=site['draft'];document['project']['pages'][0]['frames'][0]['component']['components'][3]['components'][0]['components'][0]['components'][0]['components'][0]['content']='Committed contact update'
  revision=save(document,site['revision']);expect(preview).to_have_attribute('data-draft-revision',str(revision),timeout=20000)
  rendered=preview.locator('iframe').element_handle().content_frame();expect(rendered.locator('#contact h2')).to_have_text('Committed contact update')
  assert rendered.evaluate('scrollY')>0,'Changed section should be brought into view'
  assert bounds(panel)==initial_bounds and composer.input_value()=='Preserve Webster draft' and sprout.input_value()=='Preserve Sprout draft'
  assert work.locator('[data-feed-pointer]').count()==0
  record('Committed direct change refreshes actual saved output and affected section without fake browser activity',revision=revision)
  work.get_by_role('button',name='Hide work',exact=True).click();count=len(previews)
  page.wait_for_timeout(5500);assert len(previews)==count,'Hidden view must stop polling'
  work.get_by_role('button',name='Show work',exact=True).click();expect(preview).to_have_attribute('data-draft-revision',str(revision))
  # Real work frame, scripted waiting planner, actual browser edits through the existing editor.
  composer.fill('Inspect the saved website');composer.press('Enter');composer.fill('Keep next correction')
  frame_element=page.locator('iframe[data-agent-execution-frame]');expect(frame_element).to_have_count(1,timeout=60000)
  frame=frame_element.element_handle().content_frame();expect(frame.get_by_label('Website name',exact=True)).to_have_value(document['name'],timeout=60000)
  frame.get_by_label('Current page',exact=True).select_option('second')
  expect(preview.get_by_label('Preview page',exact=True)).to_have_value('second',timeout=20000)
  frame.get_by_label('Website name',exact=True).fill('Phase six saved browser edit')
  expect(frame.locator('.vb-title [role="status"]')).to_contain_text('Saved',timeout=20000)
  revision=memory()['revision'];expect(preview).to_have_attribute('data-draft-revision',str(revision),timeout=20000)
  expect(preview.locator('iframe')).to_be_attached();rendered=preview.locator('iframe').element_handle().content_frame()
  assert rendered.title()=='Second page · Phase six saved browser edit'
  assert bounds(panel)==initial_bounds and composer.input_value()=='Keep next correction' and sprout.input_value()=='Preserve Sprout draft'
  record('Assigned editor page hint and browser edit/save refresh the matching chat preview',revision=revision,page='second')
  # A forged parent hint must not change the preview page.
  page.evaluate("({site})=>window.postMessage({type:'np-website-preview-hint-v1',taskId:'phase6-task',websiteId:site,pageId:'home',sectionId:'',revision:999},location.origin)",{'site':SITE})
  page.wait_for_timeout(250);expect(preview.get_by_label('Preview page',exact=True)).to_have_value('second')
  save_denied=True;frame.get_by_label('Website name',exact=True).fill('Unsaved must not appear')
  expect(frame.locator('.vb-title [role="status"]')).to_contain_text('Save Failed',timeout=20000)
  preview.get_by_role('button',name='Refresh preview',exact=True).click();expect(preview).to_have_attribute('data-draft-revision',str(revision))
  assert memory()['draft']['name']=='Phase six saved browser edit';assert rendered.title()=='Second page · Phase six saved browser edit'
  record('Failed save retains committed revision; forged parent hints ignored')
  with page.expect_response(lambda r:urlparse(r.url).path=='/api/ai-team/page-agent/result'):
   panel.locator('[data-agent-messages]').get_by_role('button',name='Stop',exact=True).click()
  expect(frame_element).to_have_count(0)
  save_denied=False
  # Fresh editor read confirms the same saved name without publishing.
  page.evaluate("site=>{for(const key of Object.keys(localStorage))if(key.startsWith('visual-recovery:'+site+':'))localStorage.removeItem(key)}",SITE)
  verify=ctx.new_page();verify.goto(f'http://localhost:3000/website-builder/{SITE}/stage',wait_until='domcontentloaded')
  # Clear only fixture-local recovery from the disposable context before loading.
  if verify.get_by_role('dialog',name='Recover unsaved changes?').count():verify.get_by_role('button',name='Use saved draft',exact=True).click()
  expect(verify.get_by_label('Website name',exact=True)).to_have_value('Phase six saved browser edit',timeout=60000);verify.close(run_before_unload=False)
  assert memory()['publishedRevision'] is None
  page.set_viewport_size({'width':390,'height':844});page.get_by_label('Current teammate',exact=True).select_option('webster')
  work.get_by_role('button',name='Larger view',exact=True).click();assert usable(panel)
  assert composer.input_value()=='Keep next correction';work.get_by_role('button',name='Compact view',exact=True).click()
  record('Fresh editor reload confirms saved draft; phone viewport keeps composer and conversation bounded; no publication',revision=revision)
  deny=True;preview.get_by_role('button',name='Refresh preview',exact=True).click();expect(preview).to_contain_text('Fixture access revoked');expect(preview.locator('iframe')).to_have_count(0)
  deny=False;preview.get_by_role('button',name='Refresh preview',exact=True).click();expect(preview).to_have_attribute('data-draft-revision',str(revision),timeout=20000)
  assert not errors,errors;assert not state['unexpectedWrites'],state['unexpectedWrites'];assert state['modelCalls']==0
  record('Access revocation clears private preview; retry restores only server-authorized output; zero model calls or member writes')
  passed=True
 finally:
  (OUT/'phase6-browser-results.json').write_text(json.dumps({'passed':passed,'checks':checks,'errors':errors,'unexpectedWrites':state['unexpectedWrites'],'realModelCalls':state['modelCalls']},indent=2));ctx.close()
