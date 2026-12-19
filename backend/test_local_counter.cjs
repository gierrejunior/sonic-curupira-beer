'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
class El {
  constructor(){this.dataset={};this.children={};this.nodes=[];this.listeners={};this.classList={toggle(){},add(){},remove(){}};this.textContent='';this.hidden=false;this.open=false;}
  querySelector(s){return this.children[s]??=new El();} querySelectorAll(){return [];} replaceChildren(){this.nodes=[];} append(...a){this.nodes.push(...a);} setAttribute(){} focus(){} scrollIntoView(){} addEventListener(n,f){(this.listeners[n]??=[]).push(f);} dispatchEvent(e){for(const f of this.listeners[e.type]||[])f(e);} showModal(){this.open=true;} close(){this.open=false;}
}
const clone=x=>JSON.parse(JSON.stringify(x));
const seed={id:'AABBCC',players:[{name:'Rei',role:'rei'},{name:'Cavaleiro',role:'cavaleiro'},{name:'Bandido',role:'bandido'},{name:'Bobo',role:'bobo'}]};
const state=new Map([['kingdoms',seed],['kingdoms-progress-v2',{active:true,roundId:seed.id,deadOrder:[],victory:null,pending:false,rejected:false,usurpCount:0}],['commander',{count:4,players:Array.from({length:6},(_,i)=>({nome:'Jogador '+(i+1),vida:i===0?50:40,veneno:0,dano:{}}))}]]);
const storage={get:(k,f)=>state.has(k)?clone(state.get(k)):f,set:(k,v)=>{state.set(k,clone(v));return true;}};
function boot(){const doc=new El();doc.createElement=()=>new El();const ctx={document:doc,storage,console,window:{confirm:()=>true},confirm:()=>true,crypto:require('node:crypto').webcrypto,URL,location:{href:'https://example.test/'},btoa,atob,TextEncoder,TextDecoder,CustomEvent:class{constructor(type,o){this.type=type;this.detail=o.detail;}},Event:class{constructor(type){this.type=type;}},getComputedStyle:()=>({getPropertyValue:()=> '180deg'})};
 const publicDir=path.join(__dirname,'../public');vm.runInNewContext(fs.readFileSync(path.join(publicDir,'commander.js'),'utf8')+'\n'+fs.readFileSync(path.join(publicDir,'kingdoms.js'),'utf8')+'\nvar commander=initCommander({storage,escape:String,unlock:()=>{}});initKingdoms({storage,commander});',ctx);
 const grid=doc.querySelector('#life-grid');return {ctx,doc,adjust(i,key,delta){const wrapper=grid.querySelector(`[data-seat="${i}"]`);wrapper.dataset.seat=String(i);const button={dataset:{counter:key,delta:String(delta)},closest:()=>wrapper};grid.dispatchEvent({type:'click',target:{closest:s=>s==='[data-counter]'?button:null}});},undo(){doc.querySelector('#undo-life').onclick();},players:()=>clone(ctx.commander.state().players),kingdom:()=>storage.get('kingdoms-progress-v2',null)};
}
let b=boot();assert.equal(b.players()[0].vida,50);b.adjust(1,'dano-2',1);assert.equal(b.players()[1].vida,39);assert.equal(b.players()[1].dano[2],1);b.undo();assert.equal(b.players()[1].vida,40);assert.equal(b.players()[1].dano[2],undefined);
b.adjust(1,'veneno',1);b.adjust(1,'vida',-5);assert.equal(b.players()[1].vida,35);b=boot();b.undo();assert.equal(b.players()[1].vida,40);assert.equal(b.players()[1].veneno,1);b.undo();assert.equal(b.players()[1].veneno,0);
for(let i=0;i<8;i++)b.adjust(3,'vida',-5);assert.equal(b.kingdom().victory.key,'bobo-primeiro');assert.equal(b.kingdom().deadOrder[0],3);assert(b.doc.querySelector('#kingdom-victory').open);b.undo();assert.equal(b.players()[3].vida,5);assert.equal(b.kingdom().victory,null);assert.equal(b.kingdom().deadOrder.length,0);assert(!b.doc.querySelector('#kingdom-victory').open);
b.adjust(3,'veneno',10);
b.doc.dispatchEvent({type:'commander-toggle-protection',detail:3});
assert.equal(b.players()[3].eliminado,false);
assert.equal(b.players()[3].veneno,10);
assert.equal(b.kingdom().victory,null);
assert.deepEqual(b.kingdom().deadOrder,[]);
b.undo();
assert.equal(b.kingdom().victory.key,'bobo-primeiro');
b.undo();
assert.equal(b.players()[3].veneno,0);
for(let i=0;i<35;i++)b.adjust(0,'vida',1);assert.equal(state.get('commander').history.length,30);for(let i=0;i<30;i++)b.undo();assert.equal(b.players()[0].vida,55);assert(b.doc.querySelector('#undo-life').disabled);b.adjust(2,'veneno',-1);assert.equal(state.get('commander').history.length,0);
b.adjust(1,'vida',1);b.doc.querySelector('#reset-life').onclick();assert.equal(state.get('commander').history.length,0);assert.equal(b.kingdom().active,false);
console.log('PASS: local counter damage and life restored together, poison, persisted history, undo Bobo elimination/victory and dialog, 30-step cap, no-op and reset (simulated DOM).');
