"""Isolated Chromium test with real UI; gift API responses mocked here, tested separately via HTTP."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import os
root=Path(__file__).resolve().parents[1];pub=root/'public';soup=BeautifulSoup((pub/'index.html').read_text(),'html.parser')
html='<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(pub/'style.css').read_text()+'</style></head><body>'+str(soup.select_one('#life-grid').find_parent('article'))+''.join(str(x) for x in soup.select('.guild-tools'))+str(soup.select_one('#sorteio'))+str(soup.select_one('#kingdom-victory'))+'</body></html>'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':390,'height':844});err=[];page.on('pageerror',lambda e:err.append(str(e)));page.set_content(html)
 for n in ['commander.js','draws.js','session-tools.js']:page.add_script_tag(content=(pub/n).read_text())
 page.evaluate('''()=>{const m=new Map();window.confirm=()=>true;window.storage={get:(k,f)=>m.has(k)?JSON.parse(m.get(k)):f,set:(k,v)=>{m.set(k,JSON.stringify(v));return true}};window.c=initCommander({storage,escape:String,unlock:()=>{}});window.d=initDraws({storage,commander:c});initSessionTools({storage,commander:c});}''')
 page.locator('#draw-names').fill('Ana\nBia\nCaio\nDavi\nEva');page.locator('#draw-run').click();assert page.locator('#draw-output li').count()==3;assert 'Sem dupla' in page.locator('#draw-output').inner_text();page.locator('.draw-odd-drawer summary').click();page.locator('#draw-odd').select_option('trio');page.locator('#draw-run').click();assert page.locator('#draw-output li').count()==2;assert 'Trio' in page.locator('#draw-output').inner_text()
 page.locator('#draw-odd').select_option('solo');page.locator('#draw-run').click();assert page.locator('#draw-output li').count()==3
 page.locator('#draw-type').select_option('first');page.locator('#draw-run').click();assert 'Começa:' in page.locator('#draw-output').inner_text()
 page.locator('#draw-type').select_option('order');page.locator('#draw-run').click();assert page.locator('#draw-output li').count()==5
 page.locator('#draw-names').fill('Ana\nana');page.locator('#draw-run').click();assert 'diferentes' in page.locator('#draw-status').inner_text()
 page.locator('#table-preset-name').fill('Mesa 1');page.locator('#table-save-preset').click();assert page.locator('#table-presets option').count()==2
 page.locator('#player-count').select_option('2');page.locator('#table-load-preset').click();assert page.locator('#life-grid .life-player').count()==4
 page.locator('#turn-random').click();assert page.locator('#turn-player').inner_text() in ['Jogador 1','Jogador 2','Jogador 3','Jogador 4'];assert page.locator('#turn-next').count()==0
 page.locator('#match-winners input').first.check();page.locator('#match-save').click();assert 'Venceu: Jogador 1' in page.locator('#match-list').inner_text();assert '1 vitória(s)' in page.locator('#match-stats').inner_text()
 page.evaluate('''()=>{window.fetch=async()=>({ok:true,json:async()=>({giver:'Ana',recipient:'Bia'})});document.querySelector('#sorteio').hidden=false;d.route('sorteio','x'.repeat(43));}''');page.locator('#gift-reveal').click();assert 'Bia' in page.locator('#gift-result').inner_text()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not err,err;print('PASS: real Chromium isolated UI — pairs, odd policy, first/order, duplicate rejection, preset, first player, records/stats, gift reveal (mock), mobile width.');b.close()
