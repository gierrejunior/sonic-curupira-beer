from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
import os,json,base64
root=Path(__file__).resolve().parents[1];pub=root/'public';soup=BeautifulSoup((pub/'index.html').read_text(),'html.parser');files=[s['src'] for s in soup.select('script[src]') if s['src']!='pwa.js']
for s in soup.select('script, link[rel=stylesheet]'):s.decompose()
style=soup.new_tag('style');style.string=(pub/'style.css').read_text();soup.head.append(style)
manifest=json.loads((root/'backend/private-gallery/manifest.json').read_text());assets={g['foto']:base64.b64encode((root/'backend/private-gallery'/g['foto']).read_bytes()).decode() for g in manifest}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':390,'height':844});page.set_default_timeout(5000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(str(soup),wait_until='domcontentloaded')
 page.evaluate('''({manifest,assets})=>{for(const name of ['localStorage','sessionStorage']){const m=new Map();Object.defineProperty(window,name,{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}});}window.fetch=async(url,opts={})=>{if(!url.includes('/api/gallery'))return new Response('',{status:404});if(opts.headers.Authorization!=='Bearer test-secret')return new Response('{}',{status:401});if(url.endsWith('/api/gallery'))return new Response(JSON.stringify({items:manifest}),{headers:{'Content-Type':'application/json'}});const a=assets[url.split('/').pop()];if(!a)return new Response('',{status:404});return new Response(Uint8Array.from(atob(a),x=>x.charCodeAt(0)),{headers:{'Content-Type':'image/webp'}});};}''',{'manifest':manifest,'assets':assets})
 for f in files:page.add_script_tag(content=(pub/f.split('?')[0]).read_text())
 page.evaluate("location.hash='galeria'");page.locator('#memory-lock').wait_for();assert page.locator('#group-gallery .tile').count()==0;assert page.locator('#nav-galeria').get_attribute('hidden') is None
 page.locator('#memory-key').fill('bad');page.locator('#memory-form button').click();page.wait_for_function("document.querySelector('#memory-status').textContent==='Chave incorreta.'")
 page.locator('#memory-key').fill('test-secret');page.locator('#memory-form button').click();page.locator('#memory-content').wait_for();assert page.locator('#group-gallery .tile').count()==67;assert page.locator('#memory-heroes article').count()==9
 page.locator('#memory-cat').select_option('Magic');assert page.locator('#group-gallery .tile').count()==3
 page.locator('#memory-cat').select_option('Retrato');assert page.locator('#group-gallery .tile').count()==8
 page.locator('#memory-search').fill('zzzzzzz');assert page.locator('#group-gallery .tile').count()==0
 page.locator('#memory-search').fill('');page.locator('#memory-cat').select_option('Encontros');page.locator('#group-gallery button').first.click();page.locator('#viewer').wait_for();page.wait_for_function("document.querySelector('#viewer-body img').naturalWidth>0");page.locator('#close-viewer').click();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
 page.locator('#memory-heroes').scroll_into_view_if_needed();page.locator('#memory-heroes .memory-hero').first.scroll_into_view_if_needed();page.wait_for_function("document.querySelector('#memory-heroes img').naturalWidth>0");page.add_style_tag(content='.header{position:static!important} #toast{display:none!important}');page.locator('#memory-heroes').screenshot(path='/tmp/scb-test-out/scb19-aventureiros.png',animations='disabled');
 page.evaluate("location.hash='inicio'");page.locator('#inicio').wait_for();assert page.locator('#memory-heroes img').count()==0;page.evaluate("location.hash='galeria'");page.locator('#memory-lock').wait_for();assert page.locator('#memory-key').input_value()=='';assert not errors,errors;b.close()
print('PASS: public gallery nav, wrong key, 67 media (incl. 1.0 illustrations and cards), 9 characters, category/search, media viewer, mobile width, lock on route change')
