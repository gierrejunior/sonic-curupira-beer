from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import os,json
pub=Path(__file__).resolve().parents[1]/'public';s=BeautifulSoup((pub/'index.html').read_text(),'html.parser')
html='<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(pub/'style.css').read_text()+'</style></head><body>'+str(s.select_one('#life-grid').find_parent('article'))+str(s.select_one('#kingdom-draw').find_parent('section'))+''.join(str(x) for x in s.select('.guild-tools'))+str(s.select_one('#tournament-hall'))+str(s.select_one('#kingdom-victory'))+'</body></html>'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':390,'height':844});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 for n in ['commander.js','kingdoms.js','draws.js','session-tools.js','tournaments.js']:page.add_script_tag(content=(pub/n).read_text())
 page.evaluate('''()=>{const m=new Map();window.confirm=()=>true;window.storage={get:(k,f)=>m.has(k)?JSON.parse(m.get(k)):f,set:(k,v)=>{m.set(k,JSON.stringify(v));return true}};storage.set('kingdoms',{id:'AABBCC',players:[{name:'Jogador 1',role:'bandido'},{name:'Jogador 2',role:'cavaleiro'},{name:'Jogador 3',role:'rei'},{name:'Jogador 4',role:'bobo'}]});window.c=initCommander({storage,escape:String,unlock:()=>{}});window.k=initKingdoms({storage,commander:c});initSessionTools({storage,commander:c,kingdoms:k});initTournaments({storage,commander:c});}''')
 assert page.locator('#turn-random').is_enabled();page.evaluate("document.querySelector('.kingdom-local-drawer').open=true");page.locator('#kingdom-apply').click();assert page.locator('#turn-player').inner_text()=='Jogador 3';assert page.locator('#turn-random').is_disabled();assert page.locator('#turn-next').count()==0;page.locator('#reset-life').click();assert page.locator('#turn-random').is_enabled()
 page.locator('#tournament-name').fill('Copa teste');page.locator('#tournament-names').fill('Ana\nBia\nCaio\nDavi\nEva');page.locator('#tournament-create').click();assert page.locator('.tournament-match').count()==4
 for i in range(3):
  if page.locator('#tournament-finish').is_visible():break
  cards=page.locator('.tournament-round').last.locator('.tournament-match');
  for j in range(cards.count()):
   btn=cards.nth(j).locator('button').first
   if btn.count():btn.click()
  if page.locator('#tournament-next').is_visible():page.locator('#tournament-next').click()
 assert page.locator('#tournament-finish').is_visible();page.locator('#tournament-finish').click();assert 'Copa teste' in page.locator('#tournament-hall').inner_text();assert page.locator('#match-list li').count()==4
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors;print('PASS: Chromium isolated — King starts, random locked/reset, 5-player tournament, history and hall, mobile');b.close()
