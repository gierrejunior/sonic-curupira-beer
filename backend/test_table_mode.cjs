// Unit test of wake lock lifecycle with a simulated browser. No hardware claim.
const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
class El extends EventTarget {
  constructor(){super();this.classList={values:new Set(),add(s){this.values.add(s)},remove(s){this.values.delete(s)},contains(s){return this.values.has(s)}};this.attrs={};this.textContent='';}
  setAttribute(k,v){this.attrs[k]=v;}
  prepend(el){this.firstElementChild=el} before(){} after(el){this.nextElementSibling=el;} insertBefore(){} append(){} focus(){} closest(){return this;}
  querySelector(s){this.children??={};return this.children[s]??=new El();}
}
(async()=>{
  const document=new EventTarget();document.visibilityState='visible';document.hidden=false;document.body=new El();const life=new El();document.querySelector=s=>s==='#online-host-room .online-state'?new El():null;document.createElement=tag=>tag==='section'?life:bar;const bar=new El();const window=new EventTarget();window.isSecureContext=true;let requests=0,releases=0;const locks=[];
  const navigator={wakeLock:{async request(type){assert.equal(type,'screen');requests++;const l=new EventTarget();l.released=false;l.release=async()=>{if(!l.released){l.released=true;releases++;l.dispatchEvent(new Event('release'));}};locks.push(l);return l;}}};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../public/table-mode.js'),'utf8')+'\ninitTableMode();',{document,window,navigator});
  assert.equal(life.firstElementChild,bar);
  const mode=bar.querySelector('.table-toggle'),wake=bar.querySelector('.table-wake'),status=bar.querySelector('.table-wake-status');const settle=()=>new Promise(r=>setImmediate(r));
  mode.onclick();await settle();assert.equal(requests,1);assert(life.classList.contains('table-expanded'));assert.match(status.textContent,/bloqueio de repouso ligado/);
  document.hidden=true;document.visibilityState='hidden';document.dispatchEvent(new Event('visibilitychange'));await settle();assert.equal(releases,1);
  document.hidden=false;document.visibilityState='visible';document.dispatchEvent(new Event('visibilitychange'));await settle();assert.equal(requests,2);
  wake.onclick();await settle();assert.equal(releases,2);assert(life.classList.contains('table-expanded'));
  wake.onclick();await settle();assert.equal(requests,3);window.dispatchEvent(new Event('hashchange'));await settle();assert.equal(releases,3);assert(!life.classList.contains('table-expanded'));
  window.isSecureContext=false;wake.onclick();await settle();assert.match(status.textContent,/indisponível/);assert.equal(requests,3);window.dispatchEvent(new Event('pagehide'));
  console.log('PASS: wake lock request, hidden-tab release, reacquire, manual toggle, navigation and insecure-context fallback (simulated browser).');
})().catch(e=>{console.error(e);process.exitCode=1});
