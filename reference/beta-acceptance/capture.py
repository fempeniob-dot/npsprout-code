from playwright.sync_api import sync_playwright
from pathlib import Path
import json,requests
OUT=Path(__file__).parent
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222');page=next(p for c in b.contexts for p in c.pages if p.url=='http://localhost:3046/harness')
 frame=page.frames[1]
 try:frame.wait_for_function('!!window.acceptanceResult',timeout=900000)
 except Exception as e:
  frame.evaluate('window.acceptanceHandle?.stop()');print('TIMEOUT',str(e)[:120])
 result=frame.evaluate('({result:window.acceptanceResult,events:window.acceptanceEvents})');(OUT/'webster-result.json').write_text(json.dumps(result,indent=2))
 print(json.dumps(result.get('result'),indent=2),flush=True)
 site=requests.get('http://127.0.0.1:3042/state').json()['site'];(OUT/'webster-saved-document.json').write_text(json.dumps(site['draft'],indent=2))
 print('Saved revision',site['revision'],'published',site['publishedRevision'])
 frame.get_by_role('button',name='Preview',exact=True).click();preview=frame.locator('iframe[title="Website visitor preview"]');preview.wait_for();inner=preview.element_handle().content_frame();inner.wait_for_load_state('domcontentloaded');inner.wait_for_function('document.body.scrollHeight>100')
 # Standalone render of the exact saved preview HTML for full-page evidence.
 html=inner.content();(OUT/'webster-saved-preview.html').write_text(html)
 display=b.contexts[0].new_page()
 for width,label in [(1280,'desktop'),(390,'phone')]:
  display.set_viewport_size({'width':width,'height':900});display.set_content(html,wait_until='load');display.screenshot(path=str(OUT/f'webster-{label}.png'),full_page=True)
 display.close();frame.get_by_role('button',name='Back to editor',exact=True).click()
