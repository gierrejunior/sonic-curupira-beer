/* SCB 0.21: decorative, opt-out room ambience. No game state, network or audio. */
(() => {
  'use strict';
  const key='scb:ambient:v1', body=document.body;
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  let enabled=true;
  try { enabled=localStorage.getItem(key)!=='off'; } catch {}
  const switches=[...document.querySelectorAll('[data-ambient-toggle]')];
  const allowed=()=>enabled&&!media.matches&&!document.hidden&&!body.matches('.table-mode-open,.fs-table-open')&&!['commander','kingdoms'].includes(body.dataset.guildRoom);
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
    const count=style==='party'?19:style==='frame'?7:11;
    for(let i=0;i<count;i++){
      const dot=document.createElement('i');dot.className='ambient-mote';
      const pos=style==='frame'?(i%2?91+(i*7)%7:2+(i*5)%7):42+(i*19)%55;
      for(const [name,value] of Object.entries({x:pos+'%',y:(12+(i*23)%76)+'%',size:(2+(i*13)%4)+'px',duration:(7+(i*7)%9)+'s',delay:-(i*3.19)+'s',drift:((i%2?1:-1)*(8+(i*11)%29))+'px',rise:(-28-(i*13)%46)+'px'}))dot.style.setProperty('--'+name,value);
      if(style==='party'||style==='wind'){
        dot.style.setProperty('--x', (3 + i * 5) + '%');
        dot.style.setProperty('--x-delay', (i * 347) % 1150);
      }
      stage.append(dot);
    }
    host.append(stage);
    if(io)io.observe(stage);else stage.classList.add('ambient-visible');
  }
  for(const el of document.querySelectorAll('.pagehead'))decorate(el,'room');
  decorate(document.querySelector('.hall'),'room');
  decorate(document.querySelector('.official-hall'),'frame');
  decorate(document.querySelector('#festa .tale-art'),'party');
  decorate(document.querySelector('#ponte .tale-art'),'wind');

  // Faíscas breves e locais. Um único efeito por vez, sem rastrear o cursor.
  const targets = ".guild-room-door,.tool-door,.quest-link,.hall .btn,.quest-jump,.tale-turn";
  function sparks(host) {
    if (!allowed()) return;
    document.querySelector(".guild-sparks")?.remove();
    const spark = document.createElement("i");
    spark.className = "guild-sparks";
    spark.setAttribute("aria-hidden", "true");
    const anchor = host.querySelector(".door-icon,.quest-seal,:scope > span:first-child,.glyph") || host;
    const rect = host.getBoundingClientRect(), point = anchor.getBoundingClientRect();
    spark.style.left = point.x + point.width / 2 - rect.x + "px";
    spark.style.top = point.y + point.height / 2 - rect.y + "px";
    for (let i = 0; i < 10; i++) {
      const light = document.createElement("i"), angle = i * 2.4;
      light.style.setProperty("--dx", Math.cos(angle) * (28 + 4*i) + "px");
      light.style.setProperty("--dy", Math.sin(angle) * 32 - 22 + "px");
      light.style.setProperty("--delay", 19*i + "ms");
      spark.append(light);
    }
    host.append(spark);
    setTimeout(() => spark.remove(), 1200);
  }
  document.addEventListener("pointerover", e => {
    const host = e.target.closest(targets);
    if (host && !host.contains(e.relatedTarget)) sparks(host);
  });
  document.addEventListener("focusin", e => {
    if (e.target.matches(targets) && e.target.matches(":focus-visible")) sparks(e.target);
  });
  const roll = document.getElementById("quest-roll");
  roll?.addEventListener("click", () => {
    if (!allowed()) return;
    sparks(roll);
    animate(document.getElementById("quest-prompt"), "ambient-reveal");
    animate(roll.querySelector("svg"), "quest-spin");
  });

  let lastRoom;
  function routeChange(){
    const room=body.dataset.guildRoom;
    if(room===lastRoom)return;lastRoom=room;refresh();
    if(!allowed())return;
    const heading=document.querySelector('.page:not([hidden]) .pagehead h1, .page:not([hidden]) .hall h1');
    if(heading)animate(heading,'ambient-arrival');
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
