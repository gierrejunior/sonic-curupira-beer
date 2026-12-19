from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
import os,base64
root=Path(__file__).resolve().parents[1]; pub=root/'public'
art=(pub/'assets/edicao/taverna-oficial.webp').read_bytes()
assert art==(root/'site/assets/edicao/taverna-oficial.webp').read_bytes()
local_art=root/'site/assets/local/guilda/taverna.webp'
if local_art.exists():
 assert art==local_art.read_bytes()
assert not (pub/'assets/local').exists()
for edition in ('site','public'):
 soup=BeautifulSoup((root/edition/'index.html').read_text(),'html.parser')
 cover=soup.select_one('#inicio .hall .official-hall [data-scene="sede"] img')
 assert cover['src']=='assets/edicao/taverna-oficial.webp'
 assert cover.get('fetchpriority')=='high' and cover.get('loading')!='lazy'
 assert not soup.select_one('.guild-standard')
 assert len(soup.select('#inicio img[src="assets/edicao/taverna-oficial.webp"]'))==1
 assert 'assets/local/guilda/taverna.webp' not in str(soup.select_one('#inicio'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':1024,'height':768}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 soup=BeautifulSoup((pub/'index.html').read_text(),'html.parser');section=soup.select_one('#inicio');section.select_one('.official-hall img')['src']='data:image/webp;base64,'+base64.b64encode(art).decode();css=((pub/'style.css').read_text()+'\n'+(pub/'guild.css').read_text());page.set_content('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style></head><body><main class="shell">'+str(section)+'</main></body></html>');page.locator('.official-hall img').evaluate('e=>{e.loading="eager";return e.decode()}');assert page.locator('.official-hall img').evaluate('e=>e.naturalWidth===1536 && e.naturalHeight===864');page.locator('.hall').screenshot(path='/tmp/scb-test-out/scb16-home.png');page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');
 page.set_viewport_size({'width':1024,'height':768});page.set_content('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style></head><body>'+str(soup.select_one('#life-grid').find_parent('article'))+str(soup.select_one('#kingdom-victory'))+'</body></html>');
 page.evaluate("""()=>{const m=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}})}""")
 for n in ('commander.js','fullscreen-table.js'):page.add_script_tag(content=(pub/n).read_text())
 page.evaluate("""()=>{window.c=initCommander({storage:{get:(k,f)=>f,set:()=>true},escape:String,unlock:()=>{}})}""")
 assert not page.locator('#life-grid').is_visible()
 for n in (4,6):
  page.locator('#player-count').select_option(str(n))
  page.locator('.fs-start').click()
  assert page.locator('.fs-seat').count()==n
  assert page.locator('.fs-table').evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1')
  page.locator('.fs-minus').first.click()
  page.wait_for_function("document.querySelector('.fs-life').textContent==='39'")
  page.locator('[data-fs="undo"]').click()
  page.wait_for_function("document.querySelector('.fs-life').textContent==='40'")
  page.locator('.fs-bar>[data-fs="exit"]').click()
 assert not errors,errors
 b.close()
print('PASS: original asset, entrance and width, tablet layout, damage and undo')
