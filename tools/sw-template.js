"use strict";
// Generated revision and allowlist. Never cache API requests, credentials, personal media or downloads.
const REVISION = '__REVISION__';
const FILES = __FILES__;
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'scb-shell:'+SCOPE.pathname+':';
const CACHE = PREFIX+REVISION;
const urls = new Set(FILES.map(p=>new URL(p,SCOPE).href));
const index = new URL('index.html',SCOPE).href;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{const cache=await caches.open(CACHE);try{await cache.addAll([...urls].map(u=>new Request(u,{cache:'reload',credentials:'omit'})));}catch(err){await caches.delete(CACHE);throw err;}})());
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
  event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(shell?index:u.href);return cached||fetch(req);})());
});
