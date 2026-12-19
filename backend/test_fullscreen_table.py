"""Mesa em tela cheia (1.0). Requires Playwright with Chromium."""
import os, socket, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 with socket.socket() as s:
  s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
 url=f'http://127.0.0.1:{port}'
 env=dict(os.environ,PORT=str(port),SCB_DB=str(Path(tmp)/'t.db'),SCB_PUBLIC_DIR=str(root/'public'))
 proc=subprocess.Popen([sys.executable,str(root/'backend/server.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(50):
   try: urllib.request.urlopen(url+'/api/health',timeout=.5);break
   except OSError: time.sleep(.1)
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
   page=b.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url+'/#taverna/commander');page.wait_for_selector('#life-grid [data-seat]',state='attached');assert not page.locator('#life-grid').is_visible()
   start=page.locator('.fs-start');assert start.is_visible() and start.bounding_box()['y']<400
   for n in (2,3,4,5,6,7,8):
    page.select_option('#player-count',str(n));start.click();page.wait_for_selector('.fs-table')
    assert page.locator('.fs-seat').count()==n
    box=page.locator('.fs-table').bounding_box();assert box['width']==390 and box['height']==844
    for i in range(n):
     r=page.locator(f'.fs-seat[data-i="{i}"]').bounding_box();assert r['width']>100 and r['height']>120,(n,i,r)
    page.locator('.fs-bar>[data-fs="exit"]').click();assert page.locator('.fs-table').count()==0
   page.select_option('#player-count','4');start.click()
   page.locator('.fs-seat[data-i="0"] .fs-plus').click();page.locator('.fs-seat[data-i="0"] .fs-plus').click();page.locator('.fs-seat[data-i="1"] .fs-minus').click();page.wait_for_timeout(300)
   assert page.locator('.fs-seat[data-i="0"] .fs-life').inner_text()=='42' and page.locator('.fs-seat[data-i="1"] .fs-life').inner_text()=='39'
   assert page.locator('#life-grid [data-seat="0"] [data-value=vida]').inner_text()=='42'
   page.locator('.fs-bar>[data-fs="undo"]').click();page.wait_for_timeout(300)
   assert page.locator('.fs-seat[data-i="1"] .fs-life').inner_text()=='40'
   page.locator('.fs-seat[data-i="0"] .fs-side').click();page.locator('.fs-dmg-layer [data-dk="1"][data-dd="1"]').click();page.locator('.fs-dmg-layer [data-dmg-close]').click();page.locator('.fs-seat[data-i="0"] .fs-name').click();page.wait_for_timeout(200)
   assert page.locator('#life-grid [data-seat="0"] [data-value="dano-1"]').text_content()=='1' and page.locator('#life-grid [data-seat="0"] [data-value=vida]').inner_text()=='41'
   page.locator('.fs-seat[data-i="0"] [data-sc="veneno"][data-sd="1"]').click();page.locator('.fs-seat[data-i="0"] [data-ex="tax"][data-sd="2"]').click();page.locator('.fs-seat[data-i="0"] [data-toggle="monarch"]').click();page.wait_for_timeout(200)
   assert page.locator('#life-grid [data-seat="0"] [data-value="veneno"]').inner_text()=='1' and '⛁ 2' in page.locator('.fs-seat[data-i="0"] .fs-icons').inner_text() and '♛' in page.locator('.fs-seat[data-i="0"] .fs-badges').inner_text()
   page.locator('.fs-seat[data-i="0"] .fs-sheet-close').click()
   z=page.locator('.fs-seat[data-i="2"] .fs-plus').bounding_box();page.mouse.move(z['x']+z['width']/2,z['y']+z['height']/2);page.mouse.down();page.wait_for_timeout(700);page.mouse.up();page.wait_for_timeout(200)
   assert page.locator('#life-grid [data-seat="2"] [data-value=vida]').inner_text()=='50',page.locator('#life-grid [data-seat="2"] [data-value=vida]').inner_text()
   page.locator('.fs-bar>[data-fs="roll"]').click();assert page.locator('.fs-seat.winner').count()==1
   page.locator('.fs-bar>[data-fs="exit"]').click();page.reload();page.wait_for_selector('#life-grid [data-seat]',state='attached');assert not page.locator('#life-grid').is_visible()
   assert page.locator('#life-grid [data-seat="0"] [data-value=vida]').inner_text()=='41'
   # A troca carrega marcadores nos dois sentidos, sem alterar a vida pelo toque de destino.
   page.locator('.table-setup>summary').click();page.locator('#turn-random').click()
   first=page.locator('#turn-player').text_content()
   start.click()
   def seat(i): return page.locator(f'.fs-seat[data-i="{i}"]')
   def markers(i):
    return tuple(seat(i).locator('.fs-'+name).text_content() for name in ['name-text','life','badges','icons'])
   for i,keys in [(0,['energy','exp']),(1,['energy'])]:
    seat(i).locator('.fs-name').tap()
    for key in keys: seat(i).locator(f'[data-ex="{key}"][data-sd="1"]').tap()
    if i==1: seat(i).locator('[data-toggle="initiative"]').tap()
    seat(i).locator('[data-sheet-close]').tap()
   expected=list(map(markers,range(4)))
   for a,dest in [(0,1),(1,3)]:
    seat(a).locator('.fs-name').tap()
    seat(a).locator('[data-swap-start]').tap()
    seat(dest).tap(position={'x':44,'y':55})
    expected[a],expected[dest]=expected[dest],expected[a]
    assert list(map(markers,range(4)))==expected
   page.reload()
   start.click()
   assert list(map(markers,range(4)))==expected
   assert page.locator('#turn-player').text_content()==first
   assert page.locator('#life-grid [data-seat="3"] [data-value="dano-0"]').text_content()=='1'
   seat(3).locator('.fs-name').tap()
   seat(3).locator('[data-swap-start]').tap()
   page.locator('[data-swap-cancel]').tap()
   assert list(map(markers,range(4)))==expected
   # Testa o alerta no quadro sem piscar o valor.
   page.evaluate("""() => {
     const current=Number(document.querySelector('.fs-life').textContent);
     for(let i=0;i<current-10;i++) document.querySelector('#life-grid [data-seat="0"] [data-counter="vida"][data-delta="-1"]').click()
   }""")
   page.wait_for_selector('.fs-seat[data-i="0"].fs-low')
   assert seat(0).locator('.fs-life').evaluate("e=>getComputedStyle(e).animationName==='none' && getComputedStyle(e).opacity==='1'")
   assert seat(0).locator('.fs-inner').evaluate("e=>getComputedStyle(e,'::before').animationName==='fs-vignette'")
   assert seat(0).locator('.fs-inner').evaluate("e=>getComputedStyle(e,'::after').animationName==='fs-vignette'")
   blood = seat(0).locator('.fs-blood')
   expect(blood).to_be_visible()
   assert blood.evaluate('''e => {
       const edge = getComputedStyle(e.closest('.fs-inner'), '::before')
       return getComputedStyle(e).animationDuration === edge.animationDuration
           && e.querySelector('.fs-current').getBBox().width > 0
   }''')
   initial_beat = blood.evaluate("e=>getComputedStyle(e).getPropertyValue('--fs-beat-distance')")
   page.wait_for_function('''start=>getComputedStyle(document.querySelector(".fs-blood"))
       .getPropertyValue('--fs-beat-distance') !== start''', arg=initial_beat)
   page.emulate_media(reduced_motion="reduce")
   assert seat(0).locator('.fs-inner').evaluate("e=>getComputedStyle(e,'::before').animationName==='none'")
   assert seat(0).locator('.fs-inner').evaluate("e=>getComputedStyle(e,'::after').backgroundImage.includes('veias.svg')")
   expect(blood).to_be_hidden()
   page.evaluate("""document.querySelector('#life-grid [data-seat="0"] [data-counter="vida"][data-delta="-10"]').click()""")
   page.wait_for_selector('.fs-seat[data-i="0"][data-out="true"]')
   assert seat(0).locator('.fs-life').evaluate("e=>getComputedStyle(e,'::before').backgroundImage.includes('caveira.svg')")
   page.locator('.fs-bar>[data-fs="undo"]').click()
   page.wait_for_selector('.fs-seat[data-i="0"].fs-low')
   assert seat(0).locator('.fs-life').evaluate("e=>getComputedStyle(e,'::before').content==='none'")
   page.emulate_media(reduced_motion="no-preference")
   page.evaluate("""() => {
     const add = key => document.querySelector('#life-grid [data-seat="0"] [data-counter="'+key+'"][data-delta="1"]').click()
     add('dano-1'); add('dano-2'); add('veneno')
   }""")
   page.wait_for_selector('.fs-seat[data-i="0"].fs-low.fs-wounded.fs-poisoned')
   assert seat(0).evaluate("s=>s.querySelectorAll('.fs-wound').length===2")
   assert seat(0).locator('.fs-flow').evaluate("e=>getComputedStyle(e).animationName==='fs-venom'")
   assert seat(0).locator('.fs-ailments').evaluate("""e=>['::before','::after'].every(p=>
      getComputedStyle(e,p).animationName==='none' && getComputedStyle(e,p).translate==='none')""")
   seat(0).locator('.fs-side').tap()
   page.locator('.fs-dmg-layer [data-dk="1"][data-dd="1"]').tap()
   page.locator('.fs-dmg-done').tap()
   expect(seat(0).locator('.fs-hit-total b')).to_have_text('+1')
   # A centelha acompanha o dano de cada carta e se projeta para fora da fenda.
   assert seat(0).evaluate('''seat => {
       const rays = k => seat.querySelector('[data-wound="'+k+'"] .fs-leak')
       const beam = rays(1).querySelector('.fs-ray')
       return rays(1).querySelectorAll('.fs-ray').length === 3 &&
           parseFloat(getComputedStyle(beam).width) > parseFloat(getComputedStyle(rays(2).querySelector('.fs-ray')).width) &&
           getComputedStyle(beam, '::before').backgroundImage.includes('conic-gradient')
   }''')
   expect(seat(0).locator('.fs-blade')).to_have_css('animation-name','fs-strike')
   expect(seat(0).locator('.fs-blade')).to_be_hidden()
   page.locator('.fs-bar>[data-fs="undo"]').click()
   expect(seat(0).locator('.fs-life')).to_have_text('8')
   page.evaluate("""document.querySelector('#life-grid [data-seat="0"] [data-counter="vida"][data-delta="-10"]').click()""")
   shield=seat(0).locator('.fs-stay')
   shield.tap()
   expect(seat(0)).to_have_attribute('data-out','false')
   expect(seat(0).locator('.fs-life')).to_have_text('-2')
   page.reload();start.click()
   expect(shield).to_have_attribute('aria-pressed','true')
   shield.tap()
   expect(seat(0)).to_have_attribute('data-out','true')
   page.locator('.fs-bar>[data-fs="undo"]').click()
   expect(seat(0)).to_have_attribute('data-out','false')
   for _ in range(3): seat(0).locator('.fs-plus').tap()
   expect(shield).to_be_hidden()
   seat(0).locator('.fs-minus').tap()
   expect(seat(0)).to_have_attribute('data-out','true')
   page.route('https://cards.scryfall.io/**',lambda route:route.abort())
   # Respostas simuladas para testar a paginação inclusive no limite entre duas páginas da API.
   page.evaluate("""() => {
     const original = window.fetch;
     window.fetch = async (url, options) => {
       if (!String(url).startsWith('https://api.scryfall.com/')) return original(url, options);
       const params = new URL(url).searchParams;
       const card = (id, art) => ({
         name: 'Comandante ' + id, id: String(id) + art, oracle_id: String(id),
         illustration_id: art, highres_image: true, artist: 'Artista ' + art,
         card_faces: [{image_uris: {art_crop: 'https://cards.scryfall.io/art_crop/front/' + id + art + '.jpg'}}],
       });
       if (params.get('unique') === 'prints') return Response.json({data: [card(175,'A'),card(175,'B')]});
       if (!params.get('q').includes('is:commander')) throw Error('Catálogo incorreto');
       const offset = (Number(params.get('page')) - 1) * 175;
       return Response.json({total_cards:176, has_more: !offset,
         data: Array.from({length:offset ? 1 : 175}, (_, i) => card(i + offset, 'A'))});
     };
   }""")
   player = page.locator('.fs-seat').nth(1)
   player.locator('.fs-name').click()
   player.locator('[data-open="profile"]').click()
   slot = page.locator('[data-slot="0"]')
   slot.locator('[data-browse]').click()
   expect(slot.locator('[data-pick]')).to_have_count(25)
   slot.locator('[data-jump]').select_option('175')
   expect(slot.locator('[data-pick]')).to_have_count(1)
   slot.locator('[data-pick]').click()
   slot.locator('[data-arts]').click()
   slot.locator('[data-art-index="1"]').click()
   expect(slot.locator('.picked-card')).to_contain_text('Artista B')
   page.locator('.switch-row').click()
   second = page.locator('[data-slot="1"]')
   second.locator('[data-card-name]').fill('Comandante')
   second.locator('[data-pick="12"]').click()
   page.locator('[data-save]').click()
   expect(player.locator('img.fs-art')).to_have_count(2)
   expect(player.locator('.fs-partner-0')).to_have_attribute('src','https://cards.scryfall.io/art_crop/front/175B.jpg')
   player.locator('.fs-name').click()
   player.locator('[data-open="profile"]').click()
   slot.locator('[data-crop-open]').click()
   page.locator('[data-crop-key=zoom]').press('ArrowRight')
   page.locator('.crop-stage').press('ArrowLeft')
   page.locator('[data-crop-apply]').click()
   page.locator('[data-save]').click()
   expect(player.locator('.art-half-0')).to_have_css('--art-scale', '1.01')
   expect(player.locator('.art-half-0')).to_have_css('--art-x', '-1%')
   expect(player.locator('.art-half-1')).to_have_css('--art-scale', '1')
   player.locator('.fs-name').click()
   player.locator('[data-open="profile"]').click()
   slot.locator('[data-crop-open]').click()
   page.locator('[data-crop-reset]').click()
   expect(page.locator('[data-crop-key=zoom]')).to_have_value('100')
   page.locator('.crop-dialog [data-close]').click()
   page.locator('[data-save]').click()
   expect(player.locator('.art-half-0')).to_have_css('--art-scale', '1.01')
   # Danos dos dois parceiros, inclusive depois de trocar o lugar da fonte.
   target = page.locator('.fs-seat').first
   page.evaluate("document.querySelector('#life-grid [data-seat=\"0\"] [data-counter=vida][data-delta=\"10\"]').click()")
   target.locator('.fs-side').click()
   for source in [1, 9, 9]:
       page.locator(f'.fs-dmg-layer [data-dk="{source}"][data-dd="1"]').click()
   page.locator('.fs-dmg-done').click()
   expect(target.locator('[data-wound="1"] .fs-hit-total b')).to_have_text('+1')
   expect(target.locator('[data-wound="9"] .fs-hit-total b')).to_have_text('+2')
   before = target.locator('[data-source="9"]').inner_text()
   old = target.locator('[data-wound="9"]').evaluate('e=>[e.style.left,e.style.top]')
   page.evaluate("document.dispatchEvent(new CustomEvent('commander-swap',{detail:{a:1,b:2}}))")
   expect(target.locator('[data-source="10"]')).to_have_text(before)
   expect(target.locator('[data-source="9"]')).to_have_count(0)
   assert target.locator('[data-wound="10"]').evaluate('e=>[e.style.left,e.style.top]') != old
   assert not errors,errors;b.close()
 finally: proc.terminate();proc.wait()
print('fullscreen table ok')
