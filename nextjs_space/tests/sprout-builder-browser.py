import json, os, subprocess
from playwright.sync_api import sync_playwright, expect
ROOT='/home/ubuntu/marketing_app/nextjs_space'
def run(command, env=None):
    result=subprocess.run(['yarn','tsx','--require','dotenv/config','tests/sprout-builder-runtime.ts',command],cwd=ROOT,env=env,capture_output=True,text=True)
    if result.returncode: raise RuntimeError('Fixture command failed: '+result.stderr[-1500:])
    return result.stdout
fixture=json.loads(run('setup'))
env=dict(os.environ,SPROUT_QA_USER_ID=fixture['userId'])
base='http://localhost:3000'
path=f"/website-builder/{fixture['websiteId']}/stage"
api=f"/api/website-builder/{fixture['websiteId']}/save"
try:
  with sync_playwright() as p:
    browser=p.chromium.connect_over_cdp('http://localhost:9222')
    context=browser.new_context(viewport={'width':1440,'height':900})
    context.add_cookies([{'name':n,'value':fixture['token'],'domain':'localhost','path':'/','secure':n.startswith('__Secure-')} for n in ['next-auth.session-token','__Secure-next-auth.session-token']])
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+path,wait_until='domcontentloaded',timeout=90000)
    expect(page.locator('.sprout-section-card')).to_have_count(10,timeout=30000)
    page.get_by_title('Add Hero Banner',exact=True).click()
    heading=page.locator('#sprout-canvas .sprout-mainheading').first
    heading.dblclick()
    expect(heading).to_have_attribute('contenteditable','true')
    page.keyboard.type('Stage builder saved heading')
    page.locator('.sprout-builder-topbar').click(position={'x':600,'y':25})
    page.get_by_title('Add Divider',exact=True).click()
    sections=page.locator('#sprout-canvas > .sprout-section')
    expect(sections).to_have_count(2)
    # Real pointer drag of the grip, not direct DOM reordering.
    handle=sections.first.locator('.sprout-drag-handle')
    sections.first.hover()
    handle.drag_to(sections.nth(1),target_position={'x':100,'y':35})
    expect(sections.first.locator('.sprout-divider')).to_have_count(1)
    page.get_by_role('button',name='Preview',exact=True).click()
    expect(page.locator('.sprout-sidebar')).to_have_count(0)
    expect(page.locator('.sprout-builder-topbar')).not_to_be_visible()
    expect(page.locator('.sprout-drag-handle').first).not_to_be_visible()
    page.get_by_role('button',name='Return to editor').click()
    with page.expect_response(lambda r:r.url.endswith(api) and r.request.method=='POST') as saved:
      page.get_by_role('button',name='Save',exact=True).click()
    assert saved.value.status==200
    print(run('verify',env).strip())
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('.sprout-section-card')).to_have_count(10)
    expect(page.locator('#sprout-canvas')).to_contain_text('Stage builder saved heading')
    print('PASS browser: 10 cards, add Hero, inline edit, grip drag reorders, preview hides chrome, Save persists and reload restores')
    # Toolbar actions and stage sidebar filters.
    page.get_by_placeholder('Search sections...').fill('hero')
    expect(page.locator('.sprout-section-card')).to_have_count(1)
    page.get_by_placeholder('Search sections...').fill('')
    sections.first.click(position={'x':20,'y':20})
    page.locator('#sprout-toolbar [data-action="move-down"]').click()
    expect(sections.first.locator('.sprout-mainheading')).to_have_count(1)
    sections.first.click(position={'x':20,'y':20})
    page.locator('#sprout-toolbar [data-action="duplicate"]').click()
    expect(sections).to_have_count(3)
    sections.first.click(position={'x':20,'y':20})
    page.once('dialog',lambda dialog:dialog.accept('#e0f2ea'))
    page.locator('#sprout-toolbar [data-action="bg"]').click()
    assert 'rgb(224, 242, 234)' in (sections.first.get_attribute('style') or '')
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('#sprout-toolbar [data-action="delete"]').click()
    expect(sections).to_have_count(2)
    page.locator('#sprout-canvas .sprout-mainheading').click()
    page.locator('#sprout-toolbar [data-action="duplicate-el"]').click()
    expect(page.locator('#sprout-canvas .sprout-mainheading')).to_have_count(2)
    page.locator('#sprout-toolbar [data-action="delete-el"]').click()
    expect(page.locator('#sprout-canvas .sprout-mainheading')).to_have_count(1)
    print('PASS section move/duplicate/background/delete and element duplicate/delete; search filters cards')
    # Foreign IDs, invalid bodies and auth checks must not modify saved HTML.
    assert context.request.post(base+'/api/website-builder/not-owned/save',data={'html':''}).status==404
    assert context.request.post(base+api,data={'html':42}).status==400
    assert context.request.post(base+api,data={'html':''},headers={'Origin':'https://other.invalid'}).status==403
    foreign=page.goto(base+'/website-builder/not-owned/stage',wait_until='domcontentloaded')
    assert foreign.status==404
    anon=browser.new_context()
    assert anon.request.post(base+api,data={'html':''}).status==401
    anon.close()
    context.add_cookies([{'name':n,'value':fixture['previewToken'],'domain':'localhost','path':'/','secure':n.startswith('__Secure-')} for n in ['next-auth.session-token','__Secure-next-auth.session-token']])
    assert context.request.post(base+api,data={'html':''}).status==403
    context.add_cookies([{'name':n,'value':fixture['token'],'domain':'localhost','path':'/','secure':n.startswith('__Secure-')} for n in ['next-auth.session-token','__Secure-next-auth.session-token']])
    assert context.request.post(base+api,data={'html':''}).status==200
    page.goto(base+path,wait_until='domcontentloaded')
    expect(page.locator('#sprout-canvas > .sprout-section')).to_have_count(0)
    page.set_viewport_size({'width':390,'height':844})
    expect(page.get_by_role('button',name='Save',exact=True)).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print('PASS access: anonymous 401; foreign website/page 404; account-preview and cross-origin saves 403; empty save reload; mobile controls fit')
    assert not errors, errors
    context.close()
finally:
  print(run('cleanup',env).strip())
