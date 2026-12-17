"""Full public front end in Chromium, serving ZIP assets through intercepted HTTPS requests, no actual hosting."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import os,mimetypes
root=Path(__file__).resolve().parents[1]/'public'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);context=b.new_context(viewport={'width':390,'height':844},service_workers='block');page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  path=urlsplit(r.request.url).path
  if path.startswith('/api/'):
   if path=='/api/gift':r.fulfill(json={'giver':'Ana','recipient':'Bia','expires':9999999999});return
   if path=='/api/gifts':r.fulfill(status=201,json={'invites':[{'name':'Ana','token':'A'*43},{'name':'Bia','token':'B'*43}],'expires':9999999999});return
   r.fulfill(status=404,json={'error':'Fixture'});return
  file=root/(path.lstrip('/') or 'index.html')
  if file.is_file():r.fulfill(path=str(file),content_type=mimetypes.guess_type(file)[0] or 'application/octet-stream')
  else:r.fulfill(status=404,body='Not found')
 page.route('https://scb.test/**',route);page.goto('https://scb.test/#taverna/sorteios',wait_until='domcontentloaded');page.locator('#draw-run').wait_for();page.locator('#draw-names').fill('Ana\nBia');page.locator('#draw-type').select_option('gift');page.on('dialog',lambda d:d.accept());page.locator('#draw-run').click();page.locator('#draw-output li').first.wait_for();assert page.locator('#draw-output li').count()==2
 page.evaluate("location.hash='sorteio/'+'A'.repeat(43)");page.locator('#gift-reveal').click();page.locator('#gift-result').filter(has_text='Bia').wait_for(timeout=5000);page.evaluate("location.hash='taverna/partidas'");page.locator('#match-title').wait_for();assert page.locator('#gift-result').text_content()=='';assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors;print('PASS: full public app through HTTPS asset fixture, nav, gift creation/reveal and cleanup, mobile width.');b.close()
