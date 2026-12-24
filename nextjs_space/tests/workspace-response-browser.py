"""Reproduce/verify response parsing in the real workspace; no member writes."""
import json, os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.connect_over_cdp('http://localhost:9222')
 context=browser.new_context(storage_state={'cookies':browser.contexts[0].cookies(),'origins':[]})
 errors=[]
 def handle(route):
  req=route.request; path=req.url.split('localhost:3000')[-1].split('?')[0]
  if path=='/api/ai-team/conversation': return route.fulfill(json={'conversationId':None,'messages':[]})
  if path=='/api/ai-team/step': return route.fulfill(status=502,content_type='application/json',body='')
  if req.method not in ['GET','HEAD','OPTIONS']: return route.fulfill(json={'ok':True})
  return route.continue_()
 context.route('**/api/**',handle)
 page=context.new_page()
 try:
  page.goto('http://localhost:3000/workspace',wait_until='domcontentloaded')
  page.locator('button').filter(has_text='WebsterWebsite & SEOReady').click(timeout=60000)
  composer=page.get_by_placeholder('Message Webster…')
  composer.fill('improve my website');composer.press('Enter')
  expected='Unexpected end of JSON input' if os.getenv('BEFORE') else 'The server returned an empty response (HTTP 502). Please try again.'
  page.get_by_text(expected,exact=False).first.wait_for(timeout=30000)
  print(('REPRODUCED' if os.getenv('BEFORE') else 'PASS')+': exact prompt with empty HTTP response -> '+expected,flush=True)
 finally: context.close()
