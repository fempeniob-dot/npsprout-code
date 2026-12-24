"""Real UI/API/extraction + temporary private cloud objects. Database/auth fixture only.
Never creates member rows. All non-knowledge API writes are blocked.
Requires KNOWLEDGE_TEST_SERVER=1 KNOWLEDGE_TEST_CLOUD=1 test harness on 3042.
File input is populated through the browser_upload_file tool while this waits.
"""
import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
 out=Path(__file__).resolve().parents[2]/'reference'/'knowledge-acceptance';out.mkdir(parents=True,exist_ok=True)
 async with async_playwright() as p:
  browser=await p.chromium.connect_over_cdp('http://localhost:9222')
  page=await browser.contexts[0].new_page();errors=[];writes=[];checks=[]
  page.on('pageerror',lambda error:errors.append(str(error)))
  async def guard(route):
   req=route.request
   if '/api/ai-team/knowledge/' in req.url:
    response=await page.request.fetch(req.url.replace('http://localhost:3000','http://localhost:3042'),method=req.method,headers={'content-type':req.headers.get('content-type','application/json')},data=req.post_data_buffer)
    await route.fulfill(response=response);return
   if req.method not in ('GET','HEAD','OPTIONS'):
    writes.append(req.url.split('?')[0]);await route.fulfill(status=403,json={'error':'Isolated acceptance: member writes blocked'})
   else:await route.continue_()
  await page.route('**/api/**',guard)
  await page.set_viewport_size({'width':1440,'height':1000})
  await page.goto('http://localhost:3000/workspace?tab=knowledge&agent=maildred&kbqa=1',wait_until='domcontentloaded')
  root=page.locator('[data-knowledge-base]');dialog=page.get_by_role('dialog')
  await root.get_by_role('heading',name='Maildred Knowledge Base',exact=True).wait_for(timeout=60000)
  await root.get_by_role('button',name='Add text',exact=True).click()
  await dialog.get_by_label('Reference title').fill('Referral writing guide')
  await dialog.get_by_label('Reference text',exact=True).fill('Referral follow-up: use a warm greeting and concise professional language.')
  await dialog.get_by_role('button',name='Import for review',exact=True).click()
  await root.get_by_role('button',name='Referral writing guide',exact=False).click()
  await dialog.get_by_text('Needs review',exact=True).wait_for()
  await dialog.get_by_role('button',name='Approve reference',exact=True).click()
  search=root.get_by_placeholder('Search Maildred’s approved references…')
  await search.fill('referral')
  await root.get_by_role('heading',name='Reference matches',exact=True).wait_for()
  await root.get_by_text('manual.txt · lines 1–1',exact=True).wait_for()
  checks.append('Text -> cloud original -> extraction -> review -> approval -> cited search')
  await search.fill('')
  await page.reload(wait_until='domcontentloaded')
  await root.get_by_text('Available to agent',exact=True).wait_for()
  checks.append('Reload preserves approved source through API fixture')
  await root.locator('aside[aria-label="Knowledge by agent"] button').filter(has_text='Webster').click()
  await root.get_by_text('No sources yet. Add a trusted reference to teach Webster.',exact=True).wait_for()
  await root.locator('aside[aria-label="Knowledge by agent"] button').filter(has_text='Maildred').click()
  await root.get_by_role('button',name='Referral writing guide',exact=False).click()
  await dialog.get_by_role('button',name='Disable reference',exact=True).click()
  await root.get_by_placeholder('Search Maildred’s approved references…').fill('referral')
  await root.get_by_text('No approved reference matches. Unreviewed and disabled sources are excluded.',exact=True).wait_for()
  checks.append('Agent isolation and disable excludes retrieval')
  await root.get_by_placeholder('Search Maildred’s approved references…').fill('')
  await root.get_by_role('button',name='Upload files',exact=True).click()
  await dialog.get_by_label('Reference title').fill('Uploaded referral checklist')
  (out/'upload-ready.txt').write_text(page.url)
  print('READY_FOR_UPLOAD '+page.url,flush=True)
  await page.wait_for_function('document.querySelector("input[type=file]")?.files?.length === 1',timeout=180000)
  await dialog.get_by_role('button',name='Import for review',exact=True).click()
  await root.get_by_role('button',name='Uploaded referral checklist',exact=False).click()
  await dialog.get_by_text('Needs review',exact=True).wait_for()
  await dialog.get_by_text('Referral checklist: confirm receipt, review next steps, and record the outcome.',exact=True).wait_for()
  await dialog.get_by_role('button',name='Approve reference',exact=True).click()
  checks.append('Actual browser file upload -> real private cloud -> parsed content -> review/approval')
  assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth')
  await page.screenshot(path=str(out/'desktop.png'),full_page=True)
  await page.set_viewport_size({'width':390,'height':844})
  assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth')
  await root.get_by_role('button',name='Add text',exact=True).click()
  assert await dialog.is_visible()
  assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth')
  await page.screenshot(path=str(out/'mobile-dialog.png'),full_page=True)
  await dialog.get_by_role('button',name='Close',exact=True).click()
  await page.screenshot(path=str(out/'mobile.png'),full_page=True)
  checks.append('Desktop and 390px layout/dialog without horizontal overflow')
  assert not errors,errors
  report={'passed':checks,'pageErrors':errors,'blockedUnrelatedWrites':writes,'scope':'Real UI/API/cloud text+file extraction; isolated database/auth; no member records; PDF/image model and public URL reader not exercised.'}
  (out/'result.json').write_text(json.dumps(report,indent=2));print(json.dumps(report),flush=True)
  await page.close()
asyncio.run(main())
