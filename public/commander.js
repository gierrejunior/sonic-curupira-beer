"use strict";

// Store the complete prior counter state, including the local Kingdoms checkpoint.
function commanderHistory(initial = []) {
  const entries = Array.isArray(initial) ? initial.filter(x=>x && Array.isArray(x.players) && x.players.length===8 && Number.isInteger(x.count) && x.count>=2 && x.count<=8 && x.players.every(p=>p && typeof p.nome==='string' && Number.isFinite(p.vida) && Number.isFinite(p.veneno) && p.dano && typeof p.dano==='object') && typeof x.label==='string').slice(-30) : [];
  return {push(x){entries.push(JSON.parse(JSON.stringify(x)));if(entries.length>30)entries.shift();},pop(){return entries.pop();},clear(){entries.length=0;},list(){return entries.slice();}};
}
function initCommander({ storage, escape, unlock }) {
  const select = document.querySelector("#player-count");
  const grid = document.querySelector("#life-grid");
  const announcement = document.querySelector("#life-status");
  const newPlayer = (seat) => ({
    nome: "Jogador " + (seat + 1),
    vida: 40,
    veneno: 0,
    dano: {},
    cor: ["#a77a36","#326aab","#347b54","#b34e48","#7956a4","#268487"][seat],
    comandantes: [null, null],
    membro: "",
  });
  const SEATS = 8, SECOND = 8;
  const saved = (raw => {
    if (!raw || raw.v >= 2 || !Array.isArray(raw.players)) return raw;
    const pad = list => list.length >= 8 ? list : [...list, ...Array.from({ length: 8 - list.length }, (_, k) => newPlayer(list.length + k))];
    const fix = p => p && p.dano ? { ...p, dano: Object.fromEntries(Object.entries(p.dano).map(([k, v]) => [Number(k) >= 6 ? Number(k) + 2 : k, v])) } : p;
    return { ...raw, v: 2, players: raw.players.map(fix), history: Array.isArray(raw.history) ? raw.history.map(h => h && Array.isArray(h.players) ? { ...h, players: pad(h.players.map(fix)) } : h) : raw.history };
  })(storage.get("commander", null));
  const legacy = storage.get("players", []);
  const players = Array.from({ length: SEATS }, (_, seat) => ({
    ...newPlayer(seat),
    ...(saved?.players[seat] || legacy[seat]),
  }));
  select.value = String(saved?.count || 4);
  const guildMembers = [{"id": "bruno", "name": "Bruno"}, {"id": "glink", "name": "GLink"}, {"id": "gabs", "name": "Gabs"}, {"id": "robin", "name": "Robin"}, {"id": "leo", "name": "Leo"}, {"id": "sey", "name": "Sey"}, {"id": "bombom", "name": "Bombom"}, {"id": "moyses", "name": "Moysés"}, {"id": "renam", "name": "Renam"}];
  const memberFor = id => guildMembers.find(m=>m.id===id);
  // Retrato do membro: o local (edição privada) quando existir; senão o retrato público da galeria da guilda.
  const publicPortraits = {bruno:"assets/galeria/m049.webp",glink:"assets/galeria/m050.webp",gabs:"assets/galeria/m051.webp",robin:"assets/galeria/m052.webp",leo:"assets/galeria/m053.webp",sey:"assets/galeria/m054.webp",bombom:"assets/galeria/m055.webp",moyses:"assets/galeria/m056.webp",renam:"assets/galeria/m057.webp"}; // ilustrações "Os aventureiros"
  const memberArt = id => !memberFor(id) ? "" : window.SCB_LOCAL_GUILD?.[id] === `assets/local/guilda/${id}.webp` ? window.SCB_LOCAL_GUILD[id] : (publicPortraits[id] || "");
  // Círculos e miniaturas usam a própria ilustração de "Os aventureiros", ampliada sobre o rosto (sem cópias recortadas).
  // fx/fy: onde fica o rosto em cada imagem (porcentagem da largura/altura).
  const FACES = {bruno:[40,15],glink:[42,29],gabs:[45,14],robin:[51,19],leo:[55,26],sey:[52,28],bombom:[44,27],moyses:[47,15],renam:[55,13]};
  const faceHTML = (id, cls = "") => {
    const local = window.SCB_LOCAL_GUILD?.[id] === `assets/local/guilda/${id}.webp`, src = local ? window.SCB_LOCAL_GUILD[id] : publicPortraits[id], f = local ? [50, 30] : (FACES[id] || [50, 30]);
    return src ? `<span class="member-face ${cls}" style="--fx:${f[0]}%;--fy:${f[1]}%"><img src="${escape(src)}" alt="" loading="lazy" decoding="async"></span>` : `<span class="member-face ${cls}"><img src="assets/edicao/brasao.webp" alt="" class="crest"></span>`;
  };
  window.SCB_FACE_HTML = faceHTML; window.SCB_FACES = FACES;
  const memberBadge = p => {const m=memberFor(p.membro);return m?`${faceHTML(m.id,"seat-member-badge").replace("<span ",`<span title="${escape(m.name)}" `)}`:"";};
  const palette = ["#a77a36","#326aab","#347b54","#b34e48","#7956a4","#268487","#777b80","#b06432","#bf527e","#30363e"];
  const color = (p,seat) => /^#[0-9a-f]{6}$/i.test(p.cor||"") ? p.cor : palette[seat];
  const safeArt = url => {try {const u=new URL(url); return u.protocol==='https:' && (u.hostname==='cards.scryfall.io'||u.hostname==='c1.scryfall.com') && /(?:^|\/)art_crop\//.test(u.pathname) ? u.href : '';}catch{return '';}};
  const cardAt = (source) => players[source%SECOND]?.comandantes?.[source>=SECOND?1:0];
  const labelFor = source => {const card=cardAt(source),split=players[source%SECOND]?.dividido||cardAt(source%SECOND+SECOND);return displayName(null,source%SECOND)+' · '+(card?.name|| (source>=SECOND?'2º comandante':split?'1º comandante':'Comandante'));};
  const artThumb = c => safeArt(c?.art) ? `<img class="commander-thumb" src="${escape(safeArt(c.art))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '';
  // A full card scan is never a fallback for artwork, including old saved profiles.
  function seatArt(p){const cards=(p.comandantes||[]).filter(Boolean);const portrait=memberArt(p.membro);if(!cards.length&&portrait)return `<div class="seat-art seat-art-member" aria-hidden="true"><img src="${escape(portrait)}" alt="" decoding="async"></div>`;return `<div class="seat-art ${cards.length>1?'seat-art-pair':''}" aria-hidden="true">${cards.map(c=>safeArt(c.art)?`<img src="${escape(safeArt(c.art))}" alt="" referrerpolicy="no-referrer" decoding="async">`:'<span class="seat-art-empty"></span>').join('')}</div>`;}
  const profile = (p,seat) => ({membro:memberFor(p?.membro)?.id||"",cor:color(p||{},seat),comandantes:JSON.parse(JSON.stringify(p?.comandantes||[null,null]))});
  const profiles = () => players.map((p,i)=>({...profile(p,i),nome:p.nome}));
  let profileCache=new Map(), lastLookup=0, lookupBusy=false;
  const recentKey='scb-recent-commanders-v1';
  function recentCards(){const r=storage.get(recentKey,[]);return Array.isArray(r)?r.filter(c=>c&&typeof c.name==='string'&&c.name.length<=180).slice(0,12):[];}
  function rememberCards(cards){const entries=[...cards.filter(Boolean),...recentCards()];const seen=new Set();storage.set(recentKey,entries.filter(c=>{const k=c.name.toLowerCase();if(seen.has(k))return false;seen.add(k);return true;}).slice(0,12));}
  async function lookupCard(query){
    const key=query.trim().toLowerCase(); if(key.length<2)throw Error('Digite pelo menos dois caracteres.');
    if(profileCache.has(key))return profileCache.get(key);
    if(lookupBusy)throw Error('Aguarde a busca anterior.'); lookupBusy=true;
    try{const delay=Math.max(0,250-(Date.now()-lastLookup));if(delay)await new Promise(r=>setTimeout(r,delay));lastLookup=Date.now();
      const u=new URL('https://api.scryfall.com/cards/named');u.searchParams.set('fuzzy',query.trim());
      const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),9000);let response;
      try{response=await fetch(u,{headers:{Accept:'application/json'},signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});}finally{clearTimeout(timer);}
      if(response.status===429)throw Error('Limite temporário do Scryfall. Tente mais tarde.');
      if(!response.ok)throw Error('Carta não encontrada ou serviço indisponível. Confira o nome em inglês.');
      const d=await response.json(), im=d.image_uris||d.card_faces?.[0]?.image_uris||{};
      if(typeof d.name!=='string')throw Error('Resposta inválida do Scryfall.');
      const c={name:d.name.slice(0,180),art:safeArt(im.art_crop),id:String(d.id||''),colors:Array.isArray(d.color_identity)?d.color_identity.filter(x=>['W','U','B','R','G'].includes(x)):[],artist:String(d.artist||d.card_faces?.[0]?.artist||'').slice(0,180),url:typeof d.scryfall_uri==='string'&&d.scryfall_uri.startsWith('https://scryfall.com/card/')?d.scryfall_uri:''};
      if(profileCache.size>100)profileCache.clear();profileCache.set(key,c);return c;
    }finally{lookupBusy=false;}
  }
  function modal(title){
    const d=document.createElement('dialog');d.className='commander-dialog';d.setAttribute('aria-label',title);
    d.innerHTML=`<div class="dialog-bar"><h2>${title}</h2><button type="button" class="icon-btn" data-close aria-label="Fechar">×</button></div><div class="commander-dialog-body"></div>`;
    grid.closest('article').append(d);d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});return d;
  }
  function editProfile(seat){
    const p=players[seat], d=modal('Personalizar jogador'), body=d.querySelector('.commander-dialog-body');
    let draft=profile(p,seat).comandantes; const recent=recentCards();let pendingNames=[draft[0]?.name||"",draft[1]?.name||""]; let selectedMember=memberFor(p.membro)?.id||"";
    body.innerHTML=`<div data-slots></div><fieldset class="guild-member-field"><legend>Membro da guilda (opcional)</legend><div class="guild-member-picker">${guildMembers.map(m=>`<button type="button" class="guild-member-choice" data-member="${m.id}" aria-pressed="${m.id===selectedMember}">${faceHTML(m.id)}<span>${escape(m.name)}</span></button>`).join("")}</div><div class="actions"><button type="button" class="btn secondary" data-member-clear>Sem membro</button></div><p class="muted">O retrato identifica o jogador; a arte do comandante continua em destaque. Fora de uma rodada de Kingdoms, escolher um membro também preenche seu nome.</p></fieldset><label>Cor do assento <input type="color" value="${color(p,seat)}" data-color></label><div class="color-swatches">${palette.map(c=>`<button type="button" style="--swatch:${c}" data-color-value="${c}" aria-label="Cor ${c}"></button>`).join('')}</div><p class="muted" role="status" data-msg></p><button type="button" class="btn primary" data-save>Salvar jogador</button>`;
    const slots=body.querySelector('[data-slots]'), msg=body.querySelector('[data-msg]');
    function slotHTML(i){const c=draft[i];
      if(c)return `<section class="commander-slot picked" data-slot="${i}"><span class="slot-label">${i===0?'Comandante':'Segundo comandante'}</span><div class="picked-card">${c.art?`<img src="${escape(c.art)}" alt="">`:`<span class="picked-blank" aria-hidden="true">✦</span>`}<span><strong>${escape(c.name)}</strong>${c.colors?.length?`<small>${escape(c.colors.join(' · '))}</small>`:c.art?'':'<small>sem imagem</small>'}${c.artist?`<small>Arte: ${escape(c.artist)} · Scryfall</small>`:''}</span><button type="button" class="btn secondary" data-change>Trocar</button></div></section>`;
      return `<section class="commander-slot" data-slot="${i}"><label class="slot-label" for="card-q-${i}">${i===0?'Comandante':'Segundo comandante'}</label><div class="card-search"><input id="card-q-${i}" maxlength="180" data-card-name autocomplete="off" spellcheck="false" enterkeyhint="search" value="${escape(pendingNames[i])}" placeholder="Digite: Atraxa, Edgar, Frodo…" role="combobox" aria-expanded="false" aria-controls="card-res-${i}" aria-autocomplete="list"><ul class="card-results" id="card-res-${i}" role="listbox" hidden></ul></div>${recent.length?`<div class="recent-cards" aria-label="Comandantes recentes">${recent.slice(0,6).map((r,k)=>`<button type="button" class="recent-chip" data-recent-pick="${k}">${r.art?`<img src="${escape(r.art)}" alt="">`:''}<span>${escape(r.name)}</span></button>`).join('')}</div>`:''}</section>`;}
    let partner=!!draft[1];
    function drawSlots(){partner=partner||!!draft[1];slots.innerHTML=slotHTML(0)+`<label class="switch-row"><input type="checkbox" data-partner ${partner?'checked':''}><span class="switch" aria-hidden="true"></span><span>Segundo comandante <small>parceiro, background, amigos para sempre…</small></span></label>`+(partner?slotHTML(1):'');}
    drawSlots();
    // Busca ao vivo no Scryfall (estilo PreCommander): resultados com arte enquanto digita; tocar escolhe.
    let searchTimer=0,searchCtl=null;const found=new Map();
    const toCard=d=>{const im=d.image_uris||d.card_faces?.[0]?.image_uris||{};return {name:String(d.name||'').slice(0,180),art:safeArt(im.art_crop),id:String(d.id||''),colors:Array.isArray(d.color_identity)?d.color_identity.filter(x=>['W','U','B','R','G'].includes(x)):[],artist:String(d.artist||d.card_faces?.[0]?.artist||'').slice(0,180),url:typeof d.scryfall_uri==='string'&&d.scryfall_uri.startsWith('https://scryfall.com/card/')?d.scryfall_uri:'',type:String(d.type_line||'').slice(0,120)};};
    function showResults(slot,html){const list=slot.querySelector('.card-results'),input=slot.querySelector('[data-card-name]');if(!list)return;list.innerHTML=html;list.hidden=!html;input.setAttribute('aria-expanded',String(!!html));}
    async function search(slot,q){const i=Number(slot.dataset.slot);searchCtl?.abort();searchCtl=new AbortController();const ctl=searchCtl;
      const manual=`<li role="option"><button type="button" class="card-result manual" data-use-name><span class="picked-blank" aria-hidden="true">✎</span><span><strong>Usar “${escape(q)}”</strong><small>sem imagem</small></span></button></li>`;
      showResults(slot,`<li class="card-searching" aria-live="polite">Procurando…</li>`);
      try{const u=new URL('https://api.scryfall.com/cards/search');u.searchParams.set('q',`${q} ${i===0?'is:commander':'(is:commander or t:background)'}`);u.searchParams.set('unique','cards');u.searchParams.set('order','edhrec');
        const timer=setTimeout(()=>ctl.abort(),8000);let r;try{r=await fetch(u,{headers:{Accept:'application/json'},signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'});}finally{clearTimeout(timer);}
        if(ctl!==searchCtl||!d.open)return;
        if(r.status===404){showResults(slot,`<li class="card-searching">Nenhum comandante com esse nome.</li>`+manual);return;}
        if(!r.ok)throw Error(r.status===429?'Muitas buscas seguidas; espere um instante.':'Scryfall fora do ar agora.');
        const data=(await r.json()).data;const cards=(Array.isArray(data)?data:[]).slice(0,8).map(toCard).filter(c=>c.name);found.set(i,cards);
        showResults(slot,cards.map((c,k)=>`<li role="option"><button type="button" class="card-result" data-pick="${k}">${c.art?`<img src="${escape(c.art)}" alt="" loading="lazy">`:`<span class="picked-blank" aria-hidden="true">✦</span>`}<span><strong>${escape(c.name)}</strong><small>${escape(c.type)}</small></span></button></li>`).join('')+manual);
      }catch(e){if(e.name==='AbortError'&&ctl!==searchCtl)return;if(ctl!==searchCtl)return;showResults(slot,`<li class="card-searching">${escape(e.name==='AbortError'?'Scryfall demorou demais.':e.message||'Sem conexão com o Scryfall.')} Dá para usar só o nome.</li>`+manual);}
    }
    body.addEventListener('input',e=>{if(!e.target.matches('[data-card-name]'))return;const input=e.target,slot=input.closest('[data-slot]'),i=Number(slot.dataset.slot),q=input.value.trim();pendingNames[i]=input.value;
      clearTimeout(searchTimer);if(q.length<2){searchCtl?.abort();showResults(slot,'');return;}
      searchTimer=setTimeout(()=>search(slot,q),260);});
    body.addEventListener('change',e=>{if(e.target.matches('[data-partner]')){partner=e.target.checked;if(!partner)draft[1]=null,pendingNames[1]='';drawSlots();if(e.target.checked)body.querySelector('[data-slot="1"] input')?.focus();}});
    body.addEventListener('keydown',e=>{if(!e.target.matches('[data-card-name]'))return;const slot=e.target.closest('[data-slot]');
      if(e.key==='Enter'){e.preventDefault();slot.querySelector('.card-result')?.click();}
      if(e.key==='ArrowDown'){e.preventDefault();slot.querySelector('.card-result')?.focus();}
      if(e.key==='Escape'&&!slot.querySelector('.card-results').hidden){e.preventDefault();e.stopPropagation();showResults(slot,'');}});
    body.addEventListener('keydown',e=>{if(!e.target.matches('.card-result'))return;const items=[...e.target.closest('.card-results').querySelectorAll('.card-result')],k=items.indexOf(e.target);
      if(e.key==='ArrowDown'){e.preventDefault();items[k+1]?.focus();}if(e.key==='ArrowUp'){e.preventDefault();(items[k-1]||e.target.closest('[data-slot]').querySelector('input')).focus();}});
    const choose=(i,c,note)=>{draft[i]=c;pendingNames[i]=c.name;drawSlots();msg.textContent=note;body.querySelector(`[data-slot="${i}"] [data-change]`)?.focus();};
    body.onclick=async e=>{const btn=e.target.closest('button');if(!btn)return;
      if(btn.hasAttribute('data-member')||btn.hasAttribute('data-member-clear')){selectedMember=memberFor(btn.dataset.member)?.id||"";for(const b of body.querySelectorAll('[data-member]'))b.setAttribute('aria-pressed',String(b.dataset.member===selectedMember));return;}
      if(btn.dataset.colorValue){body.querySelector('[data-color]').value=btn.dataset.colorValue;return;}
      if(btn.hasAttribute('data-save')){if(!body.querySelector('[data-partner]').checked)draft[1]=null;for(let i=0;i<2;i++){const typed=(pendingNames[i]||'').trim();if(!draft[i]&&typed&&(i===0||body.querySelector('[data-partner]').checked))draft[i]={name:typed.slice(0,180),art:'',colors:[]};}for(let i=0;i<2;i++){const old=p.comandantes?.[i]?.name;if(old&&old!==draft[i]?.name&&players.some(target=>(target.dano?.[seat+i*SECOND]||0)>0)){msg.textContent='Esse comandante já causou dano registrado. Reinicie a partida antes de trocar a carta para preservar os totais.';return;}}if(selectedMember&&visible().some((other,i)=>i!==seat&&other.membro===selectedMember)){msg.textContent='Este membro já está em outro assento.';return;}const memberChanged=p.membro!==selectedMember;const kingdomActive=storage.get('kingdoms-progress-v2',null)?.active===true;if(memberChanged&&selectedMember&&!kingdomActive){p.nome=memberFor(selectedMember).name;}p.membro=selectedMember;p.cor=body.querySelector('[data-color]').value;p.comandantes=draft;rememberCards(draft);d.close();draw();save();announceRoster();grid.querySelector(`[data-seat="${seat}"] [data-profile]`)?.focus({preventScroll:true});return;}
      const slot=btn.closest('[data-slot]');if(!slot)return;const i=Number(slot.dataset.slot), name=(slot.querySelector('[data-card-name]')?.value||'').trim();
      if(btn.hasAttribute('data-change')){draft[i]=null;drawSlots();const input=body.querySelector(`[data-slot="${i}"] input`);input?.focus();input?.select();return;}
      if(btn.dataset.pick!==undefined){const c=found.get(i)?.[Number(btn.dataset.pick)];if(c)choose(i,c,'Pronto. Salve o jogador.');return;}
      if(btn.hasAttribute('data-use-name')){if(name)choose(i,{name,art:'',colors:[]},'Nome sem imagem. Salve o jogador.');return;}
      if(btn.dataset.recentPick!==undefined){const c=recent[Number(btn.dataset.recentPick)];if(c)choose(i,JSON.parse(JSON.stringify(c)),'Comandante recente escolhido. Salve o jogador.');return;}
    };d.showModal();
  }
  function combat(seat){
    const p=players[seat],d=modal('Registrar dano de combate'),body=d.querySelector('.commander-dialog-body');
    body.innerHTML=`<p class="muted">Alvo: ${escape(displayName(null,seat))}</p><form class="combat-form"><label>Origem<select name="source"><option value="">Dano comum (não comandante)</option>${visible().map((_,i)=>[i,i+SECOND].map(j=>`<option value="${j}">${escape(labelFor(j))}</option>`).join('')).join('')}</select></label><label>Dano de combate<input name="amount" type="number" required min="0" max="99999" step="1" value="1"></label><div class="combat-presets" aria-label="Atalhos de dano">${[1,3,5,10,21].map(n=>`<button type="button" class="btn secondary" data-amount="${n}">${n}</button>`).join("")}</div><label>Como o dano afeta o jogador<select name="kind"><option value="normal">Normal / Toxic: reduz vida</option><option value="infect">Infect: dá veneno em vez de reduzir vida</option><option value="tracked">Só contabilizar dano de comandante (vida/veneno já ajustados)</option></select></label><label>Veneno adicional (Toxic)<input name="toxic" type="number" required min="0" max="99999" step="1" value="0"></label><p class="combat-preview" role="status" data-combat-preview></p><p class="muted">Informe o dano que realmente atingiu o jogador e os marcadores efetivos. Dano de comandante é acumulado por carta, inclusive com Infect. Não some o dano à vida duas vezes.</p><button type="submit" class="btn primary">Aplicar dano</button></form>`;
    const form=body.querySelector('form'),preview=body.querySelector('[data-combat-preview]');
    function previewDamage(){const f=new FormData(form),n=Math.max(0,Number(f.get('amount'))||0),t=Math.max(0,Number(f.get('toxic'))||0),k=f.get('kind'),src=f.get('source');preview.textContent=`Vida ${k==='normal'?'−'+n:'sem alteração'} · Veneno +${k==='tracked'?0:t+(k==='infect'?n:0)}${src!==''?' · Comandante +'+n:''}`;}
    form.addEventListener('input',previewDamage);form.addEventListener('change',previewDamage);form.addEventListener('click',e=>{const btn=e.target.closest('[data-amount]');if(btn){form.elements.amount.value=btn.dataset.amount;previewDamage();}});previewDamage();
    form.onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),amount=Number(f.get('amount')),extra=Number(f.get('toxic')),source=f.get('source'),infect=f.get('kind')==='infect',tracked=f.get('kind')==='tracked';if(tracked&&(source===''||extra||!amount)){const input=e.target.elements.namedItem('source');input.setCustomValidity('Selecione um comandante, informe dano positivo e deixe Toxic em zero para apenas contabilizar.');input.reportValidity();input.onchange=()=>input.setCustomValidity('');e.target.elements.namedItem('kind').onchange=()=>input.setCustomValidity('');e.target.elements.namedItem('toxic').oninput=()=>input.setCustomValidity('');e.target.elements.namedItem('amount').oninput=()=>input.setCustomValidity('');return;}if(!Number.isInteger(amount)||amount<0||amount>99999||!Number.isInteger(extra)||extra<0||extra>99999||(!amount&&!extra))return;
      remember(`${displayName(null,seat)}: ${amount} dano${infect?' (Infect)':tracked?' (só registro)':''}${extra?' + '+extra+' veneno':''}`);
      if(source!==''&&amount)p.dano[source]=(p.dano[source]||0)+amount;
      if(!tracked){if(!infect)p.vida-=amount;p.veneno+=extra+(infect?amount:0);}d.close();draw();save();grid.querySelector(`[data-seat="${seat}"] [data-combat]`)?.focus({preventScroll:true});unlock('life');};d.showModal();
  }

  const history = commanderHistory(saved?.history);
  const undo = document.querySelector("#undo-life");
  const undoVictory = document.querySelector("#undo-kingdom-victory");
  const historyList = document.querySelector("#life-history-list");
  const orientation = document.querySelector("#life-orientation");
  const resetOrientation = document.querySelector("#life-orientation-reset");
  let angles = storage.get("commander-orientation", {});
  if (!angles || typeof angles !== "object") angles = {};
  function refreshHistory(){
    const items=history.list();undo.disabled=!items.length;
    if(undoVictory)undoVictory.disabled=!items.length;
    historyList.replaceChildren();
    for(const entry of items.slice(-10).reverse()){
      const li=document.createElement('li');li.textContent=entry.label;historyList.append(li);
    }
    if(!items.length){const li=document.createElement('li');li.textContent='Nenhum ajuste disponível para desfazer.';historyList.append(li);}
  }
  function remember(label){
    const checkpoint={};document.dispatchEvent(new CustomEvent('commander-checkpoint',{detail:checkpoint}));
    history.push({players,count:Number(select.value),label,kingdoms:checkpoint.kingdoms??null});
  }
  function clearHistory(){history.clear();refreshHistory();}
  function persistAngles(){storage.set('commander-orientation',angles);}
  function setOrientation(){grid.classList.toggle('life-around',orientation.checked);storage.set('commander-around',orientation.checked);}
  orientation.checked=storage.get('commander-around',true)!==false;
  orientation.addEventListener('change',setOrientation);setOrientation();
  resetOrientation.onclick=()=>{angles={};persistAngles();for(const card of grid.querySelectorAll('.life-player'))delete card.dataset.angle;};
  const visible = () => players.slice(0, Number(select.value));
  const displayName = (_, seat) =>
    players[seat].nome.trim() || newPlayer(seat).nome;
  const eliminationReason = (player) =>
    player.vida <= 0
      ? "Vida zerada"
      : player.veneno >= 10
        ? "10 ou mais marcadores de veneno"
        : Object.values(player.dano).some((amount) => amount >= 21)
          ? "21 ou mais de dano do mesmo comandante"
          : "";
  const currentState = () => ({
    count: Number(select.value),
    players: visible().map((player, seat) => ({
      seat,
      nome: displayName(null, seat),
      vida: player.vida,
      veneno: player.veneno,
      dano: { ...player.dano },
      membro: memberFor(player.membro)?.id||"",
      cor: color(player,seat),
      comandantes: profile(player,seat).comandantes,
      eliminado: Boolean(eliminationReason(player)),
      motivo: eliminationReason(player),
    })),
  });
  const emitState = () =>
    document.dispatchEvent(
      new CustomEvent("commander-statechange", { detail: currentState() }),
    );
  const save = () => {
    if (!storage.set("commander", { v: 2, count: Number(select.value), players, history: history.list() })) {
      announcement.textContent = "O navegador não conseguiu salvar a partida.";
    }
    refreshHistory();
    emitState();
  };
  const counters = (key, value, seat, name) => `
    <div class="counter-line">
      <span class="counter-label">${key.startsWith("dano-")?artThumb(cardAt(Number(key.slice(5)))):""}<span>${escape(name)}</span></span>
      <div>
        <button type="button" class="btn secondary" data-counter="${key}" data-delta="-1" aria-label="Reduzir ${escape(name)} do jogador ${seat + 1}">−</button>
        <strong data-value="${key}" aria-live="polite">${value}</strong>${key.startsWith("dano-")?'<small class="counter-limit">/21</small>':key==="veneno"?'<small class="counter-limit">/10</small>':""}
        <button type="button" class="btn secondary" data-counter="${key}" data-delta="1" aria-label="Aumentar ${escape(name)} do jogador ${seat + 1}">+</button>
      </div>
    </div>`;
  function updateStatus(seat) {
    const player = players[seat];
    const element = grid.querySelector(`[data-seat="${seat}"]`);
    if (!element) return;
    const reason = eliminationReason(player);
    element.dataset.eliminated = String(Boolean(reason));
    element.querySelector(".life-status").textContent = reason;
    const maxDamage=Math.max(0,...Object.values(player.dano));const summary=element.querySelector('[data-damage-summary]');if(summary){summary.textContent=maxDamage?`Dano de comandante · maior ${maxDamage}/21`:'Dano de comandante';summary.classList.toggle('damage-alert',maxDamage>=15);}
  }
  function draw() {
    const opened = new Set(
      [...grid.querySelectorAll("details[open]")].map(
        (detail) => detail.dataset.track,
      ),
    );
    grid.dataset.count=select.value;
    grid.innerHTML = visible()
      .map(
        (p, seat) => `
      <div class="life-player" style="--seat-color:${color(p,seat)}" data-seat="${seat}" ${p.dividido||p.comandantes?.[1]?'data-split="true"':""} ${[0,180].includes(angles[seat])?`data-angle="${angles[seat]}"`:""}>
        ${seatArt(p)}
        <div class="seat-content">
        <button type="button" class="btn secondary life-rotate" data-rotate aria-label="Girar assento ${seat + 1} em 180 graus" title="Girar assento">↻ <span>Girar</span></button>
        <div class="seat-name-row">${memberBadge(p)}<input maxlength="30" data-player="${seat}" aria-label="Nome do jogador ${seat + 1}" value="${escape(p.nome)}"></div>
        <div class="commander-portraits">${[0,1].map(i=>{const c=p.comandantes?.[i];return c?`<div class="commander-portrait"><span>${escape(c.name)}</span></div>`:''}).join('')}</div>
        <div class="life-total" data-value="vida" aria-live="polite">${p.vida}</div>
        <div class="life-controls">
          ${[-5, -1, 1, 5].map((delta) => `<button class="btn secondary" data-counter="vida" data-delta="${delta}" aria-label="${delta < 0 ? "Remover" : "Adicionar"} ${Math.abs(delta)} de vida do jogador ${seat + 1}">${delta > 0 ? "+" : ""}${delta}</button>`).join("")}
        </div>
        ${counters("veneno", p.veneno, seat, "Veneno")}
        <div class="seat-actions"><button type="button" class="btn secondary" data-combat>Dano de combate</button><button type="button" class="btn secondary" data-profile>⚙ Personalizar</button></div>
        <details data-track="primary-${seat}" ${opened.has("primary-" + seat) ? "open" : ""}>
          <summary data-damage-summary>Dano de comandante</summary>
          <p class="muted">Os botões +/− também alteram a vida. Para Infect ou dano já registrado na vida, use Dano de combate. Desfaça ajustes incorretos pelo histórico.</p>
          ${visible()
            .map((_, source) =>
              counters(
                "dano-" + source,
                p.dano[source] || 0,
                seat,
                labelFor(source),
              ),
            )
            .join("")}
          ${(() => {
            // Só aparece o segundo comandante de quem tem um (ou já causou dano com ele).
            const rows = visible()
              .map((other, source) => (other.comandantes?.[1] || other.dividido || (p.dano[source + SECOND] || 0) > 0)
                ? counters("dano-" + (source + SECOND), p.dano[source + SECOND] || 0, seat, labelFor(source + SECOND))
                : "")
              .join("");
            return rows ? `<div class="second-commander-rows"><p class="eyebrow">Segundos comandantes</p>${rows}</div>` : "";
          })()}
        </details>
        <p class="life-status" role="status"></p>
        ${(p.comandantes||[]).filter(c=>safeArt(c?.art)).length?`<div class="seat-credit">${(p.comandantes||[]).filter(c=>safeArt(c?.art)).map(c=>escape(c.artist||"Artista não informado")).join(" · ")} · © Wizards of the Coast / Scryfall</div>`:""}
        </div>
      </div>
    `,
      )
      .join("");
    visible().forEach((_, seat) => updateStatus(seat));
    emitState();
  }
  const announceRoster = () =>
    document.dispatchEvent(new Event("commander-roster"));
  select.addEventListener("change", () => {
    clearHistory();
    draw();
    save();
    announceRoster();
  });
  grid.addEventListener("change", ({ target }) => {
    if (!target.matches("[data-player]")) return;
    clearHistory();
    players[Number(target.dataset.player)].nome = target.value;
    save();
    announceRoster();
    for (const line of grid.querySelectorAll(
      ".counter-line:has([data-counter^='dano-'])",
    )) {
      const buttons = line.querySelectorAll("button");
      const source = Number(buttons[0].dataset.counter.slice(5));
      const seat = Number(line.closest("[data-seat]").dataset.seat);
      const name = labelFor(source);
      const label=line.querySelector(".counter-label > span");if(label)label.textContent = name;
      for (const button of buttons) {
        const verb = Number(button.dataset.delta) < 0 ? "Reduzir" : "Aumentar";
        button.setAttribute(
          "aria-label",
          `${verb} dano de ${name} no jogador ${seat + 1}`,
        );
      }
    }
  });
  grid.addEventListener("click", ({ target }) => {
    const special=target.closest('[data-profile],[data-combat]');if(special){const i=Number(special.closest('[data-seat]').dataset.seat);if(special.hasAttribute('data-profile'))editProfile(i);else combat(i);return;}
    const rotate=target.closest('[data-rotate]');
    if(rotate){const card=rotate.closest('[data-seat]');const rotated=getComputedStyle(card).getPropertyValue('--seat-angle').trim()==='180deg';angles[Number(card.dataset.seat)]=rotated?0:180;card.dataset.angle=String(angles[Number(card.dataset.seat)]);persistAngles();return;}
    const button = target.closest("[data-counter]");
    if (!button) return;
    const wrapper = button.closest("[data-seat]");
    const seat = Number(wrapper.dataset.seat);
    const player = players[seat];
    const key = button.dataset.counter;
    const delta = Number(button.dataset.delta);
    const field = wrapper.querySelector(`[data-value="${key}"]`);
    const previousValue=key.startsWith('dano-')?(player.dano[key.slice(5)]||0):player[key];
    if(key!=='vida' && previousValue+delta<0)return;
    const label=key==='vida'?'vida':key==='veneno'?'veneno':'dano de '+labelFor(Number(key.slice(5)));
    remember(`${displayName(null,seat)}: ${delta>0?'+':''}${delta} ${label}`);
    if (key.startsWith("dano-")) {
      const source = key.slice(5);
      const previous = player.dano[source] || 0;
      player.dano[source] = Math.max(0, previous + delta);
      player.vida -= player.dano[source] - previous;
      field.textContent = player.dano[source];
      wrapper.querySelector('[data-value="vida"]').textContent = player.vida;
    } else {
      player[key] =
        key === "vida"
          ? player.vida + delta
          : Math.max(0, player.veneno + delta);
      field.textContent = player[key];
    }
    updateStatus(seat);
    save();
    unlock("life");
  });
  document.querySelector("#reset-life").onclick = () => {
    if (
      !window.confirm(
        "Reiniciar a vida, o dano de comandante e o veneno de toda a mesa?",
      )
    )
      return;
    clearHistory();
    document.dispatchEvent(new Event("commander-reset"));
    players.forEach((player, seat) =>
      Object.assign(player, newPlayer(seat), { nome: player.nome, ...profile(player,seat) }),
    );
    draw();
    announcement.textContent = "Partida reiniciada com 40 pontos de vida.";
    save();
  };
  function setRoster(names) {
    if (!Array.isArray(names)||names.length<2||names.length>6) return;
    document.dispatchEvent(new Event("commander-reset"));
    clearHistory();
    const previous=profiles();
    for(let i=0;i<SEATS;i++){const nome=names[i]||newPlayer(i).nome;players[i]={...newPlayer(i),nome,...profile(previous.find(p=>p.nome===nome),i)};}
    select.value=String(names.length);draw();save();announceRoster();document.dispatchEvent(new Event("scb-new-match"));
  }
  function setupKingdoms(names, kingSeat) {
    clearHistory();
    const previous=profiles();
    for (const [seat, name] of names.entries()) {
      players[seat] = {
        ...newPlayer(seat),
        nome: name,
        ...profile(previous.find(p=>p.nome===name),seat),
        vida: seat === kingSeat ? 50 : 40,
      };
    }
    select.value = String(names.length);
    draw();
    announceRoster();
    announcement.textContent = "Rodada de Kingdoms preparada.";
    save();document.dispatchEvent(new Event("scb-new-match"));
  }
  function applyKingdomUsurp(oldKingSeat, newKingSeat) {
    clearHistory();
    if (!players[oldKingSeat] || !players[newKingSeat]) return;
    players[newKingSeat].vida = 50;
    players[newKingSeat].veneno = 0;
    players[newKingSeat].dano = {};
    players[oldKingSeat].vida = 5;
    players[oldKingSeat].veneno = 0;
    players[oldKingSeat].dano = {};
    draw();
    announcement.textContent = "O Usurpador assumiu o trono.";
    save();
  }
  function undoAction(){
    const previous=history.pop();if(!previous)return;
    select.value=String(previous.count);
    for(let i=0;i<SEATS;i++)players[i]={...previous.players[i],...profile(players[i],i)};
    document.dispatchEvent(new CustomEvent('commander-restore',{detail:previous.kingdoms}));
    draw();save();announceRoster();
    announcement.textContent='Ajuste desfeito: '+previous.label+'.';
  }
  undo.onclick=undoAction;if(undoVictory)undoVictory.onclick=()=>{if(confirm('Desfazer o último ajuste? Papéis já revelados não podem voltar a ser segredo.'))undoAction();};
  document.addEventListener('commander-clear-history',()=>{clearHistory();save();});
  // Dividir o dano de um jogador em dois comandantes sem precisar cadastrar as cartas (parceiros na hora).
  document.addEventListener('commander-split',e=>{const seat=Number(e.detail?.seat),p=players[seat];if(!p)return;const on=Boolean(e.detail?.on);
    if(!on&&(p.comandantes?.[1]||players.some(t=>(t.dano?.[seat+SECOND]||0)>0)))return;p.dividido=on;draw();save();});
  // Trocar de lugar: o card inteiro (nome, vida, veneno, danos, cor, comandantes) vai para outro lugar e quem estava lá vem para cá.
  // O dano que cada um causou também acompanha a pessoa (as chaves de dano são renumeradas em todos os jogadores).
  document.addEventListener('commander-swap',e=>{const a=Number(e.detail?.a),b=Number(e.detail?.b);if(!players[a]||!players[b]||a===b)return;
    [players[a],players[b]]=[players[b],players[a]];
    for(const t of players){const d=t.dano||(t.dano={});for(const [x,y] of [[a,b],[a+SECOND,b+SECOND]]){const vx=d[x],vy=d[y];if(vy===undefined)delete d[x];else d[x]=vy;if(vx===undefined)delete d[y];else d[y]=vx;}}
    // Sincronize os dados das outras ferramentas antes de avaliar a rodada.
    document.dispatchEvent(new CustomEvent("commander-swapped", { detail: { a, b } }));
    clearHistory();draw();save();announceRoster();announcement.textContent=`${displayName(null,b)} e ${displayName(null,a)} trocaram de lugar.`;});
  refreshHistory();draw();
  return {
    count: () => Number(select.value),
    names: () => players.map(displayName),
    state: currentState,
    setupKingdoms,
    setRoster,
    applyKingdomUsurp,
  };
}
