"""Isolated UI verification. Mutation requests NEVER reach the shared database.
Service snapshots come from content-review-safeguards.test.ts rollback tests.
Uses the existing VM browser; no external posting or real account changes.
"""
import json, subprocess, re
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
fixtures = json.loads((root / 'tests/fixtures/content-review-ui.json').read_text())
# The short-lived token is captured in memory, never logged or saved to disk.
node = """const {prisma}=require('./lib/db'); const {encode}=require('next-auth/jwt'); const {isInternalEmail}=require('./lib/internal-access');
(async()=>{ const users=await prisma.user.findMany({where:{role:'admin'},select:{id:true,email:true,role:true,plan:true}}); const u=users.find(u=>isInternalEmail(u.email)); if(!u)throw Error('No internal admin'); const t=await encode({secret:process.env.NEXTAUTH_SECRET!,maxAge:600,token:{id:u.id,sub:u.id,email:u.email,role:u.role,plan:u.plan,onboardingStage:'completed',signupSource:'direct'}});process.stdout.write(t); await prisma.$disconnect();})().catch(()=>{process.exitCode=1});"""
result = subprocess.run(['yarn','tsx','--require','dotenv/config','-e',node],cwd=root,capture_output=True,text=True,check=True)
token = result.stdout.strip()
assert token and '\n' not in token, 'Session creation failed'
state = {'item': None, 'commands': [], 'blocked': 0}
network = fixtures['networkApproved']

def route_api(route):
    req = route.request
    path = urlparse(req.url).path
    if path == '/api/content-studio':
        if req.method == 'GET':
            return route.fulfill(json={'items': [state['item']] if state['item'] else [], 'facts':fixtures['studioFacts'], 'preferences':None, 'nextCursor':None,'generationEnabled':False})
        data = req.post_data_json
        action = data['action']
        mapping = {'create':'studioCreated','edit':'studioEdited','approve':'studioApproved','copy':'studioCopied','export':'studioExported','mark_posted':'studioPosted'}
        assert action in mapping
        if action != 'create': assert data['expectedVersion'] == state['item']['version']
        if action in ['approve','mark_posted']: assert data['attested'] is True
        state['commands'].append(action)
        state['item'] = fixtures[mapping[action]]
        return route.fulfill(json={'item':state['item']},status=201 if action=='create' else 200)
    if path == '/api/content-studio/history':
        return route.fulfill(json={'revisions':fixtures['studioHistory'],'nextBefore':None})
    if path == '/api/admin/content-network/networks/' + network['network']['id']:
        assert req.method == 'GET'
        return route.fulfill(json=network)
    if req.method not in ['GET','HEAD']:
        state['blocked'] += 1
        return route.fulfill(status=409,json={'error':'Isolated browser test blocks all other writes.'})
    route.continue_()

with sync_playwright() as p:
    browser = p.chromium.connect_over_cdp('http://localhost:9222')
    context = browser.contexts[0]
    previous = context.cookies('http://localhost:3000')
    auth_names = ['next-auth.session-token','__Secure-next-auth.session-token']
    previous_auth = [c for c in previous if c['name'] in auth_names]
    context.add_cookies([{'name':'next-auth.session-token','value':token,'url':'http://localhost:3000','httpOnly':True,'sameSite':'Lax'}])
    context.grant_permissions(['clipboard-read','clipboard-write'],origin='http://localhost:3000')
    page = context.new_page()
    page.set_default_timeout(20000)
    page.route('**/api/**',route_api)
    errors = []
    page.on('pageerror',lambda error:errors.append(str(error)))
    try:
        page.goto('http://localhost:3000/admin/future-roadmaps/content-studio/workspace',wait_until='domcontentloaded')
        page.get_by_role('button',name='Create',exact=True).click()
        page.get_by_label('Internal title',exact=True).fill(fixtures['studioCreated']['title'])
        page.get_by_label('Draft text',exact=True).fill(fixtures['studioCreated']['body'])
        page.get_by_role('button',name='Save for review',exact=True).click()
        page.locator('[data-coach="cs-row-open"]').click()
        expect(page.get_by_role('button',name='Approve',exact=True)).to_be_disabled()
        page.get_by_role('button',name='Edit text',exact=True).click()
        page.get_by_label('Edit the text',exact=True).fill(fixtures['studioEdited']['body'])
        page.get_by_role('button',name='Save edit',exact=True).click()
        page.get_by_role('checkbox',name='Review attestation').check()
        page.get_by_role('button',name='Approve',exact=True).click()
        page.get_by_role('button',name='Copy text',exact=True).click()
        expect(page.get_by_text('Copied approved text.',exact=False)).to_be_visible()
        assert page.evaluate('navigator.clipboard.readText()') == fixtures['studioCopied']['body']
        page.keyboard.press('Escape')
        with page.expect_download() as download:
            page.get_by_role('button',name='Export text',exact=True).click()
        downloaded = download.value
        assert fixtures['studioExported']['body'] in Path(downloaded.path()).read_text()
        page.get_by_role('button',name='Open approved draft',exact=True).click()
        page.get_by_role('button',name='Mark posted',exact=True).click()
        dialog = page.get_by_role('alertdialog')
        expect(dialog).to_be_visible()
        dialog.get_by_role('button',name='Cancel',exact=True).click()
        assert 'mark_posted' not in state['commands']
        page.get_by_role('button',name='Mark posted',exact=True).click()
        page.get_by_role('alertdialog').get_by_role('button',name='I posted it myself',exact=True).click()
        expect(page.get_by_role('alertdialog')).to_have_count(0)
        page.keyboard.press('Escape')
        page.get_by_role('button',name='Library',exact=True).click()
        expect(page.get_by_text('Marked posted by you · not provider-confirmed',exact=False)).to_be_visible()
        page.get_by_role('button',name='Revision history',exact=True).click()
        expect(page.get_by_text('Immutable revision history',exact=True)).to_be_visible()
        assert state['commands'] == ['create','edit','approve','copy','export','mark_posted']
        print('PASS isolated Studio UI create → edit → attest/approve → clipboard → downloaded export → cancel/confirm manual record → history')
        page.goto('http://localhost:3000/admin/future-roadmaps/content-network/networks/'+network['network']['id'],wait_until='domcontentloaded')
        page.get_by_role('button',name=re.compile('Facebook Pages')).click()
        expect(page.get_by_role('button',name='Record manual post',exact=True)).to_be_disabled()
        expect(page.get_by_role('button',name='Copy approved text',exact=True)).to_be_enabled()
        page.get_by_label('Channel draft text').fill('An unsaved change')
        expect(page.get_by_role('button',name='Copy approved text',exact=True)).to_be_disabled()
        page.get_by_label('Channel draft text').fill(network['campaigns'][0]['drafts'][0]['body'])
        expect(page.get_by_role('button',name='Copy approved text',exact=True)).to_be_enabled()
        page.get_by_role('button',name='Original Article',exact=True).click()
        page.get_by_placeholder('Article title',exact=True).fill('Unsaved original source change')
        page.get_by_role('button',name=re.compile('Facebook Pages')).click()
        expect(page.get_by_role('button',name='Copy approved text',exact=True)).to_be_disabled()
        expect(page.get_by_text('Save the changed Original Article',exact=False)).to_be_visible()
        print('PASS isolated Network UI requires manual attestation; unsaved draft/source edits block use; sending remains disabled')
        assert not errors, 'Browser runtime errors: '+str(errors)
        print('RESULT browser UI verified with synthetic API responses only; no mutation forwarded to the shared database; no external publish attempted.')
    except Exception:
        print('Browser test stopped at:',page.url.split('?')[0])
        print('Visible buttons:',page.get_by_role('button').all_text_contents())
        raise
    finally:
        page.unroute('**/api/**',route_api)
        page.close()
        context.clear_cookies(name='next-auth.session-token')
        if previous_auth: context.add_cookies(previous_auth)
        browser.close()
