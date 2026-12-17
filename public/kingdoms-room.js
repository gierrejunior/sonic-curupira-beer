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
  // Controle da mesa: a mesa criada fica salva neste aparelho e continua aparecendo (com quantos já entraram).
  // Criar outra exige confirmação, para ninguém trocar a mesa do grupo sem querer.
  const HOST = 'scb-room-host-v1', TTL = 2 * 864e5, form = $('.kingdom-room-form', box), rule = $('.kingdom-room-rule', box);
  const readHost = () => { try { const h = JSON.parse(localStorage.getItem(HOST) || 'null'); return h && CODE.test(h.code) && Date.now() - h.at < TTL ? h : null; } catch { return null; } };
  const writeHost = (h) => { try { h ? localStorage.setItem(HOST, JSON.stringify(h)) : localStorage.removeItem(HOST); } catch {} };
  let current = null;
  function setForm(open) { form.hidden = !open; rule.hidden = !open; $('#kingdom-room-title').textContent = open ? 'Criar mesa' : 'Sua mesa'; }
  async function refreshCount() {
    if (!current) return;
    const r = await call(`/tables/${current.code}?device=${device()}`);
    if (!current) return;
    if (r.status === 404) { status.textContent = `A mesa ${current.code} expirou. Crie uma nova.`; writeHost(null); current = null; share.hidden = true; setForm(true); return; }
    if (r.ok) { current.joined = r.d.joined; status.textContent = `Mesa ${current.code} aberta · ${r.d.joined} de ${r.d.players} entraram${r.d.joined >= r.d.players ? ' (completa)' : ''}${r.d.names?.length ? ': ' + r.d.names.join(', ') : ''}.`; }
  }
  function showTable(h, fresh) {
    current = h;
    const code = h.code, url = shareURL(code);
    setForm(false);
    share.hidden = false;
    $('[data-room-code]', share).textContent = h.name ? `${h.name} · ${code}` : code;
    $('input', share).value = url;
    $('[data-room-join]', share).href = '#kingdoms/' + code;
    // Ícone de compartilhar abre a janela com as redes (share-sheet.js); a prévia do link usa a imagem da guilda.
    const label = h.name ? `"${h.name}"` : code;
    const message = `⚔️ Kingdoms na Sonic Curupira! Entra na mesa ${label}, coloca teu nome e vê teu papel secreto:`;
    $('[data-room-share]', share).onclick = () => window.SCB_SHARE
      ? window.SCB_SHARE({ title: 'Kingdoms · ' + (h.name || 'mesa ' + code), text: message, url })
      : copy(url);
    $('[data-room-copy]', share).onclick = () => copy(url);
    status.textContent = fresh ? `Mesa ${code} criada para ${h.players} jogadores. Mande o link e entre você também.` : `Mesa ${code} aberta.`;
    if (fresh) { share.classList.remove('reveal-pop'); void share.offsetWidth; share.classList.add('reveal-pop'); }
    else refreshCount();
  }
  $('[data-room-new]', share)?.addEventListener('click', async () => {
    if (current) {
      await refreshCount();
      const who = current ? (current.joined ? `${current.joined} pessoa${current.joined > 1 ? 's já entraram' : ' já entrou'}` : 'ninguém entrou ainda') : '';
      if (current && !confirm(`Criar outra mesa?\n\nA mesa ${current.code} (${who}) continua valendo, mas o link novo é outra mesa: todos vão precisar entrar de novo pelo novo link.`)) return;
    }
    share.hidden = true; current = null; setForm(true); status.textContent = 'Escolha os jogadores e crie a nova mesa.';
    $('#room-create').focus();
  });
  $('#room-create')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget; if (btn.disabled) return; btn.disabled = true; status.textContent = 'Embaralhando os papéis…';
    const tableName = $('#room-name').value.trim();
    const r = await call('/tables', { players: Number(count.value), name: tableName });
    btn.disabled = false;
    if (!r.ok) { status.textContent = r.d.error || 'Não foi possível criar a mesa.'; return; }
    const h = { code: r.d.code, players: r.d.players, name: r.d.name || tableName, at: Date.now() };
    writeHost(h); showTable(h, true);
  });
  if (api()) { const h = readHost(); if (h) showTable(h, false); }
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
    try { nameField.value = localStorage.getItem('scb-player-name') || nameField.value; } catch {}
    msg.textContent = 'Consultando a mesa…'; btn.hidden = true;
    const st = await call(`/tables/${code}?device=${device()}`);
    if (!st.ok) { msg.textContent = st.d.error || 'Mesa não encontrada.'; return true; }
    const show = (d) => {
      $('#kingdom-ticket-title').textContent = d.name || 'Mesa ' + code;
      intro.textContent = `${d.joined} de ${d.players} já entraram` + (d.names?.length ? `: ${d.names.join(', ')}` : '') + '.' + (d.king ? ` ♔ Rei: ${d.king}.` : '');
      if (d.you) {
        join.hidden = true;
        window.SCB_KINGDOMS_REVEAL?.({ name: d.you.name || 'Lugar ' + d.you.seat, role: d.you.role, id: code, note: `${d.name || 'Mesa ' + code} · ${d.joined} de ${d.players} entraram` + (d.king ? ` · ♔ Rei: ${d.king}` : '') + '. Este aparelho fica com este papel.' });
        return;
      }
      if (d.joined >= d.players) { msg.textContent = 'A mesa já está completa: todos os papéis foram entregues.'; btn.hidden = true; return; }
      msg.textContent = 'Coloque seu nome e toque em entrar para ver seu papel secreto. Este aparelho fica com ele até o fim da rodada.';
      btn.hidden = false; nameField.closest('label').hidden = false; if (!nameField.value) nameField.focus();
    };
    show(st.d);
    btn.onclick = async () => {
      btn.disabled = true; msg.textContent = 'Recebendo seu papel…';
      const player = nameField.value.trim();
      try { if (player) localStorage.setItem('scb-player-name', player); } catch {}
      const r = await call(`/tables/${code}/join`, { device: device(), name: player });
      btn.disabled = false;
      if (!r.ok) { msg.textContent = r.d.error || 'Não foi possível entrar.'; if (r.status === 409) btn.hidden = true; return; }
      navigator.vibrate?.(20);
      show(r.d);
    };
    return true;
  }
  window.SCB_KINGDOMS_ROOM = { open, isCode: (c) => CODE.test(String(c || '').toUpperCase()) };
})();
