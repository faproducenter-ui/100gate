// Section 5 of docs/specs/GATE-100-MONSTERS.md, in the real institute, without pictures: node scripts/loop/verify-beasts.mjs [ghost,falls,walk] [shots folder]
import {launch,open} from './lib.mjs';import {mkdirSync} from 'node:fs';
const parts=(process.argv[2]||'ghost,falls,walk').split(','),out=process.argv[3];if(out)mkdirSync(out,{recursive:true});
const [gpu,quality]=(process.env.CARD||'strong,medium').split(','),b=await launch(gpu),{page,errors}=await open(b,{width:parts[0]==='speed'?1280:960,height:parts[0]==='speed'?720:540,quality,save:{x:55.8,y:.14,z:-2,yaw:0,pitch:0,items:['camera'],taken:[],read:[],charge:90,light:false,shift:{n:3,done:['order','cabinet','key'],scares:['light','hood','prints','!dark','lit'],fear:0}}});
await page.getByTestId('iso-continue').click({timeout:20000});await page.waitForFunction(()=>window.zone.state.mode==='play');await page.waitForTimeout(300);
let bad=0;const say=(ok,t)=>{if(!ok)bad++;console.log(ok?'OK  ':'BAD ',t);};
await page.evaluate(()=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,B=window.B=w.beasts;B.nav.fill(1e6);
  window.free=()=>{for(;;){const x=48.7+Math.random()*14.3,z=-20+Math.random()*48;if(B.nav.cell(x,z)>=0&&w.roomOf({x,y:1.6,z})&&!w.roomOf({x,y:1.6,z}).startsWith('lock'))return[x,z];}};
  const d=B.ghost.root.position.constructor;window.V=(x,y,z)=>new d(x,y,z);});
if(parts.includes('ghost')){
  const r=await page.evaluate(()=>{const w=zone.w,h=B.haunt,cam=w.cam,G=B.ghost,o={n:0,none:0,hidden:0,wall:0,air:0,near:0,half:0,sides:{},rooms:{},bad:[]};h.on.seen=h.on.appear=h.on.vanish=h.on.laugh=()=>{};h.mock=0;
    const end=performance.now()+45000;
    while(o.n<200&&performance.now()<end){const [x,z]=free();w.pl.place(x,.14,z,0);const yaw=Math.random()*6.283;cam.position.set(x,1.66,z);cam.rotation.set(0,yaw,0,'YXZ');cam.updateMatrixWorld(true);
      G.hide(.001);G.fade=0;h.state='gone';h.active=true;h.wait=0;h.tries=0;h.best=null;h.aim=null;let i=0;for(;i<60&&h.state!=='there';i++)h.update(1/60,cam);
      if(h.state!=='there'){o.none++;if(o.none>200)break;continue;}o.n++;const s=h.spot,v=h.seen(cam.position,s.x,s.y,s.z),room=w.roomOf({x:s.x,y:s.y+1,z:s.z});o.sides[s.side]=(o.sides[s.side]??0)+1;o.rooms[room]=(o.rooms[room]??0)+1;if(s.half)o.half++;
      const f=B.floor(s.x,s.z,s.y),e=[];if(!v.all){o.hidden++;e.push('hidden');}if(!B.free(s.x,s.z,s.y)){o.wall++;e.push('wall');}if(f===null||Math.abs(f-s.y)>.02){o.air++;e.push('air');}if(Math.hypot(s.x-x,s.z-z)<2.39){o.near++;e.push('near');}
      if(e.length)o.bad.push([e.join('+'),room,+s.x.toFixed(2),+s.z.toFixed(2)]);(window.spots??=[]).push([x,z,s.x,s.y,s.z,s.half?`peek_${s.lean}`:'stand']);}
    return o;});
  console.log(JSON.stringify(r));
  say(r.n===200,`the ghost found a place 200 times (${r.n}; no place from where the player stood: ${r.none})`);say(!r.hidden,'a part of him is always to be seen');say(!r.wall,'never in a wall, a door or furniture');say(!r.air,'always on the floor');say(!r.near,'never nearer than 2.4 m');
  if(out){const list=await page.evaluate(()=>spots.filter((_,i)=>i%20===3).slice(0,10));for(const [k,s] of list.entries()){await page.evaluate(([x,z,gx,gy,gz,clip])=>{const w=zone.w,G=B.ghost;G.put(gx,gy,gz,Math.atan2(x-gx,z-gz));G.play(clip,{fade:0,from:1});G.fade=1;G.show(.01);for(let i=0;i<8;i++)G.update(1/60,{target:w.cam.position,camera:w.cam});w.auto=1e9;w.n=0;w.first=true;for(let i=0;i<10;i++)w.render(1/60,{shot:c=>{c.position.set(x,1.66,z);c.lookAt(gx,gy+1.2,gz);},fov:62,cut:i===0});const i=document.createElement('img');i.id='pic';document.getElementById('pic')?.remove();i.src=w.canvas.toDataURL('image/jpeg',.9);i.style='position:fixed;inset:0;width:100vw;height:100vh;z-index:99999';document.body.append(i);return i.decode();},s);await page.locator('#pic').screenshot({path:`${out}/ghost-${k}.jpg`,type:'jpeg',quality:85});}}
}
if(parts.includes('falls')){
  const r=await page.evaluate(()=>{const w=zone.w,m=B.thin,P=w.P,all=[],places=[];
    const walls=[];for(let z=-19;z<27;z+=.5)for(const x of [54.95,56.65])if(B.nav.cell(x,z)>=0||B.nav.cell(x+(x<55.8?.25:-.25),z)>=0)walls.push([x+(x<55.8?.25:-.25),z,x<55.8?-1:1,0]);
    for(let i=0;i<8;i++){const q=walls[Math.floor(i*walls.length/8)];places.push(['wall',q[0],.14,q[1],q[2],(i%3-1)*.5]);}
    for(const d of w.inn.leaves.filter(d=>d.o.position.y<2).slice(0,7)){const y=d.o.rotation.y+d.angle,x=d.o.position.x+Math.cos(y)*d.w/2,z=d.o.position.z-Math.sin(y)*d.w/2,k=places.length%2?1:-1;d.set(1.45);places.push(['door',x,B.floor(x,z,.3)??.14,z,Math.sin(y)*k,Math.cos(y)*k]);}
    const st=[];for(let x=57;x<63;x+=.25)for(let z=.4;z<5;z+=.25)for(let y=.4;y<3;y+=.45){const f=B.floor(x,z,y);if(f!==null&&f>.35&&f<2.8&&Math.abs(f-y)<.3){const a=B.floor(x+.28,z,y),c=B.floor(x-.28,z,y),e=B.floor(x,z+.28,y),g=B.floor(x,z-.28,y);if([a,c,e,g].every(q=>q!==null)&&(Math.abs(a-c)>.2||Math.abs(e-g)>.2)&&B.free(x,z,f+.1))st.push([x,f,z,Math.abs(a-c)>.2?Math.sign(c-a):0,Math.abs(e-g)>.2?Math.sign(g-e):0]);}}
    for(let i=0;i<5&&st.length;i++){const q=st[Math.floor(i*st.length/5)];places.push(['stairs',...q]);}
    P.step(()=>{});
    for(const [kind,x,y,z,dx,dz] of places){B.put({x,y,z},Math.atan2(dx,dz)+(all.length%3)*2,'stand');for(let i=0;i<10;i++)m.update(1/60,{});m.root.updateMatrixWorld(true);
      const from=V(x,y+1.1,z),t={kind,x:+x.toFixed(1),z:+z.toFixed(1),v:0,below:0,far:0,through:0};B.b.state='roam';B.fell(V(dx,0,dz),[70,95,120][all.length%3]);const s0=m.root.position.clone();t.moved=+Math.hypot(s0.x-x,s0.z-z).toFixed(2);
      for(let i=0;i<220&&m.mode==='fallen';i++){m.limits();P.step(()=>{});m.update(1/60,{camera:w.cam});if(!m.parts)break;const pel=m.parts.pelvis.rb.translation();for(const n in m.parts){const b=m.parts[n].rb,v=b.linvel(),p=b.translation();t.v=Math.max(t.v,Math.hypot(v.x,v.y,v.z));t.far=Math.max(t.far,Math.hypot(p.x-pel.x,p.y-pel.y,p.z-pel.z));if(i>150){const f=P.w.castRay(new P.R.Ray({x:p.x,y:p.y+.5,z:p.z},{x:0,y:-1,z:0}),6,true,B.still,undefined,w.pl.c,undefined,c=>c.handle!==B.mover.c.handle);const g=f?p.y+.5-f.timeOfImpact:-9;if(p.y<g-.06){t.below++;(t.sunk??={})[n]=+(g-p.y).toFixed(2);}}}
        if(i===200){const a=V(pel.x,pel.y+.25,pel.z);t.through=+!!P.w.castRay(new P.R.Ray(from,a.clone().sub(from).normalize()),from.distanceTo(a)-.05,true,P.R.QueryFilterFlags.EXCLUDE_DYNAMIC|P.R.QueryFilterFlags.EXCLUDE_KINEMATIC,undefined,w.pl.c);t.lie=[pel.x,pel.z];t.rest=Math.max(...Object.values(m.parts).map(q=>{const v=q.rb.linvel();return Math.hypot(v.x,v.y,v.z);}));}}
      m.stand({});let i=0;for(;i<400&&m.mode!=='alive';i++){m.limits();P.step(()=>{});m.update(1/60,{camera:w.cam});}
      const p=m.root.position,f=B.floor(p.x,p.z,p.y);t.up=m.mode==='alive';t.time=+(i/60).toFixed(1);t.back=+Math.hypot(p.x-s0.x,p.z-s0.z).toFixed(2);t.floor=f===null?null:+(p.y-f).toFixed(3);t.v=+t.v.toFixed(1);t.far=+t.far.toFixed(2);t.rest=+(t.rest??9).toFixed(2);delete t.lie;all.push(t);B.banish(false);}
    return all;});
  for(const t of r)console.log('    ',JSON.stringify(t));
  say(r.length>=20,`${r.length} falls: ${r.filter(t=>t.kind==='wall').length} by walls, ${r.filter(t=>t.kind==='door').length} in doors, ${r.filter(t=>t.kind==='stairs').length} on the stairs`);say(r.every(t=>!t.below),'nothing sinks through the floor');say(r.every(t=>!t.through),'never through a wall');say(r.every(t=>t.far<1.75&&t.v<18),`does not fly apart: fastest ${Math.max(...r.map(t=>t.v))} m/s, longest ${Math.max(...r.map(t=>t.far))} m`);say(r.every(t=>t.up&&t.back<.05&&t.floor!==null&&Math.abs(t.floor)<.05),'gets up where he stood, on the floor');
}
if(parts.includes('walk')){
  const r=await page.evaluate(()=>{const w=zone.w,m=B.thin,P=w.P,doors=[],feet=[];
    // the lowest skin of each foot against the floor under it, and the top of the head
    const mesh=m.near,S=mesh.geometry.attributes.skinIndex,W=mesh.geometry.attributes.skinWeight,names=mesh.skeleton.bones.map(q=>q.name),pick={l:[],r:[],h:[]};for(let i=0;i<S.count;i++){let k=0;for(let j=1;j<4;j++)if(W.getComponent(i,j)>W.getComponent(i,k))k=j;const n=names[S.getComponent(i,k)];if(/^(foot|ball|.*toe.*)_l$/.test(n))pick.l.push(i);else if(/^(foot|ball|.*toe.*)_r$/.test(n))pick.r.push(i);else if(n==='head')pick.h.push(i);}
    for(const k in pick)pick[k]=pick[k].filter((_,i)=>i%6===0);const v=V(0,0,0),ends=()=>{m.root.updateMatrixWorld(true);mesh.skeleton.update();const o={};for(const k in pick){let q=k==='h'?-9:9,at;for(const i of pick[k]){mesh.getVertexPosition(i,v);v.applyMatrix4(mesh.matrixWorld);if(k==='h'?v.y>q:v.y<q){q=v.y;at=[v.x,v.z];}}o[k]=[q,...at];}return o;};
    for(const d of w.inn.leaves.filter(d=>d.o.position.y<2)){d.set(1.45);}P.step(()=>{});
    for(const d of w.inn.leaves.filter(d=>d.o.position.y<2)){const y=d.o.rotation.y+d.angle,x=d.o.position.x+Math.cos(y)*d.w/2,z=d.o.position.z-Math.sin(y)*d.w/2,nx=Math.sin(y),nz=Math.cos(y);
      for(const run of [false,true]){const v0=run?3.1:.95,p=m.root.position,k0=doors.length%4<2?1:-1;let top=0,through=false,gap=0;for(const k of [k0,-k0]){B.put({x:x-nx*k*1.3,z:z-nz*k*1.3},Math.atan2(nx*k,nz*k),'stand');top=gap=0;through=false;for(let i=0;i<(run?70:200);i++){const real=B.mover.step(p,nx*k*v0,nz*k*v0,1/60);P.step(()=>{});m.locomote(real,1/60);m.update(1/60,{camera:w.cam});if(i%3===0){const s=(p.x-x)*nx*k+(p.z-z)*nz*k;if(Math.abs(s)<.35){const e=ends();top=Math.max(top,e.h[0]-(B.floor(p.x,p.z,p.y)??p.y));if(!run)for(const q of ['l','r']){const f=B.floor(e[q][1],e[q][2],p.y);if(f!==null)gap=Math.min(gap,e[q][0]-f);}}if(s>.5)through=true;}}if(through)break;}
        doors.push({id:d.id,run,h:d.h,top:+top.toFixed(2),through,gap:+gap.toFixed(3)});}}
    // standing on every kind of floor: steps, thresholds, the flat
    const st=[];for(let x=57;x<63;x+=.25)for(let z=.4;z<5;z+=.25)for(let y=.4;y<3;y+=.45){const f=B.floor(x,z,y);if(f!==null&&f>.35&&f<2.8&&Math.abs(f-y)<.3&&B.free(x,z,f+.1))st.push([x,f,z]);}
    const on=[...Array(10)].map((_,i)=>['stairs',...st[Math.floor(i*st.length/10)]??[55.8,.14,0]]);for(let i=0;i<8;i++){let [x,z]=free();while(P.w.intersectionWithShape({x,y:1.1,z},{x:0,y:0,z:0,w:1},new P.R.Capsule(.6,.3),undefined,undefined,w.pl.c))[x,z]=free();on.push(['floor',x,B.floor(x,z,.14)??.14,z]);}
    for(const [kind,x,y,z] of on){B.put({x,y,z},Math.random()*6.28,'stand');for(let i=0;i<50;i++)m.update(1/60,{camera:w.cam});const e=ends(),g=['l','r'].map(q=>{const f=B.floor(e[q][1],e[q][2],m.root.position.y);return f===null?null:+(e[q][0]-f).toFixed(3);});feet.push([kind,...g]);}
    B.banish(false);return{doors,feet};});
  for(const d of r.doors)console.log('    ',JSON.stringify(d));console.log('    ',JSON.stringify(r.feet));
  say(r.doors.every(d=>d.through||d.id==='lockB'),'walks and runs through every door of the ground floor (behind the last leaf of lock B is a wall: nobody goes there)');say(r.doors.every(d=>d.top<d.h-.01),`the head stays under the frame: highest ${Math.max(...r.doors.map(d=>d.top))} m`);say(r.doors.every(d=>d.gap>-.05),`feet at the thresholds: deepest ${Math.min(...r.doors.map(d=>d.gap))} m`);
  say(r.feet.every(([,a,c])=>[a,c].every(q=>q===null||Math.abs(q)<.05)),'standing feet are on the floor within 5 cm');
}
if(parts.includes('speed')){
  // the same view of the corridor with nobody, with the thin one, with the ghost; and what their thinking costs
  const r=await page.evaluate(()=>{const w=zone.w,g=w.r.getContext(),px=new Uint8Array(4),out={};w.setScale(1);
    const view=c=>{c.position.set(55.8,1.66,2);c.lookAt(55.8,1.5,-10);},med=a=>{a.sort((x,y)=>x-y);return[+a[a.length>>1].toFixed(1),+a[Math.floor(a.length*.95)].toFixed(1)];};
    const cost=()=>{const t=[];for(let i=0;i<50;i++){const a=performance.now();if(B.thin.root.visible)B.thin.update(1/60,{camera:w.cam});if(B.ghost.root.visible)B.ghost.update(1/60,{camera:w.cam,target:w.cam.position});w.auto=1e9;w.render(1/60,{shot:view,fov:70});g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(i>9)t.push(performance.now()-a);}return med(t);};
    const all={nobody:()=>{B.banish(false);B.ghost.hide(.001);B.ghost.update(.1,{});},thin:()=>{B.put({x:55.8,z:-1.5},0,'stand');},ghost:()=>{B.banish(false);B.ghost.put(55.8,.14,-1.5,0);B.ghost.play('stand',{fade:0});B.ghost.show(.01);}};
    for(const round of [1,2])for(const k in all){all[k]();cost;const c=cost();if(!out[k]||c[0]<out[k][0])out[k]=c;}B.ghost.hide(.001);B.ghost.update(.1,{});
    // a chase, only the thinking
    B.put({x:55.8,z:-14},0,'roam');const t=[],pl={head:V(55.8,1.66,2),lit:true,heard:20,safe:true,torch:0,brace:false,quiet:false};for(let i=0;i<500;i++){const a=performance.now();B.tick(1/60,pl,{since:0,fear:0,taboo:false});t.push(performance.now()-a);P0?.();}out.think=med(t);out.worst=+Math.max(...t).toFixed(1);B.banish(false);return out;function P0(){w.P.step(()=>{});}});
  console.log(gpu,quality,'ms per picture [median, 95%]:',JSON.stringify(r));
}
say(!errors.length,'no errors '+(errors[0]??''));await b.close();console.log(bad?`BAD ${bad}`:'ALL OK');process.exit(bad?1:0);
