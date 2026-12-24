import json, os, subprocess, requests
ROOT='/home/ubuntu/marketing_app/nextjs_space'
def run(command, env=None):
    r=subprocess.run(['yarn','tsx','--require','dotenv/config','tests/sprout-builder-runtime.ts',command],cwd=ROOT,env=env,capture_output=True,text=True)
    if r.returncode: raise RuntimeError(r.stderr[-1500:])
    return r.stdout
fixture=json.loads(run('setup'))
env=dict(os.environ,SPROUT_QA_USER_ID=fixture['userId'])
base='http://localhost:3000'
api=f"{base}/api/website-builder/{fixture['websiteId']}/save"
headers={'Cookie':f"next-auth.session-token={fixture['token']}; __Secure-next-auth.session-token={fixture['token']}"}
try:
    html='<div class="sprout-section"><div class="sprout-element sprout-mainheading"><h1>Stage builder saved heading</h1></div></div>'
    assert requests.post(api,json={'html':html},headers=headers,timeout=30).status_code==200
    print(run('verify',env).strip())
    page=requests.get(f"{base}/website-builder/{fixture['websiteId']}/stage",headers=headers,timeout=30)
    assert page.status_code==200 and 'Stage builder saved heading' in page.text
    assert requests.post(api,json={'html':''},timeout=30,allow_redirects=False).status_code==401
    foreign=f'{base}/api/website-builder/not-owned/save'
    assert requests.post(foreign,json={'html':html},headers=headers,timeout=30).status_code==404
    assert requests.get(f'{base}/website-builder/not-owned/stage',headers=headers,timeout=30).status_code==404
    assert requests.post(api,json={'html':42},headers=headers,timeout=30).status_code==400
    assert requests.post(api,data='not-json',headers=headers,timeout=30).status_code==400
    assert requests.post(api,json={'html':html},headers={**headers,'Origin':'https://other.invalid'},timeout=30).status_code==403
    preview={'Cookie':f"next-auth.session-token={fixture['previewToken']}; __Secure-next-auth.session-token={fixture['previewToken']}"}
    assert requests.post(api,json={'html':html},headers=preview,timeout=30).status_code==403
    assert requests.post(api,json={'html':'x'*1_000_001},headers=headers,timeout=30).status_code==413
    assert requests.post(api,json={'html':''},headers=headers,timeout=30).status_code==200
    print('PASS HTTP: owner save/read 200; anonymous 401; foreign page/save 404; invalid input 400; cross-origin/account-preview 403; oversized body 413; empty save 200')
finally:
    print(run('cleanup',env).strip())
