/* SCB 1.1 — Guilda viva: vaga-lumes, raios de luz e flâmulas ao vento.
   Só CSS animado (transform/opacity), sem rede nem áudio. Desliga com "Ambiente estático" ou movimento reduzido. */
(() => {
  'use strict';
  // Ambiente vivo vem ligado para todos; quem desligou na versão antiga recomeça ligado (chave nova).
  try { if (localStorage.getItem('scb:ambient:v2') === null) { localStorage.removeItem('scb:ambient:v1'); localStorage.setItem('scb:ambient:v2', '1'); } } catch {}

  const layer = document.createElement('div');
  layer.className = 'vivo-layer';
  layer.setAttribute('aria-hidden', 'true');
  let html = '<i class="vivo-ray r1"></i><i class="vivo-ray r2"></i><i class="vivo-ray r3"></i>';
  for (let i = 0; i < 18; i++) {
    const x = (i * 37 + 11) % 100, y = (i * 53 + 7) % 100, d = 9 + (i * 7) % 11, s = 3 + (i % 3);
    html += `<i class="vivo-fly" style="--x:${x}vw;--y:${y}vh;--d:${d}s;--w:-${(i * 2.3).toFixed(1)}s;--s:${s}px;--dx:${(i % 2 ? 1 : -1) * (30 + (i * 13) % 60)}px;--dy:${-(40 + (i * 17) % 90)}px"></i>`;
  }
  layer.innerHTML = html;
  document.body.prepend(layer);

  // Flâmulas da guilda balançando no topo de cada sala.
  const flag = (side, hue) => `<span class="vivo-banner ${side}" style="--hue:${hue}" aria-hidden="true"><svg viewBox="0 0 40 92"><rect x="0" y="0" width="40" height="4" rx="2" fill="#c9a45c"/><path class="cloth" d="M3 4h34v70l-17 14L3 74Z"/><path d="M7 8h26v62l-13 11-13-11Z" fill="none" stroke="#e7c983" stroke-opacity=".55" stroke-width="1.2"/><image href="assets/edicao/brasao.webp" x="8" y="22" width="24" height="24"/></svg></span>`;
  for (const head of document.querySelectorAll('.pagehead, .entrance-heading')) {
    if (head.querySelector('.vivo-banner')) continue;
    head.classList.add('vivo-host');
    head.insertAdjacentHTML('afterbegin', flag('left', '#1f5b3a') + flag('right', '#7a2a1d'));
  }
})();
