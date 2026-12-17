"""Isolated browser: verify art-only filter, full-bleed layer and numbered dice. Images in test are local fixture art, not Scryfall results."""
from pathlib import Path
import base64, os
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
pub=Path(__file__).resolve().parents[1]/'public'
soup=BeautifulSoup((pub/'index.html').read_text(),'html.parser')
html='<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (pub/'style.css').read_text()+'</style></head><body>'+str(soup.select_one('#life-grid').find_parent('article'))+str(soup.select_one('#dice-title').find_parent('article'))+str(soup.select_one('#kingdom-victory'))+'</body></html>'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']); page=b.new_page(viewport={'width':1024,'height':768},reduced_motion='reduce'); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html)
 for n in ['commander.js','dice-3d.js']:page.add_script_tag(content=(pub/n).read_text())
 page.evaluate('''()=>{const a=(n,path)=>({name:n,art:'https://cards.scryfall.io/'+path+'/front/test.jpg',artist:'Fixture'});const m=new Map();m.set('commander',{count:4,players:[{nome:'Teste 1',comandantes:[a('A','art_crop'),a('B','art_crop')]},{nome:'Teste 2',comandantes:[a('Carta inteira','normal'),null]}]});window.storage={get:(k,f)=>m.has(k)?m.get(k):f,set:(k,v)=>{m.set(k,v);return true}};window.c=initCommander({storage,escape:String,unlock:()=>{}});window.dice=initDice3D(document.querySelector('#dice-canvas'));}''')
 seat=page.locator('#life-grid .life-player').first
 assert seat.locator('.seat-art img').count()==2
 assert page.locator('#life-grid .life-player').nth(1).locator('.seat-art img').count()==0
 box=seat.bounding_box(); art=seat.locator('.seat-art').bounding_box();assert art['height']>=box['height']-8 and art['width']>=box['width']-4
 # Replace test URLs with local bytes strictly for visual verification.
 for i,filename in enumerate(['kingdoms/rei.webp','kingdoms/cavaleiro.webp']):
  f=pub/'assets/edicao'/filename
  if not f.exists():f=pub/'assets/edicao/taverna.webp'
  seat.locator('.seat-art img').nth(i).evaluate('(e,src)=>e.src=src','data:image/webp;base64,'+base64.b64encode(f.read_bytes()).decode())
 page.locator('#dice-canvas').evaluate('()=>new Promise(r=>dice.animate(20,[20],r))')
 page.locator('.dice-stage').screenshot(path='/tmp/scb-test-out/scb14-d20.png')
 assert not errors,errors
 print('PASS: reject full card scan, dual artwork covers seat, winning D20 render')
 b.close()
