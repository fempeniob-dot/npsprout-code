"""Read-only browser checks against the app, not a mock-up.
Run after the basic app tests: python3 tests/domain-foundation-browser.py
Starts an isolated flag-on server; never changes .env, accounts or site content.
Sessions use the established auth library and expire after ten minutes.
"""
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
from playwright.sync_api import sync_playwright, expect

expect.set_options(timeout=35000)

app = Path(__file__).resolve().parents[1]
logs = app.parent / '.logs'
logs.mkdir(exist_ok=True)
# This subprocess's output stays in memory: never log or write its session tokens.
read_context = r"""
const {prisma}=require('./lib/db');
const {encode}=require('next-auth/jwt');
(async()=>{try{
 const u=await prisma.user.findFirst({where:{role:'user',onboardingStage:'completed',websiteSettings:{is:{slug:{not:''},customDomain:null}}},select:{id:true,role:true,plan:true,onboardingStage:true,websiteSettings:{select:{slug:true,published:true}}}});
 if(!u)throw new Error('No existing suitable read-only practice for this check');
 const token={id:u.id,sub:u.id,role:u.role,plan:u.plan,onboardingStage:u.onboardingStage};
 const make=(extra)=>encode({secret:process.env.NEXTAUTH_SECRET,token:{...token,...extra},maxAge:600});
 console.log(JSON.stringify({id:u.id,slug:u.websiteSettings.slug,published:u.websiteSettings.published,token:await make({}),preview:await make({previewActor:'free_new_user'}),restricted:await make({id:'domain-foundation-not-allowlisted',sub:'domain-foundation-not-allowlisted'})}));
}finally{await prisma.$disconnect();}})().catch(()=>{console.error('Read-only browser context unavailable');process.exitCode=1});
"""
result = subprocess.run(['yarn', 'tsx', '--require', 'dotenv/config', '-e', read_context], cwd=app, capture_output=True, text=True)
if result.returncode:
    raise RuntimeError('Read-only practice/session setup failed; no records were created or changed.')
config = json.loads(result.stdout.strip().splitlines()[-1])
env = {**os.environ, 'DOMAIN_SALES_ENABLED': 'true', 'DOMAIN_SALES_PRACTICE_ALLOWLIST': config['id'], 'NEXT_DIST_DIR': '.build/domain-foundation-browser'}
server = None
# The isolated development server adds its type-output paths automatically.
# Preserve the caller's files so repeated checks do not alter app configuration.
generated_files = {name: (app / name).read_bytes() for name in ['tsconfig.json', 'next-env.d.ts']}
with sync_playwright() as p, open(logs / 'domain-foundation-server.log', 'w') as log:
    browser = p.chromium.connect_over_cdp('http://localhost:9222')
    context = browser.contexts[0]
    saved = context.cookies()
    page = context.new_page()
    page.set_default_timeout(35000)
    errors = []
    writes_blocked = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Avoid analytics, event writes and any incidental mutation on the shared DB.
    def readonly(route):
        if '/api/' in route.request.url and route.request.method not in ['GET', 'HEAD', 'OPTIONS']:
            writes_blocked.append(route.request.url.split('?')[0])
            route.fulfill(status=200, content_type='application/json', body='{}')
        else:
            route.continue_()
    page.route('**/*', readonly)
    def clear_session():
        for name in ['next-auth.session-token', '__Secure-next-auth.session-token']:
            context.clear_cookies(name=name, domain='localhost')
    def set_session(value):
        clear_session()
        context.add_cookies([
            {'name':'next-auth.session-token','value':value,'url':'http://localhost:3001','httpOnly':True,'sameSite':'Lax'},
            {'name':'__Secure-next-auth.session-token','value':value,'url':'https://localhost:3001','httpOnly':True,'secure':True,'sameSite':'Lax'},
        ])
    try:
        clear_session()
        page.goto('http://localhost:3000/domains', wait_until='domcontentloaded')
        expect(page).to_have_url('http://localhost:3000/')
        expect(page.get_by_test_id('domain-marketing-link')).to_have_count(0)
        expect(page.get_by_test_id('domain-start')).to_have_count(0)
        print('PASS: flag-off /domains redirects home; no new sales link or Start screen.', flush=True)
        server = subprocess.Popen(['yarn','dev','-p','3001'], cwd=app, env=env, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
        # One bounded readiness wait, not a polling loop.
        page.wait_for_timeout(12000)
        page.goto('http://localhost:3001/?v=redesign', wait_until='domcontentloaded')
        expect(page.get_by_test_id('domain-marketing-link')).to_be_visible()
        page.wait_for_load_state('networkidle')
        page.get_by_test_id('domain-marketing-link').click()
        expect(page.get_by_test_id('domain-account-entry')).to_be_visible()
        expect(page.get_by_test_id('domain-start')).to_have_count(0)
        page.get_by_test_id('domain-account-entry').click()
        expect(page.get_by_role('button', name='Create free account', exact=True)).to_be_visible()
        assert 'returnTo=%2Fdomains' in page.url
        print('PASS: flag-on marketing link → public domain page → existing account dialog with return destination.', flush=True)
        set_session(config['token'])
        page.goto('http://localhost:3001/domains', wait_until='domcontentloaded')
        start = page.get_by_test_id('domain-start')
        expect(start).to_be_visible()
        shared = 'https://npsprout.com/practice/' + config['slug']
        expect(start).to_contain_text(shared.replace('https://',''))
        expect(start).to_contain_text('Where your website lives.')
        page.get_by_role('button', name='Buy a domain', exact=True).click()
        expect(page.get_by_test_id('domain-availability-notice')).to_contain_text('Domain purchasing is not enabled yet')
        page.get_by_role('button', name='Back to domain options', exact=True).click()
        expect(page.get_by_test_id('domain-availability-notice')).to_have_count(0)
        page.get_by_role('button', name='Connect a domain', exact=True).click()
        expect(page.get_by_test_id('domain-availability-notice')).to_contain_text('No changes have been made to your domain.')
        page.get_by_role('button', name='Back to domain options', exact=True).click()
        context.grant_permissions(['clipboard-read','clipboard-write'], origin='http://localhost:3001')
        page.get_by_role('button', name='Copy shared website address').click()
        assert page.evaluate('navigator.clipboard.readText()') == shared
        page.screenshot(path=str(logs / 'domain-start-browser.png'))
        print('PASS: allowlisted owner sees saved address; Copy, Buy/Connect notices and Back work in the real page.', flush=True)
        for key in ['restricted','preview']:
            set_session(config[key])
            page.goto('http://localhost:3001/domains', wait_until='domcontentloaded')
            expect(page.get_by_test_id('domain-restricted')).to_be_visible()
            expect(page.get_by_test_id('domain-start')).to_have_count(0)
        print('PASS: non-allowlisted and account-preview sessions cannot see the Start screen.', flush=True)
        assert not errors, 'Browser page errors were observed'
        print('PASS: no browser page errors. Write requests were intercepted; no purchase, signup or publishing was performed.', flush=True)
    except Exception:
        page.screenshot(path=str(logs / 'domain-browser-failure.png'))
        print('CHECK FAILED at path:', page.url.split('?')[0], flush=True)
        raise
    finally:
        page.close()
        context.clear_cookies()
        context.add_cookies(saved)
        context.clear_permissions()
        if server:
            os.killpg(server.pid, signal.SIGTERM)
            server.wait(timeout=20)
        shutil.rmtree(app / '.build/domain-foundation-browser', ignore_errors=True)
        for name, content in generated_files.items():
            (app / name).write_bytes(content)
