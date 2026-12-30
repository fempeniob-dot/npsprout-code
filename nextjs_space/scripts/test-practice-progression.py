"""UI regression using the existing VM login and isolated mocked form responses.
Real free-member persistence and gating are tested separately by the TS test.
No account cookies or customer records are changed.
"""
import asyncio, json
from playwright.async_api import async_playwright, expect

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.connect_over_cdp('http://localhost:9222')
        context = browser.contexts[0]
        page = await context.new_page()
        page.set_default_timeout(30000)
        saved = {'hasPracticeProfile': True, 'practiceName': 'QA Practice', 'specialties': ['Anxiety'], 'state': 'FL', 'city': 'Tampa', 'zipCode': '33602', 'licensedStates': 'FL', 'bio': 'Saved QA biography.', 'authorized': True, 'welcomeSeen': True, 'contactEmail': '', 'brandColor': '#4254e4'}
        state = {'failSave': False, 'failLoad': False, 'delay': False, 'writes': 0}
        snapshots = []
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        async def assets(route):
            if route.request.method == 'GET':
                await route.fulfill(status=503 if state['failLoad'] else 200, json={'error': 'QA load failure'} if state['failLoad'] else saved)
            elif route.request.method == 'PUT':
                state['writes'] += 1
                payload = route.request.post_data_json
                snapshots.append(payload)
                if state['delay']:
                    await asyncio.sleep(0.7)
                if state['failSave']:
                    await route.fulfill(status=503, json={'error': 'Temporary QA save failure'})
                else:
                    saved.update(payload)
                    complete = bool(saved['bio'].strip())
                    await route.fulfill(json={'success': True, 'informationComplete': complete, 'missingInformation': [] if complete else ['About your practice (bio)']})
            else:
                await route.continue_()
        def access():
            complete = bool(saved['bio'].strip())
            return {'unlocked': ['dashboard','settings','website-builder','listings','referrals'], 'locked': [], 'mvpMode': 'focused', 'completedCourses': [], 'completedCount': 0, 'isAcademyUser': False, 'isProUser': False, 'journey': {'active': True, 'stage': 2 if complete else 1, 'informationComplete': complete, 'websiteBuilt': False, 'listingRequested': False, 'networkStarted': False, 'lockedFeatures': ['listings','referrals','google-visibility','reviews'] if complete else ['website-builder','listings','referrals','google-visibility','reviews']}}
        async def feature(route):
            await route.fulfill(json=access())
        async def home(route):
            await route.fulfill(json={'featureAccess': access(), 'summary': None, 'results': None, 'referralProgress': None, 'nextBestAction': None, 'activation': None, 'degraded': [], 'generatedAt': '2026-11-07T00:00:00Z', 'cached': False})
        # The website is only the destination in this test: never generate/publish a site.
        async def website(route):
            if route.request.method == 'GET':
                await route.fulfill(json=None)
            else:
                await route.fulfill(status=403, json={'error': 'No website writes in regression tests'})
        await page.route('**/api/practice-assets', assets)
        await page.route('**/api/feature-access', feature)
        await page.route('**/api/home*', home)
        await page.route('**/api/website-settings', website)
        await page.route('**/api/website-draft', lambda route: route.fulfill(status=403, json={'error': 'No generation in regression tests'}))
        draft_backup = None
        draft_key = None
        async def open_form():
            await page.goto('http://localhost:3000/practice-info')
            await page.locator('#practice-bio').wait_for()
        try:
            await open_form()
            session = await page.evaluate('async () => (await fetch("/api/auth/session")).json()')
            assert session.get('user'), 'Existing VM login is required'
            draft_key = 'practice_information_draft_v1:' + session['user']['id'] + ':' + (session['user'].get('previewActor') or 'self')
            draft_backup = await page.evaluate('(key) => localStorage.getItem(key)', draft_key)
            await page.evaluate('(key) => localStorage.removeItem(key)', draft_key)
            await open_form()
            for i in range(3):
                value = f'QA draft retained round {i+1}.'
                await page.locator('#practice-bio').fill(value)
                await page.locator('#practice-bio').press('Tab')
                await page.wait_for_function('(key) => !!localStorage.getItem(key)', arg=draft_key)
                await page.reload()
                await expect(page.locator('#practice-bio')).to_have_value(value)
                await expect(page.get_by_test_id('practice-draft-restored')).to_be_visible()
            print('PASS UI: draft restores after three reloads without re-entry.')
            # A failed read never replaces the draft with an editable empty form.
            state['failLoad'] = True
            await page.reload()
            await page.get_by_role('button', name='Try loading again').wait_for()
            assert await page.locator('#practice-bio').count() == 0
            assert await page.evaluate('(key) => !!localStorage.getItem(key)', draft_key)
            state['failLoad'] = False
            await page.get_by_role('button', name='Try loading again').click()
            await expect(page.locator('#practice-bio')).to_have_value('QA draft retained round 3.')
            print('PASS UI: failed load preserves draft and retries without showing blank inputs.')
            # Failed PUT retains the form and never navigates; retry can continue.
            state['failSave'] = True
            await page.get_by_test_id('practice-continue').click()
            await expect(page.get_by_test_id('practice-save-error')).to_contain_text('Temporary QA save failure')
            assert '/practice-info' in page.url
            await page.reload()
            await expect(page.locator('#practice-bio')).to_have_value('QA draft retained round 3.')
            state['failSave'] = False
            await page.locator('#practice-bio').fill('')
            await page.get_by_test_id('practice-continue').click()
            await expect(page.get_by_test_id('practice-save-error')).to_contain_text('About your practice (bio)')
            assert '/practice-info' in page.url
            await page.reload()
            await expect(page.locator('#practice-bio')).to_have_value('')
            print('PASS UI: failed saves preserve edits; incomplete saves retain other answers and identify the missing field.')
            for i in range(3):
                value = f'QA completed biography {i+1}.'
                await page.locator('#practice-bio').fill(value)
                state['delay'] = True
                before = state['writes']
                await page.get_by_test_id('practice-continue').evaluate('(b) => { b.click(); b.click(); }')
                await page.wait_for_url(lambda url: '/my-website' in url, timeout=60000)
                assert state['writes'] == before + 1, 'Double click submitted more than once'
                assert snapshots[-1] == {'bio': value}, snapshots[-1]
                await expect(page.locator('[data-website-builder]')).to_be_visible()
                await open_form()
                await expect(page.locator('#practice-bio')).to_have_value(value)
                assert not await page.evaluate('(key) => localStorage.getItem(key)', draft_key)
            print('PASS UI: three save/continue/reopen rounds reach My Website, retain answers, clear saved drafts, and block double submits.')
            await page.get_by_test_id('practice-continue').click()
            await page.wait_for_url(lambda url: '/my-website' in url)
            assert snapshots[-1] == {}, snapshots[-1]
            print('PASS UI: already-saved form continues without requiring another edit.')
            assert not errors, errors[:3]
        except Exception:
            print('UI failure page:', page.url.split(':3000')[-1], (await page.locator('body').inner_text())[-1400:])
            raise
        finally:
            if draft_key:
                await page.evaluate('([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value)', [draft_key, draft_backup])
            await page.close()
            await browser.close()

try:
    asyncio.run(main())
except Exception as error:
    print(str(error).split('Aria snapshot:')[0][:1800])
    raise SystemExit(1)
