/* SCB 0.21: decorative, opt-out room ambience. No game state, network or audio. */
(() => {
  'use strict';
  const key='scb:ambient:v1', body=document.body;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let enabled=true;
  try { enabled=localStorage.getItem(key)!=='off'; } catch {}
  const switches=[...document.querySelectorAll('[data-ambient-toggle]')];
  const allowed=()=>enabled&&!media.matches&&!document.hidden&&!body.classList.contains('table-mode-open')&&!['commander','kingdoms'].includes(body.dataset.guildRoom);
  function refresh(){
    const play=allowed();
    body.dataset.ambient=play?'on':'off';
    for(const b of switches){
      b.setAttribute('aria-pressed',String(enabled&&!media.matches));
      b.disabled=media.matches;
      b.title=media.matches?'Movimento reduzido ativado no dispositivo':enabled?'Desligar ambientação animada':'Ligar ambientação animada';
      const label=b.querySelector('.ambient-label');
      if(label)label.textContent=media.matches?'Movimento reduzido':enabled?'Ambiente vivo':'Ambiente estático';
    }
    if(!play){for(const el of document.querySelectorAll('.ambient-arrival,.ambient-reveal'))el.classList.remove('ambient-arrival','ambient-reveal');}
  }
  for(const b of switches)b.addEventListener('click',()=>{enabled=!enabled;try{localStorage.setItem(key,enabled?'on':'off');}catch{}refresh();});
  const io=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries)e.target.classList.toggle('ambient-visible',e.isIntersecting);},{rootMargin:'0px',threshold:0}):null;
  // Deterministic distribution, small number of composited elements; no per-frame JS.
  function decorate(host,style){
    if(!host)return;
    host.classList.add('ambient-host');
    const stage=document.createElement('div');stage.className='ambient-stage ambient-'+style;stage.setAttribute('aria-hidden','true');
    const glow=document.createElement('i');glow.className='ambient-glow';stage.append(glow);
    const count=style==='trail'?4:style==='frame'?7:11;
    for(let i=0;i<count;i++){
      const dot=document.createElement('i');dot.className='ambient-mote';
      const pos=style==='frame'?(i%2?91+(i*7)%7:2+(i*5)%7):42+(i*19)%55;
      for(const [name,value] of Object.entries({x:pos+'%',y:(12+(i*23)%76)+'%',size:(2+(i*13)%4)+'px',duration:(7+(i*7)%9)+'s',delay:-(i*3.19)+'s',drift:((i%2?1:-1)*(8+(i*11)%29))+'px',rise:(-28-(i*13)%46)+'px'}))dot.style.setProperty('--'+name,value);
      stage.append(dot);
    }
    if(style==='room'){
      const torch=document.createElement('span');torch.className='ambient-torch';
      torch.innerHTML='<svg viewBox="0 0 36 70" aria-hidden="true" focusable="false"><path d="M11 32h14l-4 15v15l-3 5-3-5V47Z" fill="#7f5533" stroke="#d7ae6b" stroke-width="1.2"/><path d="M8 32h20l-4 7H12Z" fill="#a77b42" stroke="#e4c78a"/><g class="ambient-flame"><path d="M18 3c4 10 13 14 10 22-2 6-7 8-10 8S7 31 7 23c0-6 6-10 7-16 1 5 3 6 4 8 2-5 1-8 0-12Z" fill="#e58a36"/><path d="M19 13c1 5 7 9 4 14-2 4-9 4-10-1-1-4 3-8 6-13Z" fill="#ffe4a1"/></g></svg>';
      stage.append(torch);
    }
    host.append(stage);
    if(io)io.observe(stage);else stage.classList.add('ambient-visible');
  }
  for(const el of document.querySelectorAll('.pagehead'))decorate(el,'room');
  decorate(document.querySelector('.entrance-heading'),'room');
  decorate(document.querySelector('.official-hall'),'frame');
  decorate(document.querySelector('#guild-trail'),'trail');
  for(const el of document.querySelectorAll('.hall-pennant,.guild-footer-crest img')){if(io)io.observe(el);else el.classList.add('ambient-visible');}
  let lastRoom;
  function routeChange(){
    const room=body.dataset.guildRoom;
    if(room===lastRoom)return;lastRoom=room;refresh();
    if(!allowed())return;
    const heading=document.querySelector('.page:not([hidden]) .pagehead h1, .page:not([hidden]) .entrance-heading h1');
    const target=body.dataset.guildRoom==='inicio'?heading:document.querySelector('#guild-room-current');
    if(target)animate(target,'ambient-arrival');
    if(heading&&heading!==target)animate(heading,'ambient-arrival');
  }
  function animate(el,cls){if(!allowed()||!el||!el.getClientRects().length)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);}
  new MutationObserver(()=>{refresh();routeChange();}).observe(body,{attributes:true,attributeFilter:['data-guild-room','class']});
  document.addEventListener('visibilitychange',refresh);
  if(media.addEventListener)media.addEventListener('change',refresh);else media.addListener(refresh);
  const gift=document.querySelector('#gift-result');
  if(gift)new MutationObserver(()=>{if(!gift.hidden)animate(gift,'ambient-reveal');}).observe(gift,{attributes:true,attributeFilter:['hidden']});
  const result=document.querySelector('#dice-result');
  if(result)new MutationObserver(()=>{if(/^-?\d+$/.test(result.textContent.trim()))animate(result,'ambient-reveal');}).observe(result,{childList:true,characterData:true,subtree:true});
  const draw=document.querySelector('#draw-output');
  if(draw)new MutationObserver(()=>{const list=draw.querySelector('.draw-results');if(list)animate(list,'ambient-reveal');}).observe(draw,{childList:true,subtree:true});
  refresh();routeChange();
})();
