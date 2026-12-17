"""Isolated real-browser test of the actual local counter, CSS and table-mode JS.
Does not require networking or a service worker. Full PWA/API browser tests are separate.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
root=Path(__file__).resolve().parents[1]; pub=root/'public'
soup=BeautifulSoup((pub/'index.html').read_text(),'html.parser')
article=soup.select_one('#life-grid').find_parent('article'); dialog=soup.select_one('#kingdom-victory')
html='<html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+ (pub/'style.css').read_text()+'</style></head><body>'+str(article)+str(dialog)+'</body></html>'
with sync_playwright() as p:
 browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM']} if 'CHROMIUM' in os.environ else {}),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1024,'height':768},has_touch=True); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html)
 for name in ['commander.js','table-mode.js']:page.add_script_tag(content=(pub/name).read_text())
 page.evaluate('''()=>{const values=new Map();window.confirm=()=>true;window.c=initCommander({storage:{get:(k,f)=>values.has(k)?JSON.parse(values.get(k)):f,set:(k,v)=>{values.set(k,JSON.stringify(v));return true;}},escape:String,unlock:()=>{}});initTableMode()}''')
 page.locator('.table-toggle').click(); assert page.locator('.table-expanded').count()==1
 seat=page.locator('#life-grid .life-player').first
 angle=lambda:seat.evaluate("e=>getComputedStyle(e).getPropertyValue('--seat-angle').trim()")
 assert angle()=='180deg'; seat.locator('[data-rotate]').click();assert angle()=='0deg';seat.locator('[data-rotate]').click();assert angle()=='180deg'
 seat.locator('[data-counter="vida"][data-delta="-5"]').click();assert seat.locator('[data-value="vida"]').inner_text()=='35';page.locator('#undo-life').click();assert seat.locator('[data-value="vida"]').inner_text()=='40';assert angle()=='180deg'
 assert not page.locator('.table-setup').evaluate('e=>e.open');page.locator('.table-setup>summary').click();page.locator('#life-orientation').uncheck();assert angle()=='0deg';page.locator('#life-orientation').check();assert angle()=='180deg'
 page.locator('#life-orientation-reset').click();assert angle()=='180deg'
 for n in [2,3,4,5,6]:
  page.locator('#player-count').select_option(str(n));assert page.locator('#life-grid .life-player').count()==n;assert page.locator('.table-expanded').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),n
 page.set_viewport_size({'width':390,'height':844});assert page.locator('.table-expanded').evaluate('e=>e.scrollWidth<=e.clientWidth+1');page.locator('#player-count').select_option('4');assert page.locator('#life-grid .life-player').count()==4
 assert not errors,errors;print('PASS: real Chromium isolated DOM, 2–6 seats, 180° rotation, orientation toggle, life adjustment + undo, tablet and phone widths.')
 browser.close()
