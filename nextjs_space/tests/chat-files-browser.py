"""Real browser upload and agent turn, temporary cloud files, in-memory persistence."""
import json,re,requests
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
state={'unexpectedWrites':[],'uploaded':False,'reply':None}
def handler(route):
 req=route.request;u=urlparse(req.url)
 if u.path.startswith('/api/ai-team/files') or u.path in ['/api/ai-team/step','/api/ai-team/conversation']:
  r=requests.request(req.method,'http://localhost:3042'+u.path+('?' + u.query if u.query else ''),headers={k:v for k,v in req.headers.items() if k.lower() not in ['host','content-length']},data=req.post_data,timeout=240,allow_redirects=False)
  if u.path=='/api/ai-team/files' and req.method=='POST' and r.status_code==200 and 'file' in r.json():state['uploaded']=True
  if u.path=='/api/ai-team/step' and r.status_code==200:state['reply']=r.json()
  return route.fulfill(status=r.status_code,headers={k:v for k,v in r.headers.items() if k.lower() not in ['content-length','transfer-encoding','connection']},body=r.content)
 if req.method not in ['GET','HEAD','OPTIONS']:
  if u.path not in ['/api/events','/api/errors','/api/streak']:state['unexpectedWrites'].append(u.path)
  return route.fulfill(status=200,content_type='application/json',body='{}')
 return route.continue_()
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222');context=browser.contexts[0];context.route('**/api/**',handler);page=context.new_page()
 try:
  page.goto('http://localhost:3000/workspace?file-check=attachments',wait_until='domcontentloaded');page.bring_to_front()
  page.get_by_role('tab',name=re.compile('^Webster')).first.click()
  page.get_by_role('button',name='More options',exact=True).locator('visible=true').first.click()
  page.get_by_role('menuitem',name='Upload files & photos',exact=True).click()
  page.get_by_label('Upload chat files',exact=True).wait_for(state='attached')
  print('READY for browser_upload_file: http://localhost:3000/workspace?file-check=attachments',flush=True)
  page.get_by_role('button',name='Remove qa-chat-upload.csv from message',exact=True).wait_for(timeout=240000)
  assert state['uploaded'],'Upload never completed'
  composer=page.get_by_placeholder('Message Webster…').locator('visible=true').first
  composer.fill('Read my attached CSV and tell me the exact name and city. Do not change anything. Do not delegate.');composer.press('Enter')
  page.wait_for_function("document.querySelectorAll('[data-chat-file]').length>0 && document.body.innerText.includes('read file')",timeout=180000)
  assert state['reply'] and 'read_file' in state['reply']['tools']
  assert 'Taylor' in state['reply']['text'] and 'Manila' in state['reply']['text']
  file=page.locator('[data-chat-file]').first
  with page.expect_download() as download:file.get_by_role('link',name='Download qa-chat-upload.csv').click()
  assert download.value.suggested_filename=='qa-chat-upload.csv'
  page.reload(wait_until='domcontentloaded');page.get_by_role('tab',name=re.compile('^Webster')).first.click()
  page.locator('[data-chat-file]').first.wait_for(timeout=30000)
  assert 'Taylor' in page.inner_text('body')
  page.get_by_role('button',name='More options',exact=True).locator('visible=true').first.click();page.get_by_role('menuitem',name='Add link or embed',exact=True).click()
  page.get_by_label('Link or embed code',exact=True).fill('<iframe src="https://example.com/book"></iframe>');page.get_by_role('button',name='Add to message',exact=True).click()
  assert composer.input_value()=='Source embed: https://example.com/book'
  assert not state['unexpectedWrites'],state['unexpectedWrites']
  page.screenshot(path=str(ROOT/'tests/chat-files-browser.png'))
  print(json.dumps({'uploaded':state['uploaded'],'readToolUsed':'read_file' in state['reply']['tools'],'answer':state['reply']['text'],'download':'qa-chat-upload.csv','reloadAttachment':True,'embedNormalized':True,'unexpectedWrites':state['unexpectedWrites']}),flush=True)
 finally:
  context.unroute('**/api/**',handler)
  requests.get('http://localhost:3042/shutdown',timeout=30)
