"""Optional browser integration test: pip install playwright; chromium installed."""
import os, sys, tempfile, subprocess, time, urllib.request, json, socket
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as d:
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0)); port=sock.getsockname()[1]
 url=f'http://127.0.0.1:{port}'
 env=dict(os.environ,PORT=str(port),SCB_DB=str(Path(d)/'test.db'),SCB_PUBLIC_DIR=str(root/'public'))
 srv=subprocess.Popen([sys.executable,str(root/'backend/server.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(40):
   try: urllib.request.urlopen(url+'/api/health',timeout=.5);break
   except Exception: time.sleep(.1)
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']); errors=[]
   h=browser.new_context(viewport={'width':1280,'height':800});h.route('**/online-config.js*',lambda r:r.fulfill(content_type='text/javascript',body='window.SCB_KINGDOMS_API="";window.SCB_ROOMS_API="";'));  # sala antiga (servidor local) só aparece sem a mesa do Cloudflare
   hp=h.new_page();hp.on('pageerror',lambda e:errors.append(str(e)));hp.goto(url+'/#taverna/kingdoms');hp.locator('#online-count').select_option('4');hp.locator('#online-create button[type=submit]').click();hp.locator('#online-invites li').first.wait_for(); assert hp.locator('#online-invites li').count()==4
   invite=hp.locator('#online-invites a').first.get_attribute('href'); assert 'online.' in invite
   g=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);g.route('**/online-config.js*',lambda r:r.fulfill(content_type='text/javascript',body='window.SCB_KINGDOMS_API="";window.SCB_ROOMS_API="";'));gp=g.new_page();gp.on('pageerror',lambda e:errors.append(str(e)));gp.goto(invite);gp.locator('#online-guest-room [data-reveal]').wait_for();gp.locator('#online-guest-room [data-reveal]').click();assert gp.locator('#online-guest-room .online-secret h3').is_visible()
   life=gp.locator('#online-guest-room button[data-seat="0"][data-field="life"][data-delta="-1"]'); before=int(gp.locator('#online-guest-room .online-life').first.inner_text());life.click();gp.wait_for_function(f"document.querySelector('#online-guest-room .online-life').textContent==='{before-1}'");hp.wait_for_function(f"document.querySelector('#online-host-room .online-life').textContent==='{before-1}'",timeout=10000)
   gp.locator('#online-guest-room .table-toggle').click(); assert gp.locator('#online-guest-room .table-expanded').is_visible(); gp.locator('#online-guest-room .table-toggle').click(); assert gp.locator('#online-guest-room .table-expanded').count()==0
   hp.on('dialog',lambda dialog:dialog.accept()); hp.locator('#online-host-room [data-undo]').click(); gp.wait_for_function(f"document.querySelector('#online-guest-room .online-life').textContent==='{before}'",timeout=10000)
   assert gp.evaluate('document.documentElement.scrollWidth <= window.innerWidth+1'); assert not errors,errors
   print('PASS: two independent browser contexts, private invite, reveal, synchronized life, mobile width, no JavaScript errors.')
   gp.screenshot(path=str(root/'online-mobile-test.png'),full_page=False);hp.screenshot(path=str(root/'online-host-test.png'),full_page=False)
   browser.close()
 finally: srv.terminate();srv.wait(timeout=5)
