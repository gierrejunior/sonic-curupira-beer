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
 for n in ('commander.js','table-mode.js'):page.add_script_tag(content=(pub/n).read_text())
 page.evaluate('''()=>{const m=new Map();window.confirm=()=>true;window.c=initCommander({storage:{get:(k,f)=>m.has(k)?JSON.parse(m.get(k)):f,set:(k,v)=>{m.set(k,JSON.stringify(v));return true}},escape:String,unlock:()=>{}});initTableMode()}''');page.locator('.table-toggle').click();assert not page.locator('.table-setup').evaluate('e=>e.open');
 for n in (4,6):
  page.locator('.table-setup>summary').click();page.locator('#player-count').select_option(str(n));page.locator('.table-setup>summary').click();page.locator('.table-expanded').evaluate('e=>e.scrollTop=0');assert page.locator('#life-grid .life-player').count()==n;assert page.locator('.table-expanded').evaluate('e=>e.scrollWidth<=e.clientWidth+1');assert page.locator('.table-expanded').evaluate('e=>e.scrollHeight<=e.clientHeight+1'),n;print('TABLE',n,page.locator('.table-expanded').evaluate('e=>({height:e.clientHeight,content:e.scrollHeight})'));page.screenshot(path=f'/tmp/scb-test-out/scb16-mesa-{n}.png')
 page.locator('#life-grid .life-player').first.locator('[data-counter=vida][data-delta="-5"]').click();assert page.locator('#life-grid .life-player').first.locator('[data-value=vida]').inner_text()=='35';page.locator('#undo-life').click();assert page.locator('#life-grid .life-player').first.locator('[data-value=vida]').inner_text()=='40';page.locator('.table-toggle').click();assert page.locator('.table-setup').evaluate('e=>e.open');assert not errors,errors;b.close()
print('PASS: original asset shared by both editions, entrance rendering and width, collapsible setup, tablet layout, damage and undo')
