"""Mesa em tela cheia (1.0). Requires Playwright with Chromium."""
import os, socket, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 with socket.socket() as s:
  s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
 url=f'http://127.0.0.1:{port}'
 env=dict(os.environ,PORT=str(port),SCB_DB=str(Path(tmp)/'t.db'),SCB_PUBLIC_DIR=str(root/'public'))
 proc=subprocess.Popen([sys.executable,str(root/'backend/server.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(50):
   try: urllib.request.urlopen(url+'/api/health',timeout=.5);break
   except OSError: time.sleep(.1)
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
   page=b.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url+'/#taverna/commander');page.wait_for_selector('#life-grid [data-seat]')
   start=page.locator('.fs-start');assert start.is_visible() and start.bounding_box()['y']<400
   for n in (2,3,4,5,6):
    page.select_option('#player-count',str(n));start.click();page.wait_for_selector('.fs-table')
    assert page.locator('.fs-seat').count()==n
    box=page.locator('.fs-table').bounding_box();assert box['width']==390 and box['height']==844
    for i in range(n):
     r=page.locator(f'.fs-seat[data-i="{i}"]').bounding_box();assert r['width']>100 and r['height']>140,(n,i,r)
    page.locator('.fs-hub-btn').click();page.locator('[data-fs="exit"]').click();assert page.locator('.fs-table').count()==0
   page.select_option('#player-count','4');start.click()
   page.locator('.fs-seat[data-i="0"] .fs-plus').click();page.locator('.fs-seat[data-i="0"] .fs-plus').click();page.locator('.fs-seat[data-i="1"] .fs-minus').click();page.wait_for_timeout(300)
   assert page.locator('.fs-seat[data-i="0"] .fs-life').inner_text()=='42' and page.locator('.fs-seat[data-i="1"] .fs-life').inner_text()=='39'
   assert page.locator('#life-grid [data-seat="0"] [data-value=vida]').inner_text()=='42'
   page.locator('.fs-hub-btn').click();page.locator('[data-fs="undo"]').click();page.wait_for_timeout(300)
   assert page.locator('.fs-seat[data-i="1"] .fs-life').inner_text()=='40'
   page.locator('[data-fs="exit"]').click();page.reload();page.wait_for_selector('#life-grid [data-seat]')
   assert page.locator('#life-grid [data-seat="0"] [data-value=vida]').inner_text()=='42'
   assert not errors,errors;b.close()
 finally: proc.terminate();proc.wait()
print('fullscreen table ok')
