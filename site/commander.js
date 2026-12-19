"use strict";

// Store the complete prior counter state, including the local Kingdoms checkpoint.
function commanderHistory(initial = []) {
  const entries = Array.isArray(initial) ? initial.filter(x=>x && Array.isArray(x.players) && x.players.length===8 && Number.isInteger(x.count) && x.count>=2 && x.count<=8 && x.players.every(p=>p && typeof p.nome==='string' && Number.isFinite(p.vida) && Number.isFinite(p.veneno) && p.dano && typeof p.dano==='object') && typeof x.label==='string').slice(-30) : [];
  return {push(x){entries.push(JSON.parse(JSON.stringify(x)));if(entries.length>30)entries.shift();},pop(){return entries.pop();},clear(){entries.length=0;},list(){return entries.slice();}};
}
// A prévia e a mesa usam as mesmas coordenadas, relativas à ilustração, mesmo após girar.
function commanderCrop(crop) {
  const bound = (v, min, max, fallback) => Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  return { x: bound(crop?.x, -45, 45, 0), y: bound(crop?.y, -45, 45, 0), zoom: bound(crop?.zoom, 50, 250, 100) };
}

function applyCommanderCrop(frame, crop) {
  frame.style.setProperty("--art-x", crop.x + "%");
  frame.style.setProperty("--art-y", crop.y + "%");
  frame.style.setProperty("--art-scale", crop.zoom / 100);
  frame.classList.toggle("art-shifted", !!(crop.x || crop.y || crop.zoom < 100));
}

function commanderFrame(src, crop, index, count) {
  const frame = document.createElement("div"), img = new Image();
  frame.className = "art-frame " + (count > 1 ? "art-half-" + index : "art-solo");
  img.className = "fs-art" + (count > 1 ? " fs-partner-" + index : "");
  img.alt = "";
  img.draggable = false;
  img.referrerPolicy = "no-referrer";
  img.onload = () => frame.style.setProperty("--art-ratio", img.naturalWidth / img.naturalHeight);
  img.src = src;
  frame.style.setProperty("--art-backdrop", "url(" + JSON.stringify(src) + ")");
  frame.append(img);
  applyCommanderCrop(frame, crop);
  return frame;
}

function initCommander({ storage, escape, unlock }) {
  const select = document.querySelector("#player-count");
  const grid = document.querySelector("#life-grid");
  const announcement = document.querySelector("#life-status");
  const newPlayer = (seat) => ({
    nome: "Jogador " + (seat + 1),
    vida: 40,
    protegido: false,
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
  const palette = ["#a77a36","#326aab","#347b54","#b34e48","#7956a4","#268487","#777b80","#b06432","#bf527e","#30363e"];
  const color = (p,seat) => /^#[0-9a-f]{6}$/i.test(p.cor||"") ? p.cor : palette[seat];
  const safeArt = url => {try {const u=new URL(url); return u.protocol==='https:' && (u.hostname==='cards.scryfall.io'||u.hostname==='c1.scryfall.com') && /(?:^|\/)art_crop\//.test(u.pathname) ? u.href : '';}catch{return '';}};
  const cardAt = (source) => players[source%SECOND]?.comandantes?.[source>=SECOND?1:0];
  const labelFor = source => {const card=cardAt(source),split=players[source%SECOND]?.dividido||cardAt(source%SECOND+SECOND);return displayName(null,source%SECOND)+' · '+(card?.name|| (source>=SECOND?'2º comandante':split?'1º comandante':'Comandante'));};
  // A full card scan is never a fallback for artwork, including old saved profiles.
  function seatArt(p){const cards=(p.comandantes||[]).filter(Boolean);const portrait=memberArt(p.membro);if(!cards.length&&portrait)return `<div class="seat-art seat-art-member" aria-hidden="true"><img src="${escape(portrait)}" alt="" decoding="async"></div>`;return `<div class="seat-art ${cards.length>1?'seat-art-pair':''}" aria-hidden="true">${cards.map(c=>safeArt(c.art)?`<img src="${escape(safeArt(c.art))}" data-crop="${escape(JSON.stringify(commanderCrop(c.crop)))}" alt="" referrerpolicy="no-referrer" decoding="async">`:'<span class="seat-art-empty"></span>').join('')}</div>`;}
  const profile = (p,seat) => ({membro:memberFor(p?.membro)?.id||"",cor:color(p||{},seat),comandantes:JSON.parse(JSON.stringify(p?.comandantes||[null,null]))});
  const profiles = () => players.map((p,i)=>({...profile(p,i),nome:p.nome}));
  const recentKey='scb-recent-commanders-v1';
  function recentCards(){const r=storage.get(recentKey,[]);return Array.isArray(r)?r.filter(c=>c&&typeof c.name==='string'&&c.name.length<=180).slice(0,12):[];}
  function rememberCards(cards){const entries=[...cards.filter(Boolean),...recentCards()];const seen=new Set();storage.set(recentKey,entries.filter(c=>{const k=c.name.toLowerCase();if(seen.has(k))return false;seen.add(k);return true;}).slice(0,12));}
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
    function adjustArt(i) {
      cancelSearch();
      const card = draft[i], editor = modal("Ajustar arte");
      editor.classList.add("crop-dialog");
      const panel = editor.querySelector(".commander-dialog-body");
      panel.innerHTML = `<strong class="crop-title">${escape(card.name)}</strong>
        <p class="muted" id="crop-help">Arraste a arte para tirar o rosto de trás do número. Use dois dedos ou a barra para mudar o zoom.</p>
        <div class="crop-stage" tabindex="0" role="group" aria-label="Posição da arte. Use as setas para mover." aria-describedby="crop-help">
          <div class="crop-preview" aria-hidden="true" inert><div class="fs-inner"></div></div>
        </div>
        <label class="crop-control">Zoom <input data-crop-key="zoom" type="range" min="50" max="250"><output></output></label>
        <details class="crop-position"><summary>Ajuste fino da posição</summary>
          <label class="crop-control">Horizontal <input data-crop-key="x" type="range" min="-45" max="45"><output></output></label>
          <label class="crop-control">Vertical <input data-crop-key="y" type="range" min="-45" max="45"><output></output></label>
        </details>
        <div class="crop-actions">
          <button type="button" class="btn secondary" data-crop-reset>Restaurar</button>
          <button type="button" class="btn primary" data-crop-apply>Aplicar</button>
        </div>`;
      const stage = panel.querySelector(".crop-stage"), preview = stage.querySelector(".crop-preview");
      const inner = stage.querySelector(".fs-inner");
      const visibleArt = draft.filter(c => safeArt(c?.art));
      const frames = visibleArt.map((c, k) => commanderFrame(safeArt(c.art), commanderCrop(c.crop), k, visibleArt.length));
      const selected = frames[visibleArt.indexOf(card)];
      inner.append(...frames);
      if (frames.length > 1) selected.classList.add("crop-active");
      const live = () => document.querySelector(`.fs-seat[data-i="${seat}"] .fs-inner`);
      // Reproduza o tamanho e a posição reais dos controles na orientação do jogador.
      for (const item of live()?.querySelectorAll(":scope > .fs-name, :scope > .fs-life, :scope > .fs-side, :scope > .fs-zone") || []) {
        inner.append(item.cloneNode(true));
      }
      if (!inner.querySelector(".fs-life")) {
        inner.insertAdjacentHTML("beforeend", `<span></span><span class="fs-life">${Number(p.vida)}</span><span></span>`);
      }
      function resize() {
        const source = live();
        const w = source?.offsetWidth || 400, h = source?.offsetHeight || 220;
        const scale = Math.min((panel.clientWidth - 2 * parseFloat(getComputedStyle(panel).paddingLeft)) / w, innerHeight * .43 / h, 2);
        preview.classList.toggle("fs-small", Math.min(w,h) < 230);
        stage.style.width = w * scale + "px";
        stage.style.height = h * scale + "px";
        preview.style.width = w + "px";
        preview.style.height = h + "px";
        preview.style.transform = `scale(${scale})`;
      }
      let crop = commanderCrop(card.crop);
      function update(values) {
        crop = commanderCrop(values);
        applyCommanderCrop(selected, crop);
        for (const input of panel.querySelectorAll("[data-crop-key]")) {
          const value = Math.round(crop[input.dataset.cropKey]);
          input.value = value;
          input.nextElementSibling.textContent = value + "%";
        }
      }
      panel.oninput = e => {
        const key = e.target.dataset.cropKey;
        if (key) update({ ...crop, [key]: e.target.valueAsNumber });
      };
      stage.onkeydown = e => {
        const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!direction) return;
        e.preventDefault();
        update({ ...crop, x: crop.x + direction[0], y: crop.y + direction[1] });
      };
      const pointers = new Map();
      function gesture() {
        const [a, b = a] = pointers.values();
        return { x: (a.clientX+b.clientX)/2, y: (a.clientY+b.clientY)/2,
          distance: Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY) };
      }
      stage.onpointerdown = e => {
        if (e.button !== 0 || pointers.size >= 2) return;
        stage.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, e);
      };
      stage.onpointermove = e => {
        if (!pointers.has(e.pointerId)) return;
        const before = gesture();
        pointers.set(e.pointerId, e);
        const after = gesture(), rect = selected.firstElementChild.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const zoom = before.distance ? Math.min(250, Math.max(50, crop.zoom * after.distance / before.distance)) : crop.zoom;
        const ratio = zoom / crop.zoom;
        const move = (delta, anchor, size) => (delta - anchor * (ratio-1)) * 100 / (size * ratio);
        update({
          zoom,
          x: crop.x / ratio + move(after.x-before.x, before.x-rect.left-rect.width*.5, rect.width),
          y: crop.y / ratio + move(after.y-before.y, before.y-rect.top-rect.height*.3, rect.height),
        });
      };
      stage.onlostpointercapture = e => pointers.delete(e.pointerId);
      panel.querySelector("[data-crop-reset]").onclick = () => update(null);
      panel.querySelector("[data-crop-apply]").onclick = () => {
        draft[i] = { ...card, crop };
        editor.close();
        msg.textContent = "Enquadramento ajustado. Salve o jogador para aplicar na mesa.";
        body.querySelector("[data-save]").focus();
      };
      editor.addEventListener("close", () => window.removeEventListener("resize", resize), {once: true});
      window.addEventListener("resize", resize);
      editor.showModal();
      resize();
      update(crop);
    }
    function slotHTML(i) {
      const c = draft[i], label = i ? "Segundo comandante" : "Comandante";
      if (c) {
        const art = safeArt(c.art);
        return `<section class="commander-slot picked" data-slot="${i}">
          <span class="slot-label">${label}</span>
          <div class="picked-card">
            ${art ? `<img src="${escape(art)}" alt="" referrerpolicy="no-referrer">` : '<span class="picked-blank" aria-hidden="true">✦</span>'}
            <span><strong>${escape(c.name)}</strong>
              ${c.artist ? `<small>${escape(c.artist)} · Scryfall</small>` : ""}
              ${c.set ? `<small>${escape(c.set)}${c.hires ? " · Alta resolução" : ""}</small>` : ""}
              ${!art ? "<small>Sem imagem</small>" : ""}
            </span>
          </div>
          <div class="art-actions">
            ${art ? '<button type="button" data-crop-open>Ajustar arte</button>' : ""}
            <button type="button" data-arts>Escolher arte</button>
            ${safeScan(c.scan) ? '<button type="button" data-scan>Ver carta</button>' : ""}
            <button type="button" data-change>Trocar</button>
          </div>
          <div class="art-options" hidden></div>
        </section>`;
      }
      return `<section class="commander-slot" data-slot="${i}">
        <div class="catalog-label"><label class="slot-label" for="card-q-${i}">${label}</label>
          <button type="button" data-browse>Ver todos</button></div>
        <div class="card-search">
          <input id="card-q-${i}" maxlength="180" data-card-name autocomplete="off" spellcheck="false" enterkeyhint="search"
            value="${escape(pendingNames[i])}" placeholder="Nome em português ou inglês" role="combobox" aria-expanded="false" aria-controls="card-res-${i}" aria-autocomplete="list">
          <div class="catalog-pager" hidden></div>
          <ul class="card-results" id="card-res-${i}" role="listbox" hidden></ul>
        </div>
        <small class="catalog-credit">Catálogo do Scryfall${i ? " · Inclui antecedentes" : ""}</small>
        ${recent.length ? `<div class="recent-cards" aria-label="Comandantes recentes">${recent.slice(0, 6).map((r, k) =>
          `<button type="button" class="recent-chip" data-recent-pick="${k}">${safeArt(r.art) ? `<img src="${escape(r.art)}" alt="">` : ""}<span>${escape(r.name)}</span></button>`).join("")}</div>` : ""}
      </section>`;
    }
    let partner=!!draft[1];
    function drawSlots(){partner=partner||!!draft[1];slots.innerHTML=slotHTML(0)+`<label class="switch-row"><input type="checkbox" data-partner ${partner?'checked':''}><span class="switch" aria-hidden="true"></span><span>Segundo comandante <small>parceiro, background, amigos para sempre…</small></span></label>`+(partner?slotHTML(1):'');}
    drawSlots();
    // A busca por nome e as ilustrações compartilham o limite de requisições do Scryfall.
    const found = new Map(), pages = new Map(), editions = new Map();
    let searchTimer, active, lastRequest = 0;
    function cancelSearch() {
      clearTimeout(searchTimer);
      active?.abort();
      active = null;
    }
    d.addEventListener("close", cancelSearch, { once: true });
    function safeScan(value) {
      return typeof value === "string" && /^https:\/\/cards\.scryfall\.io\/png\//.test(value) ? value : "";
    }
    function toCard(c) {
      const face = c.card_faces?.[0], im = c.image_uris || face?.image_uris || {};
      return {
        name: String(c.name || "").slice(0, 180),
        printed: String(c.printed_name || face?.printed_name || "").slice(0, 180),
        oracle: c.oracle_id, id: c.id, illustration: c.illustration_id || face?.illustration_id,
        art: safeArt(im.art_crop), scan: safeScan(im.png),
        hires: c.highres_image === true || c.image_status === "highres_scan",
        artist: String(c.artist || face?.artist || "").slice(0, 180),
        colors: (c.color_identity || []).filter(x => "WUBRG".includes(x)),
        type: String(c.type_line || "").slice(0, 150),
        set: String(c.set_name || "").slice(0, 120),
        url: c.scryfall_uri?.startsWith("https://scryfall.com/card/") ? c.scryfall_uri : "",
      };
    }
    async function request(query, ctl, page = 1, prints = false) {
      const delay = lastRequest + 200 - Date.now();
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      ctl.signal.throwIfAborted();
      const url = new URL("https://api.scryfall.com/cards/search");
      url.search = new URLSearchParams({ q: query, unique: prints ? "prints" : "cards", order: prints ? "released" : "name", page });
      lastRequest = Date.now();
      const timeout = setTimeout(() => ctl.abort(), 12000);
      try {
        const response = await fetch(url, {
          headers: { Accept: "application/json" }, credentials: "omit", referrerPolicy: "no-referrer", signal: ctl.signal,
        });
        if (response.status === 404) return { data: [] };
        if (response.status === 429) throw Error("Aguarde um instante antes da próxima busca.");
        if (!response.ok) throw Error("Scryfall indisponível agora.");
        return await response.json();
      } finally {
        clearTimeout(timeout);
      }
    }
    function failure(error) {
      if (error.name === "AbortError") return "O Scryfall demorou a responder.";
      return error instanceof TypeError ? "Sem conexão com o Scryfall." : error.message;
    }
    const words = q => q.replace(/["\\]/g, " ").trim().split(/\s+/).filter(Boolean).map(w => `"${w}"`).join(" ");
    function showResults(slot, html) {
      const list = slot.querySelector(".card-results");
      list.innerHTML = html;
      list.hidden = !html;
      list.scrollTop = 0;
      slot.querySelector("[data-card-name]").setAttribute("aria-expanded", String(!!html));
      if (!html) slot.querySelector(".catalog-pager").hidden = true;
    }
    async function search(slot, q, offset = 0) {
      cancelSearch();
      const i = Number(slot.dataset.slot), ctl = active = new AbortController();
      const query = [i ? "(is:commander or t:background)" : "is:commander",
        q ? "(lang:en or lang:pt)" : "", words(q), "prefer:best"].filter(Boolean).join(" ");
      const pager = slot.querySelector(".catalog-pager");
      const manual = q ? `<li role="option"><button type="button" class="card-result manual" data-use-name>
        <span class="picked-blank">✎</span><span>Usar “${escape(q)}” sem imagem</span></button></li>` : "";
      pager.hidden = true;
      showResults(slot, '<li class="card-searching" role="status">Buscando no Scryfall…</li>');
      try {
        let batch = pages.get(i);
        if (!batch || batch.query !== query || offset < batch.first || offset >= batch.first + batch.cards.length) {
          const page = batch?.query === query ? Math.floor(offset / batch.size) + 1 : 1;
          const result = await request(query, ctl, page);
          if (active !== ctl || !slot.isConnected || !d.open) return;
          const cards = result.data.map(toCard);
          if (!cards.length) {
            showResults(slot, '<li class="card-searching">Nenhum comandante encontrado.</li>' + manual);
            return;
          }
          const size = page === 1 ? cards.length : batch.size;
          batch = { query, first: (page - 1) * size, size, cards, total: result.total_cards || cards.length };
          pages.set(i, batch);
        }
        // A página da API contém 175 cartas. Só monte até 25 miniaturas de cada vez.
        const limit = Math.min(25, batch.size), start = offset - batch.first;
        const cards = batch.cards.slice(start, start + limit);
        found.set(i, cards);
        const end = offset + cards.length;
        const prev = start ? Math.max(batch.first, offset - limit) : offset - (batch.size % limit || limit);
        pager.innerHTML = `<button type="button" data-offset="${prev}" aria-label="Resultados anteriores" ${offset ? "" : "disabled"}>←</button>
          <select data-jump aria-label="Intervalo de resultados">
            ${Array.from({length: Math.ceil(batch.total / limit)}, (_, k) => {
              const first = k * limit;
              return `<option value="${first}" ${offset === first ? "selected" : ""}>${first + 1}–${Math.min(first + limit, batch.total)} de ${batch.total.toLocaleString("pt-BR")}</option>`;
            }).join("")}
          </select>
          <button type="button" data-offset="${end}" aria-label="Próximos resultados" ${end < batch.total ? "" : "disabled"}>→</button>`;
        pager.hidden = batch.total <= limit;
        showResults(slot, cards.map((c,k) =>
          `<li role="option"><button type="button" class="card-result" data-pick="${k}">
            ${c.art ? `<img src="${escape(c.art)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '<span class="picked-blank">✦</span>'}
            <span><strong>${escape(c.printed || c.name)}</strong><small>${escape(c.printed ? c.name : c.type)}</small></span>
          </button></li>`).join("") + manual);
      } catch (error) {
        if (active === ctl && slot.isConnected) showResults(slot, `<li class="card-searching">${escape(failure(error))}</li>` + manual);
      }
    }
    async function illustrations(card, ctl) {
      const key = card.oracle || card.name;
      if (editions.has(key)) return editions.get(key);
      const query = card.oracle ? `oracleid:${card.oracle}` : `!"${card.name.replace(/["\\]/g,"")}"`;
      const art = new Map();
      let page = 1, result;
      do {
        result = await request(query, ctl, page++, true);
        for (const entry of result.data) {
          const c = toCard(entry), id = c.illustration || c.id;
          if (c.art && (!art.has(id) || (c.hires && !art.get(id).hires))) art.set(id, c);
        }
      } while (result.has_more);
      const choices = [...art.values()].sort((a,b) => Number(b.hires) - Number(a.hires));
      editions.set(key, choices);
      return choices;
    }
    async function gallery(slot, card) {
      const panel = slot.querySelector(".art-options");
      cancelSearch();
      panel.hidden = !panel.hidden;
      if (panel.hidden) return;
      const ctl = active = new AbortController();
      panel.textContent = "Carregando ilustrações…";
      try {
        const choices = await illustrations(card, ctl);
        if (active !== ctl || !slot.isConnected) return;
        panel.innerHTML = choices.map((c,k) =>
          `<button type="button" data-art-index="${k}" aria-pressed="${c.id === card.id}">
            <img loading="lazy" src="${escape(c.art)}" alt="" referrerpolicy="no-referrer">
            <strong>${escape(c.artist || c.name)}</strong><small>${escape(c.set)}</small>
            ${c.hires ? "<small>Alta resolução</small>" : ""}
          </button>`).join("") || "Nenhuma outra ilustração disponível.";
      } catch (error) {
        if (active === ctl) panel.textContent = failure(error);
      }
    }
    body.addEventListener("input", (e) => {
      if (!e.target.matches("[data-card-name]")) return;
      const input = e.target, slot = input.closest("[data-slot]"), q = input.value.trim();
      pendingNames[Number(slot.dataset.slot)] = input.value;
      cancelSearch();
      showResults(slot, "");
      if (q) searchTimer = setTimeout(() => search(slot, q), 380);
    });
    body.addEventListener("change", (e) => {
      if (e.target.matches("[data-jump]")) {
        const slot = e.target.closest("[data-slot]");
        return search(slot, slot.querySelector("[data-card-name]").value.trim(), Number(e.target.value));
      }
      if (e.target.matches("[data-partner]")) {
        cancelSearch();
        partner = e.target.checked;
        if (!partner) ((draft[1] = null), (pendingNames[1] = ""));
        drawSlots();
        if (e.target.checked) body.querySelector('[data-slot="1"] input')?.focus();
      }
    });
    body.addEventListener("keydown", (e) => {
      if (!e.target.matches("[data-card-name]")) return;
      const slot = e.target.closest("[data-slot]");
      if (e.key === "Enter") {
        e.preventDefault();
        slot.querySelector(".card-result")?.click();
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        slot.querySelector(".card-result")?.focus();
      }
      if (e.key === "Escape" && !slot.querySelector(".card-results").hidden) {
        e.preventDefault();
        e.stopPropagation();
        cancelSearch();
        showResults(slot, "");
      }
    });
    body.addEventListener("keydown", (e) => {
      if (!e.target.matches(".card-result")) return;
      const items = [...e.target.closest(".card-results").querySelectorAll(".card-result")],
        k = items.indexOf(e.target);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        items[k + 1]?.focus();
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        (items[k - 1] || e.target.closest("[data-slot]").querySelector("input")).focus();
      }
    });
    const choose = (i, c, note) => {
      cancelSearch();
      draft[i] = c;
      pendingNames[i] = c.name;
      drawSlots();
      msg.textContent = note;
      body.querySelector(`[data-slot="${i}"] [data-change]`)?.focus();
    };
    body.onclick=async e=>{const btn=e.target.closest('button');if(!btn)return;
      if(btn.hasAttribute('data-member')||btn.hasAttribute('data-member-clear')){selectedMember=memberFor(btn.dataset.member)?.id||"";for(const b of body.querySelectorAll('[data-member]'))b.setAttribute('aria-pressed',String(b.dataset.member===selectedMember));return;}
      if(btn.dataset.colorValue){body.querySelector('[data-color]').value=btn.dataset.colorValue;return;}
      if(btn.hasAttribute('data-save')){if(!body.querySelector('[data-partner]').checked)draft[1]=null;for(let i=0;i<2;i++){const typed=(pendingNames[i]||'').trim();if(!draft[i]&&typed&&(i===0||body.querySelector('[data-partner]').checked))draft[i]={name:typed.slice(0,180),art:'',colors:[]};}for(let i=0;i<2;i++){const old=p.comandantes?.[i]?.name;if(old&&old!==draft[i]?.name&&players.some(target=>(target.dano?.[seat+i*SECOND]||0)>0)){msg.textContent='Esse comandante já causou dano registrado. Reinicie a partida antes de trocar a carta para preservar os totais.';return;}}if(selectedMember&&visible().some((other,i)=>i!==seat&&other.membro===selectedMember)){msg.textContent='Este membro já está em outro assento.';return;}const memberChanged=p.membro!==selectedMember;const kingdomActive=storage.get('kingdoms-progress-v2',null)?.active===true;if(memberChanged&&selectedMember&&!kingdomActive){p.nome=memberFor(selectedMember).name;}p.membro=selectedMember;p.cor=body.querySelector('[data-color]').value;p.comandantes=draft;rememberCards(draft);d.close();draw();save();announceRoster();grid.querySelector(`[data-seat="${seat}"] [data-profile]`)?.focus({preventScroll:true});return;}
      const slot = btn.closest("[data-slot]");
      if (!slot) return;
      const i = Number(slot.dataset.slot),
        name = (slot.querySelector("[data-card-name]")?.value || "").trim();
      if (btn.hasAttribute("data-browse")) {
        pendingNames[i] = "";
        slot.querySelector("[data-card-name]").value = "";
        return search(slot, "");
      }
      if (btn.hasAttribute("data-offset")) return search(slot, name, Number(btn.dataset.offset));
      if (btn.hasAttribute("data-crop-open")) return adjustArt(i);
      if (btn.hasAttribute("data-arts")) return gallery(slot, draft[i]);
      if (btn.dataset.artIndex !== undefined) {
        const c = editions.get(draft[i].oracle || draft[i].name)?.[Number(btn.dataset.artIndex)];
        if (c) choose(i, c, "Arte selecionada. Salve o jogador.");
        return;
      }
      if (btn.hasAttribute("data-scan")) {
        const card = draft[i], scan = safeScan(card.scan);
        if (!scan) return;
        const viewer = modal("Carta completa");
        viewer.classList.add("scan-viewer");
        viewer.querySelector(".commander-dialog-body").innerHTML =
          `<img src="${escape(scan)}" alt="${escape(card.name)}" referrerpolicy="no-referrer">`;
        viewer.showModal();
        return;
      }
      if (btn.hasAttribute("data-change")) {
        cancelSearch();
        draft[i] = null;
        drawSlots();
        const input = body.querySelector(`[data-slot="${i}"] input`);
        input?.focus();
        input?.select();
        return;
      }
      if (btn.dataset.pick !== undefined) {
        const c = found.get(i)?.[Number(btn.dataset.pick)];
        if (!c) return;
        choose(i, c, "Pronto. Salve o jogador.");
        if (!c.hires && c.oracle) {
          const ctl = active = new AbortController();
          msg.textContent = "Procurando uma impressão mais nítida…";
          let best;
          try {
            const options = await illustrations(c, ctl);
            best = options.find(x => x.hires && x.illustration === c.illustration) || options.find(x => x.hires);
          } catch { /* O recorte original ainda pode ser usado. */ }
          if (active !== ctl || draft[i] !== c || !d.open) return;
          if (best) choose(i, best, "Arte em alta resolução selecionada. Salve o jogador.");
          else msg.textContent = "Usando a arte disponível no Scryfall.";
        }
        return;
      }
      if (btn.hasAttribute("data-use-name")) {
        if (name) choose(i, { name, art: "", colors: [] }, "Nome sem imagem. Salve o jogador.");
        return;
      }
      if (btn.dataset.recentPick !== undefined) {
        const c = recent[Number(btn.dataset.recentPick)];
        if (c) choose(i, JSON.parse(JSON.stringify(c)), "Comandante recente escolhido. Salve o jogador.");
        return;
      }
    };
    d.showModal();
  }
  function combat(seat){
    const p=players[seat],d=modal('Registrar dano de combate'),body=d.querySelector('.commander-dialog-body');
    body.innerHTML=`<p class="muted">Alvo: ${escape(displayName(null,seat))}</p><form class="combat-form"><label>Origem<select name="source"><option value="">Dano comum (não comandante)</option>${visible().map((_,i)=>[i,i+SECOND].map(j=>`<option value="${j}">${escape(labelFor(j))}</option>`).join('')).join('')}</select></label><label>Dano de combate<input name="amount" type="number" required min="0" max="99999" step="1" value="1"></label><div class="combat-presets" aria-label="Atalhos de dano">${[1,3,5,10,21].map(n=>`<button type="button" class="btn secondary" data-amount="${n}">${n}</button>`).join("")}</div><label>Como o dano afeta o jogador<select name="kind"><option value="normal">Normal / Toxic: reduz vida</option><option value="infect">Infect: dá veneno em vez de reduzir vida</option><option value="tracked">Só contabilizar dano de comandante (vida/veneno já ajustados)</option></select></label><label>Veneno adicional (Toxic)<input name="toxic" type="number" required min="0" max="99999" step="1" value="0"></label><label class="mt-check"><input type="checkbox" name="lifelink"> Vínculo com a vida</label><p class="combat-preview" role="status" data-combat-preview></p><p class="muted">Informe o dano que realmente atingiu o jogador e os marcadores efetivos. Dano de comandante é acumulado por carta, inclusive com Infect. Não some o dano à vida duas vezes.</p><button type="submit" class="btn primary">Aplicar dano</button></form>`;
    const form=body.querySelector('form'),preview=body.querySelector('[data-combat-preview]');
    function previewDamage() {
      form.elements.lifelink.disabled = !form.elements.source.value || form.elements.kind.value === "tracked";
      const f=new FormData(form),n=Math.max(0,Number(f.get('amount'))||0),t=Math.max(0,Number(f.get('toxic'))||0),k=f.get('kind'),src=f.get('source');preview.textContent=`Vida ${k==='normal'?'−'+n:'sem alteração'} · Veneno +${k==='tracked'?0:t+(k==='infect'?n:0)}${src!==''?' · Comandante +'+n:''}${f.has('lifelink')?' · Vínculo +'+n:''}`;}
    form.addEventListener('input',previewDamage);form.addEventListener('change',previewDamage);form.addEventListener('click',e=>{const btn=e.target.closest('[data-amount]');if(btn){form.elements.amount.value=btn.dataset.amount;previewDamage();}});previewDamage();
    form.onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),amount=Number(f.get('amount')),extra=Number(f.get('toxic')),source=f.get('source'),infect=f.get('kind')==='infect',tracked=f.get('kind')==='tracked';if(tracked&&(source===''||extra||!amount)){const input=e.target.elements.namedItem('source');input.setCustomValidity('Selecione um comandante, informe dano positivo e deixe Toxic em zero para apenas contabilizar.');input.reportValidity();input.onchange=()=>input.setCustomValidity('');e.target.elements.namedItem('kind').onchange=()=>input.setCustomValidity('');e.target.elements.namedItem('toxic').oninput=()=>input.setCustomValidity('');e.target.elements.namedItem('amount').oninput=()=>input.setCustomValidity('');return;}if(!Number.isInteger(amount)||amount<0||amount>99999||!Number.isInteger(extra)||extra<0||extra>99999||(!amount&&!extra))return;
      const lifelink = source !== "" && !tracked && f.has("lifelink");
      const attacker = players[Number(source) % SECOND];
      remember(`${displayName(null,seat)} recebe ${amount} de dano${source !== "" ? " de " + labelFor(Number(source)) : ""}${infect ? " (Infect)" : tracked ? " (só registro)" : ""}${extra ? " + " + extra + " veneno" : ""}${lifelink ? " · vínculo com a vida" : ""}`, source === "" ? null : { source: Number(source) % SECOND, damage: amount, poison: tracked ? 0 : extra + (infect ? amount : 0) });
      if (lifelink) attacker.vida += amount;

      if(source!==''&&amount)p.dano[source]=(p.dano[source]||0)+amount;
      if(!tracked){if(!infect)p.vida-=amount;p.veneno+=extra+(infect?amount:0);}d.close();draw();save();grid.querySelector(`[data-seat="${seat}"] [data-combat]`)?.focus({preventScroll:true});unlock('life');};d.showModal();
  }

  let tools;
  const history = commanderHistory(saved?.history);
  const undo = document.querySelector("#undo-life");
  const undoVictory = document.querySelector("#undo-kingdom-victory");
  const historyList = document.querySelector("#life-history-list");
  function refreshHistory(){
    const items=history.list();undo.disabled=!items.length;
    if(undoVictory)undoVictory.disabled=!items.length;
    historyList.replaceChildren();
    for(const entry of items.slice(-10).reverse()){
      const li=document.createElement('li');li.textContent=entry.label;historyList.append(li);
    }
    if(!items.length){const li=document.createElement('li');li.textContent='Nenhum ajuste disponível para desfazer.';historyList.append(li);}
  }
  function remember(label, hit){
    const checkpoint={};document.dispatchEvent(new CustomEvent('commander-checkpoint',{detail:checkpoint}));
    history.push({ journal: tools?.before(label, hit), players,count:Number(select.value),label,kingdoms:checkpoint.kingdoms??null});
  }
  function clearHistory(){history.clear();refreshHistory();}
  const visible = () => players.slice(0, Number(select.value));
  const displayName = (_, seat) =>
    players[seat].nome.trim() || newPlayer(seat).nome;
  const lethalReason = (player) =>
    player.vida <= 0
      ? "Vida zerada"
      : player.veneno >= 10
        ? "10 ou mais marcadores de veneno"
        : Object.values(player.dano).some((amount) => amount >= 21)
          ? "21 ou mais de dano do mesmo comandante"
          : "";
  const eliminationReason = (player) => player.protegido ? "" : lethalReason(player);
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
      protegido: Boolean(player.protegido),
      eliminado: Boolean(eliminationReason(player)),
      motivo: eliminationReason(player),
    })),
  });
  const emitState = () =>
    document.dispatchEvent(
      new CustomEvent("commander-statechange", { detail: currentState() }),
    );
  const save = () => {
    tools?.record();
    if (!storage.set("commander", { v: 2, count: Number(select.value), players, history: history.list() })) {
      announcement.textContent = "O navegador não conseguiu salvar a partida.";
    }
    refreshHistory();
    emitState();
  };
  // Ponte interna com a mesa. Sem segundo placar ou controles de orientação paralelos.
  const counters = (key, value, name, steps = [-1, 1]) => `
    <div class="counter-line">
      <span class="counter-label"><span>${escape(name)}</span></span>
      <output data-value="${key}">${value}</output>
      ${steps.map(delta => `<button type="button" data-counter="${key}" data-delta="${delta}"></button>`).join("")}
    </div>`;
  function updateStatus(seat) {
    const player = players[seat];
    // A exceção vale só enquanto houver uma condição de derrota.
    if (!lethalReason(player)) player.protegido = false;
    const reason = eliminationReason(player);
    const element = grid.querySelector(`[data-seat="${seat}"]`);
    element.dataset.protected = String(player.protegido === true);
    element.dataset.eliminated = String(Boolean(reason));
    element.querySelector(".life-status").textContent = reason;
  }
  document.addEventListener("commander-toggle-protection", ({ detail: seat }) => {
    const player = visible()[seat];
    if (!player || !lethalReason(player)) return;
    const action = player.protegido ? "derrota marcada" : "continua em jogo";
    remember(`${displayName(null, seat)}: ${action}`);
    player.protegido = !player.protegido;
    updateStatus(seat);
    save();
  });
  function draw() {
    const roster = visible();
    grid.dataset.count = select.value;
    grid.innerHTML = roster.map((p, seat) => `
      <div style="--seat-color:${color(p,seat)}" data-seat="${seat}" data-split="${Boolean(p.dividido || p.comandantes?.[1])}">
        ${seatArt(p)}
        <input maxlength="30" data-player="${seat}" value="${escape(p.nome)}">
        ${p.comandantes.filter(Boolean).map(c => `<span class="commander-portrait">${escape(c.name)}</span>`).join("")}
        ${counters("vida", p.vida, "Vida", [-10, -5, -1, 1, 5, 10])}
        ${counters("veneno", p.veneno, "Veneno")}
        ${roster.flatMap((_, source) => [source, source + SECOND]).map(k =>
          counters("dano-" + k, p.dano[k] || 0, labelFor(k), [-10, -1, 1, 10])).join("")}
        <button type="button" data-combat></button><button type="button" data-profile></button>
        <span class="life-status"></span>
      </div>`).join("");
    roster.forEach((_, seat) => updateStatus(seat));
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
    const button = target.closest("[data-counter]");
    if (!button) return;
    const wrapper = button.closest("[data-seat]");
    const seat = Number(wrapper.dataset.seat);
    const player = players[seat];
    const key = button.dataset.counter;
    const requested = Number(button.dataset.delta);
    const field = wrapper.querySelector(`[data-value="${key}"]`);
    const previousValue=key.startsWith('dano-')?(player.dano[key.slice(5)]||0):player[key];
    const delta = key.startsWith("dano-") ? Math.max(-previousValue, requested) : requested;
    if (!delta) return;
    if(key!=='vida' && previousValue+delta<0)return;
    const label=key==='vida'?'vida':key==='veneno'?'veneno':'dano de '+labelFor(Number(key.slice(5)));
    remember(`${displayName(null,seat)}: ${delta>0?'+':''}${delta} ${label}`, key.startsWith("dano-") ? { source: Number(key.slice(5)) % SECOND, damage: delta } : null);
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
      Object.assign(player, newPlayer(seat), { vida: tools?.initial() || 40, nome: player.nome, ...profile(player,seat) }),
    );
    draw();
    announcement.textContent = "Partida reiniciada com " + players[0].vida + " pontos de vida.";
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
    tools?.restore(previous.journal);
    select.value = String(previous.count);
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
  tools = window.initTableTools?.({
    storage, escape, visible, currentState, profile,
    change(label, update, hit) {
      remember(label, hit);
      update();
      draw();
      save();
    },
    applyProfile(seat, preset) {
      clearHistory();
      Object.assign(players[seat], profile(preset, seat), {nome: preset.nome});
      draw();
      save();
      announceRoster();
    }
  });
  return {
    count: () => Number(select.value),
    names: () => players.map(displayName),
    state: currentState,
    setupKingdoms,
    setRoster,
    applyKingdomUsurp,
  };
}
