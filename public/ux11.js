"use strict";
/* 1.1 — Pente fino de UX.
   1) Seletores curtos viram botões segmentados (um toque, tudo à vista). O <select> original continua
      no DOM, acessível e sincronizado, então a lógica existente não muda.
   2) Cartões e painéis entram com uma animação leve ao aparecer na tela; cada rota troca com fade.
   Tudo respeita prefers-reduced-motion. */
(() => {
  const SEGMENTED = ["draw-type", "draw-odd", "player-count", "kingdom-count", "room-count", "online-count", "tournament-format", "tournament-type", "match-mode"];
  const groups = [];
  function enhance(select) {
    if (!select || select.dataset.segmented) return;
    select.dataset.segmented = "1";
    const group = document.createElement("div");
    group.className = "segmented";
    group.setAttribute("role", "radiogroup");
    const label = select.closest("label");
    const name = label ? label.firstChild?.textContent?.trim() : select.id;
    if (name) group.setAttribute("aria-label", name);
    [...select.options].forEach(opt => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.dataset.value = opt.value;
      b.textContent = opt.textContent.replace(/ jogadores$/, "");
      b.addEventListener("click", () => {
        if (select.disabled || select.value === opt.value) return;
        select.value = opt.value;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
        sync();
      });
      group.append(b);
    });
    group.addEventListener("keydown", e => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (!(e.key in keys)) return;
      e.preventDefault();
      const opts = [...group.children], i = opts.findIndex(b => b.dataset.value === select.value);
      const next = opts[(i + keys[e.key] + opts.length) % opts.length];
      next.click();
      next.focus();
    });
    select.classList.add("segmented-source");
    select.setAttribute("tabindex", "-1");
    select.setAttribute("aria-hidden", "true");
    select.after(group);
    if (label) label.classList.add("has-segmented");
    groups.push([select, group]);
  }
  function sync() {
    for (const [select, group] of groups) for (const b of group.children) {
      const on = b.dataset.value === select.value;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      b.disabled = select.disabled;
    }
  }
  SEGMENTED.forEach(id => enhance(document.getElementById(id)));
  sync();
  // Some tools restore saved values without firing events: keep the buttons honest.
  document.addEventListener("change", sync, true);
  document.addEventListener("click", () => requestAnimationFrame(sync), true);
  window.addEventListener("hashchange", () => setTimeout(sync, 0));
  setTimeout(sync, 300);

  // Entrada suave dos cartões
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const targets = ".tool-door,.guild-room-door,.game-card,.achievement,.iceberg>div,.pwa-panel,.session-card,.draw-form,.draw-result-panel,.member-card,.tile";
  if (!reduce.matches && "IntersectionObserver" in window) {
    document.documentElement.classList.add("ux-reveal");
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in-view"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -6% 0px" });
    const watch = () => document.querySelectorAll(targets).forEach((el, i) => {
      if (el.dataset.reveal) return;
      el.dataset.reveal = "1";
      el.style.setProperty("--reveal-delay", (i % 6) * 45 + "ms");
      io.observe(el);
    });
    watch();
    new MutationObserver(() => watch()).observe(document.getElementById("main") || document.body, { childList: true, subtree: true });
  }
  // Troca de rota com fade
  window.addEventListener("hashchange", () => {
    const page = document.querySelector(".page:not([hidden])");
    if (!page || reduce.matches) return;
    page.classList.remove("page-enter");
    void page.offsetWidth;
    page.classList.add("page-enter");
  });
})();
