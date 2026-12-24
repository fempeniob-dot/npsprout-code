import json,sys
from playwright.sync_api import sync_playwright
config=json.load(sys.stdin)
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.contexts[0]
 context.add_cookies([{'name':'next-auth.session-token','value':config['token'],'url':'http://localhost:3000','httpOnly':True,'sameSite':'Lax'}])
 page=context.new_page()
 page.set_default_timeout(60000)
 page.on('pageerror',lambda e:print('PAGE ERROR:',str(e)[:500],flush=True))
 page.goto('http://localhost:3000/website-builder/'+config['siteId']+'/stage',wait_until='domcontentloaded')
 page.wait_for_function('() => window.__visualBuilder && document.querySelector(".vb-title [role=status]")?.textContent.includes("Draft")')
 page.screenshot(path='../visual-builder-initial.png')
 print('EDITOR READY',page.url,flush=True)
 print(page.locator('.vb-app').inner_text()[:1500],flush=True)
