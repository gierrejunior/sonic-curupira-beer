"use strict";
/* Mesa em tela cheia (1.1): contador de Commander ocupando a tela toda, com a tela sempre ligada.
   Compartilha o estado de commander.js, incluindo histórico, desfazer,
   eliminações, Kingdoms e salvamento continuam os mesmos.

   Padrões de interação (inspirados nos contadores mais usados em mesa):
   - toque no lado − / + muda 1; segurar muda de 10 em 10;
   - toque no nome ou no mini-mapa abre o painel do jogador, virado para ele: veneno, dano de
     comandante por oponente (com dupla de comandantes), imposto, energia, experiência, Monarca,
     Iniciativa, combate (tóxico/infectar) e personalização (cor, membro, arte do Scryfall);
   - barra entre as fileiras: desfazer, quem começa (d20 de cada um), cronômetro, girar, mais, sair. */
(() => {
  const grid = document.getElementById("life-grid");
  const panel = grid?.closest("article") || document.getElementById("panel");
  if (!grid || !panel) return;
  const $ = (sel, root = document) => root.querySelector(sel);
  const ROT_KEY = "scb-fullscreen-rotate-v1", EXTRA_KEY = "scb-fullscreen-extra-v1", CLOCK_KEY = "scb-fullscreen-clock-v1", HEAD_KEY = "scb-fullscreen-head-v1";
  const SOUND_KEY = "scb-fullscreen-impact-v1";
  let soundOn = localStorage.getItem(SOUND_KEY) !== "off";
  let audio, playing;
  function soundButton() {
    const button = $('[data-fs="sound"]', overlay);
    button.textContent = "Sons da mesa · " + (soundOn ? "Ligado" : "Desligado");
    button.setAttribute("aria-pressed", String(soundOn));
  }
  // Arquivo local pré-carregado. Só abra o contexto de áudio em uma interação.
  let soundBytes, decodedImpact, requestId = 0;
  function preloadImpact() {
    return soundBytes ??= fetch("assets/mesa/impacto.mp3")
      .then(response => response.ok ? response.arrayBuffer() : null)
      .catch(() => null);
  }
  function silence() {
    requestId++;
    playing?.stop();
    playing = null;
  }
  async function impact(amount, delay = 0) {
    if (!soundOn || amount < 10) return;
    const id = ++requestId;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== "running") await audio.resume();
      const startAt = audio.currentTime + delay;
      if (!decodedImpact) {
        const bytes = await preloadImpact();
        if (!bytes) { soundBytes = null; return; }
        decodedImpact ??= audio.decodeAudioData(bytes);
      }
      const buffer = await decodedImpact;
      if (id !== requestId || !soundOn || !overlay) return;
      const weight = Math.min(1, (amount - 10) / 11);
      const source = audio.createBufferSource(), gain = audio.createGain();
      source.buffer = buffer;
      source.playbackRate.value = 1.05 - .21 * weight;
      gain.gain.value = .62 + .23 * weight;
      source.connect(gain).connect(audio.destination);
      playing?.stop();
      playing = source;
      source.start(Math.max(audio.currentTime, startAt));
    } catch {
      soundBytes = decodedImpact = null;
    }
  }
  const SECOND = 8;
  let overlay = null, lock = null, wanted = false, observer = null, clockTimer = 0;
  let rotate = localStorage.getItem(ROT_KEY) !== "off";
  let headBottom = localStorage.getItem(HEAD_KEY) === "bottom"; // com 3, 5 ou 7: cabeceira em cima (padrão) ou embaixo
  const deltas = new Map();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // Contadores extras (não existem no contador principal): guardados neste aparelho por lugar.
  const freshExtras = () => ({ tax: {}, tax2: {}, energy: {}, exp: {}, monarch: -1, initiative: -1 });
  let extras = (() => { try { return { ...freshExtras(), ...JSON.parse(localStorage.getItem(EXTRA_KEY) || "{}") }; } catch { return freshExtras(); } })();
  const saveExtras = () => { try { localStorage.setItem(EXTRA_KEY, JSON.stringify(extras)); } catch {} };
  document.addEventListener("commander-swapped", ({ detail: { a, b } }) => {
    for (const key of ["tax", "tax2", "energy", "exp"]) {
      const values = extras[key];
      [values[a], values[b]] = [values[b] ?? 0, values[a] ?? 0];
    }
    for (const key of ["monarch", "initiative"]) {
      if (extras[key] === a) extras[key] = b;
      else if (extras[key] === b) extras[key] = a;
    }
    for (const i of [a, b]) {
      clearTimeout(deltas.get(i)?.t);
      deltas.delete(i);
    }
    saveExtras();
  });
  let clock = (() => { try { return JSON.parse(localStorage.getItem(CLOCK_KEY)) || null; } catch { return null; } })();
  const saveClock = () => { try { localStorage.setItem(CLOCK_KEY, JSON.stringify(clock)); } catch {} };
  document.addEventListener("commander-reset", () => { extras = freshExtras(); saveExtras(); clock = null; saveClock(); if (overlay) { startClock(); sync(); } });

  // O título e a ação principal vêm antes dos controles secundários.
  const start = document.createElement("button");
  start.type = "button";
  start.className = "btn primary fs-start";
  start.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 21 3 12C-3 4 7 0 12 6c5-6 15-2 9 6Z"/><path d="M8 12h8m-4-4v8"/></svg> Abrir mesa';
  const heading = $(".table-heading", panel);
  if (heading) panel.prepend(heading, start);
  else panel.prepend(start);

  async function keepAwake() {
    wanted = true;
    if (!navigator.wakeLock || document.hidden || lock) return status();
    try {
      lock = await navigator.wakeLock.request("screen");
      lock.addEventListener("release", () => { lock = null; status(); });
    } catch { lock = null; }
    status();
  }
  function letSleep() { wanted = false; lock?.release().catch(() => {}); lock = null; }
  function status() {
    const s = overlay && $(".fs-wake", overlay);
    if (!s) return;
    s.textContent = lock ? "☀ Tela ligada" : navigator.wakeLock ? "Tela ligada indisponível agora" : "Este navegador não mantém a tela ligada: ajuste o bloqueio de tela do celular";
    s.dataset.ok = String(Boolean(lock));
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && wanted && overlay) keepAwake(); });

  const seats = () => [...grid.querySelectorAll(":scope > [data-seat]")];
  const seatEl = i => grid.querySelector(`[data-seat="${i}"]`);
  const num = (el, key) => Number(el?.querySelector(`[data-value="${key}"]`)?.textContent || 0);
  function angles(n) {
    // ângulo de cada lugar para jogadores em volta do celular deitado na mesa
    if (!rotate) return Array(n).fill(0);
    if (n === 1) return [0];
    if (n === 2) return [180, 0];
    const odd = n % 2, out = odd && !headBottom ? [180] : [];
    while (out.length < n - (odd && headBottom ? 1 : 0)) out.push(90, 270);
    if (odd && headBottom) out.push(0);
    return out.slice(0, n);
  }
  function shape(n) {
    // linhas de lugares (a primeira ocupa a largura toda quando o número é ímpar) e onde fica a barra
    if (n <= 2) return { cols: 1, rows: n, bar: 1 };
    const odd = n % 2, rows = (odd ? 1 : 0) + Math.floor(n / 2);
    // cabeceira (lugar largo) em cima ou embaixo, à escolha da mesa
    return { cols: 2, rows, odd, wide: odd ? (headBottom ? n - 1 : 0) : -1, bar: Math.max(1, Math.floor(rows / 2)) };
  }
  const partnered = s => seatEl(s)?.dataset.split === "true" || (seatEl(s)?.querySelectorAll(".commander-portrait").length || 0) >= 2;

  const BAR = `<nav class="fs-bar" aria-label="Controles da mesa">
      <button type="button" data-fs="undo" aria-label="Desfazer último ajuste" title="Desfazer"><span aria-hidden="true">↶</span></button>
      <button type="button" data-fs="roll" aria-label="Sortear quem começa: d20 para cada jogador" title="Quem começa"><span aria-hidden="true">⚄</span></button>
      <button type="button" data-fs="clock" class="fs-clock" aria-label="Cronômetro da partida: tocar pausa ou retoma" title="Cronômetro">0:00</button>
      <button type="button" data-fs="head" hidden><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="3" width="16" height="6" rx="1.5" fill="currentColor" fill-opacity=".35"/><rect x="4" y="11" width="7" height="10" rx="1.5"/><rect x="13" y="11" width="7" height="10" rx="1.5"/></svg></button>
      <button type="button" data-fs="rotate" aria-label="Alternar lugares em volta da mesa ou todos de frente" title="Girar lugares"><span aria-hidden="true">⟳</span></button>
      <button type="button" data-fs="more" aria-expanded="false" aria-label="Mais opções" title="Mais"><span aria-hidden="true">⋯</span></button>
      <button type="button" data-fs="exit" aria-label="Fechar mesa" title="Sair"><span aria-hidden="true">✕</span></button>
      <div class="fs-swap-hint" role="status" hidden>Escolha o novo lugar <button type="button" data-swap-cancel>Cancelar</button></div><div class="fs-menu" hidden><button type="button" data-fs="tools">✦ Ações da mesa</button><button type="button" data-fs="log">Histórico e resultados</button><p class="fs-wake" role="status"></p><div class="fs-count" role="group" aria-label="Número de jogadores"><span>Jogadores</span><button type="button" data-fs="count-minus" aria-label="Menos um jogador">−</button><b data-count-label aria-live="polite"></b><button type="button" data-fs="count-plus" aria-label="Mais um jogador">+</button></div><button type="button" data-fs="sound"></button><button type="button" data-fs="head-menu" class="fs-head-item">Cabeceira (lugar largo): <b data-head-label>em cima</b></button><button type="button" data-fs="reset">Nova partida</button><button type="button" data-fs="exit">Fechar mesa</button></div>
    </nav>`;

  function build() {
    overlay = document.createElement("div");
    overlay.className = "fs-table";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Mesa em tela cheia");
    overlay.innerHTML = '<div class="fs-seats"></div><div class="fs-dmg-layer" hidden><div class="fs-dmg" role="dialog" aria-label="Dano de comandante"></div></div>';
    document.body.append(overlay);
    window.tableTools?.attach(overlay, {
      elapsed, watchHit, sound: () => soundOn, closeSheets, paused: () => clock?.paused,
      extras: () => extras,
      setExtras: previous => { extras = previous; saveExtras(); },
      swapping: () => swapFrom !== null
    });
    overlay.addEventListener("pointerdown", press);
    overlay.addEventListener("click", click);
    overlay.addEventListener("animationend", (e) => {
      if (e.animationName !== "fs-impact-total") return;
      const seat = e.target.closest(".fs-seat");
      e.target.closest(".fs-wound")?.classList.remove("struck");
      if (!seat?.querySelector(".struck")) seat?.classList.remove("fs-hit");
    });
    overlay.addEventListener("contextmenu", e => e.preventDefault());
    overlay.addEventListener("input", rename);
    overlay.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      if (swapFrom !== null) { endSwap(); return; }
      if (dmgSeat >= 0) closeDmg();
      else if (overlay.querySelector(".fs-seat.sheet-open")) closeSheets();
      else if (!$(".fs-menu", overlay).hidden) $(".fs-menu", overlay).hidden = true;
      else close();
    });
    render();
    observer = new MutationObserver(() => requestAnimationFrame(sync));
    observer.observe(grid, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-eliminated", "data-protected", "style", "src"] });
  }

  // Cada bifurcação recebe o pulso na distância em que nasce no vaso anterior.
  // As faixas mais curtas dilatam a parede só em torno da frente do líquido.
  function veinFlow(side) {
    const segments = [[0, 0, 23], [1, 240, 14], [2, 450, 7], [3, 575, 3],
      ["2a", 356, 7], ["3a", 481, 3]];
    const layers = [
      [128, 1.5, "#071508"], [86, 1.72, "#244307"], [52, 1.96, "#071d0a"],
      [112, 1.28, "#598c29"], [75, 1.5, "#9ac844"], [45, 1.71, "#92c64a"],
      [110, 1.08, "#163808"], [70, 1.3, "#23560e"], [41, 1.5, "#204908"],
      [146, .34, "#389a08"], [107, .69, "#53db01"], [65, 1, "#96ff00"],
      [38, 1.24, "#c2ff13"], [26, .69, "#f4ff78"], [11, .28, "#fff"]
    ];
    return layers.map(([length, width, color]) => segments.map(([id, start, size]) => {
      const end = start + 45 - Math.round(size * width / 2);
      const span = Math.round(length * (.52 + size / 48));
      return `<use href="assets/mesa/veneno.svg#vein${side}-${id}" stroke="${color}"
        stroke-width="${(size * width).toFixed(2)}" style="--phase:${end + span - side * 400}" stroke-dasharray="${span} ${800-span}"/>`;
    }).join("")).join("");
  }
  const veins = `<svg class="fs-flow" viewBox="0 0 1000 600" preserveAspectRatio="none" focusable="false">
    <g class="fs-drop">${veinFlow(0)}</g><g class="fs-return">${veinFlow(1)}</g>
  </svg>`;

  // As duas ondas percorrem a rede a partir dos cantos. Os tempos de cada
  // ramificação estão no próprio SVG, medidos desde a origem do vaso principal.
  const blood = `<svg class="fs-blood" viewBox="0 0 1000 600" preserveAspectRatio="none" focusable="false">
    <use class="fs-wall" href="assets/mesa/veias.svg#batida"/>
    <use class="fs-current" href="assets/mesa/veias.svg#batida"/>
    <use class="fs-reflex" href="assets/mesa/veias.svg#batida"/>
  </svg>`;

  // Coordenadas vistas por quem está lendo o placar, inclusive na cabeceira.
  function tableView(i, n) {
    const sh = shape(n), angle = angles(n)[i];
    const sideways = angle === 90 || angle === 270;
    const cols = sideways ? sh.rows : sh.cols, rows = sideways ? sh.cols : sh.rows;
    const cells = Array.from({length: n}, (_, s) => {
      const wide = s === sh.wide, k = s - (sh.wide === 0 ? 1 : 0);
      const x = wide ? 0 : k % sh.cols, w = wide ? sh.cols : 1;
      const y = wide ? (s ? sh.rows - 1 : 0) : Math.floor(k / sh.cols) + (sh.wide === 0 ? 1 : 0);
      const [left, top, width, height] =
        angle === 90 ? [y, sh.cols-x-w, 1, w] :
        angle === 180 ? [sh.cols-x-w, sh.rows-y-1, w, 1] :
        angle === 270 ? [sh.rows-y-1, x, 1, w] : [x, y, w, 1];
      return { x: left + width/2, y: top + height/2,
        style: `grid-area:${top+1}/${left+1}/span ${height}/span ${width}` };
    });
    return { cols, rows, cells };
  }

  const mapLayouts = new WeakMap();
  function damageMap(seat, i, el, n, name, out) {
    const view = tableView(i, n), me = view.cells[i];
    const damage = [], labels = [];
    const cells = view.cells.map((cell, s) => {
      const color = seatEl(s).style.getPropertyValue("--seat-color");
      const style = `${cell.style};--source:${esc(color)}`;
      if (s === i && !num(el, "dano-" + s) && !num(el, "dano-" + (s + SECOND))) return `<span class="me" style="${style}">${SWORDS}</span>`;
      const two = partnered(s) || num(el, "dano-" + (s + SECOND)) > 0;
      const values = (two ? [s, s + SECOND] : [s]).map(k => {
        const value = num(el, "dano-" + k);
        if (value) {
          const o = opponent(s), partner = k >= SECOND ? 1 : 0;
          labels.push(`${o.name}${two ? " · " + (o.cards[partner] || (partner+1) + "º") : ""}, ${value}`);
          // Distinga parceiros e oponentes alinhados na mesma lateral.
          const dx = cell.x - me.x, dy = cell.y - me.y;
          const bias = (two ? (partner ? .14 : -.14) : 0) + (dy ? 0 : (Math.abs(dx)-1)*.23) + (dx ? 0 : (Math.abs(dy)-1)*.23);
          const angle = (s === i ? 2.28 : Math.atan2(dy, dx)) + bias;
          damage.push({ k, value, angle, color });
        }
        return `<b data-source="${k}" class="${value >= 21 ? "dead" : value >= 15 ? "hot" : value ? "hurt" : ""}">${value}</b>`;
      });
      return `<span style="${style}">${values.join("")}</span>`;
    });
    const button = $(".fs-side", seat);
    button.setAttribute("aria-label", `Dano de comandante recebido por ${name}. ${labels.length ? labels.join(". ") + ". " : ""}Abrir mesa de dano`);
    const map = $(".fs-map", seat);
    const html = `<span class="fs-map-grid" style="--cols:${view.cols};--rows:${view.rows}">${cells.join("")}</span>`;
    if (mapLayouts.get(map) !== html) {
      mapLayouts.set(map, html);
      map.innerHTML = html;
    }
    const wounds = $(".fs-wounds", seat);
    const key = JSON.stringify([out, damage]);
    if (wounds.dataset.key !== key) {
      wounds.dataset.key = key;
      seat.classList.remove("fs-hit");
      const marks = [];
      wounds.innerHTML = out ? "" : damage.map(({k, value, angle, color}) => {
        // Abra espaço entre parceiros e jogadores alinhados, sem cobrir nome e mapa.
        let left, top;
        for (let step = 0; step < 36; step++) {
          const direction = angle + (step % 2 ? -1 : 1) * Math.ceil(step/2) * .18;
          const x = Math.cos(direction), y = Math.sin(direction);
          const reach = .31 / Math.max(Math.abs(x), Math.abs(y));
          left = Math.abs(x) < .42 ? (x < 0 ? 30 : 70) + x * 18 : 50 + 100 * reach * x;
          top = Math.abs(y) < .16 ? 39 + y * 55 : 50 + 100 * reach * y;
          if (marks.every(m => Math.hypot(m.left-left, m.top-top) >= 8)) break;
        }
        marks.push({left, top});
        const tilt = left < 50 ? 12 : -12;
        const cast = top < 50 ? 180 - tilt : tilt;
        return `<div class="fs-wound" data-wound="${k}" style="left:${left}%;top:${top}%;--from:${angle+Math.PI/2}rad;--spin:${k*49}deg;--severity:${Math.min(1,value/20)};--source:${esc(color)}">
          <span class="fs-leak" style="--cast:${cast}deg">
            ${'<span class="fs-ray"><i></i><i></i></span>'.repeat(3)}
          </span>
        </div>`;
      }).join("");
    }
    seat.classList.toggle("fs-wounded", !out && damage.length > 0);
  }

  function strike(wound, value, index) {
    wound.style.setProperty("--delay", Math.min(index, 5) * .24 + "s");
    wound.classList.add("struck");
    const cell = $(`[data-source="${wound.dataset.wound}"]`, wound.closest(".fs-seat"));
    cell.style.setProperty("--delay", wound.style.getPropertyValue("--delay"));
    cell.classList.add("struck-cell");
    wound.insertAdjacentHTML("beforeend", `<div class="fs-impact">
      <div class="fs-swing"><span class="fs-blade"></span></div>
      <span class="fs-flash"></span>
      <span class="fs-sparks">
        ${[-78, -51, -22, 12, 40, 67, 104, 149].map(a => `<i style="--angle:${a}deg"></i>`).join("")}
      </span>
      <span class="fs-hit-total">${SWORDS}<b>+${value}</b></span>
    </div>`);
  }

  function seatHTML(el, i, angle) {
    return `<section class="fs-seat" data-i="${i}" data-angle="${angle}" style="--seat-color:${el.style.getPropertyValue("--seat-color") || "#c8a05a"}">
      <div class="fs-inner">
        <div class="fs-ailments" aria-hidden="true">
          <div class="fs-wounds"></div>
        </div>
        <button type="button" class="fs-name" data-sheet><span class="fs-badges" aria-hidden="true"></span><span class="fs-name-text"></span></button>
        <button type="button" class="fs-stay" hidden>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 2 3.5 5.5V11Q4 18 12 22Q20 18 20.5 11V5.5Z"/>
            <path class="fs-check" d="m8 12 3 3 5-6"/>
            <path class="fs-cross" d="M8 12h8m-4-4v8"/>
          </svg>
          <span><span class="fs-stay-prefix">Ainda </span>em jogo</span>
        </button>
        <button type="button" class="fs-zone fs-minus" data-d="-1"><span aria-hidden="true">−</span></button>
        <div class="fs-life" aria-live="polite"></div>
        <button type="button" class="fs-zone fs-plus" data-d="1"><span aria-hidden="true">+</span></button>
        <div class="fs-delta" aria-hidden="true"></div>
        <button type="button" class="fs-side" data-dmg-open><span class="fs-map" aria-hidden="true"></span><span class="fs-icons"></span></button>
        <div class="fs-roll" aria-hidden="true"></div>
        <div class="fs-sheet" hidden></div>
      </div></section>`;
  }

  function render() {
    const list = seats(), n = list.length, ang = angles(n), sh = shape(n), box = $(".fs-seats", overlay);
    box.dataset.count = String(n);
    box.style.gridTemplateColumns = sh.cols === 1 ? "minmax(0,1fr)" : "repeat(2,minmax(0,1fr))";
    box.style.gridTemplateRows = Array.from({ length: sh.rows + 1 }, (_, r) => r === sh.bar ? "auto" : "minmax(0,1fr)").join(" ");
    let html = "", placedRows = 0, inRow = 0;
    list.forEach((el, i) => {
      if (placedRows === sh.bar && inRow === 0) html += BAR;
      html += seatHTML(el, i, ang[i]);
      const full = sh.cols === 1 || i === sh.wide;
      inRow = full ? 0 : (inRow + 1) % 2;
      if (inRow === 0) placedRows++;
    });
    if (placedRows === sh.bar && !html.includes("fs-bar")) html += BAR;
    box.innerHTML = html;
    soundButton();
    if (sh.odd) box.querySelector(`.fs-seat[data-i="${sh.wide}"]`).classList.add("fs-wide");
    const headItem = $('[data-fs="head-menu"]', overlay); headItem.hidden = !sh.odd; $("[data-head-label]", headItem).textContent = headBottom ? "embaixo" : "em cima";
    const head = $('[data-fs="head"]', overlay); head.hidden = !sh.odd; head.classList.toggle("on", headBottom);
    head.title = headBottom ? "Cabeceira embaixo: tocar para pôr em cima" : "Cabeceira em cima: tocar para pôr embaixo";
    head.setAttribute("aria-label", head.title);
    $('[data-fs="rotate"]', overlay).classList.toggle("on", rotate);
    sizeSeats();
    sync();
    status();
    tickClock();
  }

  function sizeSeats() {
    // lugares girados 90° trocam largura e altura do conteúdo
    overlay?.querySelectorAll(".fs-seat").forEach(seat => {
      const inner = $(".fs-inner", seat), r = seat.getBoundingClientRect(), side = ["90", "270"].includes(seat.dataset.angle);
      inner.style.width = (side ? r.height : r.width) + "px";
      inner.style.height = (side ? r.width : r.height) + "px";
      seat.classList.toggle("fs-small", Math.min(r.width, r.height) < 230);
    });
    sync();
  }
  window.addEventListener("resize", () => overlay && sizeSeats());

  function iconsHTML(i, poison) {
    const list = [];
    if (poison) list.push(`<span class="fs-poison ${poison >= 8 ? "hot" : ""}">☠ ${poison}</span>`);
    if (extras.tax[i]) list.push(`<span>⛁ ${extras.tax[i]}</span>`);
    if (extras.tax2[i]) list.push(`<span>⛁₂ ${extras.tax2[i]}</span>`);
    if (extras.energy[i]) list.push(`<span>⚡ ${extras.energy[i]}</span>`);
    if (extras.exp[i]) list.push(`<span>✦ ${extras.exp[i]}</span>`);
    return list.join("");
  }

  function sync() {
    if (!overlay) return;
    const list = seats(), n = list.length;
    if (n !== overlay.querySelectorAll(".fs-seat").length) return render();
    list.forEach((el, i) => {
      const seat = overlay.querySelector(`.fs-seat[data-i="${i}"]`);
      const name = el.querySelector("[data-player]")?.value || `Jogador ${i + 1}`;
      $(".fs-name-text", seat).textContent = name;
      $(".fs-badges", seat).textContent = (extras.monarch === i ? "♛" : "") + (extras.initiative === i ? "⚑" : "");
      const reason = $(".life-status", el)?.textContent;
      $(".fs-name", seat).setAttribute("aria-label", `${name}${reason ? ", " + reason : ""}: abrir veneno, dano de comandante e opções`);
      $(".fs-life", seat).textContent = el.querySelector('[data-value="vida"]')?.textContent ?? "";
      $(".fs-minus", seat).setAttribute("aria-label", `Remover 1 de vida de ${name} (segure para 10)`);
      $(".fs-plus", seat).setAttribute("aria-label", `Adicionar 1 de vida de ${name} (segure para 10)`);
      const poison = num(el, "veneno");
      $(".fs-icons", seat).innerHTML = iconsHTML(i, poison);
      // A eliminação pausa os alertas. O escudo preserva todos os contadores.
      const life = Number($(".fs-life", seat).textContent);
      const out = el.dataset.eliminated === "true";
      const protectedPlayer = el.dataset.protected === "true";
      const stay = $(".fs-stay", seat);
      stay.hidden = !out && !protectedPlayer;
      stay.setAttribute("aria-pressed", String(protectedPlayer));
      stay.setAttribute("aria-label", `${name} ainda em jogo`);
      stay.title = protectedPlayer ? "Encerrar o efeito e marcar derrota" : "Continuar em jogo sem alterar os pontos";
      const low = !out && life <= LOW_LIFE;
      seat.dataset.out = String(out);
      seat.classList.toggle("fs-low", low);
      if (low) seat.style.setProperty("--danger", String(1 - .65 * (Math.max(1, life) - 1) / (LOW_LIFE - 1)));
      else seat.style.removeProperty("--danger");
      const pulse = $(".fs-blood", seat);
      if (low && !pulse) $(".fs-wounds", seat).insertAdjacentHTML("beforebegin", blood);
      if (!low) pulse?.remove();
      damageMap(seat, i, el, n, name, out);
      const poisoned = !out && poison > 0;
      seat.classList.toggle("fs-poisoned", poisoned);
      seat.style.setProperty("--poison", String(Math.min(poison / 9, 1)));
      const flow = $(".fs-flow", seat);
      if (poisoned && !flow) $(".fs-ailments", seat).insertAdjacentHTML("afterbegin", veins);
      if (!poisoned) flow?.remove();
      $(".fs-side", seat).hidden = n < 2 && !$(".fs-icons", seat).innerHTML;
      const sources = [...el.querySelectorAll(".seat-art img")];
      const inner = $(".fs-inner", seat);
      const signature = JSON.stringify(sources.map(img => [img.getAttribute("src"), img.dataset.crop]));
      if (inner.dataset.artKey !== signature) {
        inner.dataset.artKey = signature;
        inner.querySelectorAll(":scope > .fs-art, :scope > .art-frame").forEach(node => node.remove());
        inner.prepend(...sources.map((source, k) => {
          const src = source.getAttribute("src");
          if (source.dataset.crop) return commanderFrame(src, commanderCrop(JSON.parse(source.dataset.crop)), k, sources.length);
          const img = source.cloneNode(false);
          img.className = "fs-art";
          img.style.objectPosition = focus(src);
          return img;
        }));
      }
      seat.classList.toggle("has-art", sources.length > 0);
      const color = el.style.getPropertyValue("--seat-color");
      if (color) seat.style.setProperty("--seat-color", color);
      if (!$(".fs-sheet", seat).hidden) fillSheet(i, true);
      if (dmgSeat === i) fillDmg(i);
    });
  }

  // ---------- Dano de comandante por origem ----------
  function opponent(s) {
    const el = seatEl(s), imgs = [...(el?.querySelectorAll(".seat-art > *") || [])].map(x => x.getAttribute("src") || "");
    const cards = [...(el?.querySelectorAll(".commander-portrait") || [])].map(x => x.textContent.trim());
    return { name: el?.querySelector("[data-player]")?.value || `Jogador ${s + 1}`, color: el?.style.getPropertyValue("--seat-color") || "#2c3a32", imgs, cards };
  }
  function fillDmg(i) {
    const el = seatEl(i), panel = overlay?.querySelector(".fs-dmg-layer .fs-dmg");
    if (!el || !panel) return;
    const n = seats().length, sh = tableView(i, n), me = opponent(i), life = el.querySelector('[data-value="vida"]')?.textContent ?? "";
    const half = (s, k, label, img) => {
      const v = num(el, `dano-${k}`), lvl = v >= 21 ? " dead" : v >= 15 ? " hot" : "";
      return `<div class="fs-dmg-half${lvl}">${img ? `<img src="${esc(img)}" alt="" decoding="async" referrerpolicy="no-referrer">` : ""}
        <div class="fs-dmg-readout"><span class="fs-dmg-who">${esc(label)}</span><b>${v}</b></div>
        <button type="button" class="fs-dmg-adjust" data-dk="${k}" data-dd="-1" aria-label="Menos 1 de dano de ${esc(label)} (agora ${v}), segure para 10" ${v ? "" : "disabled"}>−</button>
        <button type="button" class="fs-dmg-adjust" data-dk="${k}" data-dd="1" aria-label="Mais 1 de dano de ${esc(label)} (agora ${v}), segure para 10">+</button></div>`;
    };
    const cells = [];
    for (let s = 0; s < n; s++) {
      const pos = sh.cells[s].style;
      if (s === i && !num(el, "dano-" + s) && !num(el, "dano-" + (s + SECOND))) { cells.push(`<div class="fs-dmg-cell me" style="${pos}"><span>você</span></div>`); continue; }
      const o = opponent(s), two = partnered(s) || num(el, `dano-${s + SECOND}`) > 0;
      const locked = two && (o.cards.length >= 2 || num(el, `dano-${s + SECOND}`) > 0);
      cells.push(`<div class="fs-dmg-cell${two ? " pair" : ""}" style="${pos};--c:${esc(o.color)}">${half(s, s, two ? `1º · ${o.name}${o.cards[0] ? " · " + o.cards[0] : ""}` : o.name, o.imgs[0])}${two ? half(s, s + SECOND, `2º · ${o.name}${o.cards[1] ? " · " + o.cards[1] : ""}`, o.imgs[1]) : ""}${locked ? "" : `<button type="button" class="fs-dmg-split" data-split="${s}" data-on="${two ? 0 : 1}" aria-label="${two ? "Juntar" : "Dividir"} ${esc(o.name)} ${two ? "em um comandante" : "em dois comandantes (parceiros)"}" title="${two ? "Juntar" : "Dois comandantes"}">${two ? "⇥" : "⇆"}</button>`}</div>`);
    }
    panel.innerHTML = `<div class="fs-dmg-head"><span><small>Dano de comandante em</small> ${esc(me.name)} <small>· vida ${esc(life)}</small></span><button type="button" class="fs-dmg-done" data-dmg-close>Pronto</button></div>
      <p class="fs-dmg-hint">Esquerda −1 · Direita +1 · Segure para 10. Com 21 do mesmo comandante, você perde.</p>
      <div class="fs-dmg-grid" style="--cols:${sh.cols}">${cells.join("")}</div>`;
  }
  // Uma espadada por comandante após a confirmação, mesmo com vários toques.
  function watchHit(seat) {
    const player = () => seatEl(Number(seat.dataset.i));
    const damage = () => [...player().querySelectorAll('[data-value^="dano-"]')];
    const lifeBefore = num(player(), "vida");
    const before = new Map(damage().map(el => [el.dataset.value, Number(el.textContent)]));
    seat.classList.remove("fs-hit");
    for (const cell of seat.querySelectorAll(".struck-cell")) cell.classList.remove("struck-cell");
    for (const wound of seat.querySelectorAll(".fs-wound")) {
      wound.classList.remove("struck");
      $(".fs-impact", wound)?.remove();
    }
    return () => {
      if (!seat.isConnected || !player()) return;
      const received = Math.max(0, ...damage().map(el => Number(el.textContent) - (before.get(el.dataset.value) || 0)));
      const out = player().dataset.eliminated === "true";
      const withBlade = !out && received > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      impact(Math.max(received, lifeBefore - num(player(), "vida")), withBlade ? .32 : 0);
      if (out) return;
      sync();
      let index = 0;
      for (const el of damage()) {
        const value = Number(el.textContent) - (before.get(el.dataset.value) || 0);
        if (value <= 0) continue;
        const wound = $(`[data-wound="${el.dataset.value.slice(5)}"]`, seat);
        if (wound) strike(wound, value, index++);
      }
      seat.classList.toggle("fs-hit", index > 0);
    };
  }
  let finishHit;
  let dmgSeat = -1;
  function openDmg(i) {
    closeSheets();
    const layer = $(".fs-dmg-layer", overlay), a = angles(seats().length)[i] || 0;
    dmgSeat = i; layer.dataset.i = String(i); layer.dataset.angle = String(a);
    layer.style.setProperty("--a", a + "deg");
    fillDmg(i); layer.hidden = false;
    const seat = overlay.querySelector(`.fs-seat[data-i="${i}"]`);
    seat.classList.add("dmg-open");
    finishHit = watchHit(seat);
    $(".fs-dmg-done", layer)?.focus({ preventScroll: true });
  }
  function closeDmg() {
    const layer = overlay && $(".fs-dmg-layer", overlay);
    if (!layer || layer.hidden) return;
    layer.hidden = true;
    dmgSeat = -1;
    finishHit?.();
    finishHit = null;
    overlay.querySelectorAll(".dmg-open").forEach(s => s.classList.remove("dmg-open"));
  }

  // ---------- Painel do jogador ----------
  function row(key, label, value, max, step = 1, kind = "sc") {
    return `<div class="fs-row"><span class="fs-row-label">${label}</span><button type="button" data-${kind}="${key}" data-sd="${-step}" aria-label="Reduzir ${esc(label)}">−</button><output data-sv="${key}">${value}</output>${max ? `<small>/${max}</small>` : "<small></small>"}<button type="button" data-${kind}="${key}" data-sd="${step}" aria-label="Aumentar ${esc(label)}">+</button></div>`;
  }
  function fillSheet(i, refresh) {
    const el = seatEl(i), sheet = overlay?.querySelector(`.fs-seat[data-i="${i}"] .fs-sheet`);
    if (!el || !sheet) return;
    const value = key => ["tax", "tax2", "energy", "exp"].includes(key) ? (extras[key][i] || 0) : num(el, key);
    if (refresh) {
      sheet.querySelectorAll("[data-sv]").forEach(o => { o.textContent = value(o.dataset.sv); });
      sheet.querySelectorAll("[data-toggle]").forEach(b => b.setAttribute("aria-pressed", String(extras[b.dataset.toggle] === i)));
      return;
    }
    const name = el.querySelector("[data-player]")?.value || `Jogador ${i + 1}`, n = seats().length, rows = [];
    for (let s = 0; s < n; s++) {
      if (s === i) continue;
      for (const k of [s, s + SECOND]) {
        const v = el.querySelector(`[data-value="dano-${k}"]`);
        if (!v || (k >= SECOND && !partnered(s) && v.textContent === "0")) continue;
        const label = v.closest(".counter-line")?.querySelector(".counter-label")?.textContent.trim() || `Jogador ${s + 1}`;
        rows.push(row(`dano-${k}`, "⚔ " + esc(label), v.textContent, 21));
      }
    }
    sheet.innerHTML = `<div class="fs-sheet-head"><input class="fs-sheet-name" maxlength="30" value="${esc(name)}" aria-label="Nome do jogador"><button type="button" class="fs-sheet-close" data-sheet-close aria-label="Fechar painel">✕</button></div>
      <div class="fs-sheet-body">
        ${n > 1 ? `<button type="button" class="fs-sheet-dmg" data-dmg-open>⚔ Dano de comandante recebido <small>tocar em quem causou</small></button>` : ""}
        <p class="fs-sheet-sub">Marcadores</p>
        ${row("veneno", "☠ Veneno", num(el, "veneno"), 10)}
        ${row("tax", partnered(i) ? "⛁ Imposto 1" : "⛁ Imposto de comandante", value("tax"), 0, 2, "ex")}
        ${partnered(i) ? row("tax2", "⛁ Imposto 2", value("tax2"), 0, 2, "ex") : ""}
        ${row("energy", "⚡ Energia", value("energy"), 0, 1, "ex")}
        ${row("exp", "✦ Experiência", value("exp"), 0, 1, "ex")}
        <div class="fs-toggles"><button type="button" data-toggle="monarch" aria-pressed="${extras.monarch === i}">♛ Monarca</button><button type="button" data-toggle="initiative" aria-pressed="${extras.initiative === i}">⚑ Iniciativa</button></div>
      </div>
      <div class="fs-sheet-actions"><button type="button" data-fs-player>✦ Ações e perfis</button><button type="button" data-open="combat">⚔ Combate · tóxico · infectar</button><button type="button" data-open="profile">🎨 Cor, membro e comandante</button><button type="button" data-swap-start>⇄ Trocar de lugar</button></div>`;
  }
  function openSheet(i) {
    closeSheets();
    const seat = overlay.querySelector(`.fs-seat[data-i="${i}"]`), sheet = $(".fs-sheet", seat);
    fillSheet(i);
    sheet.hidden = false;
    seat.classList.add("sheet-open");
    finishHit = watchHit(seat);
    $(".fs-sheet-close", sheet).focus({ preventScroll: true });
  }
  function countLabel() {
    const sel = document.getElementById("player-count"), n = Number(sel?.value || 0), opts = [...(sel?.options || [])].map(o => Number(o.value || o.textContent));
    const box = overlay && $(".fs-count", overlay); if (!box) return;
    $("[data-count-label]", box).textContent = String(n);
    $('[data-fs="count-minus"]', box).disabled = n <= Math.min(...opts);
    $('[data-fs="count-plus"]', box).disabled = n >= Math.max(...opts);
  }
  let swapFrom = null;
  function startSwap(i) {
    swapFrom = i;
    overlay.classList.add("fs-swapping");
    overlay.querySelector(`.fs-seat[data-i="${i}"]`).classList.add("fs-swap-from");
    const hint = $(".fs-swap-hint", overlay);
    hint.hidden = false;
    $("[data-swap-cancel]", hint).focus({ preventScroll: true });
  }
  function endSwap() {
    if (swapFrom === null) return;
    const from = $(".fs-swap-from", overlay);
    swapFrom = null;
    overlay.classList.remove("fs-swapping");
    from?.classList.remove("fs-swap-from");
    $(".fs-swap-hint", overlay).hidden = true;
    from?.querySelector(".fs-name").focus({ preventScroll: true });
  }
  function closeSheets() {
    overlay?.querySelectorAll(".fs-sheet").forEach(s => {
      if (s.hidden) return;
      s.hidden = true;
      finishHit?.();
      finishHit = null;
      s.closest(".fs-seat").classList.remove("sheet-open");
    });
  }
  function rename(e) {
    if (!e.target.matches(".fs-sheet-name")) return;
    const i = Number(e.target.closest(".fs-seat").dataset.i), field = seatEl(i)?.querySelector("[data-player]");
    if (!field) return;
    field.value = e.target.value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function seatClick(e) {
    const seatNode = e.target.closest(".fs-seat, .fs-dmg-layer");
    if (!seatNode) return false;
    const i = Number(seatNode.dataset.i);
    // Trocar de lugar: tocar em "Trocar de lugar" e depois no lugar de destino.
    if (swapFrom !== null && seatNode.classList.contains("fs-seat")) {
      if (i !== swapFrom) {
        document.dispatchEvent(new CustomEvent("commander-swap", { detail: { a: swapFrom, b: i } }));
        navigator.vibrate?.(25);
      }
      endSwap();
      render();
      overlay.querySelector(`.fs-seat[data-i="${i}"] .fs-name`).focus({ preventScroll: true });
      return true;
    }
    if (e.target.closest(".fs-stay")) {
      document.dispatchEvent(new CustomEvent("commander-toggle-protection", { detail: i }));
      return true;
    }
    if (e.target.closest("[data-swap-start]")) { closeSheets(); startSwap(i); return true; }
    if (e.target.closest("[data-dmg-open]")) { openDmg(i); return true; }
    if (e.target.closest("[data-dmg-close]")) { closeDmg(); return true; }
    const split = e.target.closest("[data-split]");
    if (split) {
      document.dispatchEvent(new CustomEvent("commander-split", { detail: { seat: Number(split.dataset.split), on: split.dataset.on === "1" } }));
      requestAnimationFrame(() => fillDmg(i));
      return true;
    }
    const dk = e.target.closest("[data-dk]");
    if (dk) {
      // O ponteiro já foi tratado em press. Teclado e tecnologia assistiva emitem click.
      if (!e.detail) changeDamage(i, dk.dataset.dk, Number(dk.dataset.dd));
      return true;
    }
    if (e.target.closest("[data-sheet]")) { closeDmg(); openSheet(i); return true; }
    if (e.target.closest("[data-sheet-close]")) { closeSheets(); return true; }
    const sc = e.target.closest("[data-sc]");
    if (sc) {
      seatEl(i)?.querySelector(`[data-counter="${sc.dataset.sc}"][data-delta="${Math.sign(sc.dataset.sd)}"]`)?.click();
      navigator.vibrate?.(8);
      requestAnimationFrame(() => fillSheet(i, true));
      return true;
    }
    if (e.target.closest("[data-fs-player]")) {
      closeSheets();
      window.tableTools.show("player", i);
      return true;
    }
    const ex = e.target.closest("[data-ex]");
    if (ex) {
      const key = ex.dataset.ex;
      const value = Math.max(0, (extras[key][i] || 0) + Number(ex.dataset.sd));
      if (value === (extras[key][i] || 0)) return true;
      const label = ex.closest(".fs-row").querySelector(".fs-row-label").textContent;
      window.tableTools.extra(i, label + " · " + value, () => { extras[key][i] = value; });
      saveExtras(); fillSheet(i, true); sync(); navigator.vibrate?.(8);
      return true;
    }
    const tg = e.target.closest("[data-toggle]");
    if (tg) {
      const key = tg.dataset.toggle;
      if (extras[key] !== i) window.tableTools?.transfer(key, extras[key], i);
      const next = extras[key] === i ? -1 : i;
      window.tableTools.extra(i, tg.textContent + (next < 0 ? " removido" : ""), () => { extras[key] = next; });
      saveExtras(); fillSheet(i, true); sync();
      return true;
    }
    const open = e.target.closest("[data-open]");
    if (open) {
      closeSheets();
      seatEl(i)?.querySelector(`[data-${open.dataset.open}]`)?.click();
      if (open.dataset.open === "combat") {
        document.querySelector("dialog.commander-dialog[open]")?.addEventListener("close", watchHit(seatNode), { once: true });
      }
      return true;
    }
    return !!e.target.closest(".fs-sheet, .fs-dmg");
  }

  // ---------- Vida: toque = 1, segurar = 10 ----------
  function change(i, d) {
    const btn = seatEl(i)?.querySelector(`[data-counter="vida"][data-delta="${d}"]`);
    if (!btn) return;
    btn.click();
    const seat = overlay.querySelector(`.fs-seat[data-i="${i}"]`);
    const state = deltas.get(i) || { sum: 0, t: 0 };
    state.sum += d;
    if (d < 0 && (!state.sounded && state.sum <= -10 || d <= -10)) {
      impact(Math.max(10, -state.sum));
      state.sounded = true;
    }
    clearTimeout(state.t);
    const badge = $(".fs-delta", seat);
    badge.textContent = (state.sum > 0 ? "+" : "") + state.sum;
    badge.dataset.sign = state.sum < 0 ? "neg" : "pos";
    badge.classList.add("show");
    state.t = setTimeout(() => { badge.classList.remove("show"); deltas.delete(i); }, 1800);
    deltas.set(i, state);
    navigator.vibrate?.(Math.abs(d) > 1 ? 20 : 8);
  }
  function changeDamage(i, source, delta) {
    if (!overlay || dmgSeat !== i) return;
    const el = seatEl(i), key = "dano-" + source;
    if (!el || (delta < 0 && !num(el, key))) return;
    el.querySelector(`[data-counter="${key}"][data-delta="${delta}"]`)?.click();
    navigator.vibrate?.(Math.abs(delta) === 10 ? 20 : 9);
    requestAnimationFrame(() => {
      if (dmgSeat !== i || !overlay) return;
      $(`.fs-dmg-layer [data-dk="${source}"]`, overlay)?.closest(".fs-dmg-half")
        ?.classList.add(delta > 0 ? "bump" : "drop");
    });
  }
  // A captura fica na camada estável, pois os botões são recriados a cada ajuste.
  function press(e) {
    if (swapFrom !== null || e.button !== 0 || e.target.closest(".fs-seat.sheet-open")) return;
    const zone = e.target.closest(".fs-zone, [data-dk]");
    if (!zone || zone.disabled) return;
    e.preventDefault();
    const layer = zone.closest(".fs-dmg-layer");
    const i = Number((layer || zone.closest(".fs-seat")).dataset.i);
    const direction = Number(layer ? zone.dataset.dd : zone.dataset.d);
    const adjust = step => layer ? changeDamage(i, zone.dataset.dk, direction * step) : change(i, direction * step);
    const pointer = e.pointerId;
    layer?.setPointerCapture(pointer);
    let held = false;
    const listeners = new AbortController();
    const cancel = () => {
      clearTimeout(timer);
      listeners.abort();
    };
    function repeat() {
      if (!overlay || (layer && dmgSeat !== i)) return cancel();
      held = true;
      adjust(10);
      timer = setTimeout(repeat, 650);
    }
    let timer = setTimeout(repeat, 500);
    const options = { signal: listeners.signal };
    window.addEventListener("pointerup", event => {
      if (event.pointerId !== pointer) return;
      cancel();
      if (!held && overlay) adjust(1);
    }, options);
    window.addEventListener("pointercancel", event => {
      if (event.pointerId === pointer) cancel();
    }, options);
    window.addEventListener("blur", cancel, options);
  }

  // ---------- Barra central ----------
  function rollFirst() {
    const seatsNow = [...overlay.querySelectorAll(".fs-seat")];
    let contenders = seatsNow.map((_, i) => i).filter(i => seatEl(i)?.dataset.eliminated !== "true");
    const shown = new Map();
    while (contenders.length > 1) {
      const rolls = contenders.map(i => [i, (typeof scbDie === "function" ? scbDie(20) : 1 + Math.floor(Math.random() * 20))]);
      rolls.forEach(([i, v]) => shown.set(i, (shown.get(i) ? shown.get(i) + " → " : "") + v));
      const best = Math.max(...rolls.map(r => r[1]));
      contenders = rolls.filter(r => r[1] === best).map(r => r[0]);
    }
    const win = contenders[0];
    seatsNow.forEach((seat, i) => {
      const box = $(".fs-roll", seat);
      box.innerHTML = `<b>${esc(shown.get(i) || "—")}</b>${i === win ? "<span>Começa!</span>" : ""}`;
      seat.classList.remove("rolled", "winner"); void seat.offsetWidth;
      seat.classList.add("rolled");
      seat.classList.toggle("winner", i === win);
    });
    clearTimeout(rollFirst.t);
    rollFirst.t = setTimeout(() => seatsNow.forEach(s => s.classList.remove("rolled", "winner")), 4200);
  }
  // Onde está o rosto em cada ilustração de "Os aventureiros" (mesmo mapa do commander.js), para o recorte manter o rosto no centro.
  const FILES = { m049: "bruno", m050: "glink", m051: "gabs", m052: "robin", m053: "leo", m054: "sey", m055: "bombom", m056: "moyses", m057: "renam" };
  function focus(src) { const f = window.SCB_FACES?.[FILES[(String(src).match(/(m0\d\d)\.webp/) || [])[1]]]; return f ? `${f[0]}% ${f[1]}%` : "50% 30%"; }
  const LOW_LIFE = 10;
  // Espadas cruzadas em SVG: o caractere ⚔ vira "tesoura" em algumas fontes de celular e fica descentralizado.
  const SWORDS = '<svg class="fs-swords-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5l11 11M14 18l4-4M16 16l3.5 3.5M19 5 8 16M6 14l4 4M8 16l-3.5 3.5"/></svg>';
  function fmt(ms) { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(r).padStart(2, "0"); }
  function elapsed() { return clock ? (clock.paused ? clock.acc : clock.acc + Date.now() - clock.since) : 0; }
  function startClock() { if (!clock) { clock = { acc: 0, since: Date.now(), paused: false }; saveClock(); } clearInterval(clockTimer); clockTimer = setInterval(tickClock, 1000); tickClock(); }
  function tickClock() {
    window.tableTools?.tick(); const b = overlay && $(".fs-clock", overlay); if (!b) return; b.textContent = fmt(elapsed()); b.classList.toggle("paused", Boolean(clock?.paused)); }
  function toggleClock() { if (!clock) return startClock(); if (clock.paused) { clock.since = Date.now(); clock.paused = false; } else { clock.acc = elapsed(); clock.paused = true; } saveClock(); tickClock(); }

  function click(e) {
    if (e.target.closest("[data-swap-cancel]")) { endSwap(); return; }
    if (seatClick(e)) return;
    const m = $(".fs-menu", overlay), act = e.target.closest("[data-fs]")?.dataset.fs;
    if (!act) { if (!m.hidden && !e.target.closest(".fs-menu")) m.hidden = true; closeSheets(); return; }
    if (act === "sound") {
      soundOn = !soundOn;
      localStorage.setItem(SOUND_KEY, soundOn ? "on" : "off");
      soundButton();
      if (soundOn) impact(10);
      else silence();
      return;
    }
    if (act !== "more") m.hidden = true;
    if (act === "more") { countLabel(); m.hidden = !m.hidden; $('[data-fs="more"]', overlay).setAttribute("aria-expanded", String(!m.hidden)); status(); }
    if (act === "undo") document.getElementById("undo-life")?.click();
    if (act === "roll") rollFirst();
    if (act === "clock") toggleClock();
    // Mudar o número de jogadores sem sair da tela cheia (mesmo seletor do contador; quem já está mantém vida e dano).
    if (act === "count-minus" || act === "count-plus") {
      const sel = document.getElementById("player-count"), opts = [...sel.options].map(o => Number(o.value || o.textContent));
      const next = Number(sel.value) + (act === "count-plus" ? 1 : -1);
      if (next < Math.min(...opts) || next > Math.max(...opts)) return;
      sel.value = String(next); sel.dispatchEvent(new Event("change", { bubbles: true }));
      // a barra (com o menu) é recriada ao mudar o número de lugares: reabre o menu para continuar ajustando
      requestAnimationFrame(() => { sync(); const mm = $(".fs-menu", overlay); mm.hidden = false; $('[data-fs="more"]', overlay).setAttribute("aria-expanded", "true"); countLabel(); status(); }); return;
    }
    if (act === "head-menu") { headBottom = !headBottom; localStorage.setItem(HEAD_KEY, headBottom ? "bottom" : "top"); render(); return; }
    if (act === "head") { headBottom = !headBottom; localStorage.setItem(HEAD_KEY, headBottom ? "bottom" : "top"); render(); }
    if (act === "rotate") { rotate = !rotate; localStorage.setItem(ROT_KEY, rotate ? "on" : "off"); render(); }
    if (["tools", "log", "reset"].includes(act)) window.tableTools.show(act);

    if (act === "exit") close();
  }

  function open() {
    if (soundOn) preloadImpact();
    if (overlay) return;
    document.dispatchEvent(new Event("scb-table-exit"));
    build();
    document.body.classList.add("fs-table-open");
    const fs = document.documentElement;
    if (fs.requestFullscreen && document.fullscreenEnabled) fs.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    screen.orientation?.lock?.("portrait").catch(() => {});
    keepAwake();
    startClock();
    $('[data-fs="undo"]', overlay).focus({ preventScroll: true });
  }
  function close() {
    silence();
    if (!overlay) return;
    endSwap();
    observer?.disconnect();
    clearInterval(clockTimer);
    finishHit = null;
    dmgSeat = -1;
    window.tableTools?.detach();
    overlay.remove();
    overlay = null;
    document.body.classList.remove("fs-table-open");
    letSleep();
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    start.focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (overlay) setTimeout(sizeSeats, 50); });
  window.addEventListener("hashchange", () => { if (!location.hash.startsWith("#taverna/commander")) close(); });
  start.addEventListener("click", open);
  window.SCB_FULLSCREEN_TABLE = { open, close };
})();
