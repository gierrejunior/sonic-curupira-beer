"use strict";
/* Mesa em tela cheia (1.1): contador de Commander ocupando a tela toda, com a tela sempre ligada.
   Usa os botões e o estado do contador existente (#life-grid), então histórico, desfazer,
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
  const ROT_KEY = "scb-fullscreen-rotate-v1", EXTRA_KEY = "scb-fullscreen-extra-v1", CLOCK_KEY = "scb-fullscreen-clock-v1";
  const SECOND = 8;
  let overlay = null, lock = null, wanted = false, observer = null, clockTimer = 0;
  let rotate = localStorage.getItem(ROT_KEY) !== "off";
  const deltas = new Map();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // Contadores extras (não existem no contador principal): guardados neste aparelho por lugar.
  const freshExtras = () => ({ tax: {}, energy: {}, exp: {}, monarch: -1, initiative: -1 });
  let extras = (() => { try { return { ...freshExtras(), ...JSON.parse(localStorage.getItem(EXTRA_KEY) || "{}") }; } catch { return freshExtras(); } })();
  const saveExtras = () => { try { localStorage.setItem(EXTRA_KEY, JSON.stringify(extras)); } catch {} };
  let clock = (() => { try { return JSON.parse(localStorage.getItem(CLOCK_KEY)) || null; } catch { return null; } })();
  const saveClock = () => { try { localStorage.setItem(CLOCK_KEY, JSON.stringify(clock)); } catch {} };
  document.addEventListener("commander-reset", () => { extras = freshExtras(); saveExtras(); clock = null; saveClock(); if (overlay) { startClock(); sync(); } });

  // Botão principal, antes de tudo no contador
  const start = document.createElement("button");
  start.type = "button";
  start.className = "btn primary fs-start";
  start.innerHTML = '<span aria-hidden="true">⛶</span> Jogar em tela cheia <small>tela sempre ligada · veneno, dano de comandante e arte no toque do nome</small>';
  const anchor = $(".table-toolbar", panel) || $(".section-title", panel) || panel.firstElementChild;
  anchor.parentNode.insertBefore(start, anchor);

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
    const odd = n % 2, out = odd ? [180] : [];
    while (out.length < n) out.push(90, 270);
    return out.slice(0, n);
  }
  function shape(n) {
    // linhas de lugares (a primeira ocupa a largura toda quando o número é ímpar) e onde fica a barra
    if (n <= 2) return { cols: 1, rows: n, bar: 1 };
    const odd = n % 2, rows = (odd ? 1 : 0) + Math.floor(n / 2);
    return { cols: 2, rows, odd, bar: Math.max(1, Math.floor(rows / 2)) };
  }
  const partnered = s => seatEl(s)?.dataset.split === "true" || (seatEl(s)?.querySelectorAll(".commander-portrait").length || 0) >= 2;

  const BAR = `<nav class="fs-bar" aria-label="Controles da mesa">
      <button type="button" data-fs="undo" aria-label="Desfazer último ajuste" title="Desfazer"><span aria-hidden="true">↶</span></button>
      <button type="button" data-fs="roll" aria-label="Sortear quem começa: d20 para cada jogador" title="Quem começa"><span aria-hidden="true">⚄</span></button>
      <button type="button" data-fs="clock" class="fs-clock" aria-label="Cronômetro da partida: tocar pausa ou retoma" title="Cronômetro">0:00</button>
      <button type="button" data-fs="rotate" aria-label="Alternar lugares em volta da mesa ou todos de frente" title="Girar lugares"><span aria-hidden="true">⟳</span></button>
      <button type="button" data-fs="more" aria-expanded="false" aria-label="Mais opções" title="Mais"><span aria-hidden="true">⋯</span></button>
      <button type="button" data-fs="exit" aria-label="Sair da tela cheia" title="Sair"><span aria-hidden="true">✕</span></button>
      <div class="fs-menu" hidden><p class="fs-wake" role="status"></p><button type="button" data-fs="reset">Nova partida (vida 40)</button><button type="button" data-fs="details">Abrir contador completo</button><button type="button" data-fs="exit">Sair da tela cheia</button></div>
    </nav>`;

  function build() {
    overlay = document.createElement("div");
    overlay.className = "fs-table";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Mesa em tela cheia");
    overlay.innerHTML = '<div class="fs-seats"></div><div class="fs-dmg-layer" hidden><div class="fs-dmg" role="dialog" aria-label="Dano de comandante"></div></div>';
    document.body.append(overlay);
    overlay.addEventListener("pointerdown", press);
    overlay.addEventListener("click", click);
    overlay.addEventListener("contextmenu", e => e.preventDefault());
    overlay.addEventListener("input", rename);
    overlay.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      if (dmgSeat >= 0) closeDmg();
      else if (overlay.querySelector(".fs-seat.sheet-open")) closeSheets();
      else if (!$(".fs-menu", overlay).hidden) $(".fs-menu", overlay).hidden = true;
      else close();
    });
    render();
    observer = new MutationObserver(() => requestAnimationFrame(sync));
    observer.observe(grid, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-eliminated", "style", "src"] });
  }

  function seatHTML(el, i, angle) {
    return `<section class="fs-seat" data-i="${i}" data-angle="${angle}" style="--seat-color:${el.style.getPropertyValue("--seat-color") || "#c8a05a"}">
      <div class="fs-inner">
        <button type="button" class="fs-name" data-sheet><span class="fs-badges" aria-hidden="true"></span><span class="fs-name-text"></span></button>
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
      const full = sh.cols === 1 || (sh.odd && i === 0);
      inRow = full ? 0 : (inRow + 1) % 2;
      if (inRow === 0) placedRows++;
    });
    if (placedRows === sh.bar && !html.includes("fs-bar")) html += BAR;
    box.innerHTML = html;
    if (sh.odd) box.querySelector('.fs-seat[data-i="0"]').classList.add("fs-wide");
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

  function mapHTML(i, el, n) {
    // mini-mapa da mesa: cada célula é um oponente na posição em que está sentado; "eu" é o próprio lugar
    const sh = shape(n), cells = [];
    for (let s = 0; s < n; s++) {
      const wide = sh.odd && s === 0 ? " wide" : "";
      if (s === i) { cells.push(`<span class="me${wide}">eu</span>`); continue; }
      const a = num(el, `dano-${s}`), b = num(el, `dano-${s + SECOND}`), two = partnered(s) || b > 0;
      const hot = Math.max(a, b) >= 21 ? " dead" : Math.max(a, b) >= 15 ? " hot" : "";
      cells.push(two ? `<span class="pair${wide}${hot}"><i>${a}</i><i>${b}</i></span>` : `<span class="${wide.trim()}${hot}">${a}</span>`);
    }
    return `<span class="fs-map-grid" style="--cols:${sh.cols}">${cells.join("")}</span>`;
  }
  function iconsHTML(i, el) {
    const poison = num(el, "veneno"), list = [];
    if (poison) list.push(`<span class="${poison >= 8 ? "hot" : ""}">☠ ${poison}</span>`);
    if (extras.tax[i]) list.push(`<span>⛁ ${extras.tax[i]}</span>`);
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
      $(".fs-name", seat).setAttribute("aria-label", `${name}: abrir veneno, dano de comandante e opções`);
      $(".fs-side", seat).setAttribute("aria-label", `Dano de comandante recebido por ${name}: abrir a mesa e tocar em quem causou`);
      $(".fs-life", seat).textContent = el.querySelector('[data-value="vida"]')?.textContent ?? "";
      $(".fs-minus", seat).setAttribute("aria-label", `Remover 1 de vida de ${name} (segure para 10)`);
      $(".fs-plus", seat).setAttribute("aria-label", `Adicionar 1 de vida de ${name} (segure para 10)`);
      // Lugar pequeno: sem mini-mapa (cobriria a vida); só um selo com o maior dano de comandante, quando houver.
      const small = seat.classList.contains("fs-small");
      const worst = Math.max(0, ...[...el.querySelectorAll('[data-value^="dano-"]')].map(x => Number(x.textContent || 0)));
      $(".fs-map", seat).innerHTML = n > 1 && !small ? mapHTML(i, el, n) : "";
      $(".fs-icons", seat).innerHTML = (small && n > 1 ? `<span class="${worst >= 15 ? "hot" : ""}">⚔${worst ? " " + worst : ""}</span>` : "") + iconsHTML(i, el);
      $(".fs-side", seat).hidden = n < 2 && !$(".fs-icons", seat).innerHTML;
      const art = el.querySelector(".seat-art img")?.getAttribute("src") || "", img = $(".fs-art", seat);
      if (art && !img) seat.insertAdjacentHTML("afterbegin", `<img class="fs-art" src="${esc(art)}" alt="" decoding="async" referrerpolicy="no-referrer">`);
      else if (img && art && img.getAttribute("src") !== art) img.src = art;
      else if (img && !art) img.remove();
      seat.classList.toggle("has-art", Boolean(art));
      const color = el.style.getPropertyValue("--seat-color");
      if (color) seat.style.setProperty("--seat-color", color);
      seat.dataset.out = el.dataset.eliminated === "true" ? "true" : "false";
      if (!$(".fs-sheet", seat).hidden) fillSheet(i, true);
      if (dmgSeat === i) fillDmg(i);
    });
  }

  // ---------- Dano de comandante: a mesa em miniatura; tocar no oponente soma 1 (e tira 1 de vida) ----------
  function opponent(s) {
    const el = seatEl(s), imgs = [...(el?.querySelectorAll(".seat-art img") || [])].map(x => x.getAttribute("src") || "");
    const cards = [...(el?.querySelectorAll(".commander-portrait") || [])].map(x => x.textContent.trim());
    return { name: el?.querySelector("[data-player]")?.value || `Jogador ${s + 1}`, color: el?.style.getPropertyValue("--seat-color") || "#2c3a32", imgs, cards };
  }
  function fillDmg(i) {
    const el = seatEl(i), panel = overlay?.querySelector(".fs-dmg-layer .fs-dmg");
    if (!el || !panel) return;
    const n = seats().length, sh = shape(n), me = opponent(i), life = el.querySelector('[data-value="vida"]')?.textContent ?? "";
    const half = (s, k, label, img) => {
      const v = num(el, `dano-${k}`), lvl = v >= 21 ? " dead" : v >= 15 ? " hot" : "";
      return `<div class="fs-dmg-half${lvl}">${img ? `<img src="${esc(img)}" alt="" decoding="async" referrerpolicy="no-referrer">` : ""}
        <button type="button" class="fs-dmg-add" data-dk="${k}" data-dd="1" aria-label="Mais 1 de dano de ${esc(label)} (agora ${v})"><span class="fs-dmg-who">${esc(label)}</span><b>${v}</b></button>
        <button type="button" class="fs-dmg-sub" data-dk="${k}" data-dd="-1" aria-label="Menos 1 de dano de ${esc(label)}" ${v ? "" : "disabled"}>−</button></div>`;
    };
    const cells = [];
    for (let s = 0; s < n; s++) {
      const wide = sh.odd && s === 0 ? " wide" : "";
      if (s === i) { cells.push(`<div class="fs-dmg-cell me${wide}"><span>você</span></div>`); continue; }
      const o = opponent(s), two = partnered(s) || num(el, `dano-${s + SECOND}`) > 0;
      const locked = two && (o.cards.length >= 2 || num(el, `dano-${s + SECOND}`) > 0);
      cells.push(`<div class="fs-dmg-cell${wide}${two ? " pair" : ""}" style="--c:${esc(o.color)}">${half(s, s, two ? `${o.name} · ${o.cards[0] || "1º"}` : o.name, o.imgs[0])}${two ? half(s, s + SECOND, `${o.name} · ${o.cards[1] || "2º"}`, o.imgs[1]) : ""}${locked ? "" : `<button type="button" class="fs-dmg-split" data-split="${s}" data-on="${two ? 0 : 1}" aria-label="${two ? "Juntar" : "Dividir"} ${esc(o.name)} ${two ? "em um comandante" : "em dois comandantes (parceiros)"}" title="${two ? "Juntar" : "Dois comandantes"}">${two ? "⇥" : "⇆"}</button>`}</div>`);
    }
    panel.innerHTML = `<div class="fs-dmg-head"><span><small>Dano de comandante em</small> ${esc(me.name)} <small>· vida ${esc(life)}</small></span><button type="button" class="fs-dmg-done" data-dmg-close>Pronto</button></div>
      <p class="fs-dmg-hint">Toque em quem causou o dano. 21 de um mesmo comandante elimina.</p>
      <div class="fs-dmg-grid" style="--cols:${sh.cols}">${cells.join("")}</div>`;
  }
  // Abre grande, na tela toda, virado para quem tocou (como no Lifetap): dá para tocar mesmo com 8 jogadores.
  let dmgSeat = -1;
  function openDmg(i) {
    closeSheets();
    const layer = $(".fs-dmg-layer", overlay), a = angles(seats().length)[i] || 0;
    dmgSeat = i; layer.dataset.i = String(i); layer.dataset.angle = String(a);
    layer.style.setProperty("--a", a + "deg");
    fillDmg(i); layer.hidden = false;
    overlay.querySelector(`.fs-seat[data-i="${i}"]`)?.classList.add("dmg-open");
    $(".fs-dmg-done", layer)?.focus({ preventScroll: true });
  }
  function closeDmg() { const layer = overlay && $(".fs-dmg-layer", overlay); if (!layer || layer.hidden) return; layer.hidden = true; dmgSeat = -1; overlay.querySelectorAll(".dmg-open").forEach(s => s.classList.remove("dmg-open")); }

  // ---------- Painel do jogador ----------
  function row(key, label, value, max, step = 1, kind = "sc") {
    return `<div class="fs-row"><span class="fs-row-label">${label}</span><button type="button" data-${kind}="${key}" data-sd="${-step}" aria-label="Reduzir ${esc(label)}">−</button><output data-sv="${key}">${value}</output>${max ? `<small>/${max}</small>` : "<small></small>"}<button type="button" data-${kind}="${key}" data-sd="${step}" aria-label="Aumentar ${esc(label)}">+</button></div>`;
  }
  function fillSheet(i, refresh) {
    const el = seatEl(i), sheet = overlay?.querySelector(`.fs-seat[data-i="${i}"] .fs-sheet`);
    if (!el || !sheet) return;
    const value = key => ["tax", "energy", "exp"].includes(key) ? (extras[key][i] || 0) : num(el, key);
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
        ${row("tax", "⛁ Imposto de comandante", value("tax"), 0, 2, "ex")}
        ${row("energy", "⚡ Energia", value("energy"), 0, 1, "ex")}
        ${row("exp", "✦ Experiência", value("exp"), 0, 1, "ex")}
        <div class="fs-toggles"><button type="button" data-toggle="monarch" aria-pressed="${extras.monarch === i}">♛ Monarca</button><button type="button" data-toggle="initiative" aria-pressed="${extras.initiative === i}">⚑ Iniciativa</button></div>
      </div>
      <div class="fs-sheet-actions"><button type="button" data-open="combat">⚔ Combate · tóxico · infectar</button><button type="button" data-open="profile">🎨 Cor, membro e comandante</button></div>`;
  }
  function openSheet(i) {
    closeSheets();
    const seat = overlay.querySelector(`.fs-seat[data-i="${i}"]`), sheet = $(".fs-sheet", seat);
    fillSheet(i);
    sheet.hidden = false;
    seat.classList.add("sheet-open");
    $(".fs-sheet-close", sheet).focus({ preventScroll: true });
  }
  function closeSheets() { overlay?.querySelectorAll(".fs-sheet").forEach(s => { s.hidden = true; s.closest(".fs-seat").classList.remove("sheet-open"); }); }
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
      seatEl(i)?.querySelector(`[data-counter="dano-${dk.dataset.dk}"][data-delta="${dk.dataset.dd}"]`)?.click();
      navigator.vibrate?.(Number(dk.dataset.dd) > 0 ? 12 : 6);
      const half = dk.closest(".fs-dmg-half");
      requestAnimationFrame(() => { fillDmg(i); const again = overlay.querySelector(`.fs-dmg-layer [data-dk="${dk.dataset.dk}"][data-dd="${dk.dataset.dd}"]`); again?.closest(".fs-dmg-half")?.classList.add(Number(dk.dataset.dd) > 0 ? "bump" : "drop"); });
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
    const ex = e.target.closest("[data-ex]");
    if (ex) {
      const key = ex.dataset.ex;
      extras[key][i] = Math.max(0, (extras[key][i] || 0) + Number(ex.dataset.sd));
      saveExtras(); fillSheet(i, true); sync(); navigator.vibrate?.(8);
      return true;
    }
    const tg = e.target.closest("[data-toggle]");
    if (tg) {
      const key = tg.dataset.toggle;
      extras[key] = extras[key] === i ? -1 : i;
      saveExtras(); fillSheet(i, true); sync();
      return true;
    }
    const open = e.target.closest("[data-open]");
    if (open) { closeSheets(); seatEl(i)?.querySelector(`[data-${open.dataset.open}]`)?.click(); return true; }
    return !!e.target.closest(".fs-sheet, .fs-dmg");
  }

  // ---------- Vida: toque = 1, segurar = 10 ----------
  function change(i, d) {
    const step = Math.abs(d) >= 5 ? 5 * Math.sign(d) : d, btn = seatEl(i)?.querySelector(`[data-counter="vida"][data-delta="${step}"]`);
    if (!btn) return;
    for (let k = 0; k < Math.abs(d) / Math.abs(step); k++) btn.click();
    const seat = overlay.querySelector(`.fs-seat[data-i="${i}"]`);
    const state = deltas.get(i) || { sum: 0, t: 0 };
    state.sum += d;
    clearTimeout(state.t);
    const badge = $(".fs-delta", seat);
    badge.textContent = (state.sum > 0 ? "+" : "") + state.sum;
    badge.dataset.sign = state.sum < 0 ? "neg" : "pos";
    badge.classList.add("show");
    state.t = setTimeout(() => { badge.classList.remove("show"); deltas.delete(i); }, 1800);
    deltas.set(i, state);
    navigator.vibrate?.(Math.abs(d) > 1 ? 20 : 8);
  }
  function press(e) {
    if (e.target.closest(".fs-seat.sheet-open")) return;
    const zone = e.target.closest(".fs-zone");
    if (!zone) return;
    e.preventDefault();
    const i = Number(zone.closest(".fs-seat").dataset.i), d = Number(zone.dataset.d);
    let held = false, timer = setTimeout(function repeat() { held = true; change(i, d * 10); timer = setTimeout(repeat, 650); }, 500);
    const stop = () => {
      clearTimeout(timer);
      if (!held) change(i, d);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", cancel);
    };
    const cancel = () => { held = true; stop(); };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", cancel);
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
  function fmt(ms) { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(r).padStart(2, "0"); }
  function elapsed() { return clock ? (clock.paused ? clock.acc : clock.acc + Date.now() - clock.since) : 0; }
  function startClock() { if (!clock) { clock = { acc: 0, since: Date.now(), paused: false }; saveClock(); } clearInterval(clockTimer); clockTimer = setInterval(tickClock, 1000); tickClock(); }
  function tickClock() { const b = overlay && $(".fs-clock", overlay); if (!b) return; b.textContent = fmt(elapsed()); b.classList.toggle("paused", Boolean(clock?.paused)); }
  function toggleClock() { if (!clock) return startClock(); if (clock.paused) { clock.since = Date.now(); clock.paused = false; } else { clock.acc = elapsed(); clock.paused = true; } saveClock(); tickClock(); }

  function click(e) {
    if (seatClick(e)) return;
    const m = $(".fs-menu", overlay), act = e.target.closest("[data-fs]")?.dataset.fs;
    if (!act) { if (!m.hidden && !e.target.closest(".fs-menu")) m.hidden = true; closeSheets(); return; }
    if (act !== "more") m.hidden = true;
    if (act === "more") { m.hidden = !m.hidden; $('[data-fs="more"]', overlay).setAttribute("aria-expanded", String(!m.hidden)); status(); }
    if (act === "undo") document.getElementById("undo-life")?.click();
    if (act === "roll") rollFirst();
    if (act === "clock") toggleClock();
    if (act === "rotate") { rotate = !rotate; localStorage.setItem(ROT_KEY, rotate ? "on" : "off"); render(); }
    if (act === "reset") document.getElementById("reset-life")?.click();
    if (act === "details") { close(); grid.scrollIntoView({ block: "start" }); }
    if (act === "exit") close();
  }

  function open() {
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
    if (!overlay) return;
    observer?.disconnect();
    clearInterval(clockTimer);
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
