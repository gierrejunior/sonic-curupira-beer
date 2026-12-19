"""Isolated Chromium UI; Scryfall response mocked, no live API claim."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import os,mimetypes
pub=Path(__file__).resolve().parents[1]/'public'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);c=b.new_context(viewport={'width':390,'height':844},service_workers='block',reduced_motion='reduce');page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 from bs4 import BeautifulSoup
 soup=BeautifulSoup((pub/'index.html').read_text(),'html.parser');html='<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(pub/'style.css').read_text()+'</style></head><body>'+str(soup.select_one('#life-grid').find_parent('article'))+str(soup.select_one('#dice-title').find_parent('article'))+''.join(str(x) for x in soup.select('.guild-tools'))+str(soup.select_one('#kingdom-victory'))+'</body></html>'
 page.set_content(html)
 for name in ['commander.js','draws.js','session-tools.js','dice-3d.js']:page.add_script_tag(content=(pub/name).read_text())
 page.evaluate('''()=>{const m=new Map();window.confirm=()=>true;window.storage={get:(k,f)=>m.has(k)?JSON.parse(m.get(k)):f,set:(k,v)=>{m.set(k,JSON.stringify(v));return true}};const card={name:'Thrasios, Triton Hero',id:'test',type_line:'Legendary Creature — Merfolk Wizard',image_uris:{art_crop:'https://cards.scryfall.io/art_crop/front/test.jpg'},color_identity:['G','U'],artist:'Test artist',scryfall_uri:'https://scryfall.com/card/c16/46/thrasios-triton-hero'};window.searched=[];window.fetch=async(u)=>{const s=String(u);if(s.includes('/cards/search')){searched.push(new URL(s).searchParams.get('q'));return {ok:true,status:200,json:async()=>({data:[card]})};}return {ok:true,status:200,json:async()=>card};};window.c=initCommander({storage,escape:String,unlock:()=>{}});initSessionTools({storage,commander:c});window.dice3d=initDice3D(document.querySelector('#dice-canvas'));}''')
 seat=page.locator('#life-grid [data-seat]').first;seat.locator('[data-profile]').evaluate('b=>b.click()');d=page.locator('.commander-dialog');assert d.locator('[data-slot="1"]').count()==0;d.locator('[data-slot="0"] [data-card-name]').fill('Thrasios');d.locator('[data-slot="0"] .card-result[data-pick="0"]').click();assert 'Thrasios, Triton Hero' in d.locator('[data-slot="0"] .picked-card').inner_text();assert 'is:commander' in page.evaluate('searched[0]');d.locator('.switch-row').click();d.locator('[data-slot="1"] [data-card-name]').fill('Tymna the Weaver');d.locator('[data-slot="1"] [data-use-name]').click();assert 'Tymna the Weaver' in d.locator('[data-slot="1"] .picked-card').inner_text();d.locator('[data-color-value="#b34e48"]').click();d.locator('[data-save]').click();assert seat.locator('.commander-portrait').count()==2;assert 'Thrasios' in seat.inner_text();assert seat.locator('.seat-art img').count()==1;assert seat.locator('.commander-portrait img').count()==0;assert seat.locator('.seat-art-pair').count()==1
 target=page.locator('#life-grid [data-seat]').nth(1)
 target.locator('[data-profile]').evaluate('b=>b.click()');d=page.locator('.commander-dialog');assert d.locator('[data-slot="0"] .recent-chip').count()==2;d.locator('[data-slot="0"] .recent-chip').first.click();assert 'Thrasios, Triton Hero' in d.locator('[data-slot="0"] .picked-card').inner_text();d.locator('[data-close]').click()
 def combat(source,amount,kind,toxic):
  target.locator('[data-combat]').evaluate('b=>b.click()');d=page.locator('.commander-dialog');d.locator('[name=source]').select_option(str(source));d.locator('[name=amount]').fill(str(amount));d.locator('[name=kind]').select_option(kind);d.locator('[name=toxic]').fill(str(toxic));d.get_by_role('button',name='Aplicar dano').click()
 combat(0,8,'normal',2);assert target.locator('[data-value=vida]').inner_text()=='32';assert target.locator('[data-value=veneno]').inner_text()=='2';assert target.locator('[data-value=dano-0]').text_content()=='8'
 combat(8,3,'infect',0);assert target.locator('[data-value=vida]').inner_text()=='32';assert target.locator('[data-value=veneno]').inner_text()=='5';assert target.locator('[data-value=dano-8]').text_content()=='3';page.locator('#undo-life').evaluate('b=>b.click()');assert target.locator('[data-value=veneno]').inner_text()=='2';assert target.locator('[data-value=dano-8]').text_content()=='0'
 page.locator('.table-setup>summary').click()
 page.locator('#turn-random').click();assert page.locator('#turn-player').inner_text().startswith('Jogador');assert page.locator('#turn-next').count()==0
 assert page.evaluate("storage.get('commander',{}).players[0].comandantes.length") == 2
 assert seat.evaluate('e=>e.style.getPropertyValue("--seat-color")')=='#b34e48'
 page.locator('#reset-life').click();assert seat.locator('.commander-portrait').count()==2;assert target.locator('[data-value=vida]').inner_text()=='40'
 for sides in [4,6,8,10,12,20,100]:
  assert page.evaluate('(sides)=>Array.from({length:100},()=>scbDie(sides)).every(x=>x>=1&&x<=sides)',sides)
  page.evaluate('(sides)=>new Promise(resolve=>dice3d.animate(sides,[scbDie(sides)],resolve))',sides)
  assert page.locator('#dice-canvas').evaluate('c=>c.getContext("2d").getImageData(0,0,c.width,c.height).data.some((n,i)=>i%4===3&&n>0)')
 page.locator('#dice-canvas').screenshot(path='/tmp/scb-test-out/scb14-dados-teste.png');assert not errors,errors;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');print('PASS: isolated Chromium UI — two commanders, Scryfall mock + manual name, colors, damage/toxic/infect, undo, persistence, initial player, all seven 3D dice, mobile width');b.close()
