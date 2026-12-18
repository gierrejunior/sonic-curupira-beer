/* SCB 1.1 — Guilda viva: vaga-lumes.
   Só CSS animado (transform/opacity), sem rede nem áudio. Desliga com "Ambiente estático" ou movimento reduzido. */
(() => {
  'use strict';
  // Ambiente vivo vem ligado para todos; quem desligou na versão antiga recomeça ligado (chave nova).
  try { if (localStorage.getItem('scb:ambient:v2') === null) { localStorage.removeItem('scb:ambient:v1'); localStorage.setItem('scb:ambient:v2', '1'); } } catch {}

  const layer = document.createElement('div');
  layer.className = 'vivo-layer';
  layer.setAttribute('aria-hidden', 'true');
  let html = '';
  for (let i = 0; i < 10; i++) {
    const x = i % 2 ? 98 - i * .6 : 2 + i * .6, y = (i * 53 + 7) % 100, d = 9 + (i * 7) % 11, s = 3 + (i % 3);
    html += `<i class="vivo-fly" style="--x:${x}vw;--y:${y}vh;--d:${d}s;--w:-${(i * 2.3).toFixed(1)}s;--s:${s}px;--dx:${(i % 2 ? 1 : -1) * (30 + (i * 13) % 60)}px;--dy:${-(40 + (i * 17) % 90)}px"></i>`;
  }
  layer.innerHTML = html;
  document.body.prepend(layer);

})();
