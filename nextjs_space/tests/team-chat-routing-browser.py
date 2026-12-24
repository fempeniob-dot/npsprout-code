"""Exercise the real team composer; intercept ALL writes (no member data changes)."""
import os, json, re
from playwright.sync_api import sync_playwright
before = os.getenv('BEFORE') == '1'
prompts = ['yes do that.', 'use the visual site builder.', 'edit the website', 'Go ahead', 'can you edit my website?']
with sync_playwright() as p:
    browser = p.chromium.connect_over_cdp('http://localhost:9222')
    context = browser.new_context(storage_state={'cookies': browser.contexts[0].cookies(), 'origins': []})
    calls = []
    def handle(route):
        req = route.request
        path = req.url.split('localhost:3000')[-1].split('?')[0]
        if path == '/api/ai-team/conversation':
            return route.fulfill(json={'conversationId': None, 'messages': []})
        if path in ['/api/support/ask', '/api/ai-team/step']:
            calls.append(path)
            marker = 'Routing probe ' + str(len(calls))
            return route.fulfill(json={'answer': marker, 'kind': 'say', 'text': marker, 'conversationId': 'qa-conversation', 'messageId': 'qa-' + str(len(calls))})
        if req.method not in ['GET', 'HEAD', 'OPTIONS']:
            return route.fulfill(status=403, json={'error': 'Test blocks member writes'})
        return route.continue_()
    context.route('**/api/**', handle)
    page = context.new_page()
    try:
        page.goto('http://localhost:3000/workspace', wait_until='domcontentloaded')
        for agent in (['Webster'] if before else ['Sage', 'Webster', 'Maildred', 'Revi']):
            page.get_by_role('tab', name=re.compile('^' + agent)).locator('visible=true').first.click(timeout=60000)
            for prompt in prompts:
                composer = page.get_by_placeholder('Message ' + agent + '…').locator('visible=true').first
                composer.fill(prompt)
                composer.press('Enter')
                page.get_by_text('Routing probe ' + str(len(calls) + (0 if calls and False else 1)), exact=True) if False else None
                expected_count = prompts.index(prompt) + 1 + (0 if before else ['Sage', 'Webster', 'Maildred', 'Revi'].index(agent) * len(prompts))
                page.get_by_text('Routing probe ' + str(expected_count), exact=True).first.wait_for(timeout=30000)
                expected = '/api/support/ask' if before else '/api/ai-team/step'
                assert calls[-1] == expected, (agent, prompt, calls[-1])
                print(json.dumps({'agent': agent, 'prompt': prompt, 'endpoint': calls[-1]}), flush=True)
        print(('REPRODUCED' if before else 'PASS') + ': real composer routing; all writes intercepted.', flush=True)
    finally:
        context.close()
