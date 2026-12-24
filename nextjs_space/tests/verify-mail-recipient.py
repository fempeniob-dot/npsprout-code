# Real API + browser regression using isolated QA users and a fresh VM browser context.
# Credentials exist only in memory; never log or persist them. No live mail is permitted.
import json, os, re, secrets, subprocess
from pathlib import Path
import requests
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[1]
expect.set_options(timeout=20000)
BASE = 'http://localhost:3000'
email = 'mail-recipient-qa-' + secrets.token_hex(8) + '@example.invalid'
other = 'mail-recipient-qa-' + secrets.token_hex(8) + '@example.invalid'
password = secrets.token_urlsafe(32)
env = {**os.environ, 'SEED_MAIL_RECIPIENT_QA_ONLY':'1', 'MAIL_RECIPIENT_QA_EMAIL':email, 'MAIL_RECIPIENT_QA_OTHER_EMAIL':other, 'MAIL_RECIPIENT_QA_PASSWORD':password}
checks = []
def passed(label):
    checks.append(label)
    print('PASS: ' + label, flush=True)
def fixture(action):
    r = subprocess.run(['yarn','tsx','--require','dotenv/config','tests/mail-recipient-fixture.ts',action],cwd=ROOT,env=env,capture_output=True,text=True)
    assert r.returncode == 0, 'QA fixture check failed: ' + action
    return r.stdout.strip()
def login(address):
    c = requests.Session()
    csrf = c.get(BASE+'/api/auth/csrf').json()['csrfToken']
    c.post(BASE+'/api/auth/callback/credentials',data={'csrfToken':csrf,'email':address,'password':password,'json':'true','callbackUrl':'/referrals/outreach'})
    assert c.get(BASE+'/api/auth/session').json().get('user',{}).get('email') == address, 'Isolated authentication failed; no retry'
    return c
seed = subprocess.run(['yarn','prisma','db','seed'],cwd=ROOT,env=env,capture_output=True,text=True)
assert seed.returncode == 0, 'Isolated QA setup failed'
context = None
try:
    primary, limited = login(email), login(other)
    own_before = primary.get(BASE+'/api/referral-contacts').json()
    other_before = limited.get(BASE+'/api/referral-contacts').json()
    assert len(own_before) == 1 and len(other_before) == 15
    body = {'name':'QA Direct Recipient','address':'1221 SW 4th Ave','city':'Portland','state':'or','zipCode':'97204','source':'manual_mail','skipEnrich':True}
    anonymous = requests.post(BASE+'/api/referral-contacts',json=body,allow_redirects=False)
    assert anonymous.status_code in [401,307]
    for patch in [{'name':'   '},{'address':''},{'city':''},{'state':'XX'},{'zipCode':'1'},{'name':123},{'address':{}},{'name':'x'*161}]:
        assert primary.post(BASE+'/api/referral-contacts',json={**body,**patch}).status_code == 400
    assert len(primary.get(BASE+'/api/referral-contacts').json()) == 1
    passed('Authentication and invalid direct-recipient fields reject without creating contacts')
    # Match another account's name/ZIP: this must create an OWN contact, not reveal that account.
    created_response = primary.post(BASE+'/api/referral-contacts',json={**body,'zipCode':'97205','userId':other_before[0]['userId']})
    assert created_response.status_code == 201
    created = created_response.json()
    assert created['source'] == 'manual_mail' and created['state'] == 'OR' and created['userId'] == own_before[0]['userId']
    assert created['id'] not in [c['id'] for c in other_before]
    saved_duplicate = primary.post(BASE+'/api/referral-contacts',json={**body,'name':'  qa  DIRECT recipient ','zipCode':'97205-1234','address':'Different street'})
    assert saved_duplicate.status_code == 409
    assert [c['id'] for c in saved_duplicate.json()['duplicates']] == [created['id']]
    assert len(primary.get(BASE+'/api/referral-contacts').json()) == 2
    assert next(c for c in primary.get(BASE+'/api/referral-contacts').json() if c['id']==created['id'])['address'] == body['address']
    assert limited.get(BASE+'/api/referral-contacts').json() == other_before
    passed('Recipient saves to its owner only; duplicate warning handles casing, spaces and ZIP+4 without overwriting')
    assert limited.post(BASE+'/api/referral-contacts',json={**body,'name':'QA New At Limit'}).status_code == 403
    assert limited.post(BASE+'/api/referral-contacts',json={**body,'zipCode':'97205'}).status_code == 409
    passed('Existing contact cap remains enforced, with duplicate reuse available at the cap')
    # Full details prevent external enrichment in this legacy-path regression.
    legacy = primary.post(BASE+'/api/referral-contacts',json={'name':'QA Legacy Add','email':'office@example.invalid','phone':'5035550100','website':'https://example.invalid'})
    assert legacy.status_code == 201 and legacy.json()['source'] == 'manual'
    assert legacy.json()['address'] is None
    passed('Existing contact creation still accepts incomplete mailing addresses and defaults to manual source')
    preview = {'tier':'premium','preview':True,'contactIds':[own_before[0]['id']],'message':'Hello, I would like to introduce our practice and connect professionally. Thank you.','handwritingStyleId':'preview-only'}
    assert primary.post(BASE+'/api/mail/send',json=preview).status_code == 200
    assert limited.post(BASE+'/api/mail/send',json=preview).status_code == 400
    assert primary.get(BASE+'/api/mail/history').json()['campaigns'] == []
    passed('Existing mail preview works; cross-account recipient access is blocked; no orders created')
    safety = json.loads(fixture('safety').splitlines()[-1])
    with sync_playwright() as p:
        browser = p.chromium.connect_over_cdp('http://localhost:9222')
        # A NEW context removes the actor-preview/session contamination from earlier QA.
        context = browser.new_context(viewport={'width':1440,'height':1000})
        csrf = context.request.get(BASE+'/api/auth/csrf').json()['csrfToken']
        context.request.post(BASE+'/api/auth/callback/credentials',form={'csrfToken':csrf,'email':email,'password':password,'json':'true','callbackUrl':'/referrals/outreach'})
        assert context.request.get(BASE+'/api/auth/session').json().get('user',{}).get('email') == email
        page = context.new_page()
        page.set_default_timeout(30000)
        page_errors = []
        page.on('pageerror',lambda e: page_errors.append(str(e)))
        sends, additions = [], []
        page.on('request',lambda r: sends.append(r) if '/api/mail/send' in r.url and r.method=='POST' else None)
        page.on('request',lambda r: additions.append(r) if r.url.endswith('/api/referral-contacts') and r.method=='POST' else None)
        try:
            page.goto(BASE+'/referrals/outreach',wait_until='domcontentloaded')
            # Assert identity in the actual page before writing any data.
            assert page.evaluate('async()=> (await fetch("/api/auth/session")).json()')['user']['email'] == email
            channel = page.get_by_role('button',name='Handwritten mail',exact=True)
            expect(channel).to_have_attribute('aria-expanded','false')
            channel.click()
            expect(channel).to_have_attribute('aria-expanded','true')
            expect(page.get_by_role('button',name='+ Send to a specific person',exact=True)).to_be_visible()
            page.get_by_role('button',name='+ Send to a specific person',exact=True).click()
            form = page.get_by_role('form',name='Add direct mail recipient')
            expect(form).to_be_visible()
            page.set_viewport_size({'width':390,'height':844})
            assert form.evaluate('(el)=>el.getBoundingClientRect().right<=window.innerWidth+1')
            page.screenshot(path=str(ROOT/'tests/mail-recipient-mobile.png'))
            page.set_viewport_size({'width':1440,'height':1000})
            form.get_by_role('button',name='Cancel',exact=True).click()
            assert len(additions) == 0 and len(sends) == 0
            passed('New form opens on mobile and desktop; cancel creates nothing')
            # Keep an old recipient selected; direct-add must replace, not combine, the selection.
            page.locator('[data-coach="pc-step-practice"]').get_by_text('QA Existing Practice',exact=True).click()
            page.get_by_role('button',name='+ Send to a specific person',exact=True).click()
            form.get_by_label('Recipient name',exact=False).fill('QA Browser Recipient')
            form.get_by_label('Street address',exact=False).fill('1221 SW 4th Ave')
            form.get_by_role('button',name='Add recipient & write note',exact=True).click()
            expect(form.get_by_role('alert')).to_contain_text('valid ZIP')
            assert len(additions) == 0
            def location():
                form.get_by_role('combobox',name=re.compile('states')).click()
                page.get_by_placeholder(re.compile('Search states')).fill('Oregon')
                page.get_by_role('option',name=re.compile('Oregon')).click()
                form.get_by_role('combobox',name=re.compile('cities')).click()
                page.get_by_placeholder(re.compile('Search cities')).fill('Portland')
                page.get_by_role('option',name='Portland',exact=True).click()
                expect(form.get_by_role('button',name='Change ZIP code')).to_be_visible()
                form.get_by_role('button',name='Change ZIP code').click()
                page.get_by_placeholder(re.compile('Search ZIP codes')).fill('97204')
                page.get_by_role('option',name=re.compile('^97204')).click()
            location()
            page.screenshot(path=str(ROOT/'tests/mail-recipient-form.png'))
            with page.expect_response(lambda r:r.url.endswith('/api/referral-contacts') and r.request.method=='POST') as save:
                form.get_by_role('button',name='Add recipient & write note',exact=True).evaluate('(el)=>{el.click();el.click()}')
            assert save.value.status == 201 and len(additions) == 1
            browser_contact = save.value.json()
            expect(page.locator('[data-coach="pc-step-message"]')).to_contain_text('For QA Browser Recipient.')
            assert len(sends) == 0
            assert page.get_by_role('textbox',name='Handwritten message').input_value() == ''
            passed('Direct recipient saves once on rapid double-click, selects only that person and opens blank manual Message')
            # Duplicate reuse in the real UI, retaining saved address.
            page.get_by_role('button',name='Back',exact=True).click()
            page.get_by_role('button',name='+ Send to a specific person',exact=True).click()
            form.get_by_label('Recipient name',exact=False).fill('qa browser recipient')
            form.get_by_label('Street address',exact=False).fill('999 Different Street')
            location()
            form.get_by_role('button',name='Add recipient & write note',exact=True).click()
            expect(form.get_by_role('button',name='Use existing contact',exact=True)).to_be_visible()
            expect(form).to_contain_text('1221 SW 4th Ave')
            form.get_by_role('button',name='Use existing contact',exact=True).click()
            expect(page.locator('[data-coach="pc-step-message"]')).to_contain_text('QA Browser Recipient')
            page.get_by_role('textbox',name='Handwritten message').fill('Hello, I would welcome a conversation about our practices and how we can support each other. Thank you for your time. Warmly, QA')
            page.get_by_role('button',name='Preview my mail',exact=True).click()
            expect(page.locator('[data-coach="pc-step-stationery"]')).to_be_visible()
            page.get_by_role('button',name='Confirm addresses',exact=True).click()
            expect(page.locator('[data-coach="pc-step-address"]')).to_contain_text('1221 SW 4th Ave')
            expect(page.locator('[data-coach="pc-step-address"]')).to_contain_text('QA Mail Practice')
            assert len(sends) == 0
            page.get_by_role('button',name='Review my mail',exact=True).click()
            expect(page.locator('[data-coach="pc-send"]')).to_be_disabled()
            page.locator('[data-coach="pc-approve"] [role="checkbox"]').click()
            expect(page.locator('[data-coach="pc-send"]')).to_be_enabled()
            page.screenshot(path=str(ROOT/'tests/mail-recipient-review.png'))
            passed('Duplicate reuse, manual message, preview, saved recipient/return addresses and explicit approval work end to end')
            if safety['sandbox'] and safety['testKey']:
                expect(page.locator('[data-coach="pc-send"]')).to_contain_text('Send test mail')
                with page.expect_response(lambda r:'/api/mail/send' in r.url and r.request.method=='POST',timeout=90000) as send:
                    page.locator('[data-coach="pc-send"]').click()
                data=send.value.json()
                assert send.value.status == 200 and data.get('sandbox') is True and data.get('sent') == 1 and data.get('creditsUsed') == 0, 'Sandbox submission not confirmed: '+json.dumps(data)[:800]
                expect(page.locator('[data-coach="pc-history"]')).to_contain_text('QA Browser Recipient')
                expect(page.locator('[data-coach="pc-history"]')).to_contain_text('Test send')
                history = primary.get(BASE+'/api/mail/history').json()['campaigns']
                assert any(row['contactId']==browser_contact['id'] and row['status']=='test' and row['creditsUsed']==0 for row in history)
                passed('Real provider sandbox send recorded as test in history with zero credits; no physical mail')
            elif safety['sandbox'] and not safety['keyPresent']:
                with page.expect_response(lambda r:'/api/mail/send' in r.url and r.request.method=='POST',timeout=90000) as send:
                    page.locator('[data-coach="pc-send"]').click()
                data = send.value.json()
                assert send.value.status == 200 and data.get('needsSetup') is True and data.get('saved') == 1, 'Draft fallback not confirmed: '+json.dumps(data)[:800]
                expect(page.locator('[data-coach="pc-history"]')).to_contain_text('QA Browser Recipient')
                history = primary.get(BASE+'/api/mail/history').json()['campaigns']
                assert any(row['contactId']==browser_contact['id'] and row['status']=='draft' and row['creditsUsed']==0 and not row['externalId'] for row in history)
                passed('Missing sandbox key safely saves a draft in real mail history with zero credits and no provider order')
                print('BLOCKED: actual provider sandbox send unverified because no test key is configured; live mode unchanged.',flush=True)
            else:
                print('BLOCKED: provider send skipped; a verified sandbox key is required. Review flow verified only.',flush=True)
            final = primary.get(BASE+'/api/referral-contacts').json()
            assert len([c for c in final if c['name']=='QA Browser Recipient']) == 1
            assert next(c for c in final if c['id']==own_before[0]['id'])['address'] == own_before[0]['address']
            assert limited.get(BASE+'/api/referral-contacts').json() == other_before
            assert not page_errors, 'Browser errors: '+str(page_errors)[:500]
            print(fixture('audit'),flush=True)
            passed('New contact persists in Network; existing contact and other account unchanged; no browser exceptions')
            print('RESULT: '+str(len(checks))+' targeted checks passed',flush=True)
        except Exception:
            page.screenshot(path=str(ROOT/'tests/mail-recipient-failure.png'))
            raise
        finally:
            context.close()
finally:
    print(fixture('cleanup'),flush=True)
