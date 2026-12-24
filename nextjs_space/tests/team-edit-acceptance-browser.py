"""Real composer -> real planner -> real DOM runner -> real visual editor.
Execution records and draft persistence are memory fixtures; no member writes.
Run TEAM_TEST_SERVER=1 LIVE_TEAM_MODEL=1 tests/team-action-flow.test.ts first.
"""
import json, re, runpy
from urllib.parse import urlparse
from pathlib import Path
import requests
from playwright.sync_api import sync_playwright, expect
base = runpy.run_path(str(Path(__file__).with_name('workspace-control-browser.py')))
state, fixture = base['state'], base['fixture']
turns = []
def handler(route):
    req = route.request
    url = urlparse(req.url)
    path = url.path
    if path == '/api/ai-team/conversation':
        r = requests.get('http://127.0.0.1:3041/conversation?' + url.query, timeout=15)
        return route.fulfill(status=r.status_code, content_type='application/json', body=r.text)
    if path in ['/api/ai-team/step', '/api/ai-team/page-agent/result']:
        endpoint = '/step' if path.endswith('/step') else '/result'
        r = requests.post('http://127.0.0.1:3041' + endpoint, json=req.post_data_json, timeout=180)
        if endpoint == '/step': turns.append(r.json())
        else: state['results'].append(req.post_data_json)
        return route.fulfill(status=r.status_code, content_type='application/json', body=r.text)
    return base['handler'](route)
def send(page, name, text):
    composer = page.get_by_placeholder('Message ' + name + '…').locator('visible=true').first
    composer.fill(text)
    with page.expect_response(lambda r: urlparse(r.url).path == '/api/ai-team/step', timeout=180000) as response:
        composer.press('Enter')
    assert response.value.status == 200
    return response.value.json()
with sync_playwright() as p:
    browser = p.chromium.connect_over_cdp('http://localhost:9222')
    context = browser.new_context(storage_state={'cookies': browser.contexts[0].cookies(), 'origins': []}, viewport={'width':1440,'height':1000})
    # The fixture uses the signed-in viewer identity solely for local feed channels.
    base['handler'].__globals__['USER'] = context.request.get('http://localhost:3000/api/auth/session').json()['user']['id']
    context.route('**/api/**', handler)
    page = context.new_page()
    try:
        page.goto('http://localhost:3000/workspace', wait_until='domcontentloaded')
        for source, desired in [('Webster', 'Agent flow check one'), ('Sage', 'Agent flow check two')]:
            base['choose'](page, source)
            request = 'Use the visual site builder. Open My Website, follow the Visual website builder link, change only the Website name to ' + desired + ', wait for Saved, and verify it. Do not publish.'
            out = send(page, source, request)
            target = out['agentId'].capitalize()
            if out['kind'] == 'ask':
                out = send(page, target, 'yes do that.')
                target = out['agentId'].capitalize()
            assert out['kind'] == 'page_task', out
            assert out['path'] == '/website-builder', out
            page.get_by_role('button', name='Run in my app', exact=True).locator('visible=true').last.wait_for(timeout=30000)
            # The user's short reply now starts the displayed approved card, not support.
            composer = page.get_by_placeholder('Message ' + target + '…').locator('visible=true').first
            composer.fill('Go ahead')
            with page.expect_response(lambda r: urlparse(r.url).path == '/api/ai-team/page-agent/result', timeout=240000) as result:
                composer.press('Enter')
            result.value.finished()
            assert state['results'][-1]['success'], state['results'][-1]
            assert fixture['name'] == desired, (fixture['name'], desired)
            assert state['saved'][-1] == desired
            assert page.url.endswith('/workspace'), 'The main chat navigated away'
            assert not state['unexpectedWrites'], state['unexpectedWrites']
            verify = context.new_page()
            verify.goto('http://localhost:3000/website-builder/' + base['SITE'] + '/stage', wait_until='domcontentloaded')
            verify.get_by_label('Website name', exact=True).wait_for(timeout=30000)
            expect(verify.get_by_label('Website name', exact=True)).to_have_value(desired, timeout=30000)
            verify.close()
            print(json.dumps({'source':source, 'executor':target, 'savedAndReloaded':desired, 'result':state['results'][-1]['summary'], 'pageCalls':state['modelCalls']}), flush=True)
        print('PASS: two real-model chat-to-edit flows, including delegation and typed approvals. Saved and reloaded isolated drafts; no member-data writes.', flush=True)
    except Exception:
        print(json.dumps({'turns':turns,'saved':state['saved'],'results':state['results'],'events':state['events'],'unexpectedWrites':state['unexpectedWrites']}), flush=True)
        raise
    finally:
        context.close()
