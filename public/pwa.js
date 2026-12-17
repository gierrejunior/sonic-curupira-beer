"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const panel=$('pwa-panel'), status=$('pwa-status'), install=$('pwa-install'), update=$('pwa-update'), help=$('pwa-help');
  if (!panel) return;
  let deferred=null, registration=null, prepared=false, applying=false, updateWaiting=false;
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const privateMode=new URLSearchParams(location.search).get('acervo')==='local'||Boolean(window.GUILDA_LOCAL);
  function refresh(){
    const connection=navigator.onLine?'':'Sem conexão. ';
    status.textContent=connection+(privateMode?'A edição privada não é armazenada pelo aplicativo.':prepared?'Ferramentas presenciais disponíveis offline. Salas online exigem conexão.':'Abra com internet para preparar o modo offline.')+(updateWaiting?' Nova versão disponível.':'');
    install.hidden=standalone();
    install.textContent=deferred?'Instalar aplicativo':'Como instalar';
    update.hidden=!updateWaiting;
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;refresh();});
  window.addEventListener('appinstalled',()=>{deferred=null;refresh();});
  window.addEventListener('online',refresh);window.addEventListener('offline',refresh);
  install.onclick=async()=>{if(!deferred){help.hidden=false;help.open=true;return;} const prompt=deferred;deferred=null;try{await prompt.prompt();await prompt.userChoice;}catch{help.hidden=false;help.open=true;}refresh();};
  if(privateMode||!window.isSecureContext||!('serviceWorker'in navigator)){refresh();if(!privateMode)status.textContent='Instalação/offline requer HTTPS ou localhost e navegador compatível.';return;}
  function checkWaiting(){updateWaiting=Boolean(registration?.waiting&&navigator.serviceWorker.controller);refresh();}
  function listen(worker){worker?.addEventListener('statechange',()=>{if(worker.state==='installed'){if(!navigator.serviceWorker.controller)prepared=true;checkWaiting();}});}
  navigator.serviceWorker.addEventListener('controllerchange',()=>{prepared=true;checkWaiting();if(applying)location.reload();});
  update.onclick=()=>{if(!registration?.waiting)return;if(!confirm('Atualizar e recarregar o aplicativo? Faça isso entre partidas. Os marcadores salvos serão mantidos, mas uma alteração online em envio pode ser interrompida.'))return;applying=true;update.disabled=true;registration.waiting.postMessage({type:'SCB_ACTIVATE'});status.textContent='Aplicando atualização…';};
  refresh();
  (async()=>{try{
    registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
    registration.addEventListener('updatefound',()=>listen(registration.installing));listen(registration.installing);checkWaiting();
    await navigator.serviceWorker.ready;prepared=true;checkWaiting();
    // Checking updates is harmless: activation still waits for the user or for all tabs to close.
    window.addEventListener('online',()=>registration.update().catch(()=>{}));
  }catch{status.textContent='Não foi possível preparar o modo offline. As ferramentas continuam disponíveis com internet.';}})();
})();
