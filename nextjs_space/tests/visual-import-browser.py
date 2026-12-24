"""Read-only source fixture; all persistence is intercepted. Temporary mount required."""
import json,copy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
base=Path('/home/ubuntu/marketing_app')
data=json.loads((base/'.import-qa.json').read_text())
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.new_context(viewport={'width':1440,'height':1000})
 writes=[];errors=[];versions=[]
 def api(route):
  req=route.request
  if '/api/visual-builder/import-qa' not in req.url:route.fulfill(json={});return
  if req.method=='GET':route.fulfill(json=data);return
  body=req.post_data_json;writes.append(body['action'])
  if body['action'] in ['import','prepare-import','render']:
   r=context.request.post('http://localhost:3000/site/import-qa/render',data={'document':body['document']})
   result=r.json()
   if r.status!=200:print('VALIDATION ERROR',result,flush=True);route.fulfill(status=r.status,json=result);return
   if body['action']=='import':
    versions.append(copy.deepcopy(data['document']));data['document']=result['document'];data['revision']+=1
   result.update({'ok':True,'revision':data['revision']});route.fulfill(json=result);return
  if body['action']=='save':data['document']=body['document'];data['revision']+=1
  route.fulfill(json={'ok':True,'revision':data['revision']})
 context.route('**/api/**',api)
 page=context.new_page();page.set_default_timeout(45000)
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://localhost:3000/site/import-qa',wait_until='domcontentloaded')
 dialog=page.get_by_role('dialog',name='Match Edit Website',exact=True)
 expect(dialog).to_be_visible();dialog.get_by_role('button',name='Keep separate Builder draft').click()
 page.wait_for_function('!!window.__visualBuilder?.getWrapper()?.find("h1").length')
 assert 'import' not in writes
 print('PASS saved revision prompts; cancel retains existing draft without import',flush=True)
 page.reload(wait_until='domcontentloaded')
 page.get_by_role('dialog',name='Match Edit Website',exact=True).get_by_role('button',name='Preserve draft and match website').click()
 try:page.wait_for_function('!!window.__visualBuilder?.getWrapper()?.find(".pmh-site").length')
 except Exception:
  print('EDITOR ERRORS',page.locator('.vb-error').all_text_contents(),errors,flush=True);raise
 assert len(versions)==1
 assert data['document'].get('sourceDesign')
 (base/'.import-result.json').write_text(json.dumps(data['document']))
 frame=page.frame_locator('.gjs-frame')
 expect(frame.locator('h1').first).to_be_visible()
 page.screenshot(path=str(base/'import-builder-qa.png'))
 source=context.new_page();source.goto('http://localhost:3000/site/import-qa?source=1',wait_until='domcontentloaded')
 source.locator('.wb-draft-preview').evaluate('(el,width)=>{el.parentElement.style.width=width+"px"}',page.locator('.gjs-frame').evaluate('el=>el.clientWidth'))
 sf=source.frame_locator('iframe[title="Desktop draft preview"]')
 expect(sf.locator('h1').first).to_be_visible()
 sf.locator('img').first.evaluate('async el=>{await el.decode()}')
 source.screenshot(path=str(base/'import-source-qa.png'))
 def read(frame):
  return frame.locator('.pmh-site').evaluate('''el=>{const h=el.querySelector('h1');return {title:h.textContent,color:getComputedStyle(h).color,font:getComputedStyle(h).fontFamily,images:[...el.querySelectorAll('img')].map(i=>({src:i.getAttribute('src'),alt:i.alt})),nav:[...el.querySelectorAll('nav a')].filter(a=>!a.closest('[hidden]')).map(a=>a.textContent.trim()),links:[...el.querySelectorAll('a')].filter(a=>!a.closest('[hidden]')).map(a=>a.textContent.trim()),icons:[...el.querySelectorAll('svg')].map(s=>({namespace:s.namespaceURI,paths:s.querySelectorAll('path').length}))}}''')
 a=read(sf);b=read(frame)
 print('COMPARISON',json.dumps({'source':a,'builder':b}),flush=True)
 for key in ['title','color','font','images','nav','links','icons']:assert a[key]==b[key],key+' differs'
 page.reload(wait_until='domcontentloaded');page.wait_for_function('!!window.__visualBuilder?.getWrapper()?.find(".pmh-site").length')
 assert page.get_by_role('dialog',name='Match Edit Website',exact=True).count()==0
 assert len(versions)==1
 print('PASS imported content, heading color/font, image sources, navigation, links and reload; no repeat import',flush=True)
 assert not errors,errors
 context.close()
