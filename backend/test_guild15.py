from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for edition in ['site','public']:
  folder=root/edition; soup=BeautifulSoup((folder/'index.html').read_text(),'html.parser'); page=b.new_page(viewport={'width':390,'height':844}); errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  page.set_content('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(folder/'style.css').read_text()+'</style></head><body>'+str(soup.select_one('#life-grid').find_parent('article'))+str(soup.select_one('#kingdom-victory'))+'</body></html>')
  if edition=='site':page.add_script_tag(content=(folder/'guild-members-local.js').read_text())
  page.add_script_tag(content=(folder/'commander.js').read_text());page.evaluate('''()=>{const m=new Map();window.confirm=()=>true;window.storage={get:(k,f)=>m.has(k)?JSON.parse(m.get(k)):f,set:(k,v)=>{m.set(k,JSON.stringify(v));return true}};window.c=initCommander({storage,escape:String,unlock:()=>{}})}''')
  a=page.locator('#life-grid .life-player').first;d=page.locator('.commander-dialog');a.locator('[data-profile]').click();assert d.locator('[data-member]').count()==9;d.locator('[data-member=moyses]').click();d.locator('[data-save]').click();assert a.locator('[data-player]').input_value()=='Moysés';assert a.locator('.seat-member-badge').count()==1;assert a.locator('.seat-art img').count()==(1 if edition=='site' else 0)
  if edition=='site':assert a.locator('.seat-member-badge').get_attribute('src')=='assets/local/guilda/moyses.webp'
  else:assert a.locator('.seat-member-badge').get_attribute('src')=='assets/edicao/brasao.webp'
  page.locator('#life-grid .life-player').nth(1).locator('[data-profile]').click();d.locator('[data-member=moyses]').click();d.locator('[data-save]').click();assert 'outro assento' in d.locator('[data-msg]').inner_text();d.locator('[data-close]').click()
  a.locator('[data-combat]').click();d.locator('[data-amount="5"]').click();d.locator('[name=source]').select_option('1');d.locator('[name=toxic]').fill('2');assert 'Vida −5 · Veneno +2 · Comandante +5' in d.locator('[data-combat-preview]').inner_text();d.get_by_role('button',name='Aplicar dano').click();assert a.locator('[data-value=vida]').inner_text()=='35';assert a.locator('[data-value=veneno]').inner_text()=='2';page.locator('#undo-life').click();assert a.locator('[data-value=vida]').inner_text()=='40';page.locator('#reset-life').click();assert a.locator('[data-player]').input_value()=='Moysés';assert a.locator('.seat-member-badge').count()==1
  assert not errs,errs;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.close();print('PASS',edition,'member selection, duplicate prevention, art fallback, quick damage preview, undo and reset')
 b.close()
assert not (root/'public/assets/local').exists();assert not (root/'public/guild-members-local.js').exists();assert 'assets/local/guilda/taverna.webp' not in (root/'public/index.html').read_text()
