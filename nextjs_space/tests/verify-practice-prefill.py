# Focused browser regression. Uses the existing VM Chrome, a unique QA account,
# and the real authenticated routes. No passwords/tokens are logged or saved.
import os, json, secrets, subprocess, re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
email = 'prefill-qa-' + secrets.token_hex(8) + '@example.invalid'
password = secrets.token_urlsafe(32)
env = {**os.environ, 'SEED_PREFILL_QA_ONLY': '1', 'PREFILL_QA_EMAIL': email, 'PREFILL_QA_PASSWORD': password}
seed = subprocess.run(['yarn','prisma','db','seed'], cwd=ROOT, env=env, capture_output=True, text=True)
if seed.returncode: raise RuntimeError('QA account setup failed; no credentials logged.')
checks = []
def passed(label):
    checks.append(label)
    print('PASS: ' + label, flush=True)

with sync_playwright() as p:
    browser = p.chromium.connect_over_cdp('http://localhost:9222')
    context = browser.contexts[0]
    original_cookies = context.cookies()
    page = context.new_page()
    page.set_default_timeout(20000)
    try:
        csrf = context.request.get('http://localhost:3000/api/auth/csrf').json()['csrfToken']
        response = context.request.post('http://localhost:3000/api/auth/callback/credentials', form={'csrfToken':csrf, 'email':email, 'password':password, 'json':'true', 'callbackUrl':'/onboarding'})
        session = context.request.get('http://localhost:3000/api/auth/session').json()
        assert session.get('user',{}).get('email') == email, 'QA login failed; stop without retrying credentials.'
        uid = session['user']['id']
        # Avoid generating unrelated starter content; all profile saves/reads are real.
        page.route('**/api/seed-starter-content', lambda route: route.fulfill(json={'success':True}))
        page.goto('http://localhost:3000/onboarding', wait_until='domcontentloaded')
        page.get_by_role('button', name=re.compile(r"Let.s Go"), exact=False).click()
        expect(page.get_by_placeholder('Jordan Miller, PMHNP')).to_have_value('Prefill QA Member')
        expect(page.get_by_placeholder('Springfield Psychiatry')).to_have_value('')
        passed('Fresh onboarding prefills account name without inventing practice answers')
        # Populate historical-format answers through the real profile API.
        payload = {'practiceName':'Prefill QA Practice','practiceType':'group','specialties':['Anxiety','Custom specialty'],'states':['NY','NJ'],'serviceCities':['New York','Albany'],'zipCode':'10001','phone':'2125550123','insurances':['Aetna','Custom panel'],'ageGroups':['Adolescents (13-17)','Children (6-12)','Veterans'],'deliveryModes':['Hybrid']}
        result = page.evaluate('async body => { const r=await fetch("/api/profile",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}; }', payload)
        assert result['status'] == 200, 'Profile fixture API save failed'
        page.evaluate('(key)=>localStorage.removeItem(key)', 'onboarding_progress:'+uid+':self')
        page.reload(wait_until='domcontentloaded')
        page.get_by_role('button', name=re.compile(r"Let.s Go"), exact=False).click()
        expect(page.get_by_placeholder('Springfield Psychiatry')).to_have_value('Prefill QA Practice')
        phone = page.locator('#onboarding-phone').input_value()
        assert re.sub(r'\D', '', phone).endswith('2125550123')
        assert page.get_by_text('Saved answer',exact=True).count() >= 5
        page.get_by_placeholder('Springfield Psychiatry').fill('Prefill QA Edited Practice')
        page.get_by_role('button',name='Next',exact=True).click()
        expect(page.get_by_role('button',name='Teens (13–17)',exact=True)).to_have_attribute('aria-pressed','true')
        expect(page.get_by_role('button',name='Children (6–12)',exact=True)).to_have_attribute('aria-pressed','true')
        expect(page.get_by_role('button',name='Children (0–12)',exact=True)).to_have_attribute('aria-pressed','false')
        page.get_by_role('button',name='Adults (18–64)',exact=True).click()
        passed('Saved basics, custom options and legacy age ranges load into onboarding')
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_role('button',name='Adults (18–64)',exact=True)).to_have_attribute('aria-pressed','true')
        page.get_by_role('button',name='Back',exact=True).click()
        expect(page.get_by_placeholder('Springfield Psychiatry')).to_have_value('Prefill QA Edited Practice')
        page.get_by_role('button',name='Next',exact=True).click()
        page.get_by_role('button',name='Next',exact=True).click()
        with page.expect_response(lambda r: '/api/profile' in r.url and r.request.method=='PUT') as save_response:
            page.get_by_role('button',name='Next',exact=True).click()
        assert save_response.value.status == 200
        page.wait_for_url('**/practice-info', timeout=40000)
        expect(page.get_by_test_id('practice-prefill-summary')).to_be_visible()
        expect(page.locator('[data-coach="home-practice-basics"] input').first).to_have_value('Prefill QA Edited Practice')
        assert page.get_by_text('From onboarding',exact=True).count() >= 8
        expect(page.get_by_role('button',name='Teens (13–17)',exact=True)).to_have_attribute('aria-pressed','true')
        expect(page.get_by_role('button',name='Children (6–12)',exact=True)).to_have_attribute('aria-pressed','true')
        expect(page.get_by_role('button',name='Veterans',exact=True)).to_have_attribute('aria-pressed','true')
        expect(page.get_by_role('button',name='Telehealth',exact=True)).to_have_attribute('aria-pressed','true')
        expect(page.get_by_role('button',name='In-person',exact=True)).to_have_attribute('aria-pressed','true')
        passed('Actual onboarding completion prefills Practice Information with provenance labels')
        assets = page.evaluate('async()=> (await fetch("/api/practice-assets")).json()')
        assert assets['serviceCities'] == ['New York','Albany']
        assert assets['licensedStates'] == 'NY, NJ'
        assert assets['insurances'] == 'Aetna, Custom panel'
        assert assets['populations'] == ['Veterans']
        page.get_by_role('button',name='Adults (18–64)',exact=True).click()
        page.locator('input[type="checkbox"]').check()
        with page.expect_response(lambda r: '/api/practice-assets' in r.url and r.request.method=='PUT') as res:
            page.get_by_role('button',name='Save',exact=True).click()
        assert res.value.status == 200
        page.reload(wait_until='domcontentloaded')
        expect(page.get_by_role('button',name='Adults (18–64)',exact=True)).to_have_attribute('aria-pressed','false')
        expect(page.get_by_role('button',name='Children (6–12)',exact=True)).to_have_attribute('aria-pressed','true')
        expect(page.get_by_role('button',name='Veterans',exact=True)).to_have_attribute('aria-pressed','true')
        passed('Manual changes persist after refresh without losing older or population selections')
        page.get_by_role('button',name='Veterans',exact=True).scroll_into_view_if_needed()
        page.screenshot(path=str(ROOT/'tests/prefill-verified.png'))
        # Read through the reverse path too; no new saves or re-confirmation.
        page.goto('http://localhost:3000/onboarding', wait_until='domcontentloaded')
        page.get_by_role('button',name=re.compile(r"Let.s Go"),exact=False).click()
        expect(page.get_by_placeholder('Springfield Psychiatry')).to_have_value('Prefill QA Edited Practice')
        page.get_by_role('button',name='Next',exact=True).click()
        expect(page.get_by_role('button',name='Adults (18–64)',exact=True)).to_have_attribute('aria-pressed','false')
        passed('Returning onboarding reuses the latest saved Practice Information')
        print(json.dumps({'result':'passed','checks':checks}), flush=True)
    except Exception as exc:
        print('FAILED: ' + type(exc).__name__ + ': ' + str(exc)[:1500], flush=True)
        print('Page buttons: '+json.dumps(page.get_by_role('button').all_text_contents())[:1200], flush=True)
        raise
    finally:
        # Only this QA user's local draft and rows are removed. Real member data stays untouched.
        if page.url.startswith('http://localhost:3000'):
            page.evaluate('(key)=>localStorage.removeItem(key)', 'onboarding_progress:'+session.get('user',{}).get('id','')+':self')
        context.clear_cookies()
        context.add_cookies(original_cookies)
        page.close()
        cleanup = subprocess.run(['yarn','tsx','--require','dotenv/config','tests/cleanup-prefill-qa.ts'], cwd=ROOT, env=env, capture_output=True, text=True)
        print('QA cleanup: '+('passed' if cleanup.returncode==0 else 'FAILED'), flush=True)
        assert cleanup.returncode == 0, 'QA cleanup requires attention'
