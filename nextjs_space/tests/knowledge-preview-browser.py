"""Design-preview acceptance only; reuses VM browser auth, blocks API mutations."""
import asyncio, json
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
    out = Path(__file__).resolve().parents[2] / 'reference' / 'knowledge-design'
    out.mkdir(parents=True, exist_ok=True)
    results = []
    async with async_playwright() as p:
        browser = await p.chromium.connect_over_cdp('http://localhost:9222')
        page = await browser.contexts[0].new_page()
        errors, writes = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        async def guard(route):
            if route.request.method not in ('GET', 'HEAD', 'OPTIONS'):
                writes.append({'method':route.request.method, 'path':route.request.url.split('?')[0]})
                await route.abort()
            else:
                await route.continue_()
        await page.route('**/api/**', guard)
        await page.set_viewport_size({'width':1440,'height':1000})
        await page.goto('http://localhost:3000/workspace?tab=knowledge&agent=maildred', wait_until='domcontentloaded')
        root = page.locator('[data-knowledge-preview]')
        await root.get_by_role('heading', name='Maildred Knowledge Base', exact=True).wait_for(timeout=60000)
        assert await root.is_visible()
        assert not await page.locator('[data-workspace-chat]').is_visible()
        results.append('Knowledge tab and selected-agent deep link; chat hidden, not replaced')
        await root.get_by_role('button',name='Prepare a referral follow-up',exact=False).click()
        dialog = page.get_by_role('dialog')
        await dialog.get_by_role('button',name='Preview approval',exact=True).click()
        await root.get_by_text('Example · approved',exact=True).wait_for()
        await root.get_by_role('button',name='WebsterWebsite & SEO',exact=True).click()
        await root.get_by_role('heading',name='Webster Knowledge Base',exact=True).wait_for()
        assert await root.get_by_text('Example · Needs review',exact=True).is_visible()
        results.append('Review state isolated between Maildred and Webster')
        search = root.get_by_placeholder('Search Webster’s knowledge…')
        await search.fill('no-matching-example')
        await root.get_by_text('No matching skills. Try another phrase.',exact=True).wait_for()
        await search.fill('')
        results.append('Agent search and no-results state')
        await root.get_by_role('button',name='Connect tool',exact=True).click()
        await dialog.get_by_role('button',name='Gmail',exact=False).click()
        checks = dialog.get_by_role('checkbox')
        assert await checks.nth(0).is_checked()
        assert not await checks.nth(1).is_checked()
        await dialog.get_by_role('button',name='Preview assignment',exact=True).click()
        await root.get_by_text('Gmail (example)',exact=True).wait_for()
        await root.get_by_role('button',name='Connect tool',exact=True).click()
        await dialog.get_by_role('button',name='Gmail',exact=False).click()
        await dialog.get_by_role('button',name='Preview revoke',exact=True).click()
        assert await root.get_by_text('Gmail (example)',exact=True).count() == 0
        results.append('Catalogue, least-privilege defaults, example assignment and revoke')
        for label in ['Upload files','Connect GitHub']:
            await root.get_by_role('button',name=label,exact=True).click()
            await dialog.get_by_role('button',name='Preview import',exact=True).click()
            await dialog.get_by_role('button',name='Add example source',exact=True).click()
        for label, value in [('Add URL','https://example.com/guide'),('Add text','Example writing preference: use plain language.')]:
            await root.get_by_role('button',name=label,exact=True).click()
            assert await dialog.get_by_role('button',name='Preview import',exact=True).is_disabled()
            await dialog.locator('input, textarea').fill(value)
            await dialog.get_by_role('button',name='Preview import',exact=True).click()
            await dialog.get_by_role('button',name='Add example source',exact=True).click()
        results.append('Four example import review flows with empty-input validation; no actual ingestion')
        await root.get_by_text('Preview states',exact=True).click()
        for state in ['Empty','Uploading','Extracting','Indexing','Syncing','Partial','Failed','Outdated','Needs review','Revoked','Authentication required']:
            await root.locator('#kb-scenario').select_option(state)
            assert await root.locator('[role=status]').count() > 0
        await root.get_by_role('button',name='Reset examples',exact=True).click()
        await root.get_by_text('Preview states',exact=True).click()
        await root.get_by_role('button',name='MaildredReferrals & Email',exact=True).click()
        await page.screenshot(path=str(out/'knowledge-desktop.png'),full_page=True)
        results.append('Workflow-state previews and reset')
        assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth')
        await page.set_viewport_size({'width':390,'height':844})
        assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth')
        await root.get_by_role('button',name='Add text',exact=True).click()
        assert await dialog.is_visible()
        assert not await page.evaluate('document.documentElement.scrollWidth > innerWidth')
        await page.screenshot(path=str(out/'knowledge-mobile-dialog.png'),full_page=True)
        await dialog.get_by_role('button',name='Close',exact=True).click()
        await page.screenshot(path=str(out/'knowledge-mobile.png'),full_page=True)
        results.append('390px layout and training dialog without horizontal overflow')
        assert not errors, errors
        assert not writes, writes
        report = {'passed':results,'pageErrors':errors,'attemptedApiMutations':writes,'scope':'UI examples only, no live ingestion, model execution or provider authorization'}
        (out/'knowledge-ui-acceptance.json').write_text(json.dumps(report,indent=2))
        print(json.dumps(report))
        await page.close()
asyncio.run(main())
