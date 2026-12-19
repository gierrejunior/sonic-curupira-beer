"use strict";
// Generated revision and allowlist. Never cache API requests, credentials, personal media or downloads.
const REVISION = '1d8493ccf6e2b6f0';
const FILES = [
  "table-tools.js",
  "table-tools.css",
  "assets/mesa/impacto.mp3",
  "index.html",
  "style.css",
  "guild.css",
  "data.js",
  "commander.js",
  "kingdoms.js",
  "online-config.js",
  "kingdoms-online.js",
  "table-mode.js",
  "draws.js",
  "session-tools.js",
  "tournaments.js",
  "dice-3d.js",
  "gallery19.js",
  "app.js",
  "ambient21.js",
  "fullscreen-table.js",
  "vivo.js",
  "kingdoms-room.js",
  "share-sheet.js",
  "pwa.js",
  "manifest.webmanifest",
  "assets/edicao/arquiteta.webp",
  "assets/edicao/bga-plataforma.webp",
  "assets/edicao/brasao-capa.webp",
  "assets/edicao/brasao.webp",
  "assets/edicao/campea.webp",
  "assets/edicao/cartas/SCB-013-hd.webp",
  "assets/edicao/cartas/SCB-013.webp",
  "assets/edicao/cartas/SCB-014-hd.webp",
  "assets/edicao/cartas/SCB-014.webp",
  "assets/edicao/cartas/SCB-015-hd.webp",
  "assets/edicao/cartas/SCB-015.webp",
  "assets/edicao/cartas/SCB-016-hd.webp",
  "assets/edicao/cartas/SCB-016.webp",
  "assets/edicao/cartas/SCB-017-hd.webp",
  "assets/edicao/cartas/SCB-017.webp",
  "assets/edicao/cartas/SCB-018-hd.webp",
  "assets/edicao/cartas/SCB-018.webp",
  "assets/edicao/cartas/SCB-019-hd.webp",
  "assets/edicao/cartas/SCB-019.webp",
  "assets/edicao/cartas/SCB-020-hd.webp",
  "assets/edicao/cartas/SCB-020.webp",
  "assets/edicao/cartas/SCB-021-hd.webp",
  "assets/edicao/cartas/SCB-021.webp",
  "assets/edicao/commander-tts.webp",
  "assets/edicao/cronicas.webp",
  "assets/edicao/cronista.webp",
  "assets/edicao/estrategista.webp",
  "assets/edicao/ferramentas.webp",
  "assets/edicao/glink-avatar.webp",
  "assets/edicao/glink.webp",
  "assets/edicao/grimorio.webp",
  "assets/edicao/guardiao.webp",
  "assets/edicao/guilda-cidade.webp",
  "assets/edicao/guilda-drift.webp",
  "assets/edicao/guilda-festa.webp",
  "assets/edicao/guilda-floresta.webp",
  "assets/edicao/guilda-ixalan.webp",
  "assets/edicao/guilda-krampus.webp",
  "assets/edicao/guilda-mural.webp",
  "assets/edicao/guilda-natal.webp",
  "assets/edicao/guilda-ponte.webp",
  "assets/edicao/guilda-portal.webp",
  "assets/edicao/guilda-praca.webp",
  "assets/edicao/guilda-rio.webp",
  "assets/edicao/kingdoms/bandido.webp",
  "assets/edicao/kingdoms/bobo.webp",
  "assets/edicao/kingdoms/cavaleiro.webp",
  "assets/edicao/kingdoms/rei.webp",
  "assets/edicao/kingdoms/usurpador.webp",
  "assets/edicao/kingdoms/verso.webp",
  "assets/edicao/link-dev.webp",
  "assets/edicao/magic-partida-da-guilda.webp",
  "assets/edicao/mesa.webp",
  "assets/edicao/mestre.webp",
  "assets/edicao/munchkin-caixa.webp",
  "assets/edicao/pocket-batalha.webp",
  "assets/edicao/ragnarok-captura.webp",
  "assets/edicao/replay-foc.webp",
  "assets/edicao/replay-fortnite.webp",
  "assets/edicao/republic-referencia.webp",
  "assets/edicao/rift-2014.webp",
  "assets/edicao/robin-tritao.webp",
  "assets/edicao/sala-cartas.webp",
  "assets/edicao/sala-cronicas.webp",
  "assets/edicao/sala-jogos.webp",
  "assets/edicao/sea-of-thieves.webp",
  "assets/edicao/simulator-partida.webp",
  "assets/edicao/taverna-768.webp",
  "assets/edicao/taverna-oficial.webp",
  "assets/edicao/taverna.webp",
  "assets/edicao/terraforming-mars.webp",
  "assets/edicao/tormenta-livro.webp",
  "assets/fonts/dm-sans-latin-wght-normal.woff2",
  "assets/fonts/fraunces-latin-wght-italic.woff2",
  "assets/fonts/fraunces-latin-wght-normal.woff2",
  "assets/mesa/caveira.svg",
  "assets/mesa/cortes.svg",
  "assets/mesa/espada.svg",
  "assets/mesa/veias.svg",
  "assets/mesa/veneno.svg",
  "assets/pwa/icon-180.png",
  "assets/pwa/icon-192.png",
  "assets/pwa/icon-512-maskable.png",
  "assets/pwa/icon-512.png"
];
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'scb-shell:'+SCOPE.pathname+':';
const CACHE = PREFIX+REVISION;
const urls = new Set(FILES.map(p=>new URL(p,SCOPE).href));
const index = new URL('index.html',SCOPE).href;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{const cache=await caches.open(CACHE);try{await cache.addAll([...urls].map(u=>new Request(u,{cache:'reload',credentials:'omit'})));}catch(err){await caches.delete(CACHE);throw err;}
    // Ativa já: como página e código vêm da rede, trocar de worker não recarrega nem interrompe uma partida.
    await self.skipWaiting();})());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);await self.clients.claim();})());
});
self.addEventListener('message',event=>{if(event.data?.type==='SCB_ACTIVATE')self.skipWaiting();});
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  // ?v=<hash> only busts the HTTP cache after a deploy; offline, the cached copy of the same file answers it.
  const versioned=/^\?v=[0-9a-f]{8,}$/.test(u.search);if(versioned)u.search='';
  if(req.method!=='GET'||u.origin!==SCOPE.origin||!u.pathname.startsWith(SCOPE.pathname)||u.search||req.headers.has('Authorization')||req.headers.has('Range'))return;
  // Hash routes are not sent over HTTP. All public routes share the same cached HTML.
  const shell=req.mode==='navigate'&&(u.href===SCOPE.href||u.href===index);
  if(!shell&&!urls.has(u.href))return;
  // Página e código (HTML/JS/CSS) vêm da rede quando há internet, para um link novo nunca abrir uma versão antiga
  // (ex.: convite de mesa online aberto num aparelho que já tinha o site salvo). Sem rede ou com rede lenta (4 s), usa a cópia salva.
  const code=shell||/\.(?:js|css|html|json|webmanifest)$/.test(u.pathname);
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE),key=shell?index:u.href;
    if(code){
      try{
        const net=await Promise.race([fetch(shell?index:req,{cache:'no-cache'}),new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),4000))]);
        if(net.ok){cache.put(key,net.clone()).catch(()=>{});return net;}
      }catch{}
      return (await cache.match(key))||fetch(req);
    }
    return (await cache.match(key))||fetch(req);
  })());
});
