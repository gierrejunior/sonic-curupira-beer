/* Janela "Compartilhar" reutilizável: prévia, ícones redondos por rede e campo do link com "Copiar link".
   Uso: window.SCB_SHARE({ title, text, url }). Nada é enviado a terceiros até o usuário tocar numa rede. */
(() => {
  'use strict';
  const I = {
    wa: '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z"/><path d="M8.5 8.5c.3 2.9 2.6 5.5 5.6 6.4l1.2-1.3-1.8-.9-.8.8a5 5 0 0 1-2.6-2.6l.8-.8-.9-1.8-1.5.2Z"/>',
    tg: '<path d="m21 4-18 7 6 2 2 6 3-4 5 4 2-15Z"/><path d="m9 13 9-6-7 8"/>',
    fb: '<path d="M14 8h2.5V4.5H14A3.5 3.5 0 0 0 10.5 8v2.5H8V14h2.5v7H14v-7h2.5l.5-3.5h-3V8.5c0-.3.2-.5.5-.5Z"/>',
    x: '<path d="M4 4l16 16M20 4 4 20" stroke-width="2.2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    more: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let dlg;
  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'share-sheet';
    dlg.setAttribute('aria-labelledby', 'share-sheet-title');
    document.body.append(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-share-close]')) dlg.close(); });
  }
  async function copy(url, note) {
    try { await navigator.clipboard.writeText(url); }
    catch { const f = dlg.querySelector('input'); f.focus(); f.select(); try { document.execCommand('copy'); } catch {} }
    note.textContent = 'Link copiado.';
    setTimeout(() => { note.textContent = ''; }, 2200);
  }
  window.SCB_SHARE = ({ title, text, url }) => {
    if (!dlg) build();
    const e = encodeURIComponent, msg = text + ' ' + url;
    const nets = [
      ['wa', 'WhatsApp', 'https://wa.me/?text=' + e(msg)],
      ['tg', 'Telegram', 'https://t.me/share/url?url=' + e(url) + '&text=' + e(text)],
      ['fb', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + e(url)],
      ['x', 'X', 'https://twitter.com/intent/tweet?text=' + e(text) + '&url=' + e(url)],
      ['mail', 'E-mail', 'mailto:?subject=' + e(title) + '&body=' + e(msg)]
    ];
    dlg.innerHTML = `<div class="share-sheet-box">
      <header><h2 id="share-sheet-title">Compartilhar</h2><button type="button" class="share-close" data-share-close aria-label="Fechar">✕</button></header>
      <div class="share-preview"><strong>${esc(title)}</strong><p>${esc(text)}</p></div>
      <div class="share-nets">
        ${nets.map(([k, n, h]) => `<a class="share-net share-${k}" href="${esc(h)}" target="_blank" rel="noopener"><span>${svg(k)}</span>${n}</a>`).join('')}
        <button type="button" class="share-net share-copy" data-share-copy><span>${svg('copy')}</span>Copiar</button>
        ${navigator.share ? `<button type="button" class="share-net share-more" data-share-more><span>${svg('more')}</span>Mais</button>` : ''}
      </div>
      <div class="share-link"><input readonly value="${esc(url)}" aria-label="Link"><button type="button" class="btn primary" data-share-copy>Copiar link</button></div>
      <p class="share-note" role="status" aria-live="polite"></p>
    </div>`;
    const note = dlg.querySelector('.share-note');
    dlg.querySelectorAll('[data-share-copy]').forEach((b) => { b.onclick = () => copy(url, note); });
    const more = dlg.querySelector('[data-share-more]');
    if (more) more.onclick = async () => { try { await navigator.share({ title, text, url }); dlg.close(); } catch {} };
    dlg.showModal();
  };
})();
