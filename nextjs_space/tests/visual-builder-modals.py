"""Isolated UI test; requires temporary dev-only /site/modal-qa mount. No database writes."""
import json
from playwright.sync_api import sync_playwright

def document():
 return {'version':1,'name':'Modal QA','homePage':'home','context':{},'tokens':{},'reusable':[],'project':{'pages':[{'id':'home','name':'Home','slug':'','visible':True,'frames':[{'component':{'type':'wrapper','components':[{'tagName':'section','name':'QA section','vbSection':'Hero','components':[{'type':'text','tagName':'h1','content':'Modal QA'},{'type':'image','attributes':{'src':'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','alt':'QA'}}]}]}}]}],'styles':[]}}

with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.new_context(viewport={'width':1440,'height':900})
 page=context.new_page()
 page.set_default_timeout(45000)
 native=[]
 page.on('dialog',lambda d:(native.append(d.type),d.dismiss()))
 writes=[]
 def api(route):
  req=route.request
  if '/api/visual-builder/modal-qa' not in req.url:
   route.fulfill(json={});return
  if req.method=='POST':
   body=req.post_data_json;writes.append(body)
   route.fulfill(json={'ok':True,'revision':1});return
  if req.url.endswith('/media'):
   route.fulfill(json={'assets':[{'id':'qa-asset','name':'QA media','contentType':'video/mp4','url':''}]});return
  route.fulfill(json={'document':document(),'revision':0,'slug':'modal-qa'})
 context.route('**/api/**',api)
 page.goto('http://localhost:3000/site/modal-qa',wait_until='domcontentloaded')
 page.wait_for_function('!!window.__visualBuilder')
 add=page.get_by_role('button',name='Add page',exact=True)
 add.click()
 modal=page.get_by_role('dialog',name='Add page',exact=True)
 assert modal.get_by_role('button',name='Add page',exact=True).is_disabled()
 modal.get_by_label('Page name').fill('   ')
 assert modal.get_by_role('button',name='Add page',exact=True).is_disabled()
 page.keyboard.press('Escape')
 assert page.get_by_role('dialog').count()==0
 add.click();modal.get_by_label('Page name').fill('About QA')
 page.screenshot(path='/home/ubuntu/marketing_app/modal-qa.png')
 modal.get_by_role('button',name='Add page',exact=True).click()
 page.wait_for_function("window.__visualBuilder.Pages.getAll().some(p=>p.getName()==='About QA')")
 page.get_by_role('button',name='Pages',exact=True).click()
 page.get_by_role('button',name='Delete page',exact=True).click()
 page.get_by_role('dialog',name='Delete page?').get_by_role('button',name='Cancel',exact=True).click()
 assert page.evaluate('window.__visualBuilder.Pages.getAll().length')==2
 page.get_by_role('button',name='Delete page',exact=True).click()
 page.get_by_role('dialog',name='Delete page?').get_by_role('button',name='Delete page',exact=True).click()
 assert page.evaluate('window.__visualBuilder.Pages.getAll().length')==1
 print('PASS add page: empty/whitespace guard, Escape, confirm; delete page: cancel/confirm',flush=True)
 page.evaluate("() => { window.__visualBuilder.select(window.__visualBuilder.getWrapper().components().at(0)); }")
 page.get_by_role('button',name='Save section to library',exact=True).click()
 dialog=page.get_by_role('dialog',name='Save section to library',exact=True)
 dialog.get_by_label('Reusable section name').fill('Saved QA')
 dialog.get_by_role('button',name='Save section',exact=True).click()
 page.get_by_role('button',name='Sections',exact=True).click()
 page.get_by_label('Section category').select_option('Saved')
 assert page.locator('.vb-template').filter(has_text='Saved QA').count()==1
 page.evaluate("() => { window.__visualBuilder.select(window.__visualBuilder.getWrapper().find('img')[0]); }")
 page.get_by_role('button',name='Add image link',exact=True).click()
 dialog=page.get_by_role('dialog',name='Add image link',exact=True)
 dialog.get_by_label('Image link').fill('#contact')
 dialog.get_by_role('button',name='Add link',exact=True).click()
 assert page.evaluate("window.__visualBuilder.getWrapper().find('img')[0].parent().getAttributes().href")=='#contact'
 print('PASS reusable section and image link modal submissions',flush=True)
 page.get_by_role('button',name='Media',exact=True).click()
 page.get_by_role('button',name='Delete',exact=True).click()
 page.get_by_role('dialog',name='Delete media?',exact=True).get_by_role('button',name='Cancel',exact=True).click()
 assert not any(b.get('action')=='delete' for b in writes)
 page.get_by_role('button',name='Delete',exact=True).click()
 page.get_by_role('dialog',name='Delete media?',exact=True).get_by_role('button',name='Delete media',exact=True).click()
 page.wait_for_function('!document.querySelector("[role=dialog]")')
 assert any(b.get('action')=='delete' for b in writes)
 page.get_by_label('Website name').fill('Unsaved QA')
 page.get_by_role('button',name='Exit editor',exact=True).click()
 page.get_by_role('dialog',name='Leave the editor?',exact=True).get_by_role('button',name='Cancel',exact=True).click()
 assert '/site/modal-qa' in page.url
 print('PASS media cancel/confirm (mocked); exit cancel',flush=True)
 # Open a separate isolated page to test initialization paused for draft recovery.
 recovery=context.new_page()
 recovery.add_init_script('localStorage.setItem("visual-draft:modal-qa",JSON.stringify('+json.dumps({'revision':0,'document':document()})+'))')
 recovery.goto('http://localhost:3000/site/modal-qa',wait_until='domcontentloaded')
 recovery.get_by_role('dialog',name='Recover unsaved changes?',exact=True).get_by_role('button',name='Recover draft',exact=True).click()
 recovery.wait_for_function('!!window.__visualBuilder')
 assert not native
 print('PASS recovery modal; no native prompts or confirmations fired',flush=True)
 context.close()
