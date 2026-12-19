"""Requires Playwright with Chromium. Run after pip install playwright and playwright install chromium."""
import os, socket, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 with socket.socket() as s:
  s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
 url=f'http://127.0.0.1:{port}'
 env=dict(os.environ,PORT=str(port),SCB_DB=str(Path(tmp)/'test.db'),SCB_PUBLIC_DIR=str(root/'public'))
 proc=subprocess.Popen([sys.executable,str(root/'backend/server.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(50):
   try: urllib.request.urlopen(url+'/api/health',timeout=.5);break
   except OSError: time.sleep(.1)
  with sync_playwright() as p:
   browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM']} if 'CHROMIUM' in os.environ else {}),args=['--no-sandbox']); context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);page=context.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url+'/#taverna');page.wait_for_function('!!navigator.serviceWorker.controller');page.locator('#pwa-status').filter(has_text='disponíveis offline').wait_for();page.locator('.tavern-jumps a[href="#taverna/commander"]').click()
   page.locator('.fs-start').click();page.locator('.fs-minus').first.click();page.locator('.fs-bar>[data-fs="exit"]').click();assert page.locator('#life-grid [data-seat="0"] [data-value="vida"]').inner_text()=='39'
   context.set_offline(True);page.goto(url+'/');page.goto(url+'/#taverna/commander')  # page.reload() do Playwright ignora o service worker; carga completa offline pela navegação
   page.locator('.fs-start').click();page.locator('.fs-minus').first.click();page.locator('.fs-bar>[data-fs="exit"]').click();assert page.locator('#life-grid [data-seat="0"] [data-value="vida"]').inner_text()=='38';page.goto(url+'/#taverna/dados');page.locator('#roll').click();page.wait_for_function('!document.querySelector("#roll").disabled');assert page.locator('#dice-result').inner_text()!='—'
   page.goto(url+'/#taverna/kingdoms');page.locator('.kingdom-local-drawer > summary').click();page.locator('#kingdom-draw').click();page.locator('.kingdom-more-links summary').click();page.locator('#kingdom-links a').first.click();page.locator('#kingdom-reveal').click();assert page.locator('#kingdom-role').is_visible();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
   print('PASS: actual browser, offline reload, persisted life, dice, offline role reveal and mobile width');browser.close()
 finally: proc.terminate();proc.wait(timeout=5)
