"use strict";
// Keeps the active play surface awake without simulated media playback.
function initTableMode() {
  let active=null, requested=false, lock=null, pending=false, generation=0;
  const views=[];
  function refresh(message) {
    for(const v of views){
      const on=active===v;
      v.mode.textContent=on&&v.root.classList.contains('table-expanded')?'Sair do modo mesa':'Modo mesa';
      v.mode.setAttribute('aria-pressed',String(on&&v.root.classList.contains('table-expanded')));
      v.wake.textContent=on&&requested?'Liberar tela':'Manter tela ligada';
      v.wake.setAttribute('aria-pressed',String(on&&requested));
      v.status.textContent=on?(message||(lock&&!lock.released?'Tela ativa • bloqueio de repouso ligado':requested?'Tela ativa solicitada; confira o status.':'Tela pode apagar normalmente.')):'';
    }
  }
  async function release(){generation++;const old=lock;lock=null;if(old&&!old.released)try{await old.release();}catch{} }
  async function acquire(){
    if(!active||!requested||pending||document.visibilityState!=='visible')return;
    if(lock&&!lock.released){refresh();return;}
    if(!window.isSecureContext||!navigator.wakeLock){refresh('Tela ativa indisponível: use HTTPS e um navegador compatível, ou ajuste o tempo de repouso do aparelho.');return;}
    const g=generation;pending=true;
    try{
      const next=await navigator.wakeLock.request('screen');
      if(g!==generation||!active||!requested||document.hidden){await next.release();return;}
      lock=next;next.addEventListener('release',()=>{if(lock===next){lock=null;refresh('Tela ativa suspensa pelo sistema. Toque em liberar/ativar ou volte à aba para tentar novamente.');}});refresh();
    }catch{if(g===generation)refresh('O aparelho recusou manter a tela ligada. Confira a bateria e as permissões.');}
    finally{pending=false;if(g!==generation&&active&&requested&&!document.hidden)acquire();}
  }
  function exit(){const v=active;active=null;requested=false;release();if(v){v.root.classList.remove('table-expanded');if(v.setup)v.setup.open=true;document.body.classList.remove('table-mode-open');if(document.fullscreenElement===v.root)document.exitFullscreen?.().catch(()=>{});v.mode.focus({preventScroll:true});}refresh();}
  function activate(v){if(active&&active!==v)exit();active=v;requested=true;refresh();acquire();}
  function attach(root){if(!root)return;const bar=document.createElement('div');bar.className='table-toolbar';bar.innerHTML='<button type="button" class="btn primary table-toggle" aria-pressed="false">Modo mesa</button><button type="button" class="btn secondary table-wake" aria-pressed="false">Manter tela ligada</button><span class="table-wake-status" role="status"></span>';const start=root.querySelector('.fs-start');if(start)start.after(bar);else root.prepend(bar);const undo=root.querySelector('.life-actionbar');if(undo)bar.insertBefore(undo,bar.querySelector('.table-wake-status'));const v={root,setup:root.querySelector('.table-setup'),mode:bar.querySelector('.table-toggle'),wake:bar.querySelector('.table-wake'),status:bar.querySelector('.table-wake-status')};views.push(v);
    v.mode.onclick=()=>{if(root.classList.contains('table-expanded')){exit();return;}activate(v);root.classList.add('table-expanded');if(v.setup)v.setup.open=false;document.body.classList.add('table-mode-open');if(root.requestFullscreen&&document.fullscreenEnabled)root.requestFullscreen().catch(()=>{});refresh();};
    v.wake.onclick=()=>{if(active===v&&requested){requested=false;release();refresh();}else activate(v);};
  }
  attach(document.querySelector('#life-grid')?.closest('article'));
  for(const id of ['online-host-room','online-guest-room']){const state=document.querySelector('#'+id+' .online-state');if(state){const wrapper=document.createElement('section');wrapper.className='table-online-surface';state.before(wrapper);wrapper.append(state);attach(wrapper);}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){release();if(active&&requested)refresh('Tela ativa pausada enquanto a aba está oculta.');}else acquire();});
  document.addEventListener('fullscreenchange',()=>{if(active&&!document.fullscreenElement&&active.root.classList.contains('table-expanded'))refresh();});
  document.addEventListener('scb-table-exit',exit);
  window.addEventListener('hashchange',()=>exit());window.addEventListener('pagehide',()=>exit());
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active?.root.classList.contains('table-expanded')&&!document.fullscreenElement){exit();}});
  refresh();
}
