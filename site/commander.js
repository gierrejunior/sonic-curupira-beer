"use strict";

function initCommander({ storage, escape, unlock }) {
  const select = document.querySelector("#player-count");
  const grid = document.querySelector("#life-grid");
  const announcement = document.querySelector("#life-status");
  const newPlayer = (seat) => ({
    nome: "Jogador " + (seat + 1),
    vida: 40,
    veneno: 0,
    dano: {},
  });
  const saved = storage.get("commander", null);
  const legacy = storage.get("players", []);
  const players = Array.from({ length: 6 }, (_, seat) => ({
    ...newPlayer(seat),
    ...(saved?.players[seat] || legacy[seat]),
  }));
  select.value = String(saved?.count || 4);

  const save = () => {
    if (!storage.set("commander", { count: Number(select.value), players })) {
      announcement.textContent = "O navegador não conseguiu salvar a partida.";
    }
  };
  const visible = () => players.slice(0, Number(select.value));
  const displayName = (_, seat) =>
    players[seat].nome.trim() || newPlayer(seat).nome;
  const counters = (key, value, seat, name) => `
    <div class="counter-line">
      <span>${escape(name)}</span>
      <div>
        <button type="button" class="btn secondary" data-counter="${key}" data-delta="-1" aria-label="Reduzir ${escape(name)} do jogador ${seat + 1}">−</button>
        <strong data-value="${key}" aria-live="polite">${value}</strong>
        <button type="button" class="btn secondary" data-counter="${key}" data-delta="1" aria-label="Aumentar ${escape(name)} do jogador ${seat + 1}">+</button>
      </div>
    </div>`;
  function updateStatus(seat) {
    const player = players[seat];
    const element = grid.querySelector(`[data-seat="${seat}"]`);
    const reason =
      player.vida <= 0
        ? "Vida zerada"
        : player.veneno >= 10
          ? "10 ou mais marcadores de veneno"
          : Object.values(player.dano).some((amount) => amount >= 21)
            ? "21 ou mais de dano do mesmo comandante"
            : "";
    element.dataset.eliminated = String(Boolean(reason));
    element.querySelector(".life-status").textContent = reason;
  }
  function draw() {
    const opened = new Set(
      [...grid.querySelectorAll("details[open]")].map(
        (detail) => detail.dataset.track,
      ),
    );
    grid.innerHTML = visible()
      .map(
        (p, seat) => `
      <div class="life-player" data-seat="${seat}">
        <input maxlength="30" data-player="${seat}" aria-label="Nome do jogador ${seat + 1}" value="${escape(p.nome)}">
        <div class="life-total" data-value="vida" aria-live="polite">${p.vida}</div>
        <div class="life-controls">
          ${[-5, -1, 1, 5].map((delta) => `<button class="btn secondary" data-counter="vida" data-delta="${delta}" aria-label="${delta < 0 ? "Remover" : "Adicionar"} ${Math.abs(delta)} de vida do jogador ${seat + 1}">${delta > 0 ? "+" : ""}${delta}</button>`).join("")}
        </div>
        ${counters("veneno", p.veneno, seat, "Veneno")}
        <details data-track="primary-${seat}" ${opened.has("primary-" + seat) ? "open" : ""}>
          <summary>Dano de comandante</summary>
          <p class="muted">Cada ajuste também altera a vida.</p>
          ${visible()
            .map((_, source) =>
              counters(
                "dano-" + source,
                p.dano[source] || 0,
                seat,
                displayName(null, source),
              ),
            )
            .join("")}
          <details data-track="secondary-${seat}" ${opened.has("secondary-" + seat) ? "open" : ""}>
            <summary>Segundos comandantes</summary>
            ${visible()
              .map((_, source) =>
                counters(
                  "dano-" + (source + 6),
                  p.dano[source + 6] || 0,
                  seat,
                  displayName(null, source) + " (2º)",
                ),
              )
              .join("")}
          </details>
        </details>
        <p class="life-status" role="status"></p>
      </div>
    `,
      )
      .join("");
    visible().forEach((_, seat) => updateStatus(seat));
  }
  select.addEventListener("change", () => {
    draw();
    save();
  });
  grid.addEventListener("change", ({ target }) => {
    if (!target.matches("[data-player]")) return;
    players[Number(target.dataset.player)].nome = target.value;
    save();
    // A redraw would detach another button that the user may be clicking
    // while the name input loses focus. Update the visible labels in place.
    for (const line of grid.querySelectorAll(
      ".counter-line:has([data-counter^='dano-'])",
    )) {
      const buttons = line.querySelectorAll("button");
      const source = Number(buttons[0].dataset.counter.slice(5));
      const seat = Number(line.closest("[data-seat]").dataset.seat);
      const name = displayName(null, source % 6) + (source >= 6 ? " (2º)" : "");
      line.querySelector("span").textContent = name;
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
    const button = target.closest("[data-counter]");
    if (!button) return;
    const wrapper = button.closest("[data-seat]");
    const seat = Number(wrapper.dataset.seat);
    const player = players[seat];
    const key = button.dataset.counter;
    const delta = Number(button.dataset.delta);
    const field = wrapper.querySelector(`[data-value="${key}"]`);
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
    players.forEach((player, seat) =>
      Object.assign(player, newPlayer(seat), { nome: player.nome }),
    );
    draw();
    announcement.textContent = "Partida reiniciada com 40 pontos de vida.";
    save();
  };
  draw();
}
