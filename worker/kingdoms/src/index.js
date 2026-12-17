// Mesas de Kingdoms da Sonic Curupira Beer.
// Um Durable Object por mesa guarda o sorteio e qual aparelho ficou com qual papel.
// Nem o organizador vê os papéis: o sorteio acontece aqui e cada aparelho recebe só o próprio.
// Regra da guilda: a oficial (mtgkingdoms.com) com o Bobo no lugar do Assassino; com 7, dois Bobos; mais de 7 não é recomendado; 4 jogadores é variante da casa.

const POOLS = {
  4: ['rei', 'cavaleiro', 'bandido', 'bobo'],
  5: ['rei', 'cavaleiro', 'bandido', 'bandido', 'bobo'],
  6: ['rei', 'cavaleiro', 'bandido', 'bandido', 'bobo', 'usurpador'],
  7: ['rei', 'cavaleiro', 'bandido', 'bandido', 'bobo', 'bobo', 'usurpador'], // com 7: dois Bobos (no lugar dos dois Assassinos)
};
const TTL_MS = 2 * 24 * 60 * 60 * 1000; // mesa some sozinha depois de 2 dias
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O, 1/I
const DEVICE_RE = /^[a-f0-9]{32}$/;
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;

function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % max;
}
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function newCode() { let c = ''; for (let i = 0; i < 6; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]; return c; }
const cleanName = (v, max = 30) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max) : '');

function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin') || '';
  const list = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (list.includes(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return '';
}
function json(body, status, origin) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (origin) { headers['Access-Control-Allow-Origin'] = origin; headers['Vary'] = 'Origin'; }
  return new Response(JSON.stringify(body), { status, headers });
}

export default {
  async fetch(request, env) {
    const origin = allowedOrigin(request, env);
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {} });
    }
    if (request.method === 'POST' && (request.headers.get('Content-Length') | 0) > 2048) return json({ error: 'Pedido grande demais.' }, 413, origin);
    if (url.pathname === '/health') return json({ ok: true }, 200, origin);

    if (url.pathname === '/tables' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const n = Number(body.players);
      if (!POOLS[n]) return json({ error: 'Escolha de 4 a 7 jogadores.' }, 400, origin);
      // tenta códigos até achar um livre (colisão é rara com 32^6)
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = newCode();
        const stub = env.TABLES.get(env.TABLES.idFromName(code));
        const r = await stub.fetch('https://mesa/create', { method: 'POST', body: JSON.stringify({ n, code, name: cleanName(body.name, 40) }) });
        if (r.status === 201) return json(await r.json(), 201, origin);
      }
      return json({ error: 'Não foi possível criar a mesa. Tente de novo.' }, 503, origin);
    }

    const m = url.pathname.match(/^\/tables\/([A-Za-z0-9]{6})(\/join)?$/);
    if (m) {
      const code = m[1].toUpperCase();
      if (!CODE_RE.test(code)) return json({ error: 'Código inválido.' }, 404, origin);
      const stub = env.TABLES.get(env.TABLES.idFromName(code));
      if (m[2] && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        if (!DEVICE_RE.test(String(body.device || ''))) return json({ error: 'Aparelho inválido.' }, 400, origin);
        const r = await stub.fetch('https://mesa/join', { method: 'POST', body: JSON.stringify({ device: body.device, name: cleanName(body.name) }) });
        return json(await r.json(), r.status, origin);
      }
      if (!m[2] && request.method === 'GET') {
        const device = url.searchParams.get('device') || '';
        const r = await stub.fetch('https://mesa/status?device=' + (DEVICE_RE.test(device) ? device : ''));
        return json(await r.json(), r.status, origin);
      }
    }
    return json({ error: 'Não encontrado.' }, 404, origin);
  },
};

export class KingdomsTable {
  constructor(state) { this.state = state; }

  async load() {
    const t = await this.state.storage.get('table');
    if (t && Date.now() - t.created > TTL_MS) { await this.state.storage.deleteAll(); return null; }
    return t || null;
  }

  // Público: quantos entraram, quantos faltam e quem é o Rei (o Rei se revela pela regra).
  view(t, device) {
    const mine = device ? t.seats.findIndex((s) => s && s.device === device) : -1;
    const kingSeat = t.roles.indexOf('rei');
    const king = t.seats[kingSeat];
    return {
      code: t.code, name: t.name || '', players: t.n, joined: t.seats.filter(Boolean).length,
      // Quem já está na mesa (só nomes, na ordem de entrada; nunca papéis).
      names: t.seats.map((s, i) => (s ? s.name || 'Jogador ' + (i + 1) : null)).filter(Boolean),
      king: king ? (king.name || 'Jogador ' + (kingSeat + 1)) : null,
      you: mine >= 0 ? { seat: mine + 1, role: t.roles[mine], name: t.seats[mine].name } : null,
    };
  }

  async fetch(request) {
    const url = new URL(request.url);
    const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    // Atende um pedido por vez de ponta a ponta: dois aparelhos nunca recebem o mesmo lugar.
    let out;
    await this.state.blockConcurrencyWhile(async () => { out = await this.handle(url, body); });
    return out;
  }

  async handle(url, body) {
    if (url.pathname === '/create') {
      if (await this.load()) return Response.json({ error: 'em uso' }, { status: 409 });
      const { n, code, name } = body;
      const t = { code, n, name: name || '', roles: shuffle(POOLS[n]), seats: Array(n).fill(null), created: Date.now() };
      await this.state.storage.put('table', t);
      await this.state.storage.setAlarm(Date.now() + TTL_MS);
      return Response.json({ code, players: n, name: t.name }, { status: 201 });
    }
    const t = await this.load();
    if (!t) return Response.json({ error: 'Mesa não encontrada ou expirada. Peça um novo link.' }, { status: 404 });

    if (url.pathname === '/join') {
      const { device, name } = body;
      let seat = t.seats.findIndex((s) => s && s.device === device);
      if (seat < 0) {
        seat = t.seats.findIndex((s) => !s);
        if (seat < 0) return Response.json({ error: 'A mesa já está completa: todos os papéis foram entregues.', ...this.view(t, '') }, { status: 409 });
        t.seats[seat] = { device, name: name || '' };
        await this.state.storage.put('table', t);
      } else if (name && t.seats[seat].name !== name) {
        t.seats[seat].name = name;
        await this.state.storage.put('table', t);
      }
      return Response.json(this.view(t, device), { status: 200 });
    }
    if (url.pathname === '/status') return Response.json(this.view(t, url.searchParams.get('device') || ''), { status: 200 });
    return Response.json({ error: 'Não encontrado.' }, { status: 404 });
  }

  async alarm() { await this.state.storage.deleteAll(); }
}
