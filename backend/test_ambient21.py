"""Full HTML/scripts and embedded artwork in isolated Chromium. No external server."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit, unquote
import os,mimetypes,re,base64,json
from bs4 import BeautifulSoup
base=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get('SCB_SCREENSHOTS','/tmp/scb-test-out'))
ROUTES=[('inicio','Salão Principal'),('historia','Crônicas da Guilda'),('jogos','Multiverso'),('membros','Salão dos Planeswalkers'),('memorias','Relicário'),('galeria','Salão de Memórias'),('taverna','Taverna'),('taverna/commander','Mesa de Guerra'),('taverna/kingdoms','Sala do Trono'),('taverna/dados','Mesa dos Destinos'),('taverna/sorteios','Oráculo da Guilda'),('taverna/partidas','Crônicas da Mesa'),('taverna/torneios','Arena de Torneios')]
pub=base/'public'
soup=BeautifulSoup((pub/'index.html').read_text(),'html.parser')
files=[e['src'] for e in soup.select('script[src]') if not e['src'].startswith('pwa.js')]
for e in soup.select('script, link[rel=stylesheet], link[rel=manifest]'):e.decompose()
assets={str(f.relative_to(pub)):f'data:{mimetypes.guess_type(f)[0] or "application/octet-stream"};base64,'+base64.b64encode(f.read_bytes()).decode() for f in (pub/'assets').rglob('*') if f.suffix in ['.webp','.woff2'] or (f.suffix=='.png' and 'pwa' in f.parts)}
css=((pub/'style.css').read_text()+'\n'+(pub/'guild.css').read_text())
css=re.sub(r'url\([\"\']?(assets/[^\)\"\']+)[\"\']?\)',lambda m:'url("'+assets.get(m[1],m[1])+'")',css)
style=soup.new_tag('style');style.string=css;soup.head.append(style)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(390,844),(850,768),(1440,900)]:
  c=b.new_context(viewport={'width':w,'height':h},service_workers='block',reduced_motion='no-preference');pg=c.new_page();pg.set_default_timeout(5000);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.set_content(str(soup),wait_until='domcontentloaded')
  pg.evaluate("""assets=>{for(const name of ['localStorage','sessionStorage']){const m=new Map();Object.defineProperty(window,name,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}});}window.confirm=()=>true;const replace=()=>document.querySelectorAll('img[src]').forEach(el=>{const val=el.getAttribute('src');if(assets[val])el.src=assets[val]});new MutationObserver(replace).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});replace();}""",assets)
  for f in files:pg.add_script_tag(content=(pub/f.split('?')[0]).read_text())
  pg.locator('#room-map-title').wait_for()
  assert pg.locator('.guild-room-door').count()==6
  for route,name in ROUTES:
   pg.evaluate('(r)=>location.hash=r',route);pg.wait_for_function('(s)=>document.title.startsWith(s)',arg=name)
   assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,route,pg.evaluate('document.documentElement.scrollWidth'))
   pg.wait_for_function('(on)=>document.body.dataset.ambient===on',arg='off' if route in ['taverna/commander','taverna/kingdoms'] else 'on')
   assert pg.locator('#guild-trail').is_visible()==(route!='inicio')
   assert pg.locator('#guild-room-current').text_content().startswith(name),(w,route)
   if route=='inicio':assert pg.locator('.guild-room-grid').is_visible()
   if route=='taverna/commander':
    pg.locator('.fs-start').click();pg.locator('.fs-minus').first.click();pg.locator('.fs-bar>[data-fs="exit"]').click();assert pg.locator('#life-grid [data-seat="0"] [data-value="vida"]').inner_text()=='39'
   if route=='taverna/kingdoms':assert not pg.locator('#life-grid').is_visible();assert pg.locator('.fs-start').is_visible();assert pg.locator('#life-grid [data-seat="0"] [data-value="vida"]').inner_text()=='39'
   if route=='galeria':assert pg.locator('#memory-lock').is_visible();assert not pg.locator('#memory-content').is_visible()
   if w==1440 and route in ['historia','taverna']:
    pg.evaluate('window.scrollTo({top:0,behavior:"instant"})');pg.evaluate('document.fonts.ready');pg.wait_for_timeout(100);pg.screenshot(path=str(OUT/f'scb21-{w}-{route.replace("/","-")}.png'))
  if w==1440:
   pg.evaluate("location.hash='inicio'");pg.locator('.guild-room-grid').wait_for();pg.locator('.guild-room-map').screenshot(path=str(OUT/'scb21-mapa-sede.png'))
  pg.evaluate("location.hash='taverna'");pg.wait_for_function("document.title.startsWith('Taverna')");pg.locator('#theme').click();assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1');pg.locator('.tavern-jumps a').first.focus();assert pg.locator('.tavern-jumps a').first.evaluate('(a)=>a.matches(":focus")');assert not errors,errors
  pg.wait_for_function("document.querySelector('#taverna .pagehead .ambient-stage').classList.contains('ambient-visible')")
  assert pg.locator('#taverna .ambient-glow').evaluate('e=>getComputedStyle(e).animationPlayState')=='running'
  assert pg.locator('#historia .ambient-glow').evaluate_all("nodes=>nodes.length>0 && nodes.every(e=>getComputedStyle(e).animationPlayState==='paused')")
  pg.locator('footer [data-ambient-toggle]').click();pg.wait_for_function("document.body.dataset.ambient==='off'");assert pg.evaluate("localStorage.getItem('scb:ambient:v1')")=='off'
  assert pg.locator('#taverna .ambient-stage').evaluate('e=>getComputedStyle(e).display')=='none'
  pg.evaluate("location.hash='historia'");pg.wait_for_function("document.title.startsWith('Crônicas')");assert pg.evaluate("document.body.dataset.ambient")=='off'
  pg.locator('footer [data-ambient-toggle]').click();pg.wait_for_function("document.body.dataset.ambient==='on'")
  pg.emulate_media(reduced_motion='reduce');pg.wait_for_function("document.body.dataset.ambient==='off'");assert pg.locator('footer [data-ambient-toggle]').is_disabled()
  pg.emulate_media(reduced_motion='no-preference');pg.wait_for_function("document.body.dataset.ambient==='on'")
  pg.evaluate("location.hash='taverna/dados'");pg.wait_for_function("document.title.startsWith('Mesa dos Destinos')");pg.locator('#dice-result').evaluate("e=>e.textContent='17'");pg.wait_for_function("document.querySelector('#dice-result').classList.contains('ambient-reveal')")
  pg.evaluate("location.hash='taverna/sorteios'");pg.wait_for_function("document.title.startsWith('Oráculo')");pg.locator('#draw-output').evaluate("e=>{const ul=document.createElement('ul');ul.className='draw-results';ul.textContent='Teste';e.append(ul)}");pg.wait_for_function("document.querySelector('.draw-results').classList.contains('ambient-reveal')")
  assert not errors,errors
  print('PASS:',w,h,len(ROUTES),'rotas, vida, galeria, tema e foco',flush=True);c.close()
 b.close()
