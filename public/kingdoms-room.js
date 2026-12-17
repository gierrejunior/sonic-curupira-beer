/* SCB 1.1 — Mesa online de Kingdoms (como mtgkingdoms.com).
   Quem cria escolhe o número de jogadores e manda UM link. Cada aparelho que entra recebe o próximo papel
   do sorteio, feito no servidor de mesas (Cloudflare Worker); o mesmo aparelho sempre vê o mesmo papel.
   Ninguém, nem quem criou, vê os papéis dos outros. O Rei aparece para todos, como manda a regra. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const api = () => String(window.SCB_ROOMS_API || '').replace(/\/$/, '');
  const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
  const box = $('#kingdom-room'), ticket = $('#kingdom-ticket');
  if (!box || !ticket) return;
  box.hidden = !api();

  function device() {
    let id = '';
    try { id = localStorage.getItem('scb-device-v1') || ''; } catch {}
    if (!/^[a-f0-9]{32}$/.test(id)) {
      id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem('scb-device-v1', id); } catch {}
    }
    return id;
  }
  async function call(path, body) {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const r = await fetch(api() + path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      const d = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, d };
    } catch { return { ok: false, status: 0, d: { error: 'Sem conexão com o servidor de mesas. Confira a internet e tente de novo.' } }; }
    finally { clearTimeout(timer); }
  }
  const shareURL = (code) => {
    const u = new URL(location.href);
    if (u.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) {
      const canonical = document.querySelector('link[rel="canonical"]')?.href;
      if (canonical && !window.SCB_ROOMS_LOCAL_LINKS) return new URL('#kingdoms/' + code, canonical).href;
    }
    u.search = ''; u.hash = 'kingdoms/' + code; return u.href;
  };

  // ——— Criar mesa ———
  const count = $('#room-count'), status = $('#room-status'), share = $('#room-share');
  $('#room-create')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget; btn.disabled = true; status.textContent = 'Embaralhando os papéis…';
    const r = await call('/tables', { players: Number(count.value) });
    btn.disabled = false;
    if (!r.ok) { status.textContent = r.d.error || 'Não foi possível criar a mesa.'; return; }
    const code = r.d.code, url = shareURL(code), name = $('#room-name').value.trim();
    try { sessionStorage.setItem('scb-room-name', name); } catch {}
    status.textContent = `Mesa ${code} criada para ${r.d.players} jogadores. Mande o link e entre você também.`;
    share.hidden = false;
    $('[data-room-code]', share).textContent = code;
    $('input', share).value = url;
    $('[data-room-join]', share).href = '#kingdoms/' + code;
    // Um botão só: no celular abre o menu do sistema (WhatsApp, Telegram…) com mensagem + link; a prévia usa a imagem da guilda.
    const message = `⚔️ Kingdoms na Sonic Curupira! Entra na mesa ${code}, toca em Entrar e vê seu papel secreto:`;
    $('[data-room-share]', share).onclick = async () => {
      if (navigator.share) { try { await navigator.share({ title: 'Kingdoms · mesa ' + code, text: message, url }); return; } catch (err) { if (err.name === 'AbortError') return; } }
      window.open('https://wa.me/?text=' + encodeURIComponent(message + ' ' + url), '_blank', 'noopener');
    };
    $('[data-room-copy]', share).onclick = () => copy(url);
    share.classList.remove('reveal-pop'); void share.offsetWidth; share.classList.add('reveal-pop');
  });
  async function copy(url) {
    try { await navigator.clipboard.writeText(url); status.textContent = 'Link copiado. Mande no grupo.'; }
    catch { const f = $('input', share); f.hidden = false; f.focus(); f.select(); status.textContent = 'Copie o link selecionado.'; }
  }

  // ——— Entrar na mesa (página #kingdoms/CODIGO) ———
  const join = $('#kingdom-room-join');
  async function open(code) {
    code = String(code || '').toUpperCase();
    if (!CODE.test(code) || !join) return false;
    for (const id of ['#kingdom-reveal', '#kingdom-card-back', '#kingdom-role', '#kingdom-table-pick']) { const el = $(id); if (el) el.hidden = true; }
    $('#kingdom-ticket-title').textContent = 'Mesa ' + code;
    const intro = $('#kingdom-ticket-intro'), msg = $('[data-join-msg]', join), btn = $('[data-join-go]', join), nameField = $('[data-join-name]', join);
    join.hidden = false; intro.textContent = '';
    if (!api()) { msg.textContent = 'O servidor de mesas não está configurado neste site.'; btn.hidden = true; return true; }
    try { nameField.value = sessionStorage.getItem('scb-room-name') || nameField.value; } catch {}
    msg.textContent = 'Consultando a mesa…'; btn.hidden = true;
    const st = await call(`/tables/${code}?device=${device()}`);
    if (!st.ok) { msg.textContent = st.d.error || 'Mesa não encontrada.'; return true; }
    const show = (d) => {
      intro.textContent = `${d.joined} de ${d.players} já entraram.` + (d.king ? ` ♔ Rei: ${d.king}.` : '');
      if (d.you) {
        join.hidden = true;
        window.SCB_KINGDOMS_REVEAL?.({ name: d.you.name || 'Lugar ' + d.you.seat, role: d.you.role, id: code, note: `Mesa ${code} · ${d.joined} de ${d.players} entraram` + (d.king ? ` · ♔ Rei: ${d.king}` : '') + '. Este aparelho fica com este papel.' });
        return;
      }
      if (d.joined >= d.players) { msg.textContent = 'A mesa já está completa: todos os papéis foram entregues.'; btn.hidden = true; return; }
      msg.textContent = 'Toque em entrar para receber seu papel secreto. Este aparelho fica com ele até o fim da rodada.';
      btn.hidden = false;
    };
    show(st.d);
    btn.onclick = async () => {
      btn.disabled = true; msg.textContent = 'Recebendo seu papel…';
      const r = await call(`/tables/${code}/join`, { device: device(), name: nameField.value.trim() });
      btn.disabled = false;
      if (!r.ok) { msg.textContent = r.d.error || 'Não foi possível entrar.'; if (r.status === 409) btn.hidden = true; return; }
      navigator.vibrate?.(20);
      show(r.d);
    };
    return true;
  }
  window.SCB_KINGDOMS_ROOM = { open, isCode: (c) => CODE.test(String(c || '').toUpperCase()) };
})();
