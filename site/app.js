"use strict";

async function startGuild() {
  const localRequested =
    new URLSearchParams(location.search).get("acervo") === "local";
  const localHost = ["localhost", "127.0.0.1", "[::1]", ""].includes(
    location.hostname,
  );
  if (localHost && localRequested) {
    await new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "data-local.js";
      script.onload = script.onerror = resolve;
      document.head.append(script);
    });
  }
  const localEdition = Boolean(window.GUILDA_LOCAL);
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)],
    esc = (s) =>
      String(s ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const original = window.GUILDA_LOCAL || window.GUILDA;
  const storageKey = (key) =>
    !localEdition && ["edits", "favs"].includes(key)
      ? "scb-publico-" + key
      : "scb-v3-" + key;
  const storage = {
    get(k, f) {
      try {
        return JSON.parse(localStorage.getItem(storageKey(k))) ?? f;
      } catch {
        return f;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(storageKey(k), JSON.stringify(v));
        return true;
      } catch {
        return false;
      }
    },
  };
  const data = clone(original);
  if (localEdition) {
    for (const game of data.jogos) {
      const publicGame = window.GUILDA.jogos.find(
        (entry) => entry.nome === game.nome,
      );
      if (publicGame) Object.assign(game, publicGame);
    }
    const localCards = new Set(data.magicas.map(({ id }) => id));
    for (const walker of window.GUILDA.magicas.filter(
      (card) => card.lealdade && !localCards.has(card.id),
    )) {
      data.magicas.push({
        ...walker,
        foto: data.retratosPlaneswalkers?.[walker.id] || walker.foto,
      });
    }
  }
  const editable = [
    "membros",
    "historias",
    "campeoes",
    "personagens",
    "decks",
    "frases",
  ];
  function applyEdits(ed) {
    if (ed.membros)
      ed.membros.forEach((member, i) => Object.assign(data.membros[i], member));
    for (const k of editable.slice(1))
      if (Array.isArray(ed[k])) data[k] = ed[k];
  }
  const savedEdits = storage.get("edits", null);
  if (savedEdits) {
    try {
      applyEdits(validateEdits(savedEdits));
    } catch {
      $("#editor-status").textContent =
        "As alterações salvas são incompatíveis com esta coleção. Exporte um novo backup após revisar o conteúdo.";
    }
  }
  let favs = new Set(storage.get("favs", [])),
    achievements = new Set(storage.get("achievements", [])),
    toastTimer;
  function toast(s) {
    $("#toast").textContent = s;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("#toast").textContent = ""), 2800);
  }
  function edits() {
    return Object.fromEntries(editable.map((k) => [k, data[k]]));
  }
  function save() {
    const ok = storage.set("edits", edits());
    $("#editor-status").textContent = ok
      ? "Alterações guardadas neste navegador. Exporte para compartilhar."
      : "O armazenamento local não está disponível. Exporte antes de fechar.";
    return ok;
  }
  const pages = $$(".page").map((p) => p.id);
  let route = "inicio";
  function navigate(event) {
    const [target, detail] = location.hash.slice(1).split("/");
    if (target === "main" && event) return;
    route = pages.includes(target) ? target : "inicio";
    $$(".page").forEach((p) => (p.hidden = p.id !== route));
    $$("#nav a").forEach((a) =>
      a.getAttribute("href") === "#" + route
        ? a.setAttribute("aria-current", "page")
        : a.removeAttribute("aria-current"),
    );
    $("#nav").classList.remove("open");
    $("#menu").setAttribute("aria-expanded", "false");
    $("#menu").setAttribute("aria-label", "Abrir navegação");
    document.title =
      ($("#nav a[aria-current]")?.textContent || "Início") +
      " · Sonic Curupira Beer";
    window.scrollTo({ top: 0, behavior: "instant" });
    if (event) $("#main").focus({ preventScroll: true });
    if (route === "taverna") drawAchievements();
    if (route === "memorias") drawGallery();
    $$(".page[hidden] video[data-replay]").forEach((video) => video.pause());
    if (route === "jogos" && detail) {
      const game = data.jogos.find((entry) => entry.id === detail);
      if (game) {
        $("#game-type").value = "Todos";
        drawGames();
        goToTitle(document.getElementById("game-" + game.id));
      }
    }
    if (route === "membros" && detail === "planeswalkers")
      goToTitle($("#planeswalker-title"));
  }
  function goToTitle(heading) {
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start", behavior: "instant" });
  }
  window.addEventListener("hashchange", navigate);
  $("#menu").onclick = () => {
    const open = $("#nav").classList.toggle("open");
    $("#menu").setAttribute("aria-expanded", String(open));
    $("#menu").setAttribute(
      "aria-label",
      open ? "Fechar navegação" : "Abrir navegação",
    );
  };
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      $("#nav").classList.contains("open") &&
      !document.querySelector("dialog[open]")
    ) {
      $("#menu").click();
      $("#menu").focus();
    }
  });
  function theme(v) {
    document.documentElement.dataset.theme = v;
    $("#theme").textContent = v === "light" ? "☾" : "☀";
    $("#theme").setAttribute(
      "aria-label",
      v === "light" ? "Usar tema escuro" : "Usar tema claro",
    );
    storage.set("theme", v);
  }
  theme(storage.get("theme", "dark"));
  $("#theme").onclick = () =>
    theme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  const normalize = (s) =>
    String(s ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const opt = (value, label = value) =>
    `<option value="${esc(value)}">${esc(label)}</option>`;
  const uniq = (a) => [...new Set(a)];
  const archive = data.galeria;
  let localCardsAvailable = false;
  if (localEdition) {
    $("#edition-note").textContent =
      "Protótipos com retratos da foto coletiva. Títulos e habilidades são ficcionais.";
    $("#archive-intro").textContent =
      "Fotos, capturas, vídeos e relíquias da guilda. Procure por jogo, ano ou palavra-chave.";
    $("#export-publish").hidden = true;
    $("#local-walker-actions").hidden = false;
    fetch("assets/local/SCB-Planeswalkers-Card-Conjurer.zip", {
      method: "HEAD",
    })
      .then((result) => {
        if (result.ok) $("#local-walker-download").hidden = false;
      })
      .catch(() => {});
    fetch("assets/local/SCB-Cartas-Card-Conjurer.zip", { method: "HEAD" })
      .then((result) => {
        if (result.ok) {
          localCardsAvailable = true;
          $("#local-card-download").hidden = false;
        }
      })
      .catch(() => {});
  } else {
    $("#format option[value='video']").hidden = !archive.some(
      (entry) => entry.video,
    );
  }
  const galleryById = new Map(
    [...archive, ...data.memes].map((x) => [x.id, x]),
  );
  const assetUrl = (x) => window.SCB_ASSETS?.[x] || x; // prévia autônoma substitui caminhos por data URLs
  function tile(g, mem = false) {
    return `<article class="tile"><button class="media tile-media" data-media="${esc(g.id)}" aria-label="${g.video ? "Reproduzir" : "Ampliar"} ${esc(g.titulo)}"><img loading="lazy" class="${g.contain ? "contain" : ""}" src="${esc(assetUrl(g.foto))}" alt="${esc(g.alt || g.titulo)}"><span class="tile-icon" aria-hidden="true">${g.video ? "▶" : "↗"}</span></button><div class="tile-copy"><div><h3>${esc(g.titulo)}</h3><small>${esc(mem ? "Meme" : `${g.cat}${g.ano ? " · " + g.ano : ""}`)}</small></div>${mem ? "" : `<button class="icon-btn fav" data-fav="${esc(g.id)}" aria-pressed="${favs.has(g.id)}" aria-label="${favs.has(g.id) ? "Remover dos" : "Adicionar aos"} favoritos: ${esc(g.titulo)}">${favs.has(g.id) ? "★" : "☆"}</button>`}</div></article>`;
  }
  $("#cat").innerHTML =
    opt("Todos", "Todas") +
    uniq(archive.map((g) => g.cat))
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((x) => opt(x))
      .join("");
  $("#year").innerHTML =
    opt("Todos", "Todos os anos") +
    uniq(archive.map((g) => g.ano || "Sem data"))
      .sort((a, b) => b.localeCompare(a))
      .map((x) => opt(x))
      .join("");
  let galleryPage = 1,
    filtered = [];
  const pageSize = 12;
  function drawGallery() {
    const query = normalize($("#search").value.trim()),
      cat = $("#cat").value,
      year = $("#year").value,
      format = $("#format").value;
    filtered = archive.filter(
      (g) =>
        (cat === "Todos" || g.cat === cat) &&
        (year === "Todos" || (g.ano || "Sem data") === year) &&
        (format === "Todos" ||
          (format === "foto" && !g.video) ||
          (format === "video" && g.video) ||
          (format === "favoritos" && favs.has(g.id))) &&
        (!query ||
          normalize([g.titulo, g.cat, g.ano, g.alt].join(" ")).includes(query)),
    );
    const sort = $("#sort").value;
    filtered.sort((a, b) =>
      sort === "name"
        ? a.titulo.localeCompare(b.titulo, "pt-BR")
        : sort === "recent"
          ? (b.ano || "0000").localeCompare(a.ano || "0000")
          : (a.ano || "9999").localeCompare(b.ano || "9999"),
    );
    const total = Math.max(1, Math.ceil(filtered.length / pageSize));
    galleryPage = Math.min(galleryPage, total);
    $("#archive-count").textContent =
      `${filtered.length} de ${archive.length} registros`;
    $("#gallery").innerHTML = filtered.length
      ? filtered
          .slice((galleryPage - 1) * pageSize, galleryPage * pageSize)
          .map((g) => tile(g))
          .join("")
      : '<p class="empty">Nenhum registro encontrado. Tente mudar os filtros.</p>';
    $("#pagination").innerHTML =
      total > 1
        ? `<button class="btn secondary" data-page="${galleryPage - 1}" ${galleryPage === 1 ? "disabled" : ""}>← Anterior</button><span>Página ${galleryPage} de ${total}</span><button class="btn secondary" data-page="${galleryPage + 1}" ${galleryPage === total ? "disabled" : ""}>Próxima →</button>`
        : "";
  }
  function resetFilters() {
    ["cat", "year", "format"].forEach((k) => ($("#" + k).value = "Todos"));
    $("#sort").value = "recent";
    $("#search").value = "";
    galleryPage = 1;
  }
  ["search", "cat", "year", "format", "sort"].forEach((k) =>
    $("#" + k).addEventListener(k === "search" ? "input" : "change", () => {
      galleryPage = 1;
      drawGallery();
    }),
  );
  $("#clear").onclick = () => {
    resetFilters();
    drawGallery();
  };
  drawGallery();
  $("#timeline").innerHTML = data.eras
    .map(
      (e) =>
        `<article class="era">${e.foto ? `<button class="media" data-photo="${esc(e.foto)}" data-caption="${esc(e.titulo)}" aria-label="Ampliar ${esc(e.titulo)}"><img loading="lazy" src="${esc(assetUrl(e.foto))}" alt="${esc(e.titulo)}"></button>` : ""}<div class="era-copy"><strong>${esc(e.ano)}</strong><h3>${esc(e.titulo)}</h3><p>${esc(e.desc)}</p></div></article>`,
    )
    .join("");
  const gameGroups = uniq(data.jogos.map((game) => game.grupo));
  $("#game-type").innerHTML += gameGroups
    .sort()
    .map((group) => opt(group))
    .join("");
  function gameCard(game, home = false) {
    const source = game.fonte
      ? `<a href="${esc(game.fonte)}" class="game-credit">${esc(game.credito)} <span aria-hidden="true">↗</span></a>`
      : `<span class="game-credit">${esc(game.credito || "Acervo da guilda")}</span>`;
    const heading = home
      ? `<a href="#jogos/${esc(game.id)}">${esc(game.nome)}</a>`
      : esc(game.nome);
    const replayId = `replay-${home ? "home" : "jogos"}-${game.id}`;
    const media = game.replay
      ? `<video data-replay id="${esc(replayId)}" aria-label="${esc(game.alt)}" poster="${esc(assetUrl(game.capa))}" src="${esc(assetUrl(game.replay))}" preload="none" muted loop playsinline></video>
         <button type="button" class="replay-button" data-replay-target="${esc(replayId)}" data-replay-name="${esc(game.nome)}" aria-controls="${esc(replayId)}" aria-label="Reproduzir replay de ${esc(game.nome)}"><span aria-hidden="true">▶</span> Reproduzir</button>`
      : game.capa
        ? `<img class="${game.enquadramento === "contain" ? "contain" : ""}" loading="lazy" src="${esc(assetUrl(game.capa))}" alt="${esc(game.alt)}">`
        : "";
    return `<article class="game"><div class="game-art">${media}</div><div class="game-copy">
      <span class="eyebrow">${esc(game.grupo)}</span>
      <h3${home ? "" : ` tabindex="-1" id="game-${esc(game.id)}"`}>${heading}</h3>
      <p>${esc(game.desc)}</p>
      <div class="game-links">${source}
      ${!home && game.cat ? `<button class="text-link" data-game="${esc(game.cat)}">Ver registros ↗</button>` : ""}</div>
    </div></article>`;
  }
  function setupReplay(container) {
    for (const button of container.querySelectorAll("[data-replay-target]")) {
      const video = document.getElementById(button.dataset.replayTarget);
      const name = button.dataset.replayName;
      function renderButton() {
        const action = video.paused ? "Reproduzir" : "Pausar";
        button.innerHTML = `<span aria-hidden="true">${video.paused ? "▶" : "Ⅱ"}</span> ${action}`;
        button.setAttribute("aria-label", `${action} replay de ${name}`);
      }
      video.addEventListener("play", renderButton);
      video.addEventListener("pause", renderButton);
      const fail = () => {
        button.textContent = "Replay indisponível";
        button.setAttribute("aria-label", `Replay indisponível de ${name}`);
        button.disabled = true;
      };
      video.addEventListener("error", fail);
      button.onclick = () => {
        if (video.paused) {
          $$("video[data-replay]")
            .filter((other) => other !== video)
            .forEach((other) => other.pause());
          video.play().catch((error) => {
            if (error.name !== "AbortError") fail();
          });
        } else video.pause();
      };
    }
  }
  function drawGames() {
    const group = $("#game-type").value;
    const list = data.jogos.filter(
      (g) => group === "Todos" || g.grupo === group,
    );
    $("#game-count").textContent = `${list.length} mundos`;
    $("#games").innerHTML = list.map((g) => gameCard(g)).join("");
    setupReplay($("#games"));
  }
  const homeGames = ["fight-of-characters", "magic-the-gathering", "fortnite"]
    .map((id) => data.jogos.find((game) => game.id === id))
    .filter(Boolean);
  $("#home-games").innerHTML = homeGames
    .map((game) => gameCard(game, true))
    .join("");
  setupReplay($("#home-games"));
  $("#game-type").onchange = () => {
    if (location.hash.startsWith("#jogos/"))
      history.replaceState(null, "", "#jogos");
    drawGames();
  };
  drawGames();
  const symbols = { W: "☀", U: "≈", B: "☠", R: "♨", G: "♣" };
  const manaNames = {
    W: "branca",
    U: "azul",
    B: "preta",
    R: "vermelha",
    G: "verde",
  };
  function rulesText(text) {
    return esc(text).replace(/\{([0-9]+|[TWUBRG])\}/g, (_, symbol) =>
      symbol === "T"
        ? '<span aria-label="Virar">↷</span>'
        : `<span class="rule-mana ${symbol}" aria-label="${manaNames[symbol] || symbol}">${symbols[symbol] || symbol}</span>`,
    );
  }
  function card(m, i, detail = false, spell = false) {
    const action = detail
      ? ""
      : `<button class="card-hit" data-${spell ? "spell" : "card"}="${i}" aria-label="Inspecionar ${esc(m.nome)}"></button>`;
    const rules = m.lealdade
      ? m.habilidade
          .split("\n")
          .map((line) => {
            const [cost, ability] = line.split(" — ");
            return `<div class="loyalty-ability"><b>${esc(cost)}</b><span>${rulesText(ability)}</span></div>`;
          })
          .join("")
      : `${rulesText(m.habilidade)}<em>“${esc(m.frase)}”</em>`;
    const stat = m.lealdade
      ? `<span class="loyalty-stat" aria-label="Lealdade inicial ${m.lealdade}">${m.lealdade}</span>`
      : m.poder
        ? `<span class="pt">${esc(m.poder)}</span>`
        : "<span>✦</span>";
    return `<article class="mtg ${m.lealdade ? "mtg-walker" : ""}" style="--ca:${esc(m.cores[0])};--cb:${esc(m.cores[1])}"><div class="mtg-title"><span>${esc(m.nome)}</span><span class="mana">${m.mana.map((c) => `<i class="${esc(c)}" title="${esc(manaNames[c] || c)}">${esc(symbols[c] || c)}</i>`).join("")}</span></div><div class="mtg-art"><img loading="${detail ? "eager" : "lazy"}" src="${esc(assetUrl(m.foto))}" alt=""></div><div class="mtg-type"><span>${spell ? esc(m.tipo) : "Criatura Lendária — " + esc(m.tipo)}</span><img class="set-mark" src="assets/edicao/simbolo.png" alt=""></div><div class="mtg-rules">${rules}</div><div class="mtg-footer"><span>${String(m.numero).padStart(3, "0")} · ${esc(m.raridade)} · SCB</span>${stat}</div>${action}</article>`;
  }
  const collection = [
    ...data.membros.map((item, index) => ({ item, index, spell: false })),
    ...data.magicas.map((item, index) => ({ item, index, spell: true })),
  ];
  const packIds = [];
  const album = new Set(
    storage
      .get("album", [])
      .filter((id) => collection.some((c) => c.item.id === id)),
  );
  function drawPack() {
    $("#booster-cards").innerHTML = packIds
      .map((id) => {
        const { item, index, spell } = collection.find((c) => c.item.id === id);
        return card(item, index, false, spell);
      })
      .join("");
    $("#album-progress").textContent =
      `${album.size} de ${collection.length} cartas no álbum. O progresso fica neste navegador.`;
    $("#album-list").innerHTML = collection
      .map(
        ({ item }) =>
          `<li>${album.has(item.id) ? "✓" : "○"} ${esc(item.nome)} <small>(${album.has(item.id) ? "coletada" : "faltando"})</small></li>`,
      )
      .join("");
  }
  $("#open-booster").onclick = () => {
    const remaining = collection.filter(({ item }) => !album.has(item.id));
    packIds.length = 0;
    for (const matches of [
      collection.filter(({ spell, item }) => !spell || item.lealdade),
      collection.filter(({ item }) => item.raridade === "Incomum"),
      collection.filter(({ item }) => item.raridade === "Comum"),
    ]) {
      const fresh = matches.filter((entry) => remaining.includes(entry));
      const pool = fresh.length ? fresh : matches;
      if (!pool.length) continue;
      const { id } = pool[Math.floor(Math.random() * pool.length)].item;
      packIds.push(id);
      album.add(id);
    }
    storage.set("album", [...album]);
    drawPack();
    $("#booster-cards button")?.focus();
  };
  function drawCards() {
    const query = normalize($("#card-search").value.trim());
    const color = $("#card-color").value;
    const visible = collection.filter(({ item }) => {
      const mana = [
        ...item.mana.filter((symbol) => /^[WUBRG]$/.test(symbol)),
        ...[...item.habilidade.matchAll(/\{([WUBRG])\}/g)].map(
          ([, symbol]) => symbol,
        ),
      ];
      return (
        (!color || (color === "C" ? !mana.length : mana.includes(color))) &&
        normalize([item.nome, item.tipo, item.habilidade].join(" ")).includes(
          query,
        )
      );
    });
    $("#card-count").textContent =
      `${visible.length} de ${collection.length} cartas`;
    const sections = [
      ["#cards", ({ spell }) => !spell],
      ["#walker-cards", ({ item }) => Boolean(item.lealdade)],
      ["#spell-cards", ({ spell, item }) => spell && !item.lealdade],
    ];
    for (const [selector, matches] of sections) {
      $(selector).innerHTML =
        visible
          .filter(matches)
          .map(({ item, index, spell }) => card(item, index, false, spell))
          .join("") ||
        '<p class="empty">Nenhuma carta desta seção corresponde à busca.</p>';
    }
    drawPack();
  }
  $("#card-search").addEventListener("input", drawCards);
  $("#card-color").addEventListener("change", drawCards);
  drawCards();
  const viewer = $("#viewer");
  let mediaList = [],
    mediaIndex = 0,
    lastFocus = null;
  function openViewer() {
    if (!viewer.open) {
      lastFocus = document.activeElement;
      viewer.showModal();
      $("#close-viewer").focus();
    }
  }
  function drawViewer() {
    const g = mediaList[mediaIndex];
    if (!g) return;
    $("#viewer-label").textContent = g.cat || "Acervo";
    $("#viewer-body").innerHTML =
      (g.video
        ? `<video controls playsinline preload="metadata" poster="${esc(assetUrl(g.foto))}" src="${esc(assetUrl(g.video))}"></video>`
        : `<img src="${esc(assetUrl(g.foto))}" alt="${esc(g.alt || g.titulo)}">`) +
      `<p>${esc(g.titulo)}${g.ano ? " · " + esc(g.ano) : ""}</p>`;
    const video = $("#viewer-body video");
    video?.addEventListener(
      "error",
      () => {
        $("#viewer-body p").insertAdjacentHTML(
          "afterend",
          "<p>O navegador não conseguiu reproduzir este vídeo.</p>",
        );
      },
      { once: true },
    );
    $("#viewer-nav").hidden = mediaList.length <= 1;
    $("#viewer-index").textContent = `${mediaIndex + 1} / ${mediaList.length}`;
    $("#prev-media").disabled = mediaIndex === 0;
    $("#next-media").disabled = mediaIndex === mediaList.length - 1;
    openViewer();
    unlock("relic");
  }
  function showMedia(g, list = [g]) {
    mediaList = list;
    mediaIndex = Math.max(
      0,
      list.findIndex((x) => x === g || (x.id && x.id === g.id)),
    );
    drawViewer();
  }
  function stepMedia(n) {
    if (mediaIndex + n >= 0 && mediaIndex + n < mediaList.length) {
      mediaIndex += n;
      drawViewer();
    }
  }
  function showCard(i, spell = false) {
    const m = (spell ? data.magicas : data.membros)[i];
    if (!m) return;
    mediaList = [];
    $("#viewer-nav").hidden = true;
    $("#viewer-label").textContent = "Coleção de fãs";
    const localPrint =
      localCardsAvailable && !spell
        ? `<a class="btn secondary" href="assets/local/cartas/SCB-${String(m.numero).padStart(3, "0")}.png" download>PNG do Card Conjurer</a>`
        : "";
    const sourceArt = m.arteOriginal
      ? `<a class="btn secondary" href="${esc(assetUrl(m.arteOriginal))}">Ver arte original</a>`
      : "";
    $("#viewer-body").innerHTML =
      card(m, i, true, spell) +
      `<p class="card-actions">${spell ? "" : `<button class="btn secondary" data-edit-one="${i}">Editar esta carta</button>`}<button class="btn primary" data-download-card="${i}" data-spell-kind="${spell}">Salvar PNG</button>${localPrint}${sourceArt}</p>`;
    openViewer();
    unlock("card");
  }
  $("#prev-media").onclick = () => stepMedia(-1);
  $("#next-media").onclick = () => stepMedia(1);
  $("#close-viewer").onclick = () => viewer.close();
  viewer.addEventListener("click", (e) => {
    if (e.target === viewer) viewer.close();
  });
  viewer.addEventListener("close", () => {
    $("#viewer-body").innerHTML = "";
    if (!editor.open && lastFocus?.isConnected) lastFocus.focus();
  });
  viewer.addEventListener("keydown", (e) => {
    if (!mediaList.length || e.target.tagName === "VIDEO") return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      stepMedia(1);
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepMedia(-1);
    }
  });
  let lastCard = -1,
    lastMeme = -1;
  const jokeContexts = {
    "meme-1": "Quando alguém diz que o plano é infalível.",
    "meme-2": "Quando a terceira remoção da mesa também é no seu bicho.",
    "meme-3": "Quando seu comandante volta direto pra zona de comando.",
  };
  const homeJokeButtons = $$("[data-home-joke]");
  for (const button of homeJokeButtons) {
    button.onclick = () => {
      const id = button.dataset.homeJoke;
      const joke = window.GUILDA.memes.find((entry) => entry.id === id);
      $("#home-joke-context").textContent = jokeContexts[id];
      $("#home-joke-quote").textContent = `“${joke.titulo}”`;
      $("#home-joke-art").src = assetUrl(joke.foto);
      homeJokeButtons.forEach((choice) =>
        choice.setAttribute("aria-pressed", String(choice === button)),
      );
      unlock("meme");
    };
  }
  function randomIndex(n, last) {
    if (n < 2) return 0;
    let i = Math.floor(Math.random() * (n - 1));
    return i >= last && last >= 0
      ? i + 1
      : last < 0
        ? Math.floor(Math.random() * n)
        : i;
  }
  $("#draw-card").onclick = () => {
    lastCard = randomIndex(collection.length, lastCard);
    const { index, spell } = collection[lastCard];
    showCard(index, spell);
  };
  $("#meme-grid").innerHTML = data.memes.map((g) => tile(g, true)).join("");
  $("#random-meme").onclick = () => {
    lastMeme = randomIndex(data.memes.length, lastMeme);
    showMedia(data.memes[lastMeme], data.memes);
    unlock("meme");
  };
  $("#random-quote").onclick = () => {
    const list = [
      ...data.memes.map((g) => g.titulo),
      ...data.frases.map((g) => g.titulo),
    ];
    $("#quote").textContent =
      "“" + list[Math.floor(Math.random() * list.length)] + "”";
    unlock("meme");
  };
  function drawEntries() {
    const map = {
      historias: [
        "stories",
        "Ainda não há histórias de campanha registradas. Use a Oficina da guilda para incluir uma.",
      ],
      personagens: [
        "characters",
        "O bestiário está esperando os nomes e as histórias dos personagens de RPG.",
      ],
      decks: [
        "decks",
        "Os decks dos integrantes ainda precisam ser cadastrados.",
      ],
      campeoes: [
        "champions",
        "Nenhum resultado de torneio confirmado. Registre os campeões na Oficina.",
      ],
      frases: ["quotes", ""],
    };
    for (const [k, [id, empty]] of Object.entries(map)) {
      const list = data[k];
      $("#" + id).innerHTML = list.length
        ? `<div class="entry-grid">${list.map((e) => `<article class="entry"><h3>${esc(e.titulo)}</h3><p>${esc(e.texto)}</p></article>`).join("")}</div>`
        : empty
          ? `<p class="empty">${esc(empty)}</p>`
          : "";
    }
  }
  drawEntries();
  const achievementInfo = {
    relic: ["Arqueólogo", "Abrir uma foto ou vídeo."],
    card: ["Planeswalker", "Inspecionar uma carta."],
    meme: ["Mestre do caos", "Sortear um meme ou frase."],
    dice: ["Crítico?", "Rolar um dado."],
    life: ["Comandante", "Alterar a vida na mesa."],
    fav: ["Colecionador", "Favoritar uma memória."],
  };
  function unlock(id) {
    if (!achievements.has(id)) {
      achievements.add(id);
      storage.set("achievements", [...achievements]);
      drawAchievements();
      toast("Conquista: " + achievementInfo[id][0]);
    }
  }
  function drawAchievements() {
    $("#achievements").innerHTML = Object.entries(achievementInfo)
      .map(
        ([k, [name, desc]]) =>
          `<div class="achievement ${achievements.has(k) ? "unlocked" : ""}"><span>${achievements.has(k) ? "✓ DESBLOQUEADA" : "○ A DESBLOQUEAR"}</span><strong>${esc(name)}</strong><p>${esc(desc)}</p></div>`,
      )
      .join("");
  }
  drawAchievements();
  let sides = 20,
    rolls = [];
  const diceSides = [4, 6, 8, 10, 12, 20, 100];
  function drawDice() {
    $("#dice-choices").innerHTML = diceSides
      .map(
        (n) =>
          `<button class="btn secondary" data-dice="${n}" aria-pressed="${sides === n}">d${n}</button>`,
      )
      .join("");
    $("#roll").textContent = "Rolar d" + sides;
  }
  drawDice();
  function clamp(n, min, max, f) {
    n = Number(n);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.trunc(n))) : f;
  }
  $("#roll").onclick = () => {
    let q = clamp($("#dice-qty").value, 1, 20, 1),
      m = clamp($("#dice-mod").value, -100, 100, 0);
    $("#dice-qty").value = q;
    $("#dice-mod").value = m;
    let values = Array.from(
        { length: q },
        () => 1 + Math.floor(Math.random() * sides),
      ),
      sum = values.reduce((a, b) => a + b, 0) + m;
    const result = $("#dice-result");
    result.textContent = sum;
    result.classList.remove("rolling");
    requestAnimationFrame(() =>
      requestAnimationFrame(() => result.classList.add("rolling")),
    );
    const desc = `${q}d${sides}${m >= 0 ? "+" : ""}${m}: [${values.join(", ")}] = ${sum}`;
    $("#dice-detail").textContent = desc;
    rolls.unshift(desc);
    rolls = rolls.slice(0, 5);
    $("#roll-history").innerHTML = rolls
      .map((r) => `<li>${esc(r)}</li>`)
      .join("");
    unlock("dice");
  };
  initCommander({ storage, escape: esc, unlock });
  const editor = $("#editor");
  let editorFocus;
  function openEditor(title, html) {
    editorFocus = document.activeElement;
    $("#editor-title").textContent = title;
    $("#editor-body").innerHTML = html;
    editor.showModal();
    $("#close-editor").focus();
  }
  $("#close-editor").onclick = () => editor.close();
  editor.addEventListener("close", () => {
    if (editorFocus?.isConnected) editorFocus.focus();
    else if (route === "membros") $("#edit-cards").focus();
  });
  function cardEditor(i = 0) {
    const m = data.membros[i];
    const field = (name, label, value, max = 120) =>
      `<label>${label}<input required name="${name}" maxlength="${max}" value="${esc(value)}"></label>`;
    const html = `<form id="card-form" class="editor-form"><label>Escolher carta<select id="edit-index">${data.membros.map((m, j) => `<option value="${j}" ${j === i ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select></label>${field("nome", "Nome da carta", m.nome, 48)}${field("tipo", "Tipo da criatura", m.tipo, 40)}<label>Habilidade<textarea required name="habilidade" maxlength="240">${esc(m.habilidade)}</textarea></label>${field("frase", "Frase", m.frase, 90)}<div class="two">${field("mana", "Mana (ex.: 2 W G)", m.mana.join(" "), 18)}${field("poder", "Poder/resistência", m.poder, 12)}</div><div class="two"><label>Cor 1<input type="color" name="ca" value="${esc(m.cores[0])}"></label><label>Cor 2<input type="color" name="cb" value="${esc(m.cores[1])}"></label></div><p class="muted">Retratos são editáveis no arquivo data.js. Alterações aqui são locais; exporte para compartilhar.</p><button class="btn primary" type="submit">Salvar carta</button></form>`;
    if (editor.open) {
      $("#editor-body").innerHTML = html;
    } else openEditor("Editar coleção", html);
    $("#edit-index").onchange = (e) => cardEditor(Number(e.target.value));
    $("#card-form").onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target),
        mana = String(f.get("mana")).trim().toUpperCase().split(/\s+/);
      if (!/^-?\d{1,2}\/-?\d{1,2}$/.test(f.get("poder"))) {
        toast("Use o formato 3/4 para poder e resistência.");
        return;
      }
      if (
        !mana.every((x) => /^(\d{1,2}|[WUBRGX])$/.test(x)) ||
        mana.length > 6
      ) {
        toast("Use até seis símbolos de mana válidos.");
        return;
      }
      Object.assign(m, {
        nome: f.get("nome"),
        tipo: f.get("tipo"),
        habilidade: f.get("habilidade"),
        frase: f.get("frase"),
        mana,
        poder: f.get("poder"),
        cores: [f.get("ca"), f.get("cb")],
      });
      save();
      drawCards();
      editor.close();
      toast("Carta atualizada. Exporte o conteúdo para publicar.");
    };
  }
  $("#edit-cards").onclick = () => cardEditor();
  $("#open-editor").onclick = () => cardEditor();
  $("#add-entry").onclick = () => {
    openEditor(
      "Novo registro",
      `<form id="entry-form" class="editor-form"><label>Seção<select name="section"><option value="historias">Histórias de RPG</option><option value="personagens">Personagens</option><option value="decks">Decks</option><option value="campeoes">Hall da fama</option><option value="frases">Frases lendárias</option></select></label><label>Título<input required name="title" maxlength="120"></label><label>Descrição<textarea name="text" maxlength="2500"></textarea></label><button class="btn primary" type="submit">Adicionar registro</button></form>`,
    );
    $("#entry-form").onsubmit = (e) => {
      e.preventDefault();
      let f = new FormData(e.target);
      if (!String(f.get("title")).trim()) {
        toast("Escreva um título para o registro.");
        return;
      }
      data[f.get("section")].push({
        titulo: String(f.get("title")).trim(),
        texto: String(f.get("text")).trim(),
      });
      save();
      drawEntries();
      editor.close();
      toast("Registro adicionado.");
    };
  };
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type })),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  $("#export-data").onclick = () => {
    download(
      "sonic-curupira-conteudo.json",
      JSON.stringify(edits(), null, 2),
      "application/json",
    );
    $("#editor-status").textContent =
      "Conteúdo exportado. Para publicar, siga as instruções no README.";
  };
  function validateEdits(d) {
    if (
      !d ||
      typeof d !== "object" ||
      !Array.isArray(d.membros) ||
      d.membros.length !== original.membros.length
    )
      throw Error("Coleção incompatível.");
    const out = {
      membros: d.membros.map((m, i) => {
        if (
          !m ||
          !["nome", "tipo", "habilidade", "frase", "poder"].every(
            (k) => typeof m[k] === "string",
          ) ||
          !Array.isArray(m.mana) ||
          m.mana.length > 6 ||
          !m.mana.every(
            (x) => typeof x === "string" && /^(\d{1,2}|[WUBRGX])$/.test(x),
          ) ||
          !Array.isArray(m.cores) ||
          m.cores.length !== 2 ||
          !m.cores.every((x) => /^#[a-fA-F0-9]{6}$/.test(x))
        )
          throw Error("Carta inválida.");
        return {
          ...original.membros[i],
          nome: m.nome.slice(0, 48),
          tipo: m.tipo.slice(0, 40),
          habilidade: m.habilidade.slice(0, 240),
          frase: m.frase.slice(0, 90),
          poder: m.poder.slice(0, 12),
          mana: m.mana,
          cores: m.cores,
        };
      }),
    };
    for (const k of editable.slice(1)) {
      if (
        !Array.isArray(d[k]) ||
        d[k].length > 500 ||
        !d[k].every(
          (x) =>
            x && typeof x.titulo === "string" && typeof x.texto === "string",
        )
      )
        throw Error("Registros inválidos: " + k);
      out[k] = d[k].map((x) => ({
        titulo: x.titulo.slice(0, 120),
        texto: x.texto.slice(0, 2500),
      }));
    }
    return out;
  }
  $("#export-publish").onclick = () => {
    const published = { ...clone(original), ...edits() };
    download(
      "data.js",
      "// Conteúdo Sonic Curupira Beer\nwindow.GUILDA = " +
        JSON.stringify(published, null, 2) +
        ";\n",
      "text/javascript",
    );
    $("#editor-status").textContent =
      "Substitua data.js pelo arquivo exportado na pasta do site.";
  };
  $("#import-data").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (f.size > 3000000) throw Error("Arquivo muito grande.");
      const ed = validateEdits(JSON.parse(await f.text()));
      applyEdits(ed);
      save();
      drawCards();
      drawEntries();
      toast("Conteúdo importado.");
    } catch (err) {
      $("#editor-status").textContent =
        "Importação não realizada: " + err.message;
    } finally {
      e.target.value = "";
    }
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.media) {
      const g = galleryById.get(d.media);
      if (g) {
        const list =
          route === "memorias"
            ? filtered
            : route === "memes"
              ? data.memes
              : [g];
        showMedia(g, list.includes(g) ? list : [g]);
      }
    } else if (d.photo) {
      showMedia({ foto: d.photo, titulo: d.caption });
    } else if (d.fav) {
      const was = favs.has(d.fav);
      was ? favs.delete(d.fav) : favs.add(d.fav);
      storage.set("favs", [...favs]);
      if (!was) unlock("fav");
      if (route === "memorias" && $("#format").value === "favoritos") {
        drawGallery();
        ($("#gallery button") || $("#format")).focus();
      } else
        $$("[data-fav]")
          .filter((x) => x.dataset.fav === d.fav)
          .forEach((x) => {
            x.textContent = was ? "☆" : "★";
            x.setAttribute("aria-pressed", String(!was));
            x.setAttribute(
              "aria-label",
              `${was ? "Adicionar aos" : "Remover dos"} favoritos: ${galleryById.get(d.fav).titulo}`,
            );
          });
    } else if (d.page) {
      galleryPage = Number(d.page);
      drawGallery();
      $("#gallery").scrollIntoView({ block: "start" });
      $("#gallery").querySelector("button")?.focus({ preventScroll: true });
    } else if (d.game) {
      resetFilters();
      $("#cat").value = d.game;
      drawGallery();
      location.hash = "memorias";
    } else if (d.card !== undefined) {
      showCard(Number(d.card));
    } else if (d.spell !== undefined) {
      showCard(Number(d.spell), true);
    } else if (d.downloadCard !== undefined) {
      exportCard(Number(d.downloadCard), d.spellKind === "true");
    } else if (d.editOne !== undefined) {
      viewer.close();
      cardEditor(Number(d.editOne));
      editorFocus = lastFocus;
    } else if (d.dice) {
      sides = Number(d.dice);
      drawDice();
      $$("[data-dice]")
        .find((x) => Number(x.dataset.dice) === sides)
        ?.focus();
    }
  });
  navigate();

  async function exportCard(i, spell = false) {
    const m = (spell ? data.magicas : data.membros)[i];
    if (!m) return;
    try {
      const img = new Image();
      img.src = original.artesExportacao?.[m.foto] || assetUrl(m.foto);
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1860;
      canvas.height = 2600;
      const c = canvas.getContext("2d");
      c.scale(2.5, 2.5);
      const rect = (x, y, w, h, fill, stroke) => {
        c.fillStyle = fill;
        c.fillRect(x, y, w, h);
        if (stroke) {
          c.strokeStyle = stroke;
          c.lineWidth = 3;
          c.strokeRect(x, y, w, h);
        }
      };
      const txt = (v, x, y, font, color = "#231f19") => {
        c.font = font;
        c.fillStyle = color;
        c.fillText(v, x, y);
      };
      function wrap(v, maxWidth, font) {
        c.font = font;
        const out = [];
        for (const para of String(v).split("\n")) {
          let line = "";
          for (const word of para.split(/\s+/)) {
            if (c.measureText(line + " " + word).width > maxWidth && line) {
              out.push(line);
              line = word;
            } else line += (line ? " " : "") + word;
          }
          out.push(line);
        }
        return out;
      }
      const grad = c.createLinearGradient(0, 0, 744, 1040);
      grad.addColorStop(0, m.cores[0]);
      grad.addColorStop(1, m.cores[1]);
      rect(0, 0, 744, 1040, "#111611");
      rect(18, 18, 708, 1004, grad);
      rect(42, 42, 660, 76, "#f4ead1", "#413828");
      let titleFont = 36;
      const titleWidth = 635 - 39 * m.mana.length;
      while (titleFont > 17) {
        c.font = `bold ${titleFont}px Georgia`;
        if (c.measureText(m.nome).width < titleWidth) break;
        titleFont--;
      }
      txt(m.nome, 54, 89, `bold ${titleFont}px Georgia`);
      const manaColors = {
        W: "#fff8d8",
        U: "#99c8df",
        B: "#aaa0b2",
        R: "#e9a18a",
        G: "#9bc8a5",
      };
      m.mana.forEach((x, j) => {
        const xx = 675 - (m.mana.length - 1 - j) * 38;
        c.beginPath();
        c.arc(xx, 80, 17, 0, 2 * Math.PI);
        c.fillStyle = manaColors[x] || "#c7c4b3";
        c.fill();
        c.strokeStyle = "#443d32";
        c.stroke();
        c.textAlign = "center";
        txt(symbols[x] || x, xx, 86, "bold 19px system-ui");
        c.textAlign = "left";
      });
      rect(42, 130, 660, 430, "#292e27", "#413828");
      const scale = Math.max(660 / img.width, 430 / img.height),
        sw = 660 / scale,
        sh = 430 / scale;
      c.drawImage(
        img,
        (img.width - sw) / 2,
        (img.height - sh) * 0.38,
        sw,
        sh,
        42,
        130,
        660,
        430,
      );
      rect(42, 572, 660, 54, "#f4ead1", "#413828");
      const type = spell ? m.tipo : "Criatura Lendária — " + m.tipo;
      let ts = 26;
      c.font = `bold ${ts}px Georgia`;
      while (c.measureText(type).width > 630 && ts > 15) {
        ts--;
        c.font = `bold ${ts}px Georgia`;
      }
      txt(type, 55, 606, `bold ${ts}px Georgia`);
      rect(42, 638, 660, 300, "#f4ead1", "#413828");
      let fs = 27,
        lines,
        quote;
      do {
        lines = wrap(
          m.habilidade
            .replace(/\{T\}/g, "↷")
            .replace(
              /\{(\d+|[WUBRG])\}/g,
              (_, symbol) => symbols[symbol] || "(" + symbol + ")",
            ),
          620,
          `${fs}px Georgia`,
        );
        quote = m.frase
          ? wrap("“" + m.frase + "”", 620, `italic ${fs - 2}px Georgia`)
          : [];
        if ((lines.length + quote.length) * (fs + 6) + 24 < 275 || fs <= 15)
          break;
        fs--;
      } while (true);
      let y = 675;
      lines.forEach((l) => {
        txt(l, 60, y, `${fs}px Georgia`);
        y += fs + 6;
      });
      y += 15;
      quote.forEach((l) => {
        txt(l, 60, y, `italic ${fs - 2}px Georgia`);
        y += fs + 6;
      });
      txt(
        `SCB ${String(m.numero).padStart(3, "0")} · ${m.raridade.toUpperCase()} · NÃO OFICIAL`,
        43,
        982,
        "bold 19px system-ui",
        "#151a13",
      );
      const emblem = new Image();
      emblem.src = "assets/edicao/simbolo.png";
      if (location.protocol !== "file:") {
        await emblem.decode();
        c.drawImage(emblem, 650, 578, 43, 43);
      }
      if (m.poder || m.lealdade) {
        rect(584, 949, 118, 58, "#f4ead1", "#413828");
        c.textAlign = "center";
        txt(m.poder || String(m.lealdade), 643, 988, "bold 32px Georgia");
        c.textAlign = "left";
      }
      canvas.toBlob((blob) => {
        if (!blob) {
          toast("Não foi possível gerar a imagem.");
          return;
        }
        const url = URL.createObjectURL(blob),
          a = document.createElement("a");
        a.href = url;
        a.download = normalize(m.nome).replace(/[^a-z0-9]+/g, "-") + ".png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        toast("Imagem da carta gerada.");
      }, "image/png");
    } catch (err) {
      toast("Não foi possível exportar a carta neste navegador.");
    }
  }
}
startGuild().catch((error) => {
  console.error(error);
  const message = document.createElement("p");
  message.className = "shell notice";
  message.setAttribute("role", "alert");
  message.textContent =
    "A guilda encontrou um erro ao carregar. Atualize a página para tentar de novo.";
  document.querySelector("main").before(message);
});
