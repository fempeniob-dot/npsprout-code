"""Real DOM capture + real viewer/publisher. Isolated session authorization; no DB/model writes."""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
mode=sys.argv[1] if len(sys.argv)>1 else 'after'
bundle=(root/'snapshot-fixture.js').read_text()
report={'mode':mode,'checks':[],'databaseWrites':0,'modelCalls':0}
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.new_context(viewport={'width':1200,'height':900})
 errors=[]
 def handle(route):
  u=route.request.url
  if '/api/agent/live-feed' in u:
   route.fulfill(json={'userId':'fixture-user','channel':'snapshot-fixture-channel','session':{'executionId':'snapshot-fixture','agentId':'team-maildred','page':'/referrals/outreach','state':'running','startedAt':'2026-12-21T00:00:00Z'},'events':[]})
  elif u.endswith('/fixture.js'):route.fulfill(body=bundle,content_type='text/javascript')
  elif '/workspace' in u or '/referrals/outreach' in u:route.fulfill(body='<html><head><style>body{font-family:Arial;color:#14362a}section{padding:20px}header{display:flex;justify-content:space-between}button{padding:8px;margin:4px}svg{width:20px;height:20px}[data-feed-preview]{position:relative;width:100%;height:500px;background:#f6f7f5}[data-feed-preview] img{object-fit:contain}[data-feed-strip]{display:flex;height:45px}[data-feed-strip] button{position:relative;width:70px;height:40px}</style></head><body style="margin:0"><div id="root"></div><script>window.process={env:{}};</script><script src="/fixture.js"></script></body></html>',content_type='text/html')
  else:route.abort()
 context.route('**/*',handle)
 page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 source=context.new_page();source.on('pageerror',lambda e:(errors.append(str(e)),print('SOURCE ERROR',str(e),flush=True)))
 source.goto('http://localhost:3000/referrals/outreach?source');source.wait_for_function('window.ready')
 page.goto('http://localhost:3000/workspace');page.bring_to_front();page.wait_for_function('window.ready')
 page.evaluate("""()=>{window.received=[];window.watchChannel=new BroadcastChannel('snapshot-fixture-channel');window.watchChannel.onmessage=e=>{if(e.data.type==='frame')window.received.push({at:e.data.at,width:e.data.width,height:e.data.height,label:e.data.label});};}""")
 try:
  page.wait_for_function("document.querySelector('[data-feed-preview] img')?.naturalWidth>0",timeout=25000)
  report['checks'].append('actual redacted source screenshot rendered by real component')
  first=page.locator('[data-feed-preview] img').get_attribute('src')
  page.wait_for_timeout(16000)
  report['idleFrames']=page.evaluate('window.received.length')
  report['retained']=page.locator('[data-feed-preview] img').count()>0
  if mode=='after':
   assert report['idleFrames']<=1,report
   assert report['retained'],report
   report['checks'].append('no periodic image captures; screenshot remains after 12 seconds')
   source.evaluate('window.advance()')
   page.wait_for_function('(old)=>document.querySelector("[data-feed-preview] img")?.getAttribute("src")!==old',arg=first)
   report['checks'].append('action boundary produces changed screenshot')
   page.get_by_role('button',name='Refresh screenshot',exact=True).click()
   page.wait_for_function('window.received.length>=2')
   report['checks'].append('manual screenshot refresh')
   page.screenshot(path=str(root/'app-snapshot-proof.png'))
   source.evaluate("document.querySelector('main').setAttribute('data-sensitive-page',''); window.advance()")
   page.wait_for_function('!document.querySelector("[data-feed-preview] img")')
   assert page.locator('[data-feed-strip]').count()==0
   report['checks'].append('protected-page capture clears current image and history')
  report['errors']=errors
  assert not errors,errors
  report['passed']=True
 finally:
  (root/f'app-snapshot-{mode}.json').write_text(json.dumps(report,indent=2))
  print(json.dumps(report))
  context.close()
