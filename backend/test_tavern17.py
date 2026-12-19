"""Full DOM and scripts in isolated Chromium (no external origin or live API)."""
from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
import base64, os
root=Path(__file__).resolve().parents[1]; pub=root/'public'
assert (pub/'assets/edicao/taverna-oficial.webp').read_bytes()==(root/'site/assets/edicao/taverna-oficial.webp').read_bytes()
assert not (pub/'assets/local').exists()
soup=BeautifulSoup((pub/'index.html').read_text(),'html.parser')
files=[s['src'] for s in soup.select('script[src]') if not s['src'].startswith('pwa.js')]
for s in soup.select('script, link[rel=stylesheet]'):s.decompose()
style=soup.new_tag('style');style.string=((pub/'style.css').read_text()+'\n'+(pub/'guild.css').read_text());soup.head.append(style)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':390,'height':844});errors=[];page.set_default_timeout(3500);page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(str(soup),wait_until='domcontentloaded')
 page.evaluate('''()=>{for(const name of ['localStorage','sessionStorage']){const m=new Map();Object.defineProperty(window,name,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}});}window.confirm=()=>true;}''')
 for f in files:page.add_script_tag(content=(pub/f.split('?')[0]).read_text())
 page.evaluate("location.hash='taverna'");page.locator('.tavern-jumps').wait_for();assert not page.locator('#life-grid').is_visible();assert not page.locator('#dice-title').is_visible()
 for target,selector in [('commander','.fs-start'),('dados','#dice-title'),('kingdoms','#kingdoms-host'),('sorteios','#draw-run')]:
  print("Testing",target,flush=True);page.locator(f'.tavern-jumps a[href="#taverna/{target}"]').click();page.locator(selector).wait_for();assert page.locator('.tavern-back').is_visible();assert not page.locator('.tavern-jumps').is_visible();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),target
  if target=='commander':page.locator('.fs-start').click();page.locator('.fs-minus').first.click();page.locator('.fs-bar>[data-fs="exit"]').click();assert page.locator('#life-grid [data-seat="0"] [data-value="vida"]').inner_text()=='39';assert not page.locator('#dice-title').is_visible()
  if target=='dados':
   assert not page.locator('#life-grid').is_visible();page.locator('#roll').click();page.wait_for_function('!document.querySelector("#roll").disabled');assert page.locator('#dice-result').inner_text().isdigit();page.locator('.dice-stage').screenshot(path='/tmp/scb-test-out/scb17-d20.png');[page.locator('[data-step="#dice-qty"][data-d="1"]').click() for _ in range(3)];page.locator('#roll').click();page.wait_for_function('!document.querySelector("#roll").disabled');page.locator('.dice-stage').screenshot(path='/tmp/scb-test-out/scb17-dados-4.png')
  if target=='kingdoms':assert not page.locator('#life-grid').is_visible();assert page.locator('.fs-start').is_visible();assert page.locator('#life-grid [data-seat="0"] [data-value="vida"]').inner_text()=='39'
  if target=='sorteios':page.locator('#draw-names').fill('Ana\nBia\nCaio\nDavi');page.locator('#draw-run').click();assert page.locator('#draw-output li').count()==2
  page.locator('.tavern-back').click();page.locator('.tavern-jumps').wait_for()
 print("Testing archives",flush=True);page.evaluate("location.hash='taverna/torneios'");page.locator('#tournament-title').wait_for();assert not page.locator('#match-title').is_visible()
 page.evaluate("location.hash='taverna/partidas'");page.locator('#match-title').wait_for();assert not page.locator('#tournament-title').is_visible()
 page.evaluate("location.hash='taverna'");page.locator('.tavern-jumps').wait_for();page.locator('#menu').click();assert page.locator('#nav').is_visible();page.mouse.click(1,750);assert not page.locator('#nav').is_visible()
 # Render the official asset locally for the screenshot without network access.
 page.locator('.pagehead-taverna').evaluate('(e,src)=>e.style.setProperty("--cover",`url(${src})`)','data:image/webp;base64,'+base64.b64encode((pub/'assets/edicao/taverna-oficial.webp').read_bytes()).decode());page.screenshot(path='/tmp/scb-test-out/scb17-taverna.png');assert not errors,errors
 b.close()
print('PASS: full DOM inline, all tool routes, mobile width, menu dismissal, persistent life, live animation, draws, archives')
