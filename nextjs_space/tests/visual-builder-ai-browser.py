from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 b=p.chromium.connect_over_cdp('http://localhost:9222');page=next(x for x in b.contexts[0].pages if '/stage' in x.url);page.set_default_timeout(30000)
 frame=page.frame_locator('.gjs-frame')
 frame.locator('h1').first.click()
 page.get_by_role('button',name='AI Suggest · Hero',exact=False).click()
 dialog=page.get_by_role('dialog',name='Section AI Suggest')
 dialog.get_by_label('AI custom instructions').fill('Create a more modern healthcare hero. Keep the verified heading facts. Do not invent any credentials.')
 with page.expect_response(lambda r:'/ai' in r.url and r.request.method=='POST',timeout=180000) as response:
  dialog.get_by_role('button',name='Generate 3 variations').click()
 assert response.value.status==200,(response.value.status,response.value.text()[:300])
 expect(dialog.locator('.vb-variations button')).to_have_count(3)
 expect(dialog.frame_locator('iframe').locator('section')).to_have_count(1,timeout=30000)
 original=frame.locator('section').first.text_content()
 original_tree=page.evaluate('() => JSON.stringify(window.__visualBuilder.getProjectData())')
 dialog.get_by_role('button',name='Apply selected changes').click()
 expect(dialog).not_to_be_visible()
 assert page.evaluate('() => JSON.stringify(window.__visualBuilder.getProjectData())')!=original_tree
 page.get_by_role('button',name='Undo',exact=True).click()
 assert frame.locator('section').first.text_content()==original
 print('PASS real Hero AI: three variations, rendered preview, apply and undo.',flush=True)
 frame.locator('h1').first.click();page.get_by_role('button',name='AI Suggest · Hero',exact=False).click()
 with page.expect_response(lambda r:'/ai' in r.url and r.request.method=='POST',timeout=180000) as response:
  dialog.get_by_role('button',name='Generate 3 variations').click()
 assert response.value.status==200
 with page.expect_response(lambda r:'/ai' in r.url and r.request.method=='POST',timeout=180000) as response:
  dialog.get_by_role('button',name='Generate more variations').click()
 assert response.value.status==200
 expect(dialog.locator('.vb-variations button')).to_have_count(6)
 dialog.get_by_role('button',name='Cancel',exact=True).click()
 print('PASS regeneration retains earlier suggestions.',flush=True)
 frame.locator('#about h2').click();page.get_by_role('button',name='AI Suggest · About',exact=False).click()
 dialog.get_by_label('AI action',exact=True).select_option('Rewrite Content')
 dialog.get_by_label('AI custom instructions').fill('Make the About section shorter and warmer. Keep unknown facts as TBD.')
 before=page.evaluate('() => JSON.stringify(window.__visualBuilder.getCss())')
 with page.expect_response(lambda r:'/ai' in r.url and r.request.method=='POST',timeout=180000) as response:
  dialog.get_by_role('button',name='Generate 3 variations').click()
 assert response.value.status==200,(response.value.status,response.value.text()[:300])
 old=frame.locator('#about').inner_text()
 dialog.get_by_role('button',name='Apply content only',exact=True).click()
 assert frame.locator('#about').inner_text()!=old
 assert before==page.evaluate('() => JSON.stringify(window.__visualBuilder.getCss())'),'Content-only changed styles'
 print('PASS About AI content-only changes content while preserving CSS.',flush=True)
 page.screenshot(path='../visual-builder-ai.png')
