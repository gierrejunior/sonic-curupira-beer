"use strict";
function initSessionTools({storage,commander,kingdoms}){
 const $=s=>document.querySelector(s), name=$('#table-preset-name'), preset=$('#table-presets'), status=$('#session-status'), players=$('#match-winners');
 const roster=()=>commander.state().players.map(p=>p.nome);const signature=()=>JSON.stringify(roster());
 let presets=storage.get('table-presets',[]);if(!Array.isArray(presets))presets=[];presets=presets.filter(p=>p&&typeof p.name==='string'&&Array.isArray(p.names)&&p.names.length>=2&&p.names.length<=8&&p.names.every(n=>typeof n==='string'&&n.length<=30)).slice(0,20);
 let matches=storage.get('match-records',[]);if(!Array.isArray(matches))matches=[];matches=matches.filter(m=>m&&typeof m.date==='string'&&Array.isArray(m.names)&&Array.isArray(m.winners)).slice(0,100);
 function save(k,v){if(!storage.set(k,v)){status.textContent='O armazenamento local está indisponível.';return false;}return true;}
 function el(tag,text,parent){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;}
 function drawPresets(){preset.replaceChildren();el('option','Selecione uma mesa',preset).value='';presets.forEach((p,i)=>el('option',p.name,preset).value=String(i));}
 $('#table-save-preset').onclick=()=>{const n=name.value.trim();if(!n){status.textContent='Dê um nome para a mesa.';return;}presets=presets.filter(p=>p.name!==n);presets.unshift({name:n,names:roster()});presets=presets.slice(0,20);save('table-presets',presets);drawPresets();preset.value='0';status.textContent='Mesa salva neste dispositivo.';};
 $('#table-load-preset').onclick=()=>{if(preset.value===''||!presets[Number(preset.value)])return;if(!confirm('Carregar esta mesa? A partida e os marcadores atuais serão reiniciados.'))return;commander.setRoster(presets[Number(preset.value)].names);status.textContent='Mesa carregada.';};
 $('#table-delete-preset').onclick=()=>{if(preset.value===''||!presets[Number(preset.value)])return;presets.splice(Number(preset.value),1);save('table-presets',presets);drawPresets();};drawPresets();
 const royalSeat=()=>kingdoms?.firstSeat?.()??null;
 let first=storage.get('first-player',null);
 function paintFirst(){const king=royalSeat(),ns=roster();if(first?.signature!==signature())first=null;const seat=king??first?.seat;$('#turn-random').disabled=king!==null;$('#turn-player').textContent=Number.isInteger(seat)&&ns[seat]?ns[seat]:'Ainda não sorteado';$('#turn-rule').textContent=king!==null?'Kingdoms: o Rei começa.':'Commander: sorteie quem começa, se quiser.';}
 document.addEventListener('commander-swapped', ({detail: {a,b}}) => {
   if (!first) return;
   if (first.seat === a) first.seat = b;
   else if (first.seat === b) first.seat = a;
   first.signature = signature();
   save('first-player', first);
 });
 function resetFirst(){first=null;save('first-player',null);paintFirst();}
 $('#turn-random').onclick=()=>{if(royalSeat()!==null)return;const alive=commander.state().players.filter(p=>!p.eliminado).map(p=>p.seat);if(!alive.length)return;first={signature:signature(),seat:scbShuffle(alive)[0]};save('first-player',first);paintFirst();};
 document.addEventListener('scb-kingdom-start',resetFirst);document.addEventListener('commander-reset',resetFirst);document.addEventListener('scb-new-match',resetFirst);document.addEventListener('commander-statechange',paintFirst);document.addEventListener('commander-roster',()=>{paintFirst();drawWinners();});paintFirst();
 function drawWinners(){players.replaceChildren();roster().forEach((n,i)=>{const l=el('label','',players),c=el('input','',l);c.type='checkbox';c.value=String(i);el('span',n,l);});}
 function drawMatches(){const hist=$('#match-list'),stats=$('#match-stats');hist.replaceChildren();stats.replaceChildren();const counts=new Map();for(const m of matches){for(const n of m.names){const x=counts.get(n)||{played:0,wins:0};x.played++;if(m.winners.includes(n))x.wins++;counts.set(n,x);}}for(const [n,x] of [...counts].sort((a,b)=>b[1].wins-a[1].wins||a[0].localeCompare(b[0])))el('li',`${n} · ${x.wins} vitória(s) / ${x.played} partida(s)`,stats);if(!matches.length)el('li','Nenhuma partida registrada.',hist);matches.forEach(m=>{const l=el('li','',hist);el('strong',m.mode+' · '+new Date(m.date).toLocaleString('pt-BR'),l);el('p',m.names.join(', ')+' · '+(m.winners.length?'Venceu: '+m.winners.join(', '):'Sem vencedor / empate'),l);if(m.note)el('p',m.note,l);});}
 $('#match-save').onclick=()=>{const ns=roster(),chosen=[...players.querySelectorAll('input:checked')].map(e=>ns[Number(e.value)]);if(new Set(ns).size!==ns.length){status.textContent='Use nomes diferentes antes de registrar uma partida.';return;}if(!chosen.length&&!confirm('Registrar sem vencedor, como empate ou resultado indefinido?'))return;matches.unshift({date:new Date().toISOString(),mode:$('#match-mode').value,names:ns,winners:chosen,note:$('#match-note').value.trim()});matches=matches.slice(0,100);save('match-records',matches);drawMatches();$('#match-note').value='';drawWinners();status.textContent='Partida registrada neste dispositivo.';};
 document.addEventListener('scb-tournament-records',e=>{const incoming=e.detail;if(!Array.isArray(incoming))return;const ids=new Set(matches.map(m=>m.tournamentMatchId).filter(Boolean));matches=[...incoming.filter(m=>!ids.has(m.tournamentMatchId)),...matches].slice(0,100);save('match-records',matches);drawMatches();});
 $('#match-export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(matches,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='scb-partidas.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('#match-clear').onclick=()=>{if(confirm('Apagar todo o histórico deste dispositivo? Exporte um backup antes.')){matches=[];save('match-records',matches);drawMatches();}};drawWinners();drawMatches();
}
