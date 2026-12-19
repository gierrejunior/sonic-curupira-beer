"use strict";
function initKingdoms({storage, commander}) {
  const roles = {
    rei: {nome:"Rei", simbolo:"♔", titulo:"O trono da floresta", objetivo:"Revele seu papel e jogue primeiro. Você vence se ficar sozinho ou se restarem apenas você e o Cavaleiro."},
    cavaleiro: {nome:"Cavaleiro", simbolo:"♘", titulo:"Escudo do reino", objetivo:"Proteja o Rei. Se restarem apenas vocês dois, ambos vencem."},
    bandido: {nome:"Bandido", simbolo:"♠", titulo:"A queda da coroa", objetivo:"Os Bandidos vivos vencem quando o Rei é eliminado, salvo se outra condição de vitória tiver prioridade."},
    bobo: {nome:"Bobo da Corte (Tolo)", simbolo:"✦", titulo:"O caos é meu aliado", objetivo:"Você vence se for o primeiro a morrer ou o último jogador vivo."},
    usurpador: {nome:"Usurpador", simbolo:"♜", titulo:"A coroa por um golpe", objetivo:"Se você fizer o Rei perder, revele seu papel e assuma o trono com 50 de vida. O antigo Rei torna-se Usurpador com 5 de vida."}
  };
  const pool={4:["rei","cavaleiro","bandido","bobo"],5:["rei","cavaleiro","bandido","bandido","bobo"],6:["rei","cavaleiro","bandido","bandido","bobo","usurpador"],7:["rei","cavaleiro","bandido","bandido","bobo","bobo","usurpador"]};
  const $=s=>document.querySelector(s), esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const select=$("#kingdom-count"), links=$("#kingdom-links"), status=$("#kingdom-status"), dialog=$("#kingdom-victory");
  const art=r=>`assets/edicao/kingdoms/${r}.webp`;
  const fresh=()=>({active:false,deadOrder:[],victory:null,pending:false,rejected:false,usurpCount:0});
  const valid=r=>r&&/^[A-F0-9]{6}$/.test(r.id)&&Array.isArray(r.players)&&pool[r.players.length]&&r.players.every(p=>typeof p.name==="string"&&p.name.length>0&&p.name.length<=30&&Object.hasOwn(roles,p.role))&&r.players.map(p=>p.role).sort().join()===pool[r.players.length].slice().sort().join();
  let round=storage.get("kingdoms",null); if(!valid(round))round=null;
  let saved=storage.get("kingdoms-progress-v2",null);
  let progress=round&&saved?.roundId===round.id?{...fresh(),...saved}:fresh();
  let suppress=false;
  function save(){if(round)storage.set("kingdoms",round);storage.set("kingdoms-progress-v2",{...progress,roundId:round?.id});}
  select.value=String(round?.players.length||Math.min(7,Math.max(4,commander.count())));
  function roster(){ $("#kingdom-roster").textContent="Mesa para o próximo sorteio: "+commander.names().slice(0,Number(select.value)).join(", ")+"."+(commander.count()>7?" Kingdoms vai até 7 pessoas: com mais, não é recomendado.":""); }
  select.onchange=roster;document.addEventListener("commander-roster",roster);roster();
  function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const n=i+1,limit=2**32-(2**32%n),v=new Uint32Array(1);do crypto.getRandomValues(v);while(v[0]>=limit);const j=v[0]%n;[a[i],a[j]]=[a[j],a[i]];}return a;}
  function encode(p){return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify([1,round.id,p.name,p.role])))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");}
  function decode(token){try{if(!/^[a-zA-Z0-9_-]{1,400}$/.test(token||""))return null;const [v,id,name,role]=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0))));return v===1&&/^[A-F0-9]{6}$/.test(id)&&typeof name==="string"&&name.length>0&&name.length<=30&&Object.hasOwn(roles,role)?{id,name,role}:null;}catch{return null;}}
  function inviteURL(p){const u=new URL(location.href);if(u.protocol==="file:"||["localhost","127.0.0.1","[::1]"].includes(u.hostname)){const canonical=document.querySelector('link[rel="canonical"]')?.href;if(canonical)return new URL("#kingdoms/"+encode(p),canonical).href;}u.search="";u.hash="kingdoms/"+encode(p);return u.href;}
  function card(r,withRules=true){const v=roles[r];return `<article class="kingdom-role-card role-${r}"><img src="${art(r)}" loading="lazy" alt="" width="506" height="506"><div class="role-card-copy"><span class="role-chip">${v.simbolo} ${v.nome}</span><strong>${v.titulo}</strong>${withRules?`<p>${v.objetivo}</p>`:""}</div></article>`;}
  $("#kingdom-role-gallery").innerHTML=Object.keys(roles).map(r=>card(r)).join("");
  function drawLinks(){
    $("#kingdom-invites").hidden=!round;links.replaceChildren();if(!round)return;
    $("#kingdom-round").textContent="Rodada "+round.id;
    round.players.forEach((p,i)=>{const u=inviteURL(p),li=document.createElement("li");li.className="kingdom-link-item";
      const title=document.createElement("strong");title.textContent=`${i+1}. ${p.name}`;
      const copy=document.createElement("button");copy.className="btn secondary";copy.textContent="Copiar link";copy.type="button";copy.setAttribute("aria-label","Copiar link de "+p.name);
      const open=document.createElement("a");const local=new URL(location.href);local.hash="kingdoms/"+encode(p);open.href=local.href;open.className="text-link";open.textContent="Ver neste aparelho";open.setAttribute("aria-label","Revelar papel de "+p.name+" neste aparelho");
      const field=document.createElement("input");field.value=u;field.readOnly=true;field.hidden=true;field.setAttribute("aria-label","Link de "+p.name);
      copy.onclick=async()=>{try{await navigator.clipboard.writeText(u);status.textContent="Convite de "+p.name+" copiado.";}catch{field.hidden=false;field.focus();field.select();status.textContent="Copie o endereço selecionado e envie em particular.";}};
      li.append(title,copy,open,field);links.append(li);
    });
  }
  const seat=r=>round.players.findIndex(p=>p.role===r);
  const verdict=(key,title,winners,text)=>({key,title,winners,text});
  function evaluate(state){
    const alive=state.players.filter(p=>!p.eliminado).map(p=>p.seat), k=seat("rei"),c=seat("cavaleiro"),u=seat("usurpador"),bobos=round.players.map((x,i)=>x.role==="bobo"?i:-1).filter(i=>i>=0);
    if(bobos.includes(progress.deadOrder[0]))return verdict("bobo-primeiro","O Bobo venceu!",[progress.deadOrder[0]],"Foi o primeiro a cair. O caos triunfou.");
    if(alive.length===1&&bobos.includes(alive[0]))return verdict("bobo-ultimo","O Bobo venceu!",[alive[0]],"Foi o último sobrevivente da mesa.");
    if(!alive.length)return verdict("empate","A mesa caiu",[],"Todos os jogadores foram eliminados.");
    if(alive.includes(k)&&alive.every(i=>i===k||i===c))return verdict("rei",alive.includes(c)?"Vitória do Rei e do Cavaleiro":"Vitória do Rei",alive,"O reino resistiu.");
    if(!alive.includes(k)){
      if(u>=0&&alive.includes(u)&&!progress.rejected){progress.pending=true;return null;}
      const bandits=alive.filter(i=>round.players[i].role==="bandido");
      if(bandits.length)return verdict("bandido",bandits.length===1?"Vitória do Bandido":"Vitória dos Bandidos",bandits,"O trono caiu e os Bandidos sobreviveram.");
      if(alive.length===1)return verdict("revisao","Resultado a confirmar",[],"Restou um jogador, mas não há uma condição de vitória de facção definida para esse cenário. Confiram a regra da mesa.");
    }
    return null;
  }
  function victory(v){
    const body=$("#kingdom-victory-body");body.innerHTML=`<div class="kingdom-victory-banner"><img src="assets/edicao/brasao.webp" alt="" width="86" height="86"><span class="eyebrow">FIM DA RODADA · ${round.id}</span><h2>${esc(v.title)}</h2><p>${esc(v.text)}</p></div><div class="kingdom-victory-winners">${v.winners.map(i=>`<article class="role-${round.players[i].role}"><img src="${art(round.players[i].role)}" alt=""><strong>${esc(round.players[i].name)}</strong><span>${roles[round.players[i].role].nome}</span></article>`).join("")}</div>`;
    if(!dialog.open)dialog.showModal();
  }
  function render(state){
    const live=$("#kingdom-live-panel"),result=$("#kingdom-result"),board=$("#kingdom-board");
    live.hidden=!round||!progress.active;result.hidden=live.hidden;board.hidden=live.hidden;
    if(live.hidden)return;
    if(state.count!==round.players.length){board.innerHTML="";result.textContent="A quantidade de jogadores mudou. Volte à configuração da rodada.";$("#kingdom-board-status").textContent="";$("#kingdom-usurp-wrap").hidden=true;return;}
    const v=progress.victory;
    board.innerHTML=state.players.map((p,i)=>{const r=round.players[i].role,shown=r==="rei"||!!v;return `<article class="kingdom-seat ${shown?"role-"+r:"role-secret"} ${p.eliminado?"dead":"alive"}"><img src="${art(shown?r:"verso")}" alt="" loading="lazy"><div><span class="role-chip">${shown?roles[r].simbolo+" "+roles[r].nome:"Papel secreto"}</span><strong>${esc(round.players[i].name)}</strong><small>${p.eliminado?"Eliminado · "+esc(p.motivo):"Vida "+p.vida+" · Veneno "+p.veneno}</small></div></article>`;}).join("");
    $("#kingdom-board-status").textContent=progress.deadOrder.length?"Ordem de eliminação: "+progress.deadOrder.map(i=>round.players[i]?.name).filter(Boolean).join(" → "):"Ninguém foi eliminado ainda.";
    result.className="kingdom-result"+(v?" is-final":"");
    result.innerHTML=v?`<strong>${esc(v.title)}</strong><p>${esc(v.text)}</p><button class="btn secondary" id="kingdom-show-victory">Ver resultado</button>`:progress.pending?"<strong>O Rei caiu. Confirme o responsável antes de encerrar.</strong>":"<strong>Partida em andamento</strong><p>Atualize o contador de vida para acompanhar a rodada.</p>";
    $("#kingdom-show-victory")?.addEventListener("click",()=>victory(v));$("#kingdom-usurp-wrap").hidden=!progress.pending||!!v;
  }
  function update(state){
    if(!round||!progress.active||suppress)return;
    if(state.count!==round.players.length){render(state);return;}
    // Uma carta pode anular uma eliminação que já entrou na ordem de quedas.
    if(progress.deadOrder.some(i=>state.players[i]?.protegido)){
      progress.deadOrder=progress.deadOrder.filter(i=>!state.players[i]?.protegido);
      progress.victory=null;
      progress.pending=false;
      if(state.players[seat("rei")]?.protegido)progress.rejected=false;
      if(dialog.open)dialog.close();
    }
    if(!progress.victory&&!progress.pending){
      for(const p of state.players)if(p.eliminado&&!progress.deadOrder.includes(p.seat))progress.deadOrder.push(p.seat);
      const v=evaluate(state);if(v){progress.victory=v;save();render(state);victory(v);return;}
    }
    save();render(state);
  }
  $("#kingdom-draw").onclick=()=>{
    if(round&&!confirm("Substituir a rodada e os convites atuais?"))return;
    const n=Number(select.value),r=shuffle(pool[n]);round={id:(crypto.getRandomValues(new Uint32Array(1))[0]&0xffffff).toString(16).padStart(6,"0").toUpperCase(),players:commander.names().slice(0,n).map((name,i)=>({name,role:r[i]}))};
    progress=fresh();save();document.dispatchEvent(new Event("commander-clear-history"));drawLinks();render(commander.state());status.textContent="Sorteio pronto. Envie um convite a cada jogador e inicie o contador.";
  };
  // Revelar passando o celular: um aparelho, cada jogador vê o próprio papel segurando o botão (soltou, escondeu).
  $("#kingdom-pass").onclick=()=>{
    if(!round)return;let i=0;const n=round.players.length,ov=document.createElement("div");ov.className="pass-reveal";ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");ov.setAttribute("aria-label","Revelar papéis passando o celular");document.body.append(ov);document.body.classList.add("fs-table-open");
    const end=()=>{ov.remove();document.body.classList.remove("fs-table-open");$("#kingdom-pass").focus();};
    const step=()=>{
      if(i>=n){const king=round.players.find(p=>p.role==="rei");ov.innerHTML=`<div class="pass-card"><img class="pass-crest" src="assets/edicao/brasao.webp" alt="" width="72" height="72"><span class="eyebrow">TODOS CONHECEM SEU PAPEL</span><h2>Que comece a rodada!</h2><p>${esc(king?.name||"O Rei")} é o Rei: revela o papel, começa com 50 de vida e joga primeiro.</p><button type="button" class="btn primary" data-done>Fechar</button></div>`;ov.querySelector("[data-done]").focus();return;}
      const p=round.players[i],r=roles[p.role];
      ov.innerHTML=`<div class="pass-card"><button type="button" class="pass-cancel" data-done aria-label="Cancelar">✕</button><span class="eyebrow">${i+1} DE ${n}</span><h2>Entregue o celular a<strong>${esc(p.name)}</strong></h2><p class="muted">Só ${esc(p.name)} deve olhar. Segure o botão para ver o papel; solte para esconder.</p>
        <div class="pass-role"><div class="pass-face pass-back"><img src="${art("verso")}" alt=""></div><div class="pass-face pass-front" hidden><img src="${art(p.role)}" alt=""><span class="role-chip">${r.simbolo} ${esc(r.nome)}</span><p>${esc(r.objetivo)}</p></div></div>
        <button type="button" class="btn primary pass-hold">Segure para ver seu papel</button><button type="button" class="btn secondary" data-next disabled>${i+1<n?"Já vi · passar para o próximo":"Já vi · terminar"}</button></div>`;
      const hold=ov.querySelector(".pass-hold"),front=ov.querySelector(".pass-front"),back=ov.querySelector(".pass-back"),next=ov.querySelector("[data-next]");
      const show=e=>{e.preventDefault();front.hidden=false;back.hidden=true;next.disabled=false;navigator.vibrate?.(15);},hide=()=>{front.hidden=true;back.hidden=false;};
      hold.addEventListener("pointerdown",show);["pointerup","pointerleave","pointercancel"].forEach(ev=>hold.addEventListener(ev,hide));
      hold.addEventListener("contextmenu",e=>e.preventDefault());
      hold.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter")show(e);});hold.addEventListener("keyup",hide);hold.addEventListener("blur",hide);
      next.onclick=()=>{hide();i++;step();};hold.focus();
    };
    ov.addEventListener("click",e=>{if(e.target.closest("[data-done]")&&(i>=n||confirm("Cancelar a revelação? O sorteio continua salvo.")))end();});
    ov.addEventListener("keydown",e=>{if(e.key==="Escape"&&confirm("Cancelar a revelação?"))end();});
    step();
  };
  $("#kingdom-apply").onclick=()=>{if(!round||!confirm("Iniciar a rodada? Isso reinicia os contadores da mesa."))return;progress=fresh();suppress=true;commander.setupKingdoms(round.players.map(p=>p.name),seat("rei"));suppress=false;progress.active=true;save();document.dispatchEvent(new Event("scb-kingdom-start"));render(commander.state());status.textContent="Rodada iniciada: Rei com 50 de vida; demais com 40.";$("#life-counter-title").focus({preventScroll:true});$("#life-counter-title").scrollIntoView({block:"start"});};
  $("#kingdom-usurp").onclick=()=>{if(!progress.pending||progress.victory)return;const k=seat("rei"),u=seat("usurpador");if(!confirm("Confirmar que o Usurpador causou a queda do Rei?"))return;[round.players[k].role,round.players[u].role]=["usurpador","rei"];progress.pending=false;progress.rejected=false;progress.usurpCount++;progress.deadOrder=progress.deadOrder.filter(i=>i!==k&&i!==u);suppress=true;commander.applyKingdomUsurp(k,u);suppress=false;save();drawLinks();render(commander.state());status.textContent="O trono mudou. A partida continua; envie os convites atualizados aos dois jogadores.";};
  $("#kingdom-no-usurp").onclick=()=>{if(!progress.pending)return;progress.pending=false;progress.rejected=true;update(commander.state());document.dispatchEvent(new Event("commander-clear-history"));};
  $("#close-kingdom-victory").onclick=()=>dialog.close();$("#kingdom-victory-close-btn").onclick=()=>dialog.close();
  document.addEventListener("commander-checkpoint",e=>{if(round&&progress.active)e.detail.kingdoms=JSON.parse(JSON.stringify({roundId:round.id,progress}));});
  document.addEventListener("commander-restore",e=>{
    if(!round||!progress.active)return;
    const checkpoint=e.detail;
    if(checkpoint?.roundId!==round.id||!checkpoint.progress){progress=fresh();save();render(commander.state());return;}
    progress={...fresh(),...checkpoint.progress};save();if(dialog.open)dialog.close();render(commander.state());
    status.textContent="Último ajuste desfeito. Papéis já vistos não podem voltar a ser segredo.";
  });
  document.addEventListener("commander-swapped", ({detail: {a, b}}) => {
    if (!progress.active || !round || !round.players[a] || !round.players[b]) return;
    const move = i => i === a ? b : i === b ? a : i;
    [round.players[a], round.players[b]] = [round.players[b], round.players[a]];
    progress.deadOrder = progress.deadOrder.map(move);
    if (progress.victory) progress.victory.winners = progress.victory.winners.map(move);
    save();
    drawLinks();
  });
  document.addEventListener("commander-statechange",e=>update(e.detail));
  document.addEventListener("commander-reset",()=>{progress=fresh();save();render(commander.state());status.textContent="Contador reiniciado. Aplique as vidas iniciais para começar a rodada.";});
  drawLinks();render(commander.state());
  function showInvite(token){
    const joinBox=$("#kingdom-room-join");if(joinBox)joinBox.hidden=true;
    if(window.SCB_KINGDOMS_ROOM?.isCode(token)){window.SCB_KINGDOMS_ROOM.open(token);return;}
    $("#kingdom-ticket-title").textContent="Seu papel na mesa";
    // Um aparelho, um papel por rodada: depois de revelar um convite, abrir outro convite da mesma rodada aqui mostra o papel já revelado.
    let p=decode(token),note="";
    if(p){const claim=storage.get("kingdom-claim-"+p.id,null),mine=claim&&decode(claim);if(mine&&claim!==token){p=mine;token=claim;note=`Este aparelho já revelou o papel de ${mine.name} nesta rodada. Cada aparelho fica com um único papel.`;}}
    const btn=$("#kingdom-reveal"),front=$("#kingdom-role"),back=$("#kingdom-card-back");front.hidden=true;back.hidden=!p;btn.hidden=!p;btn.textContent="Revelar meu papel";btn.setAttribute("aria-expanded","false");
    if(!p){$("#kingdom-ticket-intro").textContent="Convite inválido. Peça um novo link ao organizador.";btn.onclick=null;return;}
    const r=roles[p.role];$("#kingdom-ticket-intro").textContent=note||`Convite de ${p.name} · rodada ${p.id}`;$("#kingdom-role-symbol").textContent=r.simbolo;$("#kingdom-role-name").textContent=r.nome;$("#kingdom-role-rule").textContent=r.objetivo;$("#kingdom-role-life").textContent=`Vida inicial: ${p.role==="rei"?50:40}.`;$("#kingdom-role-art").src=art(p.role);front.className="role-"+p.role;
    btn.onclick=()=>{const open=front.hidden;if(open)storage.set("kingdom-claim-"+p.id,token);front.hidden=!open;back.hidden=open;btn.setAttribute("aria-expanded",String(open));btn.textContent=open?"Ocultar meu papel":"Revelar meu papel";if(open){front.classList.remove("reveal-pop");void front.offsetWidth;front.classList.add("reveal-pop");}};
  }
  // Papel vindo da mesa online: mesmo cartão secreto, revelado só no toque.
  window.SCB_KINGDOMS_REVEAL=(p)=>{
    const r=roles[p.role];if(!r)return;const btn=$("#kingdom-reveal"),front=$("#kingdom-role"),back=$("#kingdom-card-back");
    $("#kingdom-ticket-title").textContent="Seu papel na mesa";$("#kingdom-ticket-intro").textContent=p.note||"";
    front.hidden=true;back.hidden=false;btn.hidden=false;btn.textContent="Revelar meu papel";btn.setAttribute("aria-expanded","false");
    $("#kingdom-role-symbol").textContent=r.simbolo;$("#kingdom-role-name").textContent=r.nome;$("#kingdom-role-rule").textContent=r.objetivo;$("#kingdom-role-life").textContent=`Vida inicial: ${p.role==="rei"?50:40}.`+(p.role==="rei"?" Revele que você é o Rei e jogue primeiro.":" Guarde segredo.");$("#kingdom-role-art").src=art(p.role);front.className="role-"+p.role;
    btn.onclick=()=>{const open=front.hidden;front.hidden=!open;back.hidden=open;btn.setAttribute("aria-expanded",String(open));btn.textContent=open?"Ocultar meu papel":"Revelar meu papel";if(open){front.classList.remove("reveal-pop");void front.offsetWidth;front.classList.add("reveal-pop");}};
  };
  return {showInvite, firstSeat:()=>round&&progress.active&&commander.count()===round.players.length?seat("rei"):null};
}
