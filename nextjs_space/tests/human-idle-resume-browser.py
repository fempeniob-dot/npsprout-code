"""Real provider/composer UI, simulated execution frame, intercepted writes. No model or member-data edits."""
import json, re
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

def reply(route, data): route.fulfill(content_type='application/json', body=json.dumps(data))

def api(route):
    req = route.request; url = urlparse(req.url)
    if url.path == '/api/ai-team/conversation':
        agent = parse_qs(url.query).get('agent', ['sage'])[0]
        return reply(route, {'conversationId': 'idle-test-' + agent, 'messages': [{'id': 'idle-task-' + agent, 'messageId':'idle-task-' + agent, 'role':'assistant','content':'Isolated control test','kind':'page_task','task':'Wait for a control test.','path':'/workspace','taskStatus':'pending','createdAt':'2026-12-21T00:00:00Z'}]})
    if url.path == '/api/agent/live-feed': return reply(route, {'sessions':[]})
    if req.method not in ['GET','HEAD','OPTIONS']: return reply(route, {'ok':True,'text':'Isolated test stopped.'})
    route.continue_()

FRAME = '''<html><body>Isolated control frame<script>
const id=new URLSearchParams(location.search).get('agent-execution');
const send=(type,data)=>parent.postMessage({protocol:'np-agent-frame-v1',id,type,data},location.origin);
addEventListener('message', e=>{if(e.source!==parent||e.data.id!==id)return;
const {type,data}=e.data;
if(type==='start')send('activity',{type:'page',page:'/workspace'});
if(type==='pause')send('activity',{type:'paused',by:data});
if(type==='resume')send('activity',{type:'resumed',mode:data});
if(type==='stop')send('done',{success:false,summary:'Test stopped',steps:[],stopped:true});
});send('ready');</script></body></html>'''

with sync_playwright() as p:
    browser=p.chromium.connect_over_cdp('http://localhost:9222')
    context=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]},viewport={'width':1440,'height':1000})
    context.route('**/api/**',api)
    context.route('**/workspace/agent?agent-execution=*',lambda route:route.fulfill(content_type='text/html',body=FRAME))
    page=context.new_page()
    try:
        page.goto('http://localhost:3000/workspace?idle-fixture=1',wait_until='domcontentloaded');page.bring_to_front()
        page.get_by_role('tab',name=re.compile('^Webster')).locator('visible=true').first.click(timeout=60000)
        page.get_by_role('button',name='Run in my app',exact=True).locator('visible=true').first.click(timeout=60000)
        page.wait_for_function("document.querySelector('iframe[data-agent-execution-frame]')?.contentDocument?.body.textContent.includes('Isolated control frame')")
        page.evaluate("""() => { window.idlePackets=[]; addEventListener('message',e=>{if(e.data?.protocol==='np-agent-frame-v1' && e.data.type==='activity')idlePackets.push(e.data.data)}); const input=document.createElement('input'); input.id='isolated-control-input'; input.placeholder='Isolated takeover input'; input.style='position:fixed;top:150px;left:250px;z-index:1000;background:white;color:black'; document.body.append(input); }""")
        field=page.get_by_placeholder('Isolated takeover input');field.click();field.fill('unsaved isolated input')
        expect(page.locator('[data-monitor-resume]')).to_be_visible(timeout=10000)
        expect(page.locator('[data-monitor-resume]')).to_contain_text('After 15 seconds')
        page.wait_for_function("idlePackets.some(p=>p.type==='resumed'&&p.mode==='reassess')",timeout=22000)
        print('PASS: actual provider automatically sends reassess after member takeover inactivity.',flush=True)
        field.click();field.fill('second takeover')
        expect(page.locator('[data-monitor-resume]')).to_be_visible(timeout=10000)
        page.get_by_role('button',name='Keep paused',exact=True).click()
        before=page.evaluate("idlePackets.filter(p=>p.type==='resumed').length")
        # Assert throughout more than one whole quiet interval, not a snapshot at one instant.
        page.wait_for_function("""before => new Promise((resolve,reject)=>{const start=Date.now();const t=setInterval(()=>{if(idlePackets.filter(p=>p.type==='resumed').length!==before){clearInterval(t);reject(Error('resumed during explicit pause'));} else if(Date.now()-start>16000){clearInterval(t);resolve(true)}},100)})""",arg=before,timeout=20000)
        expect(page.locator('[data-monitor-pill]')).to_contain_text('PAUSED BY USER')
        print('PASS: Keep paused prevents automatic resume in the real monitor. All writes intercepted; execution frame simulated.',flush=True)
        # Leave the isolated page available for the visible browser check; no real work is running.
    except Exception:
        context.close();raise
