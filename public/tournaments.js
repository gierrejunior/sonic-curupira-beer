"use strict";
// A tournament contains immutable team IDs, completed rounds and editable current results.
function scbTournamentRound(ids,number){
 const list=[];for(let i=0;i<ids.length;i+=2)list.push({id:`${number}-${i/2+1}`,a:ids[i],b:ids[i+1]??null,result:ids[i+1]==null?'a':null});return list;
}
function scbTournamentLeague(ids){
 const a=[...ids];if(a.length%2)a.push(null);const rounds=[];
 for(let n=1;n<a.length;n++){const matches=[];for(let i=0;i<a.length/2;i++){const x=a[i],y=a[a.length-1-i];if(x!==null&&y!==null)matches.push({id:`${n}-${i+1}`,a:x,b:y,result:null});}rounds.push(matches);a.splice(1,0,a.pop());}return rounds;
}
function scbTournamentCreate(name,format,teams){
 const entries=teams.map((members,id)=>({id,members}));const ids=scbShuffle(entries.map(t=>t.id));
 // In knockout, distribute first-round byes instead of creating empty matches.
 let rounds;if(format==='ko'){const size=2**Math.ceil(Math.log2(ids.length)),byes=size-ids.length,first=[];let i=0;for(;i<byes;i++)first.push(ids[i],null);for(;i<ids.length;i++)first.push(ids[i]);rounds=[scbTournamentRound(first,1)];}else rounds=scbTournamentLeague(ids);
 return {id:crypto.getRandomValues(new Uint32Array(4)).join('-'),name,format,teams:entries,rounds,current:0,date:new Date().toISOString()};
}
function scbTournamentComplete(t){return t.rounds[t.current].every(m=>m.result!==null);}
function scbTournamentStandings(t){
 const rows=t.teams.map(x=>({id:x.id,w:0,d:0,l:0,points:0}));for(const m of t.rounds.flat()){if(m.b===null||!m.result)continue;const a=rows[m.a],b=rows[m.b];if(m.result==='draw'){a.d++;b.d++;a.points++;b.points++;}else{const w=m.result==='a'?a:b,l=w===a?b:a;w.w++;w.points+=3;l.l++;}}
 return rows.sort((a,b)=>b.points-a.points||b.w-a.w||a.id-b.id);
}
function scbTournamentWinners(t){if(!scbTournamentComplete(t))return [];if(t.format==='ko'){const round=t.rounds[t.current];if(round.length!==1)return [];const m=round[0];return [m.result==='a'?m.a:m.b];}if(t.current!==t.rounds.length-1)return [];const s=scbTournamentStandings(t);return s.filter(x=>x.points===s[0].points&&x.w===s[0].w).map(x=>x.id);}
function scbTournamentAdvance(t){if(!scbTournamentComplete(t)||scbTournamentWinners(t).length)return false;if(t.format==='ko'){const ids=t.rounds[t.current].map(m=>m.result==='a'?m.a:m.b);t.rounds.push(scbTournamentRound(ids,t.current+2));}t.current++;return true;}
function initTournaments({storage,commander}){
 const $=s=>document.querySelector(s),status=$('#tournament-status'),name=$('#tournament-name'),names=$('#tournament-names'),type=$('#tournament-type'),format=$('#tournament-format'),live=$('#tournament-live');
 const el=(tag,text,parent)=>{const e=document.createElement(tag);e.textContent=text;if(parent)parent.append(e);return e;};
 let t=storage.get('tournament-active-v1',null),archive=storage.get('tournament-archive-v1',[]);if(!Array.isArray(archive))archive=[];
 if(t&&(!Array.isArray(t.teams)||!Array.isArray(t.rounds)||!t.rounds[t.current]))t=null;
 names.value=commander.state().players.map(p=>p.nome).join('\n');
 function save(){if(!storage.set('tournament-active-v1',t))status.textContent='Armazenamento indisponível: exporte um backup.';}
 const team=(id,tour=t)=>tour.teams[id]?.members.join(' & ')||'Folga';
 function getTeams(){if(type.value==='teams'){const groups=names.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(s=>s.split('&').map(x=>x.trim()));if(groups.length<2||groups.length>20||groups.some(g=>g.length!==2||g.some(x=>!x)))throw Error('Informe 2 a 20 duplas, uma por linha: Ana & Bia.');scbNames(groups.flat().join('\n'));return groups;}const ns=scbNames(names.value);if(type.value==='pairs'){if(ns.length<4||ns.length%2)throw Error('Para duplas, informe um número par de participantes (mínimo 4).');return scbPairs(ns,'reject');}return ns.map(n=>[n]);}
 function drawHall(){const h=$('#tournament-hall');if(!h)return;h.replaceChildren();if(!archive.length)return;el('h3','Campeões de torneios · neste aparelho',h);const ul=el('ul','',h);ul.className='history-list';for(const a of archive){const li=el('li','',ul);el('strong',a.name,li);el('p',a.winners.map(id=>team(id,a)).join(' · ')+' · '+new Date(a.finished).toLocaleDateString('pt-BR'),li);}}
 function draw(){live.hidden=!t;if(!t){drawHall();return;}const summary=$('#tournament-summary'),rounds=$('#tournament-rounds'),standings=$('#tournament-standings');summary.replaceChildren();rounds.replaceChildren();standings.replaceChildren();el('h3',t.name,summary);el('p',`${t.format==='ko'?'Mata-mata':'Todos contra todos'} · ${t.teams.length} equipes/participantes · Rodada ${t.current+1}`,summary);const winners=scbTournamentWinners(t);if(winners.length){const box=el('div','',summary);box.className='tournament-winner';el('strong',winners.length>1?'Campeões empatados':'Campeão',box);el('p',winners.map(id=>team(id)).join(' · '),box);}
 for(let i=0;i<=t.current;i++){const sec=el('section','',rounds);sec.className='tournament-round';el('h4',`Rodada ${i+1}${i<t.current?' · concluída':''}`,sec);const grid=el('div','',sec);grid.className='tournament-grid';for(const m of t.rounds[i]){const card=el('article','',grid);card.className='tournament-match';el('span',m.b===null?'Passagem automática':'Confronto '+m.id,card).className='eyebrow';el('strong',team(m.a)+(m.b===null?' · folga':' × '+team(m.b)),card);if(m.b===null)continue;const actions=el('div','',card);actions.className='actions';const opts=[['a',team(m.a)],['b',team(m.b)],...(t.format==='rr'?[['draw','Empate']]:[])];for(const [v,label] of opts){const b=el('button',label,actions);b.type='button';b.className='btn '+(m.result===v?'primary':'secondary');b.disabled=i<t.current;b.setAttribute('aria-pressed',String(m.result===v));b.onclick=()=>{m.result=m.result===v?null:v;save();draw();};}if(m.result)el('small',m.result==='draw'?'Empate':'Venceu: '+team(m.result==='a'?m.a:m.b),card);}}
 if(t.format==='rr'){el('h3','Classificação',standings);el('p','3 pontos por vitória, 1 por empate. Desempate por vitórias; persistindo empate no topo, campeões compartilhados.',standings).className='muted';const table=el('table','',standings);table.className='tournament-table';const head=el('thead','',table),tr=el('tr','',head);for(const h of ['Equipe','V','E','D','Pts'])el('th',h,tr).scope='col';const body=el('tbody','',table);for(const row of scbTournamentStandings(t)){const line=el('tr','',body);for(const v of [team(row.id),row.w,row.d,row.l,row.points])el('td',String(v),line);}}
 $('#tournament-next').hidden=!!winners.length;$('#tournament-next').disabled=!scbTournamentComplete(t);$('#tournament-finish').hidden=!winners.length;drawHall();}
 $('#tournament-roster').onclick=()=>{names.value=commander.state().players.map(p=>p.nome).join('\n');};
 $('#tournament-create').onclick=()=>{try{const n=name.value.trim();if(!n)throw Error('Informe o nome do campeonato.');const teams=getTeams();if(t&&!confirm('Substituir o campeonato em andamento? Exporte antes se quiser preservá-lo.'))return;t=scbTournamentCreate(n,format.value,teams);save();draw();$('#tournament-setup').open=false;status.textContent='Confrontos sorteados.';}catch(e){status.textContent=e.message;}};
 $('#tournament-next').onclick=()=>{if(scbTournamentAdvance(t)){save();draw();status.textContent='Próxima rodada pronta. Os resultados anteriores foram encerrados.';}};
 $('#tournament-finish').onclick=()=>{const winners=scbTournamentWinners(t);if(!winners.length||!confirm('Registrar os confrontos no histórico e os campeões no Hall da Fama local?'))return;const finished=new Date().toISOString();const record={...t,finished,winners};const newArchive=[record,...archive.filter(a=>a.id!==t.id)].slice(0,30);if(!storage.set('tournament-archive-v1',newArchive)){status.textContent='Não foi possível salvar; exporte o campeonato.';return;}archive=newArchive;const records=t.rounds.flat().filter(m=>m.b!==null&&m.result).map(m=>({date:finished,mode:'Torneio · '+t.name,names:[...t.teams[m.a].members,...t.teams[m.b].members],winners:m.result==='draw'?[]:t.teams[m.result==='a'?m.a:m.b].members,note:'Confronto '+m.id,tournamentMatchId:t.id+':'+m.id}));document.dispatchEvent(new CustomEvent('scb-tournament-records',{detail:records}));t=null;save();draw();status.textContent='Campeonato arquivado. Resultados enviados ao histórico local.';};
 $('#tournament-export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({active:t,archive},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='scb-torneios.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('#tournament-cancel').onclick=()=>{if(confirm('Encerrar este campeonato sem registrar os resultados?')){t=null;save();draw();status.textContent='Campeonato encerrado.';}};
 draw();
}
