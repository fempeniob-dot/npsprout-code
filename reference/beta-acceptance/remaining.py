from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json
OUT=Path(__file__).parent
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222');page=next(p for c in b.contexts for p in c.pages if p.url=='http://localhost:3046/harness');f=page.frames[1];page.set_default_timeout(10000)
 # The fieldset uses display:contents. Read the actual disabled input's gray styling, not the wrapper opacity.
 f.evaluate('()=>{const e=window.__visualBuilder,p=e.Pages.getAll().find(p=>p.getName()==="Manual acceptance copy");e.Pages.select(p);e.select(p.getMainComponent().find("h1")[0]);}')
 if f.get_by_role('button',name='Lock',exact=True).count():f.get_by_role('button',name='Lock',exact=True).click()
 expect(f.get_by_label('Font Size',exact=True)).to_be_disabled();gray=f.get_by_label('Font Size',exact=True).evaluate('e=>getComputedStyle(e).opacity');assert gray=='0.55';f.get_by_role('button',name='Unlock',exact=True).click();expect(f.get_by_label('Font Size',exact=True)).to_be_enabled()
 print('PASS locked settings: disabled input opacity',gray,'then enabled after Unlock',flush=True)
 # Preview scroll uses its document's actual scroll container, not an assumed window scroller.
 f.get_by_role('button',name='Desktop view',exact=True).click();f.get_by_role('button',name='Preview',exact=True).click();v=f.locator('iframe[title="Website visitor preview"]').element_handle().content_frame();v.wait_for_function('!!document.querySelector("#acceptance-header")')
 info=v.evaluate('()=>({innerHeight,scrollHeight:document.documentElement.scrollHeight,bodyHeight:document.body.scrollHeight,htmlStyle:getComputedStyle(document.documentElement).overflow,bodyStyle:getComputedStyle(document.body).overflow,header:{position:getComputedStyle(document.querySelector("#acceptance-header")).position,top:getComputedStyle(document.querySelector("#acceptance-header")).top}})');print('Preview geometry',json.dumps(info),flush=True)
 v.locator('[data-vb-section="Contact"]').scroll_into_view_if_needed();measurement=v.locator('#acceptance-header').evaluate('e=>({top:e.getBoundingClientRect().top,scrollY,bodyScroll:document.body.scrollTop,docScroll:document.documentElement.scrollTop})');print('Sticky measurement',json.dumps(measurement),flush=True)
 assert measurement['top']==0 and max(measurement['scrollY'],measurement['bodyScroll'],measurement['docScroll'])>0
 print('PASS sticky header stays at zero after actual preview scroll',flush=True)
 page.screenshot(path=str(OUT/'sticky-preview.png'));f.get_by_role('button',name='Back to editor',exact=True).click()
 checks=json.loads((OUT/'manual-results.json').read_text())
 for c in checks:
  if 'Sticky' in c['check']:c.update(passed=True,evidence=measurement);c.pop('error',None)
  if 'Locked' in c['check']:c.update(passed=True,evidence={'disabledInputOpacity':gray,'enabledAfterUnlock':True});c.pop('error',None)
 (OUT/'manual-results.json').write_text(json.dumps(checks,indent=2))
