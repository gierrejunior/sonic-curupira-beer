"use strict";

async function startGuild() {
  const localRequested =
    new URLSearchParams(location.search).get("acervo") === "local";
  const localHost = ["localhost", "127.0.0.1", "[::1]", ""].includes(
    location.hostname,
  );
  if (localHost && (localRequested || window.SCB_LOCAL_GUILD)) {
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
  const playerCards = clone(window.GUILDA.planeswalkers);
  if (localEdition) {
    for (const game of data.jogos) {
      const publicGame = window.GUILDA.jogos.find(
        (entry) => entry.nome === game.nome,
      );
      if (publicGame)
        Object.assign(game, publicGame, original.fotosJogos?.[publicGame.id]);
    }
  }
  const editable = ["historias", "campeoes", "personagens", "decks", "frases"];
  function applyEdits(ed) {
    for (const k of editable) {
      if (Array.isArray(ed[k])) data[k] = ed[k];
    }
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
  // O índice e os atalhos da Taverna seguem a mesma coleção de crônicas.
  const taleIndex = $(".tale-index");
  const tales = $$("#historia .guild-tale");
  for (const tale of tales) {
    const title = tale.querySelector("h2").textContent;
    taleIndex.add(new Option(title, tale.id));
  }
  taleIndex.onchange = () => {
    const target = taleIndex.value;
    if (!target) return;
    taleIndex.value = "";
    if (location.hash === "#historia/" + target) goToTitle($("#" + target + "-title"));
    else location.hash = "historia/" + target;
  };
  tales.slice().reverse().forEach((tale, index) => {
    const link = document.createElement("a");
    link.href = "#historia/" + tale.id;
    const title = tale.querySelector("h2").textContent;
    if (index < 4) {
      const img = tale.querySelector(".tale-art img").cloneNode();
      img.alt = "";
      link.append(img);
      const label = document.createElement("span");
      label.textContent = title;
      label.append($(".guild-room-door .glyph-arrow").cloneNode(true));
      link.append(label);
      $(".lore-spread").append(link);
    } else {
      link.textContent = title;
      $(".more-tales").append(link);
    }
  });
  const pages = $$(".page").map((p) => p.id);
  let route = "inicio";
  function navigate(event) {
    if (clips.open) clips.close();
    const [target, detail] = location.hash.slice(1).split("/");
    if (target === "main" && event) return;
    route =
      pages.includes(target) ? target : "inicio";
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
      ($("#nav a[aria-current]")?.textContent ||
        (route === "kingdoms" ? "Convite de Kingdoms" : "Início")) +
      " · Sonic Curupira Beer";
    window.scrollTo({ top: 0, behavior: "instant" });
    if (event) $("#main").focus({ preventScroll: true });
    if (route === "taverna") {
      drawAchievements();
      const tool = ["commander","kingdoms","dados","sorteios","partidas","torneios"].includes(detail) ? detail : "";
      const previousTool=$("#taverna").dataset.tool;
      $("#taverna").dataset.tool=tool;
      if(!tool && previousTool) $(".tavern-optional").open=false;
      $$(".tavern-jumps a").forEach(a=>{if(a.getAttribute("href")==="#taverna/"+tool)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
      if(!tool && event) $("#taverna").querySelector("h1").focus?.({preventScroll:true});
    }
    // A consistent room identity; never put invitation tokens in the trail or title.
    const roomNames={inicio:"Salão Principal",historia:"Crônicas da Guilda",jogos:"Multiverso",membros:"Salão dos Planeswalkers",memorias:"Relicário",galeria:"Salão de Memórias",taverna:"Taverna",sorteio:"Convite de amigo invisível",kingdoms:"Convite de Kingdoms"};
    const toolNames={commander:"Mesa de Guerra · Commander",kingdoms:"Sala do Trono · Kingdoms",dados:"Mesa dos Destinos · Dados",sorteios:"Oráculo da Guilda · Sorteios",partidas:"Crônicas da Mesa",torneios:"Arena de Torneios"};
    const activeTool=route==="taverna"?$("#taverna").dataset.tool:"";
    const room=toolNames[activeTool]||roomNames[route]||roomNames.inicio;
    document.body.dataset.guildRoom=activeTool||route;
    $("#guild-trail").hidden=route==="inicio";
    $("#guild-trail").classList.toggle("on-scene", !activeTool && !!document.getElementById(route).querySelector(".pagehead"));
    $("#guild-trail-parent").hidden=$("#guild-trail-divider").hidden=!activeTool;
    $("#guild-room-current").textContent=room;
    document.title=room+" · Sonic Curupira Beer";
    if (route === "memorias") drawGallery();
    memoryGallery.route(route);
    $$(".page[hidden] video[data-replay]").forEach((video) => video.pause());
    if (route === "historia" && document.getElementById(detail)?.matches("#historia .guild-tale")) {
      goToTitle($("#" + detail + "-title"));
    }
    if (route === "jogos" && detail) {
      const game = data.jogos.find((entry) => entry.id === detail);
      if (game) {
        $("#game-type").value = "Todos";
        drawGames();
        goToTitle(document.getElementById("game-" + game.id));
      }
    }
    draws.route(route,detail);
    const onlineInvite = kingdomsOnline.route(route, detail);
    if (route === "kingdoms" && !onlineInvite) kingdoms.showInvite(detail);
    if (route === "taverna" && detail === "missoes") {
      $("#mission-title").focus({preventScroll:true});
      $(".quest-board").scrollIntoView({block:"start",behavior:"instant"});
    }
    if (route === "taverna" && detail === "kingdoms") goToTitle($("#kingdoms-title"), false);
    if (route === "taverna" && detail === "commander") goToTitle($("#life-counter-title"), false);
    if (route === "taverna" && detail === "sorteios") goToTitle($("#draw-title"), false);
    if (route === "taverna" && detail === "partidas") goToTitle($("#match-title"), false);
    if (route === "taverna" && detail === "torneios") goToTitle($("#tournament-title"), false);
    if (route === "taverna" && detail === "dados") goToTitle($("#dice-title"), false);
    if (route === "membros" && detail === "planeswalkers")
      goToTitle($("#planeswalker-title"), false);
  }
  function goToTitle(heading, scroll = true) {
    for(let parent=heading.closest("details");parent;parent=parent.parentElement?.closest("details"))parent.open=true;
    heading.focus({ preventScroll: true });
    if (scroll) (heading.closest(".game,.guild-tale") || heading).scrollIntoView({ block: "start", behavior: "instant" });
    else window.scrollTo({top:0,behavior:"instant"});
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
  document.addEventListener("pointerdown", event => {
    if ($("#nav").classList.contains("open") && !event.target.closest("#nav,#menu")) $("#menu").click();
  });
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
  const scenes = [
    ["sede", "A guilda reunida", "Os aventureiros na taverna do Curupira."],
    ["rio", "Os botos de luz", "Três aventureiros veem botos luminosos saltar ao lado do barco."],
    ["mural", "A próxima missão", "Três amigos com uma bússola mágica escolhem um mapa na taverna."],
    ["portal", "Do outro lado do portal", "Aventureiros e um pequeno dragão diante de uma cidade flutuante."],
    ...tales.flatMap(tale => {
      const title = tale.querySelector("h2").textContent;
      return Array.from(tale.querySelectorAll(".tale-art img"), img => {
        const key = img.dataset.chapter || img.closest(".tale-art").dataset.scene;
        const chapter = img.dataset.caption ? " · " + img.dataset.caption : "";
        return [key, title + chapter, img.alt];
      });
    }),
  ].map(([key, titulo, alt]) => ({
    id: "cena-" + key, titulo, alt, cat: "Ilustrações da guilda",
    foto: `assets/edicao/${key === "sede" ? "taverna-oficial" : "guilda-" + key}.webp`,
  }));
  const archive = [...data.galeria, ...scenes.filter(scene => !data.galeria.some(item => item.foto === scene.foto))];
  const galleryById = new Map(archive.map((item) => [item.id, item]));
  const assetUrl = (path) => window.SCB_ASSETS?.[path] || path;
  let localCardsAvailable = false;
  if (localEdition) {
    $("#edition-note").textContent =
      "Abra uma carta para ampliar ou baixar o PNG da edição local.";
    $("#archive-intro").textContent =
      "Fotos, capturas, vídeos e relíquias da guilda. Procure por jogo, ano ou palavra-chave.";
    $("#nav-galeria").hidden = false;
    $("#open-gallery").hidden = false;
    $("#export-publish").hidden = true;
    $("#local-walker-actions").hidden = false;
    fetch("assets/local/SCB-Planeswalkers-Card-Conjurer.zip", {
      method: "HEAD",
    })
      .then((result) => {
        if (!result.ok) return;
        localCardsAvailable = true;
        $("#local-walker-download").hidden = false;
        drawCards();
      })
      .catch(() => {});
  } else {
    $("#format option[value='video']").hidden = !archive.some(
      (entry) => entry.video,
    );
  }
  function tile(g, allowFavorite = true) {
    return `<article class="tile"><button class="media tile-media" data-media="${esc(g.id)}" aria-label="${g.video ? "Reproduzir" : "Ampliar"} ${esc(g.titulo)}"><img loading="lazy" class="${g.contain ? "contain" : ""}" src="${esc(assetUrl(g.foto))}" alt="${esc(g.alt || g.titulo)}"><span class="tile-icon" aria-hidden="true">${g.video ? "▶" : "⤢"}</span></button><div class="tile-copy"><div><h3>${esc(g.titulo)}</h3><small>${esc(g.cat)}${g.ano ? " · " + esc(g.ano) : ""}</small></div>${allowFavorite ? `<button class="icon-btn fav" data-fav="${esc(g.id)}" aria-pressed="${favs.has(g.id)}" aria-label="${favs.has(g.id) ? "Remover dos" : "Adicionar aos"} favoritos: ${esc(g.titulo)}">${favs.has(g.id) ? "★" : "☆"}</button>` : ""}</div></article>`;
  }
  const galleryGroups = localEdition
    ? archive.filter(
        (item) =>
          item.cat === "Encontros" ||
          ["registro-004", "registro-005"].includes(item.id),
      )
    : [];
  const galleryPortraits = localEdition ? data.retratosGaleria || [] : [];
  for (const item of galleryPortraits) galleryById.set(item.id, item);
  const memoryGallery = initMemoryGallery({local:localEdition, items:localEdition ? [...archive.filter(g=>g.foto.startsWith('assets/arquivo/')), ...galleryPortraits] : [], showMedia});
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
      ${game.id === "fortnite" && game.clipes?.length ? `<button class="clip-open" type="button" data-clips aria-haspopup="dialog"><span aria-hidden="true">▶</span> Ver ${game.clipes.length} clipes da galera</button>` : ""}
      <div class="game-links">${source}
      ${!home && game.cat ? `<button class="text-link" data-game="${esc(game.cat)}">Ver registros ↗</button>` : ""}</div>
    </div></article>`;
  }
  // O player externo só existe enquanto a pessoa escolhe ver os clipes.
  const clips = $("#fortnite-clips");
  const highlights = window.GUILDA.jogos.find(game => game.id === "fortnite")?.clipes || [];
  function pickClip(index) {
    const clip = highlights[index];
    if (!clip || !/^[a-zA-Z0-9_-]{11}$/.test(clip.id)) return;
    const frame = document.createElement("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/" + clip.id + "?rel=0&playsinline=1";
    frame.title = "Fortnite · " + clip.titulo + " · GR-Dev";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allowFullscreen = true;
    frame.allow = "encrypted-media; picture-in-picture";
    $("#clip-screen").replaceChildren(frame);
    $("#clip-source").href = "https://www.youtube.com/watch?v=" + clip.id;
    $$("#clip-list button").forEach((button, i) => button.setAttribute("aria-pressed", String(index === i)));
  }
  highlights.forEach((clip, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = `<strong>${esc(clip.titulo)}</strong><small>${esc(clip.tempo)}</small>`;
    button.onclick = () => pickClip(index);
    $("#clip-list").append(button);
  });
  $("#clip-close").onclick = () => clips.close();
  clips.addEventListener("close", () => $("#clip-screen").replaceChildren());
  clips.addEventListener("click", e => { if (e.target === clips) clips.close(); });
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
  function cardFiles(card) {
    const localBase =
      "assets/local/planeswalkers/SCB-" + String(card.numero).padStart(3, "0");
    return localCardsAvailable
      ? { png: localBase + ".png", preview: localBase + ".webp", large: localBase + "-hd.webp" }
      : { png: card.png, preview: card.previa, large: card.ampliada || card.previa };
  }
  let visibleCards = playerCards;
  function drawCards() {
    const query = normalize($("#card-search").value.trim());
    const color = $("#card-color").value;
    const visible = (visibleCards = playerCards.filter((card) => {
      const mana = [
        ...card.mana.filter((symbol) => /^[WUBRG]$/.test(symbol)),
        ...Array.from(
          card.habilidade.matchAll(/\{([WUBRG])\}/g),
          ([, symbol]) => symbol,
        ),
      ];
      return (
        (!color || (color === "C" ? !mana.length : mana.includes(color))) &&
        normalize(
          [card.nome, card.tipo, card.stand, card.habilidade].join(" "),
        ).includes(query)
      );
    }));
    $("#card-count").textContent =
      `${visible.length} de ${playerCards.length} cartas`;
    $("#walker-cards").innerHTML =
      visible
        .map((card) => {
          const { preview } = cardFiles(card);
          return `<article class="player-card"><button type="button" data-card="${esc(card.id)}" aria-label="Ampliar carta de ${esc(card.nome)}"><img loading="lazy" src="${esc(assetUrl(preview))}" width="560" height="784" alt=""></button><h2>${esc(card.nome)}</h2></article>`;
        })
        .join("") ||
      '<p class="empty">Nenhuma carta encontrada com esses filtros.</p>';
  }
  $("#card-search").addEventListener("input", drawCards);
  $("#card-color").addEventListener("change", drawCards);
  drawCards();
  const viewer = $("#viewer");
  let cardMode = null;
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
    cardMode = null;
    $("#prev-media").disabled = $("#next-media").disabled = false;
    mediaList = list;
    mediaIndex = Math.max(
      0,
      list.findIndex((x) => x === g || (x.id && x.id === g.id)),
    );
    drawViewer();
  }
  function stepMedia(n) {
    if (cardMode) {
      const i = visibleCards.findIndex((c) => c.id === cardMode);
      const next = visibleCards[i + n];
      if (next) showCard(next.id);
      return;
    }
    if (mediaIndex + n >= 0 && mediaIndex + n < mediaList.length) {
      mediaIndex += n;
      drawViewer();
    }
  }
  function showCard(id) {
    const card = playerCards.find((player) => player.id === id);
    if (!card) return;
    mediaList = [];
    cardMode = card.id;
    const list = visibleCards.some((c) => c.id === card.id) ? visibleCards : [card];
    const at = list.findIndex((c) => c.id === card.id);
    $("#viewer-nav").hidden = list.length <= 1;
    $("#viewer-index").textContent = `${at + 1} / ${list.length}`;
    $("#prev-media").disabled = at <= 0;
    $("#next-media").disabled = at >= list.length - 1;
    $("#viewer-label").textContent = card.nome;
    const { png, large } = cardFiles(card);
    $("#viewer-body").innerHTML =
      `<figure class="rendered-card"><img class="card-print" src="${esc(assetUrl(large))}" width="1005" height="1407" alt="Carta de ${esc(card.nome)}, Planeswalker Full Art renderizado no Card Conjurer"><figcaption>
      <div class="card-actions"><a class="btn primary" href="${esc(assetUrl(png))}" download>Baixar PNG</a>
      ${card.arteOriginal ? `<a class="btn secondary" href="${esc(assetUrl(card.arteOriginal))}">Ver ilustração original</a>` : ""}</div>
      <details><summary>Descrição em texto</summary><p>${esc(card.tipo)} · Lealdade inicial ${esc(card.lealdade)}</p>
      <ul>${card.habilidade
        .split("\n")
        .map((line) => `<li>${esc(line)}</li>`)
        .join("")}</ul></details>
      </figcaption></figure>`;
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
    cardMode = null;
    $("#viewer-body").innerHTML = "";
    if (!editor.open && lastFocus?.isConnected) lastFocus.focus();
  });
  let touchX = null;
  viewer.addEventListener("touchstart", (e) => {
    touchX = e.touches.length === 1 ? e.touches[0].clientX : null;
  }, { passive: true });
  viewer.addEventListener("touchend", (e) => {
    if (touchX === null || e.target.closest("video, details")) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 60) stepMedia(dx < 0 ? 1 : -1);
  }, { passive: true });
  viewer.addEventListener("keydown", (e) => {
    if ((!mediaList.length && !cardMode) || e.target.tagName === "VIDEO") return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      stepMedia(1);
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepMedia(-1);
    }
  });
  function drawEntries() {
    const map = {
      historias: ["stories"],
      personagens: ["characters"],
      decks: [
        "decks",
        "Os decks dos integrantes ainda precisam ser cadastrados.",
      ],
      campeoes: [
        "champions",
        "Nenhum resultado de torneio confirmado. Registre os campeões na Oficina.",
      ],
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
    time: ["Viajante do tempo", "Descubra o destino do lobo de pedra.", "historia/lobo", "book"],
    relic: ["Arqueólogo", "Abra uma foto, ilustração ou vídeo.", "memorias", "gallery"],
    card: ["Planeswalker", "Examine uma carta da guilda.", "membros", "cards"],
    dice: ["Crítico?", "Role um dado na Taverna.", "taverna/dados", "die"],
    life: ["Comandante", "Ajuste a vida de um jogador.", "taverna/commander", "swords"],
    fav: ["Colecionador", "Marque uma relíquia como favorita.", "memorias", "star"],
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
    const missions = Object.entries(achievementInfo);
    const completed = missions.filter(([key]) => achievements.has(key)).length;
    $("#quest-progress").textContent = completed === missions.length
      ? "Todos os selos conquistados!"
      : `${completed} de ${missions.length} selos conquistados`;
    $("#achievements").innerHTML = missions.map(([key, [name, desc, route, icon]]) => {
      const done = achievements.has(key);
      return `<a href="#${route}" class="quest-link${done ? " sealed" : ""}">
        <span class="quest-seal"><svg class="glyph" aria-hidden="true"><use href="#i-${icon}"/></svg></span>
        <span><strong>${esc(name)}</strong><small>${esc(desc)}</small></span>
        <span class="quest-state" aria-label="${done ? "Concluída" : "Iniciar"}">${done ? "✓" : "→"}</span>
      </a>`;
    }).join("");
  }
  drawAchievements();
  // O texto e a imagem ampliada acompanham o mesmo capítulo.
  for (const turn of $$(".tale-turn")) {
    const tale = turn.closest(".guild-tale");
    const art = tale.querySelector(".tale-art");
    const story = document.getElementById(turn.getAttribute("aria-controls"));
    const firstScene = art.dataset.scene;
    const forward = turn.textContent;
    turn.addEventListener("click", () => {
      const after = art.dataset.scene === firstScene;
      art.dataset.scene = after ? art.children[1].dataset.chapter : firstScene;
      for (const pair of [art, story]) {
        pair.children[0].hidden = after;
        pair.children[1].hidden = !after;
      }
      turn.textContent = after ? turn.dataset.back : forward;
      if (tale.id === "lobo") {
        tale.querySelector(".castle-link").hidden = !after;
        if (after) unlock("time");
      }
      if (tale.getBoundingClientRect().top < 0) {
        tale.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
  }
  const challenges = [
    ["O bardo de plantão", "Escolham alguém pra narrar uma jogada como se fosse a final de um campeonato."],
    ["O conselho dos novatos", "Quem menos conhece o jogo escolhe a primeira estratégia. O resto da mesa banca a ideia."],
    ["Arqueologia da resenha", "Abram uma foto antiga. Cada um tenta lembrar o que aconteceu logo depois."],
    ["A guilda às cegas", "Uma pessoa descreve um jogo sem dizer o nome. A primeira a acertar escolhe o próximo."],
    ["O patrono do caos", "Antes da partida, cada um aposta qual vai ser o momento mais absurdo. Confiram no fim."],
    ["Crônicas em uma frase", "No fim da partida, inventem juntos o título do capítulo de hoje."],
    ["Aprendizes de cartógrafo", "Desenhem de memória um mapa que a galera conhece. Comparem com o original."],
    ["Voto de silêncio", "Por uma rodada, tentem combinar uma estratégia usando só gestos ou emotes."],
  ];
  let challenge = storage.get("guild-night", 0);
  function showChallenge(index) {
    challenge = Number.isInteger(index) && challenges[index] ? index : 0;
    const [title, text] = challenges[challenge];
    $("#quest-prompt").innerHTML = `<h3>${esc(title)}</h3><p>${esc(text)}</p>`;
  }
  showChallenge(challenge);
  $("#quest-roll").onclick = () => {
    showChallenge((challenge + 1 + Math.floor(Math.random() * (challenges.length - 1))) % challenges.length);
    storage.set("guild-night", challenge);
  };
  let sides = 20,
    rolls = [];
  const diceSides = [4, 6, 8, 10, 12, 20, 100];
  const dice3d=initDice3D($("#dice-canvas"));
  const diceGlyph={4:"▲",6:"■",8:"◆",10:"⬟",12:"⬢",20:"⬡",100:"%"};
  function diceLabel(){const q=clamp($("#dice-qty").value,1,20,1),m=clamp($("#dice-mod").value,-100,100,0);return `${q}d${sides}${m?(m>0?" + ":" − ")+Math.abs(m):""}`;}
  function drawDice() {
    $("#dice-choices").innerHTML = diceSides
      .map(
        (n) =>
          `<button class="btn secondary die-choice" data-dice="${n}" aria-pressed="${sides === n}"><span aria-hidden="true">${diceGlyph[n]}</span>d${n}</button>`,
      )
      .join("");
    $("#roll").textContent = "Rolar " + diceLabel();
    dice3d.preview(sides);
  }
  function clamp(n, min, max, f) {
    n = Number(n);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.trunc(n))) : f;
  }
  drawDice();
  // − e + sem teclado: toque muda 1; segurar acelera (útil para bônus maiores).
  const stepBy=b=>{const input=$(b.dataset.step);input.value=clamp(Number(input.value)+Number(b.dataset.d),Number(input.min),Number(input.max),0);$("#roll").textContent="Rolar "+diceLabel();};
  $$("[data-step]").forEach(b=>{let hold=0,rep=0,held=false;const stop=()=>{clearTimeout(hold);clearInterval(rep);};
    b.addEventListener("pointerdown",e=>{if(b.disabled)return;held=false;stop();hold=setTimeout(()=>{held=true;rep=setInterval(()=>stepBy(b),90);},420);});
    ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,stop));
    b.addEventListener("contextmenu",e=>e.preventDefault());
    b.addEventListener("click",()=>{if(held){held=false;return;}stepBy(b);});});
  ["#dice-qty","#dice-mod"].forEach(id=>$(id).addEventListener("input",()=>{$("#roll").textContent="Rolar "+diceLabel();}));
  $("#dice-stage").addEventListener("click",()=>$("#roll").click());
  $("#dice-stage").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("#roll").click();}});
  $("#roll").onclick = () => {
    if($("#roll").disabled)return;
    let q = clamp($("#dice-qty").value, 1, 20, 1),
      m = clamp($("#dice-mod").value, -100, 100, 0);
    $("#dice-qty").value = q;
    $("#dice-mod").value = m;
    let values = Array.from(
        { length: q },
        () => scbDie(sides),
      ),
      sum = values.reduce((a, b) => a + b, 0) + m;
    const result = $("#dice-result");
    const rolledSides=sides, button=$("#roll"), stage=$("#dice-stage");
    button.disabled=true;result.textContent="…";$("#dice-detail").textContent="Rolando…";$("#dice-faces").replaceChildren();
    stage.classList.add("rolling");stage.classList.remove("crit","fumble");
    $$("[data-dice],[data-step]").forEach(b=>b.disabled=true);
    let settled=false;const settle=()=>{
      if(settled)return;settled=true;clearTimeout(safety);
      stage.classList.remove("rolling");
      result.textContent=sum;result.classList.remove("pop");void result.offsetWidth;result.classList.add("pop");
      const crit=rolledSides===20&&q===1&&values[0]===20, fumble=rolledSides===20&&q===1&&values[0]===1;
      stage.classList.toggle("crit",crit);stage.classList.toggle("fumble",fumble);
      const hi=Math.max(...values),lo=Math.min(...values);
      $("#dice-faces").innerHTML=values.map((v,i)=>`<li class="die-face${q>1&&v===hi&&hi!==lo?" high":""}${q>1&&v===lo&&hi!==lo?" low":""}${v===rolledSides?" max":""}${v===1?" one":""}" style="--i:${i}"><small>d${rolledSides}</small>${v}</li>`).join("")+(m?`<li class="die-face mod" style="--i:${q}"><small>bônus</small>${m>0?"+":"−"}${Math.abs(m)}</li>`:"");
      const desc=`${q}d${rolledSides}${m>=0?"+":""}${m}: [${values.join(", ")}] = ${sum}`;
      $("#dice-detail").textContent=(crit?"Crítico! ":fumble?"Falha crítica… ":"")+desc+(q>6||rolledSides===100&&q>3?" · A mesa mostra os primeiros dados; a lista mostra todos.":"");rolls.unshift(desc);rolls=rolls.slice(0,10);
      $("#roll-history").innerHTML=rolls.map(r=>`<li>${esc(r)}</li>`).join("");
      button.disabled=false;$$("[data-dice],[data-step]").forEach(b=>b.disabled=false);unlock("dice");
    };
    // A rolagem nunca pode travar a tela: se a animação falhar ou demorar, o resultado aparece mesmo assim.
    const safety=setTimeout(settle,3200);
    try{dice3d.animate(rolledSides,values,settle);}catch{settle();}
  };
  const commander = initCommander({ storage, escape: esc, unlock });
  const kingdoms = initKingdoms({ storage, commander });
  const kingdomsOnline = initKingdomsOnline({ commander });
  const draws=initDraws({storage,commander});
  initSessionTools({storage,commander,kingdoms});
  initTournaments({storage,commander});
  initTableMode();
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
  });
  $("#add-entry").onclick = () => {
    openEditor(
      "Novo registro",
      `<form id="entry-form" class="editor-form"><label>Seção<select name="section"><option value="historias">Histórias de RPG</option><option value="personagens">Personagens</option><option value="decks">Decks</option><option value="campeoes">Hall da fama</option></select></label><label>Título<input required name="title" maxlength="120"></label><label>Descrição<textarea name="text" maxlength="2500"></textarea></label><button class="btn primary" type="submit">Adicionar registro</button></form>`,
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
    if (!d || typeof d !== "object" || Array.isArray(d))
      throw Error("Backup incompatível.");
    const out = {};
    for (const k of editable) {
      if (k === "frases" && !Object.hasOwn(d, k)) continue;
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
    if (d.scene) {
      const scene = scenes.find(item => item.id === "cena-" + d.scene);
      if (scene) showMedia(scene, scenes);
    } else if (b.hasAttribute("data-clips")) {
      $$("video[data-replay]").forEach(video => video.pause());
      clips.showModal();
      pickClip(0);
    } else if (d.media) {
      const g = galleryById.get(d.media);
      if (g) {
        const list =
          route === "memorias"
            ? filtered
            : route === "galeria"
              ? galleryPortraits.includes(g)
                ? galleryPortraits
                : galleryGroups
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
    } else if (d.card) {
      showCard(d.card);
    } else if (d.dice) {
      sides = Number(d.dice);
      drawDice();
      $$("[data-dice]")
        .find((x) => Number(x.dataset.dice) === sides)
        ?.focus();
    }
  });
  navigate();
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
