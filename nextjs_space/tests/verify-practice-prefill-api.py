# Real authenticated HTTP round-trip, isolated from the open browser's session.
# Credentials stay in process memory; only non-sensitive assertions are logged.
import os, secrets, subprocess, requests
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
email = 'prefill-qa-' + secrets.token_hex(8) + '@example.invalid'
password = secrets.token_urlsafe(32)
env = {**os.environ, 'SEED_PREFILL_QA_ONLY':'1', 'PREFILL_QA_EMAIL':email, 'PREFILL_QA_PASSWORD':password}
seed = subprocess.run(['yarn','prisma','db','seed'],cwd=ROOT,env=env,capture_output=True,text=True)
assert seed.returncode==0, 'QA setup failed'
client=requests.Session()
base='http://localhost:3000'
try:
    csrf=client.get(base+'/api/auth/csrf').json()['csrfToken']
    client.post(base+'/api/auth/callback/credentials',data={'csrfToken':csrf,'email':email,'password':password,'json':'true','callbackUrl':'/onboarding'})
    assert client.get(base+'/api/auth/session').json().get('user',{}).get('email')==email, 'QA auth identity mismatch'
    assert client.get(base+'/api/profile').json().get('email')==email, 'QA data identity mismatch; no writes attempted'
    data=client.get(base+'/api/practice-assets').json()
    assert data['practiceName']=='' and data['ageGroups']==[] and data['populations']==[]
    print('PASS: fresh profile has no fabricated answers',flush=True)
    body={'source':'onboarding','practiceName':'QA Prefill Practice','practiceType':'group','states':['NY','NJ'],'serviceCities':['New York','Albany'],'zipCode':'10001','phone':'2125550123','specialties':['Anxiety','Custom specialty'],'insurances':['Aetna','Custom panel'],'ageGroups':['Adults','Adolescents (13-17)','Children (6-12)','Veterans'],'populations':['LGBTQ+'],'deliveryModes':['Hybrid']}
    res=client.put(base+'/api/profile',json=body)
    assert res.status_code==200, 'Onboarding save failed'
    saved=client.get(base+'/api/practice-assets').json()
    expected={'practiceName':'QA Prefill Practice','practiceType':'group','licensedStates':'NY, NJ','serviceCities':['New York','Albany'],'city':'New York','zipCode':'10001','phone':'2125550123','specialties':['Anxiety','Custom specialty'],'insurances':'Aetna, Custom panel','ageGroups':['Adults (18–64)','Teens (13–17)','Children (6–12)'],'populations':['Veterans','LGBTQ+'],'deliveryModes':['In-person','Telehealth']}
    for key,value in expected.items(): assert saved[key]==value, 'Round-trip mismatch: '+key
    assert saved['onboardingAnswers']['phone']==body['phone']
    assert saved['onboardingAnswers']['ageGroups']==expected['ageGroups']
    print('PASS: onboarding save → Practice Information read, labels/provenance and legacy ranges',flush=True)
    edited={'practiceName':'QA Manual Edit','ageGroups':['Children (6–12)'],'populations':['Veterans'],'phone':'2125550124'}
    assert client.put(base+'/api/practice-assets',json=edited).status_code==200
    reread=client.get(base+'/api/practice-assets').json()
    for key,value in edited.items(): assert reread[key]==value, 'Manual edit mismatch: '+key
    assert reread['onboardingAnswers']['practiceName']=='QA Prefill Practice'
    assert reread['serviceCities']==['New York','Albany'] and reread['licensedStates']=='NY, NJ'
    print('PASS: manual edits persist, unrelated answers retained, provenance distinguishes edits',flush=True)
    assert client.put(base+'/api/profile',json={'name':'QA Renamed'}).status_code==200
    after=client.get(base+'/api/practice-assets').json()
    assert after['ageGroups']==edited['ageGroups'] and after['populations']==edited['populations']
    assert client.put(base+'/api/practice-assets',json={'ageGroups':[],'populations':[]}).status_code==200
    cleared=client.get(base+'/api/practice-assets').json()
    assert cleared['ageGroups']==[] and cleared['populations']==[]
    assert client.put(base+'/api/profile',json={'ageGroups':'invalid'}).status_code==400
    print('PASS: partial saves, deliberate clearing and invalid-payload guard',flush=True)
    print('RESULT: all authenticated profile/prefill data checks passed',flush=True)
finally:
    cleanup=subprocess.run(['yarn','tsx','--require','dotenv/config','tests/cleanup-prefill-qa.ts'],cwd=ROOT,env=env,capture_output=True,text=True)
    print('QA cleanup: '+('passed' if cleanup.returncode==0 else 'FAILED'),flush=True)
    assert cleanup.returncode==0, 'QA cleanup requires attention'
