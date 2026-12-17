"use strict";
/* Mesa em tela cheia (1.0): contador de Commander ocupando a tela toda, com a tela sempre ligada.
   Usa os botões e o estado do contador existente (#life-grid), então histórico, desfazer,
   eliminações, Kingdoms e salvamento continuam os mesmos. */
(() => {
  const grid = document.getElementById("life-grid");
  const panel = grid?.closest("article") || document.getElementById("panel");
  if (!grid || !panel) return;
  const $ = (sel, root = document) => root.querySelector(sel);
  const ROT_KEY = "scb-fullscreen-rotate-v1";
  let overlay = null, lock = null, wanted = false, observer = null, rotate = localStorage.getItem(ROT_KEY) !== "off";
  const deltas = new Map();

  // Botão principal, antes de tudo no contador
  const start = document.createElement("button");
  start.type = "button";
  start.className = "btn primary fs-start";
  start.innerHTML = '<span aria-hidden="true">⛶</span> Jogar em tela cheia <small>tela sempre ligada</small>';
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
    s.textContent = lock ? "☀ Tela ligada" : navigator.wakeLock ? "Tela ligada indisponível agora" : "Este navegador não mantém a tela ligada: ajuste o tempo de bloqueio do celular";
    s.dataset.ok = String(Boolean(lock));
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && wanted && overlay) keepAwake(); });

  function seats() { return [...grid.querySelectorAll(":scope > [data-seat]")]; }
  function layout(n) {
    // ângulo de cada lugar para jogadores em volta do celular deitado na mesa
    if (!rotate) return Array(n).fill(0);
    return { 1: [0], 2: [180, 0], 3: [180, 90, 270], 4: [90, 270, 90, 270], 5: [180, 90, 270, 90, 270], 6: [90, 270, 90, 270, 90, 270] }[n] || Array(n).fill(0);
  }

  function build() {
    overlay = document.createElement("div");
    overlay.className = "fs-table";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Mesa em tela cheia");
    overlay.innerHTML = '<div class="fs-seats"></div><div class="fs-hub"><button type="button" class="fs-hub-btn" aria-expanded="false" aria-label="Menu da mesa"><img src="assets/edicao/brasao.webp" alt="" width="44" height="44"></button><div class="fs-menu" hidden><p class="fs-wake" role="status"></p><button type="button" data-fs="undo">↶ Desfazer</button><button type="button" data-fs="rotate"></button><button type="button" data-fs="details">Veneno e dano de comandante</button><button type="button" data-fs="exit">✕ Sair da tela cheia</button></div></div>';
    document.body.append(overlay);
    overlay.addEventListener("pointerdown", press);
    overlay.addEventListener("click", menu);
    overlay.addEventListener("contextmenu", e => e.preventDefault());
    overlay.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    render();
    observer = new MutationObserver(() => requestAnimationFrame(sync));
    observer.observe(grid, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-eliminated", "style"] });
  }

  function render() {
    const list = seats(), n = list.length, angles = layout(n);
    const box = $(".fs-seats", overlay);
    box.dataset.count = String(n);
    box.dataset.rotate = String(rotate);
    box.innerHTML = list.map((el, i) => {
      const art = el.querySelector(".seat-art img")?.getAttribute("src");
      return `<section class="fs-seat" data-i="${i}" data-angle="${angles[i]}" style="--seat-color:${el.style.getPropertyValue("--seat-color") || "#c8a05a"}">
        ${art ? `<img class="fs-art" src="${art.replace(/"/g, "&quot;")}" alt="" decoding="async">` : ""}
        <div class="fs-inner">
          <div class="fs-name"></div>
          <button type="button" class="fs-zone fs-minus" data-d="-1" aria-label="Remover 1 de vida"><span aria-hidden="true">−</span></button>
          <div class="fs-life" aria-live="polite"></div>
          <button type="button" class="fs-zone fs-plus" data-d="1" aria-label="Adicionar 1 de vida"><span aria-hidden="true">+</span></button>
          <div class="fs-delta" aria-hidden="true"></div>
          <div class="fs-extra"></div>
        </div></section>`;
    }).join("");
    $('[data-fs="rotate"]', overlay).textContent = rotate ? "Todos de frente" : "Lugares em volta da mesa";
    sizeSeats();
    sync();
  }

  function sizeSeats() {
    // lugares girados 90° trocam largura e altura do conteúdo
    overlay?.querySelectorAll(".fs-seat").forEach(seat => {
      const inner = $(".fs-inner", seat), r = seat.getBoundingClientRect(), side = ["90", "270"].includes(seat.dataset.angle);
      inner.style.width = (side ? r.height : r.width) + "px";
      inner.style.height = (side ? r.width : r.height) + "px";
    });
  }
  window.addEventListener("resize", () => overlay && sizeSeats());

  function sync() {
    if (!overlay) return;
    const list = seats();
    if (list.length !== overlay.querySelectorAll(".fs-seat").length) return render();
    list.forEach((el, i) => {
      const seat = overlay.querySelector(`.fs-seat[data-i="${i}"]`);
      const name = el.querySelector("[data-player]")?.value || `Jogador ${i + 1}`;
      const life = el.querySelector('[data-value="vida"]')?.textContent ?? "";
      const poison = Number(el.querySelector('[data-value="veneno"]')?.textContent || 0);
      const cmd = [...el.querySelectorAll('[data-value^="dano-"]')].map(x => Number(x.textContent || 0));
      $(".fs-name", seat).textContent = name;
      $(".fs-life", seat).textContent = life;
      $(".fs-minus", seat).setAttribute("aria-label", `Remover 1 de vida de ${name}`);
      $(".fs-plus", seat).setAttribute("aria-label", `Adicionar 1 de vida de ${name}`);
      const extra = [poison ? `☠ ${poison}/10` : "", Math.max(0, ...cmd) ? `⚔ ${Math.max(...cmd)}/21` : ""].filter(Boolean).join("  ");
      $(".fs-extra", seat).textContent = extra;
      seat.dataset.out = el.dataset.eliminated === "true" ? "true" : "false";
    });
  }

  function change(i, d) {
    const btn = grid.querySelector(`[data-seat="${i}"] [data-counter="vida"][data-delta="${d}"]`);
    if (!btn) return;
    btn.click();
    const seat = overlay.querySelector(`.fs-seat[data-i="${i}"]`);
    const state = deltas.get(i) || { sum: 0, t: 0 };
    state.sum += d;
    clearTimeout(state.t);
    const badge = $(".fs-delta", seat);
    badge.textContent = (state.sum > 0 ? "+" : "") + state.sum;
    badge.dataset.sign = state.sum < 0 ? "neg" : "pos";
    badge.classList.add("show");
    state.t = setTimeout(() => { badge.classList.remove("show"); deltas.delete(i); }, 1600);
    deltas.set(i, state);
    navigator.vibrate?.(8);
  }

  // toque = ±1; segurar = repete (±1 e depois ±5 rápido)
  function press(e) {
    const zone = e.target.closest(".fs-zone");
    if (!zone) return;
    e.preventDefault();
    const i = Number(zone.closest(".fs-seat").dataset.i), d = Number(zone.dataset.d);
    change(i, d);
    let count = 0, timer = setTimeout(function repeat() { count++; change(i, count > 8 ? d * 5 : d); timer = setTimeout(repeat, count > 8 ? 300 : 140); }, 450);
    const stop = () => { clearTimeout(timer); window.removeEventListener("pointerup", stop); window.removeEventListener("pointercancel", stop); };
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  function menu(e) {
    const hub = e.target.closest(".fs-hub-btn");
    const m = $(".fs-menu", overlay);
    if (hub) { m.hidden = !m.hidden; hub.setAttribute("aria-expanded", String(!m.hidden)); status(); return; }
    const act = e.target.closest("[data-fs]")?.dataset.fs;
    if (!act) { if (!m.hidden && !e.target.closest(".fs-menu")) m.hidden = true; return; }
    if (act === "undo") document.getElementById("undo-life")?.click();
    if (act === "rotate") { rotate = !rotate; localStorage.setItem(ROT_KEY, rotate ? "on" : "off"); render(); }
    if (act === "details") { close(); grid.scrollIntoView({ block: "start" }); }
    if (act === "exit") close();
    if (act !== "undo") m.hidden = true;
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
    $(".fs-hub-btn", overlay).focus({ preventScroll: true });
  }
  function close() {
    if (!overlay) return;
    observer?.disconnect();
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
