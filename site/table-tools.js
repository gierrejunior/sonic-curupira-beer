"use strict";
// Uma única fonte de verdade para os pontos. As ações compostas entram no mesmo Desfazer.
window.initTableTools = function ({
  storage,
  escape: esc,
  visible,
  currentState,
  profile,
  change,
  applyProfile,
}) {
  const pm = !!window.PM?.terrenos;
  const brand = pm ? "Preconmander" : "Sonic Curupira Beer";
  const $ = (selector, root = document) => root?.querySelector(selector);
  const fresh = () => ({
    id: Date.now(),
    order: [0, 1, 2, 3, 4, 5, 6, 7],
    log: [],
    counts: {},
    turn: null,
    world: {},
    times: {},
    round: 0,
  });
  let game = storage.get("journal-v1", null) || fresh(),
    presets = storage.get("decks-v1", []);
  let initial = storage.get("starting-life", 40),
    pending,
    board,
    api,
    source = 0,
    screen = "",
    lastView,
    result,
    audio;
  const dlg = document.createElement("dialog");
  dlg.className = "mt-panel" + (pm ? "" : " mt-sonic");
  document.body.append(dlg);
  const state = () => currentState().players;
  const seat = (i) => $('[data-i="' + i + '"].fs-seat', board);
  const id = (i) => game.order[i];
  const alive = () =>
    state()
      .filter((p) => !p.eliminado)
      .map((p) => p.seat);
  const name = (i) => state()[i]?.nome || "Jogador " + (i + 1);
  const stamp = () => api?.elapsed() ?? game.log.at(-1)?.time ?? 0;
  const fmt = (ms) => Math.floor(ms / 60000) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0");
  const save = () => {
    if (!storage.set("journal-v1", game)) notice("Sem espaço para salvar o histórico.");
  };
  function notice(text) {
    let n = $(".mt-toast");
    if (!n) {
      n = document.createElement("div");
      n.className = "mt-toast";
      n.role = "status";
      document.body.append(n);
    }
    n.textContent = text;
    clearTimeout(n.timer);
    n.timer = setTimeout(() => n.remove(), 2800);
  }
  function snapshot() {
    return state().map((p) => ({
      id: id(p.seat),
      life: p.vida,
      poison: p.veneno,
      out: p.eliminado,
      cmd: Math.max(0, ...Object.values(p.dano)),
    }));
  }
  function before(label, hit) {
    pending = {
      label,
      time: stamp(),
      turn: game.round,
      prior: snapshot(),
      hit: hit && { ...hit, source: id(hit.source) },
    };
    return {
      extras: api?.extras(),
      id: game.id,
      length: game.log.length,
      counts: game.counts,
      turn: game.turn,
      times: game.times,
      round: game.round,
      world: game.world,
    };
  }
  function restore(checkpoint) {
    pending = null;
    delete game.savedLength;
    if (checkpoint?.id !== game.id) return;
    const { length, extras, ...prev } = checkpoint;
    if (extras) api?.setExtras(extras);
    game.log.length = Math.min(length, game.log.length);
    Object.assign(game, prev);
  }
  function record() {
    if (pending) {
      delete game.savedLength;
      const after = snapshot();
      if (pending.label.startsWith("Turno ")) pending.turn = game.round;
      game.log.push({ ...pending, after });
      for (const p of after) {
        const prior = pending.prior.find((x) => x.id === p.id),
          i = game.order.indexOf(p.id);
        if (!prior) continue;
        if (p.out !== prior.out) burst(i, p.out ? "fall" : "rise");
        else if (p.life > prior.life && !pending.hit?.damage) burst(i, "heal");
      }
      pending = null;
    }
    if (game.turn && !state()[game.order.indexOf(game.turn.id)]) stopTurn();
    save();
    tick();
  }
  document.addEventListener("commander-swapped", ({ detail: { a, b } }) => {
    [game.order[a], game.order[b]] = [id(b), id(a)];
  });
  function newJournal() {
    if (game.log.length && game.savedLength !== game.log.length)
      archive(summary()).catch(() => notice("Não foi possível arquivar esta partida."));
    game = fresh();
    pending = null;
    save();
    tick();
  }
  document.addEventListener("commander-reset", newJournal, true);
  document.addEventListener("scb-new-match", () => {
    if (game.log.length || game.turn) newJournal();
  });
  // Cada partida é uma entrada separada. O diário em curso continua no armazenamento da mesa.
  function archive(item) {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(pm ? "pm-partidas" : "scb-partidas", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("matches", { keyPath: "id" });
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result,
          tx = db.transaction("matches", item ? "readwrite" : "readonly"),
          store = tx.objectStore("matches");
        const read = item ? store.put(item) : store.getAll();
        tx.oncomplete = () => {
          resolve(read.result);
          db.close();
        };
        tx.onabort = () => {
          reject(tx.error);
          db.close();
        };
      };
    });
  }
  function timeFor(key) {
    return (game.times[key] || 0) + (game.turn?.id === key ? Math.max(0, stamp() - game.turn.start) : 0);
  }
  function stopTurn() {
    if (game.turn) game.times[game.turn.id] = timeFor(game.turn.id);
    game.turn = null;
  }
  function nextTurn(i) {
    const prev = game.turn ? game.order.indexOf(game.turn.id) : -1;
    if (i == null) {
      // A ordem segue a posição física das cadeiras, inclusive nas cabeceiras.
      const angle = (j) => {
        const p = center(j);
        return Math.atan2(p.y - innerHeight / 2, p.x - innerWidth / 2);
      };
      const list = state()
        .map((p) => p.seat)
        .sort((a, b) => angle(a) - angle(b));
      const start = list.indexOf(prev) + 1,
        playing = alive();
      i = [...list.slice(start), ...list.slice(0, start)].find((j) => playing.includes(j));
    }
    if (i == null) return;
    change("Turno " + (game.round + 1) + " · " + name(i), () => {
      stopTurn();
      game.turn = { id: id(i), start: stamp() };
      game.round++;
      if (game.world.storm) game.world.storm = 0;
    });
    transfer("turn", prev, i);
    dlg.close();
  }
  function tick() {
    if (!board) return;
    board.dataset.sky = game.world.sky || "";
    for (const node of board.querySelectorAll(".fs-seat")) {
      const i = Number(node.dataset.i),
        active = game.turn?.id === id(i);
      node.classList.toggle("mt-active", active);
      let pass = $(".mt-pass", node);
      if (!active) {
        pass?.remove();
        continue;
      }
      if (!pass) {
        pass = document.createElement("button");
        pass.type = "button";
        pass.className = "mt-pass";
        pass.title = "Passar turno";
        pass.onclick = (e) => {
          e.stopPropagation();
          nextTurn();
        };
        $(".fs-inner", node).append(pass);
      }
      pass.textContent = fmt(Math.max(0, stamp() - game.turn.start)) + " ➜";
      pass.setAttribute("aria-label", "Passar turno de " + name(i) + " · " + pass.textContent);
    }
    dlg
      .querySelectorAll("[data-clock]")
      .forEach((n) => (n.textContent = fmt(timeFor(Number(n.dataset.clock)))));
  }
  const button = (action, text, cls = "", attrs = "") =>
    `<button type="button" data-mt="${action}" class="${cls}" ${attrs}>${text}</button>`;
  const link = (k, text, sub) =>
    button(k, `<span>${text}<small>${sub}</small></span><b aria-hidden="true">›</b>`, "mt-link");
  const select = (i, key = "player") =>
    `<select name="${key}" aria-label="Escolher jogador">${state()
      .map(
        (p) =>
          `<option value="${p.seat}" ${i === p.seat ? "selected" : ""}>${esc(p.nome)}${p.eliminado ? " · eliminado" : ""}</option>`,
      )
      .join("")}</select>`;
  const check = (key, text, checked = false) =>
    `<label class="mt-check"><input type="checkbox" name="${key}" ${checked ? "checked" : ""}>${text}</label>`;
  function panel(title, body, back = "tools") {
    dlg.innerHTML = `<header class="mt-top">${back ? button(back, "←", "", "aria-label='Voltar'") : ""}<h2>${esc(title)}</h2>${button("close", "×", "", "aria-label='Fechar'")}</header><div class="mt-body">${body}</div><p class="mt-msg" role="status"></p>`;
    dlg.setAttribute("aria-label", title);
    if (!dlg.open) dlg.showModal();
    $(".mt-body", dlg).scrollTop = 0;
    tick();
  }
  const msg = (t) => {
    const n = $(".mt-msg", dlg);
    if (n) n.textContent = t;
  };
  const counts = () => game.counts[id(source)] || {};
  function show(page, i = source) {
    if (!visible()[i]) i = 0;
    source = i;
    screen = page;
    if (page === "tools")
      panel(
        "Ações da mesa",
        [
          link("attack", "Aplicar efeito", "Dano, vínculo com a vida ou dreno"),
          link(
            "turns",
            "Turnos e sorteio",
            game.turn
              ? "Turno " + game.round + " · " + esc(name(game.order.indexOf(game.turn.id)))
              : "Tempo por jogador e alvo aleatório",
          ),
          link("player", "Jogadores e decks", "Perfis, mana e marcadores extras"),
          link("world", "Variantes e efeitos globais", "Dia e noite, tempestade, planos e esquemas"),
          link("log", "Histórico e resultados", "Resumo, gráfico e partidas anteriores"),
          "<p>Atalho de combate · arraste o nome de um jogador até o alvo.</p>",
        ].join(""),
        "",
      );
    if (page === "player")
      panel(
        "Jogador",
        select(i) +
          link("attack", "Aplicar efeito", "Escolher um ou mais alvos") +
          link("decks", "Meus decks", "Guardar ou recuperar a arte e o enquadramento") +
          link("counters", "Mana e marcadores", "Fichas, radiação e contadores personalizados") +
          link("journey", "Aventuras", "Masmorras, Anel e bênção da cidade") +
          link("turns", "Turnos e sorteio", "Começar o turno ou sortear um oponente"),
      );
    if (page === "turns")
      panel(
        "Turnos e sorteio",
        `<p>${game.turn ? "Turno " + game.round + " · " + esc(name(game.order.indexOf(game.turn.id))) + " · " + (api.paused() ? "pausado" : "em andamento") : "Escolha quem começa. O relógio central também pausa os turnos."}</p>
   ${game.turn ? button("next", "Passar turno", "mt-gold") + button("stop", "Parar turnos") : ""}
   ${state()
     .map(
       (p) =>
         `<div class="mt-line"><span>${esc(p.nome)}<small data-clock="${id(p.seat)}"></small></span>${button("turn", p.eliminado ? "Eliminado" : "Dar turno", "", `data-i="${p.seat}" ${p.eliminado ? "disabled" : ""}`)}</div>`,
     )
     .join("")}
   <h3>Sortear oponente de</h3>${select(i)}${button("random", "Sortear entre os vivos")}<output class="mt-draw" aria-live="polite"></output>`,
      );
    if (page === "decks")
      panel(
        "Meus decks",
        `<p>${esc(name(i))} · ${esc(
          visible()
            [i].comandantes.filter(Boolean)
            .map((c) => c.name)
            .join(" + ") || "Sem comandante",
        )}</p>
    <form data-form="deck"><label>Nome do deck<input name="deck" maxlength="44" required placeholder="Ex. Meu deck de elfos"></label><button class="mt-gold">Salvar perfil e deck</button></form>
    <h3>Neste aparelho</h3>${presets.map((p, k) => `<div class="mt-line">${button("load", `<span>${esc(p.deck)}<small>${esc(p.nome)}</small></span>`, "mt-load", `data-i="${k}"`)}${button("remove", "×", "", `data-i="${k}" aria-label="Excluir deck ${esc(p.deck)}"`)}</div>`).join("") || "<p>Configure a arte pelo nome do jogador e salve um deck aqui.</p>"}`,
        "player",
      );
    if (page === "reset")
      panel(
        "Nova partida",
        `<form data-form="reset"><label>Vida inicial<input type="number" name="initial" min="1" max="9999" value="${initial}" required></label>
    <div class="mt-row">${[20, 25, 30, 40].map((n) => button("life", n, "", "data-i=" + n)).join("")}</div>
    <p>A partida atual vai para o histórico. Os nomes e as artes continuam na mesa.</p><button class="mt-gold">Iniciar nova partida</button></form>`,
        "",
      );
    if (page === "attack") attack();
    if (page === "counters") counters();
    if (page === "journey") journey();
    if (page === "world") world();
    if (page === "log") {
      result = summary();
      historyView();
    }
    if (page === "past") past();
    if (page === "result") results();
  }
  function commanderOptions() {
    const p = visible()[source],
      split = p.dividido || p.comandantes[1];
    return (
      '<option value="">Comum</option>' +
      [0, ...(split ? [1] : [])]
        .map(
          (k) =>
            `<option value="${source + 8 * k}">${esc(p.comandantes[k]?.name || "Comandante " + (k + 1))}</option>`,
        )
        .join("")
    );
  }
  function attack(target) {
    screen = "attack";

    panel(
      "Aplicar efeito",
      `<form data-form="hit">
    <label>Origem${select(source)}</label>
    <label>Efeito<select name="kind"><option value="damage">Dano</option><option value="drain">Drenar vida</option><option value="infect">Infectar · veneno em vez de vida</option><option value="heal">Ganhar vida</option></select></label>
    <label>Quantidade por alvo<input name="amount" type="number" required min="1" max="99999" value="1"></label>
    <div class="mt-row">${[1, 3, 5, 10, 21].map((n) => button("amount", n, "", "data-i=" + n)).join("")}</div>
    <div data-battle><label>Tipo de dano<select name="cmd">${commanderOptions()}</select></label>
    ${check("link", "Vínculo com a vida")}<details><summary>Tóxico</summary><label>Veneno adicional por alvo<input type="number" name="poison" min="0" max="99999" value="0"></label></details></div>
    <div class="mt-line"><h3>Alvos</h3>${button("all", "Todos os oponentes")}</div>
    ${state()
      .map(
        (q) =>
          `<label class="mt-check"><input type="checkbox" name="target" value="${q.seat}" ${q.eliminado ? "disabled" : (target != null ? q.seat === target : q.seat !== source) ? "checked" : ""}> ${esc(q.nome)} · ${q.vida}${q.eliminado ? " · eliminado" : ""}</label>`,
      )
      .join("")}
    <div class="mt-apply"><output class="mt-preview"></output><button class="mt-gold">Aplicar</button></div></form>`,
    );
    // Após um arraste, o navegador pode suprimir o primeiro click por proximidade
    // com o fim do gesto. Confirme apenas um toque curto iniciado e solto no botão.
    const submit = $(".mt-apply button", dlg);
    let start;
    submit.addEventListener(
      "touchstart",
      (e) => {
        start = e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true },
    );
    submit.addEventListener("touchcancel", () => {
      start = null;
    });
    submit.addEventListener(
      "touchend",
      (e) => {
        const end = e.changedTouches[0],
          first = start;
        start = null;
        if (!first || first.identifier !== end.identifier || e.touches.length) return;
        if (Math.hypot(end.clientX - first.clientX, end.clientY - first.clientY) > 12) return;
        if (document.elementFromPoint(end.clientX, end.clientY) !== submit || !e.cancelable) return;
        e.preventDefault();
        submit.form.requestSubmit(submit);
      },
      { passive: false },
    );
    if (target != null) $("[name=cmd]", dlg).value = String(source);
    preview();
  }
  function preview() {
    const f = $("form[data-form=hit]", dlg);
    if (!f) return;
    const v = new FormData(f),
      mode = v.get("kind"),
      battle = ["damage", "infect"].includes(mode);
    $("[data-battle]", f).hidden = !battle;
    const targets = v.getAll("target").map(Number),
      n = +v.get("amount"),
      poison = battle ? (mode === "infect" ? n : 0) + Number(v.get("poison")) : 0;
    const gain = mode === "drain" || (battle && v.has("link")) ? targets.length * n : 0;
    const cmd = battle && v.get("cmd") !== "" ? Number(v.get("cmd")) : null;
    const delta = mode === "infect" ? 0 : mode === "heal" ? n : -n;
    $("output", f).textContent = targets.length
      ? `${targets.length} ${targets.length === 1 ? "alvo" : "alvos"} · ${delta > 0 ? "+" : ""}${delta} vida${poison ? " · +" + poison + " veneno" : ""}${cmd != null ? " · +" + n + " comandante" : ""}${gain ? " · " + name(source) + " ganha " + gain : ""}`
      : "Selecione ao menos um alvo.";
    return { targets, n, poison, gain, cmd, delta, mode };
  }
  function apply() {
    const { targets, n, poison, gain, cmd, delta, mode } = preview();
    if (!targets.length) return msg("Escolha quem recebe o efeito.");
    const list = visible(),
      from = source;
    const hits = targets.map((i) => api.watchHit(seat(i)));
    const label = { damage: "dano", drain: "dreno", infect: "infectar", heal: "cura" }[mode];
    change(
      `${name(from)} · ${label} ${n}${cmd != null ? " de comandante" : ""} → ${targets.map(name).join(", ")}${poison ? " · +" + poison + " veneno" : ""}${gain ? " · +" + gain + " vida" : ""}`,
      () => {
        for (const i of targets) {
          const p = list[i];
          p.vida += delta;
          p.veneno += poison;
          if (cmd != null) p.dano[cmd] = (p.dano[cmd] || 0) + n;
        }
        list[from].vida += gain;
      },
      {
        source: from,
        damage: ["damage", "infect"].includes(mode) ? n * targets.length : 0,
        poison: poison * targets.length,
        blow: mode === "heal" || mode === "drain" ? 0 : n,
      },
    );
    dlg.close();
    if (mode !== "heal") for (const hit of hits) hit();
    for (const i of targets) {
      if (gain) transfer("drain", i, from);
      else if (mode !== "heal") transfer("strike", from, i);
    }
  }

  const mana = ["Branca", "Azul", "Preta", "Vermelha", "Verde", "Incolor"];
  const resources = ["Tesouro", "Comida", "Pista", "Radiação"];
  function step(key, label, amount, limit = 9999) {
    return `<div class="mt-line"><span>${esc(label)}</span>${[-1, 1].map((n) => button("step", n < 0 ? "−" : "+", "", `data-key="${esc(key)}" data-i="${n}" aria-label="${n < 0 ? "Reduzir" : "Aumentar"} ${esc(label)}" ${(n < 0 ? !amount : amount >= limit) ? "disabled" : ""}`)).join(`<output>${amount || 0}</output>`)}</div>`;
  }
  function counters() {
    const c = counts();
    panel(
      "Recursos de " + name(source),
      `<h3>Mana disponível</h3><div class="mt-mana">${mana.map((m, i) => `<div style="--dot:${["#f9efca", "#73ccff", "#c8abcd", "#ff8965", "#6bdf9e", "#bfc5cc"][i]}">${step(m, m, c[m])}</div>`).join("")}</div>
   ${button("empty", "Esvaziar reserva")}<h3>Outros marcadores</h3>
   ${resources
     .concat(Object.keys(c).filter((k) => k.startsWith("+")))
     .map((k) => step(k, k.replace(/^\+/, ""), c[k]))
     .join("")}
   <form data-form="custom" class="mt-line"><input name="custom" required maxlength="24" placeholder="Novo marcador" aria-label="Nome do marcador"><button>Adicionar</button></form>`,
      "player",
    );
  }
  function setCount(key, value, label) {
    change(name(source) + " · " + label, () => {
      (game.counts[id(source)] ??= {})[key] = value;
    });
  }
  const queries = {
    dungeon: "t:dungeon",
    plane: "(t:plane or t:phenomenon) -t:planeswalker",
    scheme: "t:scheme",
  };
  const pools = {};
  async function cards(type) {
    if (pools[type]) return pools[type];
    const list = [];
    for (let page = 1; page <= 8; page++) {
      if (page > 1) await new Promise((r) => setTimeout(r, 250));
      const res = await fetch(
        "https://api.scryfall.com/cards/search?" + new URLSearchParams({ q: queries[type], page }),
        { signal: AbortSignal.timeout(12000) },
      );
      if (!res.ok) throw Error();
      const result = await res.json();
      for (const c of result.data) {
        const im = c.image_uris || c.card_faces?.[0]?.image_uris;
        if (im?.normal?.startsWith("https://cards.scryfall.io/"))
          list.push({ title: c.name, image: im.normal, id: c.id });
      }
      if (!result.has_more) break;
    }
    if (!list.length) throw Error();
    return (pools[type] = list);
  }
  function scan(c) {
    const img = `<img src="${esc(c.image)}" alt="${esc(c.title)}" referrerpolicy="no-referrer">`;
    return `<figure class="mt-scan">${screen === "plane" ? `<div class="mt-plane">${img}</div>` : img}<figcaption>${esc(c.title)} · Scryfall</figcaption></figure>`;
  }
  async function dungeonPicker() {
    const target = $(".mt-dungeons", dlg);
    target.textContent = "Buscando no Scryfall…";
    try {
      const list = await cards("dungeon");
      target.innerHTML = list
        .map((c, i) => button("dungeon", esc(c.title.split(" // ")[0]), "", "data-i=" + i))
        .join("");
    } catch {
      target.textContent = "Sem acesso ao Scryfall. Tente novamente com internet.";
    }
  }
  function journey() {
    const c = counts(),
      d = c.dungeon;
    panel(
      "Aventuras de " + name(source),
      `${step("ring", "O Anel tenta você", c.ring, 4)}
    <small>${["Escolha o portador ao ser tentado.", "Portador lendário e evasão", "Ao atacar, compre e descarte", "Bloqueador sacrificado após o combate", "Ao acertar um jogador, os oponentes perdem 3"][c.ring || 0]}</small>
    ${button("blessing", "Bênção da cidade · " + (c.blessing ? "Sim" : "Não"), "", "aria-pressed=" + !!c.blessing)}
    <h3>Masmorras · ${c.completed || 0} concluídas</h3>
    ${
      d
        ? `<p>Toque na sala em que está para mover o marcador.</p><button type="button" class="mt-map" data-mt="pin" aria-label="Marcar sala">${scan(d)}${d.point ? `<i style="left:${d.point.x}%;top:${d.point.y}%"></i>` : ""}</button>
    ${button("complete", "Concluir masmorra", "mt-gold")}${button("leave", "Sair da masmorra")}`
        : `<div class="mt-dungeons">${button("explore", "Escolher masmorra ou Cidade Baixa")}</div>`
    }`,
      "player",
    );
  }
  function world() {
    const w = game.world;
    panel(
      "Efeitos globais",
      `<div class="mt-row">${["", "day", "night"].map((k, i) => button("sky", ["Neutro", "☀ Dia", "☾ Noite"][i], "", `data-key="${k}" aria-pressed="${(w.sky || "") === k}"`)).join("")}</div>
    ${step("storm", "Tempestade", w.storm)}<small>Zera ao passar o turno.</small>
    ${link("plane", "Planechase", esc(w.plane?.title || "Viajar para um plano"))}
    ${link("scheme", "Archenemy", esc(w.scheme?.title || "Revelar um esquema"))}`,
    );
  }
  function variant(type) {
    screen = type;
    const plane = type === "plane",
      c = game.world[type];
    panel(
      plane ? "Planechase" : "Archenemy",
      `${c ? scan(c) : "<p>O baralho é embaralhado com as cartas disponíveis no Scryfall. Requer internet.</p>"}
    ${button("draw", plane ? "Viajar para outro plano" : "Revelar esquema", "mt-gold")}
    ${plane ? button("planar", "Rolar dado planar") + '<output class="mt-draw" aria-live="polite"></output>' : ""}`,
      "world",
    );
  }
  async function drawCard(b) {
    const type = screen;
    b.disabled = true;
    b.textContent = "Buscando no Scryfall…";
    try {
      const list = await cards(type);
      if (!b.isConnected || !dlg.open) return;
      const key = type + "Seen",
        seen = game.world[key] || [];
      let available = list.filter((c) => !seen.includes(c.id));
      const recycle = !available.length;
      if (recycle) available = list;
      const card = available[Math.floor(Math.random() * available.length)];
      change((type === "plane" ? "Plano · " : "Esquema · ") + card.title, () => {
        game.world[type] = card;
        game.world[key] = recycle ? [card.id] : [...seen, card.id];
      });
      variant(type);
    } catch {
      if (b.isConnected) {
        b.disabled = false;
        b.textContent = "Tentar novamente";
        msg("Não foi possível consultar o Scryfall. Confira a conexão.");
      }
    }
  }
  // Dados por identidade, inclusive quando os lugares mudam durante o jogo.
  function summary() {
    const players = state().map((p) => {
      const key = id(p.seat);
      const values = [],
        stats = {
          gain: 0,
          taken: 0,
          dealt: 0,
          poison: 0,
          high: p.vida,
          blow: 0,
          fallen: 0,
          survivor: false,
        };
      game.log.forEach((e, k) => {
        const a = e.prior.find((x) => x.id === key),
          b = e.after.find((x) => x.id === key);
        if (!a || !b) return;
        if (!values.length) values.push(a.life);
        values.push(b.life);
        stats.high = Math.max(stats.high, a.life, b.life);
        if (b.out && !a.out) stats.fallen = k + 1;
        if (!b.out) {
          stats.fallen = 0;
          if (b.cmd === 20) stats.survivor = true;
        }
        const diff = b.life - a.life;
        if (diff > 0 && !(e.hit?.damage < 0)) stats.gain += diff;
        if (diff < 0) stats.taken -= diff;
        if (e.hit?.source === key) {
          stats.dealt += e.hit.damage || 0;
          stats.poison += e.hit.poison || 0;
          stats.blow = Math.max(stats.blow, e.hit.blow ?? e.hit.damage ?? 0);
        }
      });
      if (!values.length) values.push(p.vida);
      return {
        key,
        name: p.nome,
        life: p.vida,
        out: p.eliminado,
        color: p.cor,
        art: p.comandantes.find((c) => c?.art)?.art,
        cmd: p.comandantes
          .filter(Boolean)
          .map((c) => c.name)
          .join(" + "),
        time: timeFor(key),
        values,
        ...stats,
      };
    });
    const standing = players.filter((p) => !p.out);
    return {
      players,
      log: game.log,
      id: game.id,
      duration: stamp(),
      winner: Object.hasOwn(game, "winner") ? game.winner : standing.length === 1 ? standing[0].key : null,
    };
  }
  function graph(players) {
    const all = players.flatMap((p) => p.values),
      lo = Math.min(0, ...all),
      hi = Math.max(1, ...all);
    return `<div class="mt-chart"><svg role="img" aria-label="Evolução da vida por ação, de ${lo} a ${hi}" viewBox="0 0 360 126"><g fill="#c0c9ce" font-size="11"><text x="0" y="14">${hi}</text><text x="0" y="120">${lo}</text></g>${[10, 62, 116].map((y) => `<path d="M32 ${y}H356" stroke="#ffffff25"/>`).join("")}${players.map((p) => `<polyline fill="none" stroke="${esc(p.color)}" stroke-width="2.5" stroke-linejoin="round" points="${p.values.map((n, i) => 32 + (324 * i) / Math.max(1, p.values.length - 1) + "," + (116 - (106 * (n - lo)) / (hi - lo))).join(" ")}"/>`).join("")}</svg></div>`;
  }
  function historyView() {
    screen = "log";
    lastView = false;
    panel(
      "Histórico e resultados",
      `<div class="mt-row">${button("result", "Resumo", "mt-gold")}${button("past", "Partidas salvas")}</div>${timeline(result)}`,
    );
  }
  function timeline(item) {
    return `<h3>Registro · ${item.log.length} ações</h3>${
      item.log
        .slice()
        .reverse()
        .map(
          (e) =>
            `<div class="mt-event"><small>${fmt(e.time)} ${e.turn ? " · turno " + e.turn : ""}</small>${esc(e.label)}</div>`,
        )
        .join("") || "<p>Os ajustes desta partida aparecerão aqui.</p>"
    }`;
  }
  async function past() {
    panel("Partidas salvas", "<p>Carregando…</p>", "log");
    try {
      const items = (await archive()).reverse();
      if (screen !== "past") return;
      panel(
        "Partidas salvas",
        items
          .map((item, i) =>
            link(
              "saved",
              esc(item.players.find((p) => p.key === item.winner)?.name || "Sem vencedor definido"),
              new Date(item.id).toLocaleString("pt-BR") + " · " + fmt(item.duration),
            ),
          )
          .join("") || "<p>Nenhuma partida arquivada neste aparelho.</p>",
        "log",
      );
      dlg.querySelectorAll("[data-mt=saved]").forEach((n, i) => {
        n.onclick = (e) => {
          e.stopPropagation();
          result = items[i];
          lastView = true;
          results();
        };
      });
    } catch {
      msg("Histórico indisponível neste navegador.");
    }
  }
  function titles() {
    const awards = [],
      list = result.players;
    for (const [label, key] of [
      ["Saco de Pancadas", "taken"],
      ["Vampiro", "gain"],
      ["Arqui-inimigo", "dealt"],
    ]) {
      const top = Math.max(...list.map((p) => p[key]));
      if (top > 0)
        awards.push([
          label,
          list
            .filter((p) => p[key] === top)
            .map((p) => p.name)
            .join(", "),
        ]);
    }
    const winner = list.find((p) => p.key === result.winner);
    if (winner?.values.includes(1)) awards.push(["Imortal", winner.name]);
    for (const p of list) if (p.survivor && !p.out) awards.push(["Sobrevivente", p.name]);
    return awards;
  }
  function results() {
    screen = "result";
    const { players, duration, winner } = result,
      w = players.find((p) => p.key === winner);
    panel(
      "Resumo · " + fmt(duration),
      `${w ? `<div class="mt-win">${w.art?.startsWith("https://cards.scryfall.io/") ? `<img alt="" referrerpolicy="no-referrer" src="${esc(w.art)}">` : ""}<span>Vitória<br><b>${esc(w.name)}</b><br>${esc(w.cmd)}</span></div>` : ""}
   <label>Vencedor<select name="winner"><option value="">Sem vencedor definido</option>${players.map((p) => `<option value="${p.key}" ${winner === p.key ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
   <div class="mt-row">${button("archive", "Salvar resultado", "mt-gold")}${button("image", "Compartilhar")}</div>
   <h3>Vida ao longo da partida</h3>${graph(players)}
   ${players
     .map(
       (
         p,
       ) => `<div class="mt-stat" style="border-color:${esc(p.color)}"><strong>${esc(p.name)} · ${p.life} de vida</strong>
   <small>${esc(p.cmd)} ${p.out ? "· Eliminado" : ""}</small>
   Máxima ${p.high} · Ganho ${p.gain} · Maior golpe ${p.blow}<br>Dano causado ${p.dealt} · Veneno dado ${p.poison}${p.time ? " · " + fmt(p.time) : ""}</div>`,
     )
     .join("")}
   <small>Dano e veneno causados contam apenas ações com origem identificada.</small>
   <h3>Ordem de eliminação</h3><p>${esc(
     players
       .filter((p) => p.out && p.fallen)
       .sort((a, b) => a.fallen - b.fallen)
       .map((p) => p.name)
       .join(" → ") || "Nenhuma eliminação registrada",
   )}</p>
   ${
     pm
       ? ""
       : titles()
           .map(([title, n]) => `<p><b>${title}</b> · ${esc(n)}</p>`)
           .join("")
   }
   ${lastView ? timeline(result) : ""}`,
      lastView ? "past" : "log",
    );
  }
  async function image() {
    const c = document.createElement("canvas"),
      ctx = c.getContext("2d"),
      list = result.players,
      w = list.find((p) => p.key === result.winner);
    c.width = 1080;
    c.height = 420 + list.length * 125;
    const bg = ctx.createLinearGradient(0, 0, c.width, c.height);
    bg.addColorStop(0, pm ? "#183553" : "#204737");
    bg.addColorStop(1, "#060d17");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
    function line(t, y, size, color = "#fff") {
      ctx.fillStyle = color;
      ctx.font = "bold " + size + "px system-ui";
      ctx.fillText(t, 65, y, 945);
    }
    const gold = "#f5c97a";
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, c.width - 48, c.height - 48);
    line(brand.toUpperCase() + "   ✦   " + fmt(result.duration), 100, 36, gold);
    line(w ? "Vitória de " + w.name : "Resumo da mesa", 195, 68);
    line(w?.cmd || "Commander", 253, 34, gold);
    list.forEach((p, i) => {
      const y = 360 + i * 125;
      line(p.name + "   ·   " + p.life + " de vida" + (p.out ? "   ·   Eliminado" : ""), y, 41);
      line(
        "Máxima " +
          p.high +
          "    Dano causado " +
          p.dealt +
          "    Veneno " +
          p.poison +
          "    Maior golpe " +
          p.blow,
        y + 48,
        30,
        "#c7dfde",
      );
    });
    // Preserve o gesto de compartilhamento também nos navegadores móveis.
    const png = c.toDataURL("image/png");
    const bytes = Uint8Array.from(atob(png.split(",")[1]), (ch) => ch.charCodeAt(0));
    const file = new File([bytes], "partida.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: brand });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = png;
    a.download = file.name;
    dlg.append(a);
    a.click();
    a.remove();
  }

  dlg.addEventListener("change", (e) => {
    const input = e.target;
    if (input.name === "player" && screen === "attack") {
      const f = input.form;
      source = +input.value;
      f.elements.cmd.innerHTML = commanderOptions();
      for (const t of f.querySelectorAll("[name=target]"))
        t.checked =
          !t.disabled && (f.elements.kind.value === "heal" ? +t.value === source : +t.value !== source);
      preview();
    } else if (input.name === "player") show(screen, +input.value);
    if (input.name === "winner") {
      result.winner = input.value === "" ? null : +input.value;
      results();
    }
    if (input.name === "kind") {
      for (const t of dlg.querySelectorAll("[name=target]"))
        t.checked = !t.disabled && (input.value === "heal" ? +t.value === source : +t.value !== source);
      preview();
    }
  });
  dlg.addEventListener("input", preview);
  dlg.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target,
      v = new FormData(f);
    if (f.dataset.form === "hit") apply();
    if (f.dataset.form === "reset") {
      const prev = initial;
      initial = +v.get("initial");
      const id = game.id;
      $("#reset-life").click();
      if (id === game.id) {
        initial = prev;
        return;
      }
      storage.set("starting-life", initial);
      dlg.close();
    }
    if (f.dataset.form === "deck") {
      const deck = v.get("deck").trim();
      if (!deck) return msg("Dê um nome ao deck.");
      const p = visible()[source],
        nome = name(source);
      const next = [
        { deck, nome, ...profile(p, source) },
        ...presets.filter((d) => d.deck !== deck || d.nome !== nome),
      ];
      if (!storage.set("decks-v1", next)) return msg("Sem espaço para salvar o deck.");
      presets = next;
      show("decks");
      msg("Deck salvo neste aparelho.");
    }
    if (f.dataset.form === "custom") {
      const k = v.get("custom").trim();
      if (!k) return;
      setCount("+" + k, (counts()["+" + k] || 0) + 1, k + " +1");
      show("counters");
    }
  });
  dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-mt]");
    if (!b) return;
    const k = b.dataset.mt,
      i = Number(b.dataset.i),
      key = b.dataset.key;
    if (
      [
        "player",
        "decks",
        "tools",
        "attack",
        "turns",
        "counters",
        "journey",
        "world",
        "log",
        "past",
        "result",
      ].includes(k)
    )
      return show(k);
    switch (k) {
      case "close":
        dlg.close();
        break;
      case "turn":
        nextTurn(i);
        break;
      case "next":
        nextTurn();
        break;
      case "stop":
        change("Turnos pausados", stopTurn);
        show("turns");
        break;
      case "random": {
        const pool = alive().filter((a) => a !== source);
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        $(".mt-draw", dlg).textContent = chosen == null ? "Nenhum oponente em jogo." : name(chosen);
        break;
      }
      case "load":
        applyProfile(source, presets[i]);
        dlg.close();
        break;
      case "remove":
        if (confirm("Excluir este deck salvo?")) {
          presets.splice(i, 1);
          storage.set("decks-v1", presets);
          show("decks");
        }
        break;
      case "life":
        $("[name=initial]", dlg).value = i;
        break;
      case "amount":
        $("[name=amount]", dlg).value = i;
        preview();
        break;
      case "all": {
        const boxes = [...dlg.querySelectorAll("[name=target]")].filter(
          (t) => !t.disabled && +t.value !== source,
        );
        const all = boxes.every((t) => t.checked);
        for (const t of dlg.querySelectorAll("[name=target]")) t.checked = !all && boxes.includes(t);
        preview();
        break;
      }
      case "step": {
        const value = ((key === "storm" ? game.world : counts())[key] || 0) + i;
        if (key === "storm") change("Tempestade · " + value, () => (game.world.storm = value));
        else setCount(key, value, (key === "ring" ? "Anel" : key.replace(/^\+/, "")) + " · " + value);
        const y = $(".mt-body", dlg).scrollTop;
        show(screen);
        $(".mt-body", dlg).scrollTop = y;
        break;
      }
      case "empty":
        change(name(source) + " esvaziou a reserva de mana", () => {
          for (const m of mana) delete counts()[m];
        });
        show("counters");
        break;
      case "blessing":
        setCount(
          "blessing",
          !counts().blessing,
          "Bênção da cidade " + (counts().blessing ? "removida" : "recebida"),
        );
        journey();
        break;
      case "explore":
        dungeonPicker();
        break;
      case "dungeon":
        setCount("dungeon", pools.dungeon[i], pools.dungeon[i].title);
        journey();
        break;
      case "pin": {
        const box = $("img", b).getBoundingClientRect();
        const point = {
          x: (100 * (e.clientX - box.x)) / box.width,
          y: (100 * (e.clientY - box.y)) / box.height,
        };
        if ([point.x, point.y].every((x) => x >= 0 && x <= 100)) {
          setCount("dungeon", { ...counts().dungeon, point }, "Avançou na masmorra");
          journey();
        }
        break;
      }
      case "complete":
      case "leave":
        change(name(source) + (k === "complete" ? " concluiu" : " deixou") + " a masmorra", () => {
          if (k === "complete") counts().completed = (counts().completed || 0) + 1;
          delete counts().dungeon;
        });
        journey();
        break;
      case "sky":
        change(b.textContent, () => (game.world.sky = key));
        world();
        break;
      case "plane":
      case "scheme":
        variant(k);
        break;
      case "draw":
        await drawCard(b);
        break;
      case "planar":
        $(".mt-draw", dlg).textContent =
          ["Viaje para outro plano", "Caos"][Math.floor(Math.random() * 6)] || "Face em branco";
        break;
      case "archive":
        try {
          await archive(result);
          if (!lastView) {
            game.winner = result.winner;
            game.savedLength = game.log.length;
            save();
          }
          msg("Resultado salvo neste aparelho.");
        } catch {
          msg("Não foi possível salvar. Use Compartilhar para guardar a imagem.");
        }
        break;
      case "image":
        await image();
        break;
    }
  });
  const still = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.matches(".portal-still,.ambient-off") ||
    !!document.querySelector('[data-ambient-toggle][aria-pressed="false"]');
  function chime(type) {
    if (!api?.sound()) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== "running") audio.resume().catch(() => {});
      const notes = {
        turn: [440],
        heal: [528, 792],
        rise: [330, 495, 660],
        monarch: [392, 587],
        initiative: [294, 440],
        fall: [155, 95],
        drain: [196, 294],
      }[type];
      notes?.forEach((hz, k) => {
        const start = audio.currentTime + 0.08 * k,
          osc = audio.createOscillator(),
          gain = audio.createGain();
        osc.frequency.value = hz;
        if (type === "fall") osc.frequency.exponentialRampToValueAtTime(40, start + 0.3);
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.04, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.44);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start + 0.46);
      });
    } catch {
      /* Áudio opcional */
    }
  }
  function animate(parent, cls, frames, duration, text = "", delay = 0) {
    const el = document.createElement("span");
    el.className = "mt-fx " + cls;
    el.textContent = text;
    el.ariaHidden = "true";
    parent.append(el);
    el.animate(frames, {
      duration,
      easing: "cubic-bezier(.2,.7,.3,1)",
      delay,
      fill: "both",
    }).finished.finally(() => el.remove());
  }
  function burst(i, kind) {
    const node = seat(i);
    if (!node) return;
    chime(kind);
    if (still()) return;
    const reverse = kind === "rise";
    const inner = $(".fs-inner", node);
    if (kind === "heal" || reverse)
      animate(inner, "mt-halo", [{ opacity: 0 }, { opacity: 0.8, offset: 0.22 }, { opacity: 0 }], 720);
    if (kind === "heal") return;
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6,
        dist = 40 + Math.random() * 70;
      const path = [
        { opacity: 0, transform: "scale(.2)" },
        { opacity: 1, offset: 0.22 },
        {
          opacity: 0,
          transform: `translate(${Math.sin(a) * dist}px,${Math.cos(a) * dist}px) rotate(145deg) scale(.3)`,
        },
      ];
      if (reverse) {
        path.reverse();
        path[1].offset = 0.78;
      }
      animate(inner, "mt-flake", path, 680, "✦", Math.random() * 90);
    }
  }
  function center(i) {
    const r = seat(i).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }
  function transfer(kind, from, to) {
    if (!seat(to)) return;
    chime(kind);
    if (still()) return;
    const a = seat(from) ? center(from) : { x: innerWidth / 2, y: innerHeight / 2 },
      b = center(to);
    const count = kind === "drain" ? 7 : 1;
    for (let j = 0; j < count; j++) {
      const lift = 40 + j * 7;
      animate(
        board,
        "mt-flight mt-" + kind,
        [
          { transform: `translate(${a.x}px,${a.y}px) scale(.3)`, opacity: 0 },
          {
            transform: `translate(${(a.x + b.x) / 2}px,${(a.y + b.y) / 2 - lift}px) scale(1)`,
            opacity: 1,
            offset: 0.47,
          },
          { transform: `translate(${b.x}px,${b.y}px) scale(.5)`, opacity: 0 },
        ],
        kind === "strike" ? 330 : 630,
        { monarch: "♛", initiative: "◎", drain: "•", turn: "✧", strike: "✦" }[kind],
        j * 42,
      );
    }
  }
  function drag(e) {
    const origin = e.target.closest(".fs-name");
    if (!origin || api.swapping() || e.button !== 0 || !e.isPrimary) return;
    const from = Number(origin.closest(".fs-seat").dataset.i);
    const ctl = new AbortController(),
      opts = { signal: ctl.signal };
    let line, target;
    const clear = () => {
      ctl.abort();
      line?.remove();
      target?.classList.remove("mt-target");
    };
    window.addEventListener(
      "pointermove",
      (ev) => {
        if (ev.pointerId !== e.pointerId || !board) return;
        const dx = ev.clientX - e.clientX,
          dy = ev.clientY - e.clientY,
          d = Math.hypot(dx, dy);
        if (!line && d < 14) return;
        if (!line) {
          line = document.createElement("div");
          line.className = "mt-ray";
          board.append(line);
        }
        line.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;width:${d}px;transform:rotate(${Math.atan2(dy, dx)}rad)`;
        target?.classList.remove("mt-target");
        target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.fs-seat[data-out="false"]');
        if (target && Number(target.dataset.i) !== from) target.classList.add("mt-target");
      },
      opts,
    );
    window.addEventListener(
      "pointerup",
      (ev) => {
        if (e.pointerId !== ev.pointerId) return;
        clear();
        if (!line || !board) return;
        const block = (event) => {
          event.stopImmediatePropagation();
          event.preventDefault();
        };
        // Ignore só o clique do arraste na mesa, sem consumir a confirmação no diálogo.
        origin.addEventListener("click", block, { capture: true, once: true });
        setTimeout(() => origin.removeEventListener("click", block, true), 100);
        if (target && +target.dataset.i !== from) {
          source = from;
          api.closeSheets();
          // Termine o gesto de toque antes de trocar o foco para o formulário.
          requestAnimationFrame(() => {
            if (target.isConnected && board) attack(+target.dataset.i);
          });
        }
      },
      opts,
    );
    window.addEventListener("pointercancel", clear, opts);
    window.addEventListener("blur", clear, opts);
  }
  return (window.tableTools = {
    extra: (i, label, update) => change(name(i) + " · " + label, update),
    show,
    before,
    record,
    restore,
    tick,
    transfer,
    initial: () => initial,
    attach(node, bridge) {
      board = node;
      api = bridge;
      board.addEventListener("pointerdown", drag);
    },
    detach() {
      dlg.close();
      board = null;
      api = null;
    },
  });
};
