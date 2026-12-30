"""Actual builder controls, actual save/render handlers, memory-only site."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json,requests,traceback
OUT=Path(__file__).parent;checks=[]
def record(name,fn):
 try:r=fn();checks.append({'check':name,'passed':True,'evidence':r});print('PASS',name,r,flush=True)
 except Exception as e:checks.append({'check':name,'passed':False,'error':str(e)[:1200]});print('FAIL',name,str(e)[:400],flush=True)
 finally:
  if f.get_by_role('button',name='Back to editor',exact=True).count():f.get_by_role('button',name='Back to editor',exact=True).click()
 (OUT/'manual-results.json').write_text(json.dumps(checks,indent=2))
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222');page=next(p for c in b.contexts for p in c.pages if p.url=='http://localhost:3046/harness');f=page.frames[1];page.set_viewport_size({'width':1440,'height':1000});page.set_default_timeout(15000)
 def saved():expect(f.locator('.vb-title [role="status"]')).to_contain_text('Saved',timeout=20000)
 def select(css):
  f.evaluate('(css)=>{const e=window.__visualBuilder,c=e.getWrapper().find(css)[0];if(!c)throw new Error("Missing fixture selection "+css);e.select(c);}',css)
 def preview():
  f.get_by_role('button',name='Preview',exact=True).click();q=f.locator('iframe[title="Website visitor preview"]');q.wait_for();v=q.element_handle().content_frame();v.wait_for_function('document.body.scrollHeight>100');return v
 def back():f.get_by_role('button',name='Back to editor',exact=True).click()
 if f.get_by_role('button',name='Back to editor',exact=True).count():f.get_by_role('button',name='Back to editor',exact=True).click()
 # Add a fresh manual-check page to this same synthetic website through the UI.
 f.get_by_role('button',name='Add page',exact=True).click();f.get_by_label('Page name',exact=True).fill('Manual acceptance');f.get_by_role('dialog').get_by_role('button',name='Add page',exact=True).click();saved()
 # Add-page normally contains a Hero. Remove just this synthetic page's initial section to check all three insert controls.
 f.evaluate('window.__visualBuilder.getWrapper().components().reset([])')
 def add_sections():
  f.get_by_role('button',name='Sections',exact=True).click()
  for category in ['Hero','About','Contact']:
   f.get_by_label('Section category',exact=True).select_option(category);f.locator('.vb-template').first.get_by_role('button',name='Insert',exact=False).click()
  saved();v=preview();out=[]
  for label,section in [('Let’s connect','Contact'),('Learn about us','About')]:
   link=v.get_by_role('link',name=label,exact=True);href=link.get_attribute('href');assert v.locator(href).get_attribute('data-vb-section')==section
   link.click();v.wait_for_function('(id)=>Math.abs(document.querySelector(id).getBoundingClientRect().top)<150 || scrollY>0',arg=href)
   out.append({'target':section,'link':href,'scrollY':v.evaluate('scrollY')})
  back();return out
 record('Hero, About and Contact inserted; both Hero anchors scroll',add_sections)
 def hide_show():
  select('[data-vb-section="About"] h2');before=f.evaluate('()=>{const e=window.__visualBuilder,c=e.getSelected(),w=e.Canvas.getWindow(),el=c.getEl(),r=el.getBoundingClientRect();return {display:w.getComputedStyle(el).display,width:r.width,height:r.height,parent:w.getComputedStyle(el.parentElement).display};}')
  f.get_by_role('button',name='Hide',exact=True).click();assert f.evaluate('window.__visualBuilder.getSelected().getEl().hasAttribute("data-vb-hidden")')
  f.get_by_role('button',name='Show',exact=True).click();after=f.evaluate('()=>{const e=window.__visualBuilder,c=e.getSelected(),w=e.Canvas.getWindow(),el=c.getEl(),r=el.getBoundingClientRect();return {display:w.getComputedStyle(el).display,width:r.width,height:r.height,parent:w.getComputedStyle(el.parentElement).display};}')
  assert before==after,(before,after);saved();return after
 record('Words beside photo: Hide then Show restores layout',hide_show)
 def slug():
  f.get_by_role('button',name='Pages',exact=True).click();f.get_by_label('URL slug',exact=True).fill('Our Services');f.get_by_label('URL slug',exact=True).press('Tab');expect(f.get_by_label('URL slug',exact=True)).to_have_value('our-services');saved();return f.evaluate('window.__visualBuilder.Pages.getSelected().get("slug")')
 record('Our Services saves as our-services',slug)
 def sticky():
  # Synthetic header setup; exercise Position UI and real visitor preview.
  f.evaluate('()=>{const e=window.__visualBuilder,c=e.getWrapper().components().add({tagName:"header",name:"Acceptance header",attributes:{id:"acceptance-header"},style:{background:"#ffffff",padding:"20px",color:"#19352a"},components:[{type:"text",tagName:"span",content:"Sample Care"}]},{at:0});e.select(c);}')
  f.get_by_label('Position',exact=True).select_option('sticky');saved();v=preview();v.evaluate('window.scrollTo(0,500)');v.wait_for_function('scrollY>=400');top=v.locator('#acceptance-header').evaluate('el=>Math.round(el.getBoundingClientRect().top)');assert top==0,top;back();return {'topAfterScroll':top}
 record('Sticky header stays at top in visitor preview',sticky)
 def link():
  select('[data-vb-section="Hero"] a');f.get_by_label('Link',exact=True).fill('www.google.com');f.get_by_label('Link',exact=True).press('Tab');expect(f.get_by_label('Link',exact=True)).to_have_value('https://www.google.com');saved();return f.evaluate('window.__visualBuilder.getSelected().getAttributes().href')
 record('Button web address normalization',link)
 def mobile_copy():
  select('[data-vb-section="Hero"] h1');f.get_by_role('button',name='Mobile view',exact=True).click();f.get_by_label('Font Size',exact=True).fill('27px');f.get_by_label('Font Size',exact=True).press('Tab');saved();f.get_by_role('button',name='Pages',exact=True).click();f.get_by_role('button',name='Duplicate page',exact=True).click();saved();select('[data-vb-section="Hero"] h1');expect(f.get_by_label('Font Size',exact=True)).to_have_value('27px');v=preview();size=v.locator('[data-vb-section="Hero"] h1').evaluate('e=>getComputedStyle(e).fontSize');assert size=='27px',size;back();return {'copiedPhoneFontSize':size}
 record('Duplicate page retains phone font size',mobile_copy)
 def locked():
  select('[data-vb-section="Hero"] h1');f.get_by_role('button',name='Lock',exact=True).click();expect(f.get_by_label('Font Size',exact=True)).to_be_disabled();opacity=f.locator('.vb-lockable').evaluate('e=>getComputedStyle(e).opacity');assert float(opacity)<1,opacity;f.get_by_role('button',name='Unlock',exact=True).click();expect(f.get_by_label('Font Size',exact=True)).to_be_enabled();saved();return {'disabledOpacity':opacity,'enabledAfterUnlock':True}
 record('Locked settings disabled and gray until unlock',locked)
 page.screenshot(path=str(OUT/'manual-editor.png'),full_page=True)
 print('Final published revision:',requests.get('http://127.0.0.1:3042/state').json()['site']['publishedRevision'])
