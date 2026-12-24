"""Focused browser regression. Run through website-publish-runtime.ts; credentials only on stdin."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

config = json.load(sys.stdin)
base = 'http://localhost:3000'
out = Path('../.debug-publish')
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.connect_over_cdp('http://localhost:9222')
    context = browser.contexts[0]
    saved_cookies = context.cookies(base)
    page = context.new_page()
    page.set_default_timeout(25000)
    original_storage = None
    try:
        page.goto(base, wait_until='domcontentloaded')
        original_storage = page.evaluate('() => ({...localStorage})')
        context.add_cookies([{'name': 'next-auth.session-token', 'value': config['previewToken'], 'url': base, 'httpOnly': True, 'sameSite': 'Lax'}])
        page.evaluate("() => { localStorage.setItem('actor_preview','free_new_user'); localStorage.setItem('actor_preview_onboarded','1'); localStorage.setItem('actor_preview_journey_stage_v2','2'); localStorage.setItem('journey_stage_seen_v2','2'); }")
        page.goto(base + '/website-builder?view=style', wait_until='domcontentloaded')
        page.on('console', lambda msg: print('BROWSER:', msg.text[:250], flush=True) if msg.type == 'error' else None)
        with page.expect_response(lambda r: '/api/website-settings' in r.url and r.request.method == 'PUT') as autosave:
            page.get_by_role('button', name='Start blank instead', exact=True).click()
        assert autosave.value.status == 200, autosave.value.status
        assert autosave.value.json()['slug'], 'Blank drafts must receive a unique website address'
        page.locator('nav[aria-label="Website builder areas"]').get_by_role('button',name='Design',exact=True).click()
        page.evaluate("() => { window.__publishClicks=[]; document.addEventListener('click', e => {const b=e.target.closest('button'); if(b) window.__publishClicks.push(b.innerText.slice(0,120));},true); }")
        # Wait for the real draft autosave, then exercise the same Design-tab action as the recording.
        publish = page.get_by_test_id('wb-editor-publish')
        expect(publish).to_be_enabled()
        publish.click()
        dialog = page.get_by_test_id('wb-publish-dialog')
        expect(dialog).to_be_visible()
        expect(dialog).to_contain_text('Finish these details to publish')
        expect(dialog).to_contain_text('Add a headline')
        expect(dialog).to_contain_text('Add a contact email or phone number')
        expect(dialog.locator('[data-coach="wb-publish-confirm"]')).to_be_disabled()
        page.screenshot(path=str(out / 'blocked-publish.png'))
        dialog.get_by_role('button', name='Add a headline', exact=False).click()
        expect(dialog).not_to_be_visible()
        expect(page.locator('nav[aria-label="Website builder areas"] button[aria-current="page"]')).to_have_text('Build')
        # Second click after navigation must still give actionable feedback, not a silent scroll.
        publish.click()
        expect(dialog).to_be_visible()
        dialog.get_by_role('button', name='Keep editing', exact=True).click()
        print('PASS: recorded New Free User/Design path; disabled publish with visible reasons; Fix opens Build; repeated click works.', flush=True)

        # Normal member session on the SAME isolated account. Do not touch a real member site.
        context.add_cookies([{'name': 'next-auth.session-token', 'value': config['token'], 'url': base, 'httpOnly': True, 'sameSite': 'Lax'}])
        page.evaluate("() => { for (const k of ['actor_preview','actor_preview_restore','actor_preview_onboarded','actor_preview_journey_stage_v2','journey_stage_seen_v2']) localStorage.removeItem(k); }")
        page.goto(base, wait_until='domcontentloaded')
        # A direct invalid request must still be rejected by the server.
        invalid = page.evaluate("async () => { const r=await fetch('/api/website-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({publish:true,heroTitle:'',contactPhone:'',contactEmail:''})}); return {status:r.status,data:await r.json()}; }")
        assert invalid['status'] == 422, invalid['status']
        assert any(x['id']=='headline' for x in invalid['data']['issues'])
        draft = {'slug': config['slug'], 'heroTitle': 'Care at your own pace', 'heroSubtitle': 'A disposable publishing verification website.', 'aboutContent': 'We provide thoughtful consultations with time to discuss your concerns, your preferences and the next steps in your care.', 'servicesContent': 'Consultations', 'contactPhone': '(202) 555-0123', 'contactEmail': '', 'bookingUrl': '', 'bookingType':'link', 'bookingEmbedUrl':'', 'enabledSections':['hero','about','services','contact'], 'siteArchitecture':None, 'designStyle':'neutral', 'seoTitle':'Publishing verification', 'seoDescription':'Temporary publishing verification content.'}
        saved = page.evaluate("async draft => { const r=await fetch('/api/website-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)}); return {status:r.status,published:(await r.json()).published}; }", draft)
        assert saved == {'status':200, 'published':False}, saved
        page.goto(base + '/website-builder?view=style', wait_until='domcontentloaded')
        publish = page.get_by_test_id('wb-editor-publish')
        expect(publish).to_be_enabled()
        publish.click()
        dialog = page.get_by_test_id('wb-publish-dialog')
        expect(dialog).to_contain_text('Publish your website?')
        confirm = dialog.locator('[data-coach="wb-publish-confirm"]')
        expect(confirm).to_be_enabled()
        def reject_publish(route):
            if route.request.method == 'PUT' and route.request.post_data_json.get('publish'):
                route.fulfill(status=422, content_type='application/json', body=json.dumps({'error':'Review the highlighted items before publishing.', 'issues':[{'severity':'error','message':'Publishing regression: review your contact details.'}]}))
            else:
                route.continue_()
        page.route('**/api/website-settings', reject_publish)
        confirm.click()
        expect(dialog.get_by_role('alert')).to_have_text('Publishing regression: review your contact details.')
        expect(dialog).to_be_visible()
        expect(confirm).to_be_enabled()
        page.screenshot(path=str(out / 'publish-error.png'))
        page.unroute('**/api/website-settings', reject_publish)
        with page.expect_response(lambda r: '/api/website-settings' in r.url and r.request.method=='PUT' and r.request.post_data_json.get('publish') is True) as result:
            confirm.click()
        assert result.value.status == 200, result.value.status
        published = result.value.json()
        assert published['published'] is True
        assert published['publishedContent']['heroTitle'] == draft['heroTitle']
        expect(dialog).not_to_be_visible()
        public_result = page.evaluate("async slug => { const r=await fetch('/practice/'+slug);const html=await r.text();return {status:r.status,headline:html.includes('Care at your own pace')}; }", config['slug'])
        assert public_result == {'status':200, 'headline':True}, public_result
        # Saving a subsequent edit must not change the live copy until the next explicit publish.
        separation = page.evaluate("async () => {const r=await fetch('/api/website-settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({heroTitle:'A saved but unpublished revision'})});const d=await r.json();return {status:r.status,live:d.publishedContent.heroTitle,draft:d.heroTitle};}")
        assert separation == {'status':200,'live':'Care at your own pace','draft':'A saved but unpublished revision'}, separation
        page.goto(base + '/website-builder?view=style', wait_until='domcontentloaded')
        page.get_by_test_id('wb-editor-publish').click()
        expect(page.get_by_test_id('wb-publish-dialog')).to_contain_text('Publish your changes?')
        page.screenshot(path=str(out / 'ready-to-republish.png'))
        page.get_by_role('button', name='Cancel', exact=True).click()
        print('PASS: server rejects invalid input; valid draft opens confirmation; simulated server rejection stays visible; retry truly publishes (HTTP 200); public page contains headline; later draft remains separate from live copy.', flush=True)
        (out/'verification.json').write_text(json.dumps({'recordedScenario':'passed','repeatClick':'passed','fixNavigation':'passed','serverValidation':422,'publishStatus':200,'publicPage':public_result,'draftLiveSeparation':'passed','serverErrorRecovery':'passed'}))
    except Exception:
        page.screenshot(path=str(out/'failure.png'))
        print('CLICK TRACE:', page.evaluate('() => window.__publishClicks || []'), flush=True)
        raise
    finally:
        if original_storage is not None:
            if not page.url.startswith(base):
                page.goto(base,wait_until='domcontentloaded')
            page.evaluate('(data) => { localStorage.clear(); for(const [k,v] of Object.entries(data)) localStorage.setItem(k,v); }', original_storage)
        context.clear_cookies(domain='localhost')
        if saved_cookies:
            context.add_cookies(saved_cookies)
        page.close()
        browser.close()
