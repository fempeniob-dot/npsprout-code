"""Opt-in real workspace + model + Chromium proof. Uses existing VM login.
Creates ONE disposable browser conversation; cleanup its exact id after reviewing
ui-acceptance.json. Never run unattended against member tasks or production.
"""
import json, re, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

OUT=Path(__file__).resolve().parents[2]/'reference/visible-browser-kit/ui-acceptance'
OUT.mkdir(parents=True,exist_ok=True)
report={'passed':False,'executionId':None,'events':[],'checks':[],'approvals':[],'liveModel':True,'realUI':True,'cleanupPending':True}
def check(label):
    report['checks'].append(label)
    print('PASS '+label,flush=True)
def save():
    (OUT/'result.json').write_text(json.dumps(report,indent=2))

with sync_playwright() as p:
    browser=p.chromium.connect_over_cdp('http://localhost:9222')
    context=browser.contexts[0]
    page=context.new_page()
    page.set_default_timeout(25000)
    def record(response):
        if response.request.method!='POST' or not re.search(r'/api/agent/browser(?:-input)?$',response.url): return
        try:
            body=response.request.post_data_json or {}; data=response.json()
            if body.get('action')=='open' and data.get('executionId'):
                report['executionId']=data['executionId'];save()
            if body.get('action')=='frame': return
            f=data.get('frame') or {}
            report['events'].append({'action':body.get('action') or (body.get('event') or {}).get('kind'),'executionId':body.get('executionId') or data.get('executionId'),'status':response.status,'ok':data.get('ok'),'state':data.get('state'),'sequence':f.get('sequence_number'),'session':f.get('browser_session_id'),'tab':f.get('tab_id'),'cursor':f.get('cursor'),'error':data.get('error')})
        except Exception as e:
            report['events'].append({'captureError':type(e).__name__})
    page.on('response',record)
    try:
        page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded');page.bring_to_front()
        feed=page.locator('[data-live-feed]').first
        # Selecting Sage changes only the selected viewer, not another task.
        page.get_by_label('Browser Workspace agent',exact=True).select_option('sage')
        page.get_by_label('Starting website',exact=True).fill('https://docs.python.org/3/')
        page.get_by_label('Separate browser task',exact=True).fill('UI acceptance proof only: On the Python documentation website, search for dataclasses and click the dataclasses library documentation result. Verify the destination and finish. Use only docs.python.org. Do not change accounts, send messages, or submit private information.')
        page.get_by_text('Allow this session to request clicks and edits.',exact=False).locator('input').check()
        page.get_by_text('I authorize this task on the starting website',exact=False).locator('input').check()
        with page.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/api/agent/browser') and r.request.post_data_json.get('action')=='open',timeout=60000) as opened:
            page.get_by_role('button',name='Open separate browser',exact=True).click()
        assert opened.value.status==200, 'Browser launch failed'
        report['executionId']=opened.value.json()['executionId'];save()
        expect(feed.locator('[data-browser-toolbar]')).to_be_visible(timeout=60000)
        page.wait_for_function("!!document.querySelector('[data-feed-preview] img')?.naturalWidth",timeout=60000)
        check('Real screenshot rendered in workspace after manual launch')
        feed.get_by_role('button',name='Take Control',exact=True).click()
        expect(feed.get_by_role('button',name='Return to Agent',exact=True)).to_be_visible()
        expect(feed.get_by_label('Browser address')).to_be_enabled()
        preview=feed.locator('[data-feed-preview]')
        with page.expect_response(lambda r:r.url.endswith('/api/agent/browser-input'),timeout=20000) as clicked:
            preview.click(position={'x':12,'y':50})
        cr=clicked.value.json();assert clicked.value.status==200 and cr.get('ok'),str(cr.get('error'))
        assert cr['frame']['browser_session_id']==report['executionId']
        tab=cr['frame']['tab_id'];seq=cr['frame']['sequence_number']
        expect(feed.locator('[data-feed-cursor][data-actor=user]')).to_be_visible()
        check('Panel click reached the same session and displayed its actual cursor')
        feed.screenshot(path=str(OUT/'takeover.png'))
        with page.expect_response(lambda r:r.url.endswith('/api/agent/browser') and r.request.method=='POST' and r.request.post_data_json.get('action')=='handback') as back:
            feed.get_by_role('button',name='Return to Agent',exact=True).click()
        br=back.value.json();assert back.value.status==200 and br['state']=='running'
        assert br['frame']['tab_id']==tab and br['frame']['sequence_number']>seq
        check('Handback retained the tab and returned a fresh screenshot before model continuation')
        deadline=time.monotonic()+300
        for _ in range(14):
            remaining=max(1000,int((deadline-time.monotonic())*1000))
            page.wait_for_function("""() => {const f=document.querySelector('[data-live-feed]');return f && (/Finished browser task|could not finish|Execution limit reached|Action blocked|Waiting for your answer/.test(f.innerText)||[...f.querySelectorAll('button')].some(b=>b.textContent.trim()==='Approve this action'&&!b.disabled));}""",timeout=min(remaining,100000))
            text=feed.inner_text()
            if 'Finished browser task' in text:
                report['finalText']=text
                break
            approval=feed.get_by_role('button',name='Approve this action',exact=True)
            if not approval.is_visible() or approval.is_disabled(): raise AssertionError('Task did not reach successful completion: '+text[-1400:])
            alert=feed.get_by_role('alert').filter(has=approval).inner_text()
            assert 'docs.python.org' in alert and not re.search(r'password|payment|delete|send message',alert,re.I),alert
            report['approvals'].append(alert)
            with page.expect_response(lambda r:r.url.endswith('/api/agent/browser') and r.request.method=='POST' and r.request.post_data_json.get('action')=='approve',timeout=30000) as approved:
                approval.click()
            assert approved.value.status==200, 'Approval failed; not replaying'
            expect(approval).to_have_count(0)
        else: raise AssertionError('Approval budget exhausted')
        address=feed.get_by_label('Browser address').input_value()
        assert '/library/dataclasses.html' in address,address
        report['finalUrl']=address
        assert 'Verified the expected state' in report['finalText']
        check('Real model searched, followed a result, verified dataclasses documentation and finished')
        feed.screenshot(path=str(OUT/'completed.png'))
        feed.get_by_role('button',name='Stop task',exact=True).click()
        with page.expect_response(lambda r:r.url.endswith('/api/agent/browser') and r.request.method=='POST' and r.request.post_data_json.get('action')=='stop') as stopped:
            feed.get_by_role('button',name='Stop this task',exact=True).click()
        assert stopped.value.status==200
        expect(feed.get_by_text('No visual session',exact=True)).to_be_visible()
        check('Stop closed only the tested browser session')
        report['passed']=True
    except Exception as e:
        report['error']=str(e)
        print('FAIL '+str(e),flush=True)
        # Stop only our exact test execution if an intermediate UI check failed.
        if report['executionId']:
            result=page.evaluate("""async id => {const r=await fetch('/api/agent/browser',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'stop',executionId:id,agentId:'team-sage',viewerPage:'/workspace'})});return {status:r.status};}""",report['executionId'])
            report['emergencyStop']=result
        raise
    finally:
        save()
        print(json.dumps({'passed':report['passed'],'executionId':report['executionId'],'checks':report['checks'],'cleanupPending':True}),flush=True)
        page.close()
