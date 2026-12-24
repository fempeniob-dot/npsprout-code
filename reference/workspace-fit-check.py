"""Read-only acceptance of actual workspace: existing login, isolated local UI state, no task writes."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path('/home/ubuntu/marketing_app/reference')
results=[]
def record(name, data=True):
    results.append({'check':name,'result':data})
    (ROOT/'workspace-fit-results.json').write_text(json.dumps(results,indent=2))
    print('PASS',name,data,flush=True)
with sync_playwright() as p:
    browser=p.chromium.connect_over_cdp('http://localhost:9222')
    base=next(c for c in browser.contexts if any('localhost:3000/workspace' in pg.url for pg in c.pages))
    isolated_browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
    ctx=isolated_browser.new_context(storage_state=base.storage_state(),viewport={'width':1354,'height':590},device_scale_factor=1,reduced_motion='reduce')
    blocked=[]; errors=[]
    def guard(route):
        if route.request.method not in ['GET','HEAD','OPTIONS']:
            blocked.append(route.request.url.split('?')[0]);route.fulfill(status=200,content_type='application/json',body='{}')
        else: route.continue_()
    ctx.route('**/api/**',guard)
    page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded',timeout=60000)
        assert page.evaluate('({w:innerWidth,h:innerHeight})')=={'w':1354,'h':590}
        page.locator('[data-agent-bubble="sage"]').wait_for(timeout=60000)
        page.locator('[data-agent-bubble="sage"]').click()
        page.locator('[data-agent-workspace]:visible').wait_for(timeout=15000)
        # Normalize presentation only, in this disposable context.
        for name in ['Webster','Maildred','Revi','Ava','Desi']:
            close=page.get_by_role('button',name=f'Close {name} panel',exact=True)
            if close.is_visible(): close.click()
        for name in ['Webster','Maildred','Revi','Ava']:
            menu=page.locator('[data-add-teammate]:visible');menu.locator('summary').click();menu.get_by_role('button',name=f'Add {name}',exact=True).click()
        assert page.locator('[data-agent-window]:visible').count()==5
        assert page.get_by_label('Panel height',exact=True).count()==0
        assert page.get_by_label('Column split',exact=True).count()==0
        assert page.locator('[data-team-heading] [data-add-teammate]').is_visible()
        page.locator('[data-agent-grid]').evaluate('(e)=>e.scrollTop=0')
        page.wait_for_timeout(400)
        panels=page.locator('[data-agent-window]:visible')
        metrics=panels.evaluate_all('''es=>es.map(e=>{const b=e.getBoundingClientRect(),g=document.querySelector('[data-agent-grid]').getBoundingClientRect();const c=e.querySelector('[data-agent-composer]'),s=e.querySelector('[data-agent-skill-cards]');return {id:e.dataset.agentWindow,height:b.height,gridHeight:g.height,top:b.top,bottom:b.bottom,gridTop:g.top,gridBottom:g.bottom,composerBottom:c?.getBoundingClientRect().bottom,skillsBottom:s?.getBoundingClientRect().bottom,border:getComputedStyle(e).borderColor,header:getComputedStyle(e.querySelector('header')).backgroundColor};})''')
        for row in metrics:
            assert row['height'] <= row['gridHeight'],row
            if row.get('composerBottom'): assert row['composerBottom']<=row['bottom']+1,row
            if row.get('skillsBottom'): assert row['skillsBottom']<=row['bottom']+1,row
        assert len(set(row['header'] for row in metrics))==5
        record('Five panels: adaptive rows, composers and skill cards inside their panels at screenshot dimensions',metrics)
        page.screenshot(path=str(ROOT/'workspace-fit-desktop.png'))
        # All six dock mascots stay within viewport; dock not clipped.
        rail=page.locator('[data-agent-rail]')
        dock=rail.locator('[data-mascot-drop="dock"]')
        dockMetrics=dock.evaluate('(e)=>({client:e.clientHeight,scroll:e.scrollHeight,top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom})')
        assert dockMetrics['bottom']<=590 and dockMetrics['top']>=0,dockMetrics
        assert dockMetrics['scroll']<=dockMetrics['client']+1,dockMetrics
        record('Full team dock fits without scrolling at screenshot height',dockMetrics)
        sprout=page.locator('[data-agent-window="sage"]')
        draft=sprout.get_by_role('textbox',name='Message Sprout',exact=True); draft.fill('Unsent layout acceptance draft')
        sprout.get_by_role('button',name='Monitor Sprout',exact=True).click()
        assert not draft.is_visible()
        assert page.locator('[data-agent-window="webster"] [data-agent-private]').is_visible()
        sprout.get_by_role('button',name='Back to Sprout chat',exact=True).click()
        assert draft.input_value()=='Unsent layout acceptance draft'
        sprout.get_by_role('button',name='Teach me a skill',exact=False).click()
        assert sprout.get_by_role('region',name='Teach me a skill',exact=True).is_visible()
        sprout.get_by_role('button',name='Close skill teaching',exact=True).click()
        draft.fill('')
        assert page.locator('[data-agent-window="ava"] textarea').count()==0
        assert page.get_by_role('button',name='Monitor Ava',exact=True).count()==0
        record('Per-agent monitor toggle and teaching panel preserve unsent draft; Ava standby')
        for width,height in [(1440,900),(390,844),(390,460)]:
            page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(300)
            assert page.evaluate('({w:innerWidth,h:innerHeight})')=={'w':width,'h':height}
            if width<768:
                page.get_by_label('Current teammate',exact=True).select_option('sage')
                assert page.locator('[data-agent-window]:visible').count()==1
            draft.scroll_into_view_if_needed()
            rect=draft.bounding_box();assert rect and rect['y']>=0 and rect['y']+rect['height']<=height+1,rect
            page.screenshot(path=str(ROOT/f'workspace-fit-{width}x{height}.png'))
            record(f'Composer reachable at {width}x{height}',rect)
        assert not errors,errors
        assert not any('/teach' in x or '/chat' in x or '/step' in x for x in blocked),blocked
        record('No uncaught page errors or attempted task/teaching writes',{'blockedNonReadRequests':len(blocked)})
    except Exception:
        page.screenshot(path=str(ROOT/'workspace-fit-failure.png'))
        raise
    finally:
        ctx.close()
        isolated_browser.close()
