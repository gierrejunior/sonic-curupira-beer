"use strict";
// Real projected polyhedral meshes. The visual roll is decorative; unbiased random numbers determine the result.
function scbDie(sides){const r=new Uint32Array(1),limit=2**32-2**32%sides;do crypto.getRandomValues(r);while(r[0]>=limit);return 1+r[0]%sides;}
function initDice3D(canvas){
 if(!canvas)return {animate:(s,values,done)=>done(),preview:()=>{}};
 const ctx=canvas.getContext('2d');if(!ctx)return {animate:(s,v,done)=>done(),preview:()=>{}};
 const phi=(1+Math.sqrt(5))/2, signs=[-1,1], dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), sub=(a,b)=>a.map((x,i)=>x-b[i]), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
 function hull(v){const fs=[],seen=new Set();for(let i=0;i<v.length-2;i++)for(let j=i+1;j<v.length-1;j++)for(let k=j+1;k<v.length;k++){let normal=cross(sub(v[j],v[i]),sub(v[k],v[i]));if(Math.hypot(...normal)<1e-7)continue;normal=unit(normal);let d=dot(normal,v[i]), ds=v.map(p=>dot(normal,p)-d);if(ds.some(x=>x>1e-6)&&ds.some(x=>x< -1e-6))continue;if(d<0){normal=normal.map(x=>-x);d=-d;}const ids=ds.map((x,n)=>Math.abs(x)<1e-6?n:-1).filter(n=>n>=0),key=ids.join(',');if(seen.has(key))continue;seen.add(key);const c=[0,1,2].map(n=>ids.reduce((sum,id)=>sum+v[id][n],0)/ids.length),u=unit(sub(v[ids[0]],c)),w=cross(normal,u);ids.sort((a,b)=>Math.atan2(dot(sub(v[a],c),w),dot(sub(v[a],c),u))-Math.atan2(dot(sub(v[b],c),w),dot(sub(v[b],c),u)));fs.push({ids,normal,d});}return fs;}
 const cube=signs.flatMap(x=>signs.flatMap(y=>signs.map(z=>[x,y,z]))), ico=signs.flatMap(a=>signs.flatMap(b=>[[0,a,b*phi],[a,b*phi,0],[b*phi,0,a]])), dodeca=[...cube,...signs.flatMap(a=>signs.flatMap(b=>[[0,a/phi,b*phi],[a/phi,b*phi,0],[b*phi,0,a/phi]]))];
 const anti=Array.from({length:10},(_,i)=>{const t=2*Math.PI*(i%5)/5+(i>=5?Math.PI/5:0);return [Math.cos(t),Math.sin(t),i>=5?-.55:.55];});const trap=hull(anti).map(f=>f.normal.map(x=>x/f.d));
 const meshes={4:[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]],6:cube,8:[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],10:trap,12:dodeca,20:ico};
 for(const n in meshes){const v=meshes[n],m=Math.max(...v.map(p=>Math.hypot(...p)));meshes[n]={v:v.map(p=>p.map(x=>x/m)),f:hull(v)};}
 const rotate=(v,a,b,c)=>{let [x,y,z]=v;[y,z]=[y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];[x,z]=[x*Math.cos(b)+z*Math.sin(b),-x*Math.sin(b)+z*Math.cos(b)];return [x*Math.cos(c)-y*Math.sin(c),x*Math.sin(c)+y*Math.cos(c),z];};
 // Face numbering lives on the mesh itself. The selected result is physically oriented towards the viewer.
 const add=(a,b)=>a.map((x,i)=>x+b[i]), mul=(a,k)=>a.map(x=>x*k), mix=(a,b,t)=>add(mul(a,1-t),mul(b,t));
 for(const mesh of Object.values(meshes))for(const f of mesh.f){f.center=mul(f.ids.reduce((a,id)=>add(a,mesh.v[id]),[0,0,0]),1/f.ids.length);f.u=unit(sub(mesh.v[f.ids[0]],f.center));f.w=cross(f.normal,f.u);f.radius=Math.min(...f.ids.map((id,i)=>{const a=mesh.v[id],b=mesh.v[f.ids[(i+1)%f.ids.length]];return Math.hypot(...cross(sub(b,a),sub(f.center,a)))/Math.hypot(...sub(b,a));}));}
 const materials=[[32,112,78],[161,61,40],[53,89,139],[118,75,145],[158,117,47],[53,132,126]];
 let frame=0,busy=false, motion=[];
 const layout=(n,W,H)=>{const cols=n>4?3:n>2?2:n,rows=Math.ceil(n/cols);return {cols,rows,radius:Math.min(W/(cols*2.65),H/(rows*2.5),n===1?148:n>4?82:110)};};
 // A damped, bounded 2D contact simulation drives the visual roll. The winning
 // face is chosen independently, then eased into view; this is not rigid-body 3D physics.
 function simulate(n,W,H,radius,cols,rows){
   const r=radius*.95, dt=1/120, duration=1.65, steps=Math.round(duration/dt), bodies=Array.from({length:n},(_,i)=>({x:W/2+(i%cols-(cols-1)/2)*Math.min(W/cols,radius*2.75),y:H/2+(Math.floor(i/cols)-(rows-1)/2)*H/rows,vx:(i%2?1:-1)*(180+Math.random()*160),vy:(i<cols?1:-1)*(125+Math.random()*150),z:radius*.48,vz:radius*2.6,spin:0,omega:14+Math.random()*10}));
   const frames=[];
   for(let k=0;k<=steps;k++){
     frames.push(bodies.map(b=>({...b})));
     for(const b of bodies){b.x+=b.vx*dt;b.y+=b.vy*dt;b.vx*=.988;b.vy*=.988;b.z+=b.vz*dt;b.vz-=radius*13*dt;if(b.z<0){b.z=0;b.vz=Math.abs(b.vz)>radius*.35?-b.vz*.46:0;b.vx*=.91;b.vy*=.91;b.omega*=.85;}for(const [pos,vel,max] of [['x','vx',W],['y','vy',H]]){const lo=r+5,hi=max-r-5;if(b[pos]<lo||b[pos]>hi){b[pos]=Math.max(lo,Math.min(hi,b[pos]));b[vel]*=-.62;b.omega*=.86;}}b.spin+=b.omega*dt;b.omega*=.985;}
     for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=bodies[i],b=bodies[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.001;if(d>=2*r||Math.abs(a.z-b.z)>r)continue;const nx=dx/d,ny=dy/d,over=(2*r-d)/2;a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;const relative=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(relative<0){const impulse=-relative*.79;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;a.omega*=.93;b.omega*=.93;}}
   }
   return frames;
 }
 function faceValues(mesh,sides,percentile){return mesh.f.map((_,i)=>sides===100?(percentile?i*10:i):i+1);}
 function path(points){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();}
 function draw(sides,values,t,rolling,preview=false){
   const W=canvas.width,H=canvas.height;ctx.clearRect(0,0,W,H);
   // Fine felt texture is deterministic and does not flicker during the roll.
   ctx.fillStyle='#c7b48b10';for(let x=14;x<W;x+=11)for(let y=12;y<H;y+=11){ctx.fillRect(x+((x*y)%7),y,1,1);}
   const mesh=meshes[sides===100?10:sides]||meshes[20];
   const nums=sides===100?values.slice(0,3).flatMap(v=>{const n=v===100?0:v;return [Math.floor(n/10)*10,n%10];}):values.slice(0,6);
   const n=nums.length,{cols,rows,radius}=layout(n,W,H), badges=[];
   const spacingX=Math.min(W/cols,radius*2.75),spacingY=H/rows;
   nums.forEach((num,i)=>{
     const body=!preview&&motion.length?motion[Math.min(motion.length-1,Math.floor(t*(motion.length-1)))][i]:null;
     const x=body?body.x:W/2+(i%cols-(cols-1)/2)*spacingX,baseY=body?body.y:H/2+(Math.floor(i/cols)-(rows-1)/2)*spacingY;
     const percentile=sides===100&&i%2===0, labels=faceValues(mesh,sides,percentile),selected=mesh.f[labels.indexOf(num)]||mesh.f[0];
     const settle=Math.max(0,Math.min(1,(t-.58)/.42)),ease=settle*settle*(3-2*settle),spin=(body?body.spin:0)*(1-ease),bounce=rolling?(body?.z||0)*(1-ease):0;
     const y=Math.max(radius*.96,Math.min(H-radius*.96,baseY-bounce*.66)), dx=0;badges.push({x,y,num,i,max:sides===100?(percentile?90:9):sides});
     // Build a local basis from the actual winning face; its text ends upright.
     const up=selected.w,right=selected.u,normal=selected.normal;
     const orient=p=>{let a=[dot(p,right),-dot(p,up),dot(p,normal)];return rotate(a,.32+spin*.92,-.28+spin*1.31,spin*.73);};
     const project=([a,b,c])=>[x+dx+a*radius*4.3/(4.3-c),y+b*radius*4.3/(4.3-c)];
     const shadow=ctx.createRadialGradient(x+dx+9,baseY+radius*.78,0,x+dx+9,baseY+radius*.78,radius*1.1);shadow.addColorStop(0,'#020805b0');shadow.addColorStop(1,'#02080500');ctx.save();ctx.translate(x+dx+9,baseY+radius*.78);ctx.scale(1,.37);ctx.translate(-x-dx-9,-baseY-radius*.78);ctx.fillStyle=shadow;ctx.fillRect(x+dx-radius*1.2,baseY-radius*.5,radius*2.4,radius*2.5);ctx.restore();
     const vv=mesh.v.map(orient),light=unit([-.55,-.9,1.2]),fill=materials[i%materials.length];
     const fs=mesh.f.map((f,idx)=>({...f,idx,n:orient(f.normal),z:dot(orient(f.center),[0,0,1])})).filter(f=>f.n[2]>.012).sort((a,b)=>a.z-b.z);
     for(const f of fs){
       const outer=f.ids.map(id=>project(vv[id])),c=f.center,inner3=f.ids.map(id=>mix(mesh.v[id],c,.065)),inner=inner3.map(p=>project(orient(p))),center=project(orient(c));
       const illumination=Math.max(0,dot(f.n,light)),shine=.33+.67*illumination;
       path(outer);ctx.fillStyle=`rgb(${Math.round(fill[0]*shine*.57)},${Math.round(fill[1]*shine*.57)},${Math.round(fill[2]*shine*.57)})`;ctx.fill();
       for(let k=0;k<outer.length;k++){const j=(k+1)%outer.length;path([outer[k],outer[j],inner[j],inner[k]]);const top=outer[k][1]+outer[j][1]<center[1]*2;ctx.fillStyle=top?'#f5d9a58f':'#080d0b99';ctx.fill();}
       path(inner);const grad=ctx.createLinearGradient(center[0]-radius*.45,center[1]-radius*.5,center[0]+radius*.6,center[1]+radius*.65);grad.addColorStop(0,`rgb(${fill.map(v=>Math.min(255,Math.round(v*shine*1.37+22))).join(',')})`);grad.addColorStop(.48,`rgb(${fill.map(v=>Math.round(v*shine)).join(',')})`);grad.addColorStop(1,`rgb(${fill.map(v=>Math.round(v*shine*.59)).join(',')})`);ctx.fillStyle=grad;ctx.fill();
       // Fine mineral veining is clipped to the face and moves with the mesh.
       ctx.save();path(inner);ctx.clip();for(let vein=0;vein<5;vein++){const offset=(vein-2)*f.radius*.45;const pts=Array.from({length:7},(_,j)=>project(orient(add(c,add(mul(f.u,(j-3)*f.radius*.48),mul(f.w,offset+Math.sin(j*1.7+f.idx*2.1+vein)*f.radius*.12))))));ctx.beginPath();pts.forEach((p,j)=>j?ctx.lineTo(...p):ctx.moveTo(...p));ctx.strokeStyle=vein%2?'#eadbb014':'#050e1525';ctx.lineWidth=1.1;ctx.stroke();}ctx.restore();path(inner);ctx.strokeStyle='#f9d29250';ctx.lineWidth=.8;ctx.stroke();
       // Numerals are transformed on each individual face, not painted across the whole die.
       if(f.n[2]>.20){ctx.save();path(inner);ctx.clip();const size=f.radius*.88,p0=project(orient(c)),px=project(orient(add(c,mul(f.u,size)))),py=project(orient(add(c,mul(f.w,-size))));ctx.transform(px[0]-p0[0],px[1]-p0[1],py[0]-p0[0],py[1]-p0[1],p0[0],p0[1]);const val=labels[f.idx],text=percentile?String(val).padStart(2,'0'):String(val);ctx.font=`bold ${text.length>1?1.12:1.48}px Georgia,serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=.08;ctx.strokeStyle='#22160c';ctx.strokeText(text,0,.035);ctx.fillStyle='#ffebbc';ctx.fillText(text,0,0);if(val===6||val===9){ctx.fillStyle='#ffebbc';ctx.fillRect(-.3,.6,.6,.1);}ctx.restore();}
     }
   });
   // Once the dice rest, a clear tag under each one shows the rolled value (no 6/9 or slanted-face guessing).
   if(!rolling&&!preview)for(const b of badges){const text=sides===100&&b.max===90?String(b.num).padStart(2,'0'):String(b.num),w=Math.max(46,text.length*20+26),h=38,bx=b.x-w/2,by=Math.min(H-h-6,b.y+radius*.98);const crit=sides===20&&b.num===20,fail=sides===20&&b.num===1;ctx.save();ctx.shadowColor=crit?'#ffd98a':fail?'#ff6f5e':'#0009';ctx.shadowBlur=crit||fail?18:8;ctx.beginPath();ctx.roundRect(bx,by,w,h,h/2);ctx.fillStyle=crit?'#f4c46c':fail?'#8f2c22':'#0c1712ee';ctx.fill();ctx.shadowBlur=0;ctx.lineWidth=2;ctx.strokeStyle=crit?'#fff2cf':fail?'#ffb4a8':`rgb(${materials[b.i%materials.length].join(',')})`;ctx.stroke();ctx.font='700 24px "DM Sans",system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=crit?'#2b1a05':'#fff4d8';ctx.fillText(text,b.x,by+h/2+1);ctx.restore();}
 }
 function preview(sides){if(!busy){motion=[];draw(sides,[sides],1,false,true);}}
 function animate(sides,values,done){cancelAnimationFrame(frame);busy=true;const n=sides===100?Math.min(3,values.length)*2:Math.min(6,values.length),{cols,rows,radius}=layout(n,canvas.width,canvas.height);motion=simulate(n,canvas.width,canvas.height,radius,cols,rows);if(matchMedia('(prefers-reduced-motion: reduce)').matches){motion=[];draw(sides,values,1,false);busy=false;done();return;}const start=performance.now();let finished=false;const finish=()=>{if(finished)return;finished=true;cancelAnimationFrame(frame);clearTimeout(guard);busy=false;try{motion=[];draw(sides,values,1,false);}catch{}done();};const guard=setTimeout(finish,2500);function tick(now){try{const t=Math.min(1,(now-start)/1650);draw(sides,values,t,t<1);if(t<1)frame=requestAnimationFrame(tick);else finish();}catch(e){finish();}}frame=requestAnimationFrame(tick);}
 return {preview,animate};
}
