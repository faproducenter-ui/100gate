import * as THREE from 'three';
import {Geo,rng,canvasTex} from '../zone/engine/util.js';
import {patch,set} from '../zone/engine/mats.js';
import {boxes,addBoxes,wall,HOUSE,inHouse,Y0,CZ0,CZ1} from '../zone/build.js';
import {height} from '../zone/engine/terrain.js';
import {printMaterial} from '../zone/wreck.js';
import {buildMarks} from './marks.js';

/** What the shifts add to the institute: the steel front door with its bell, the two locks that are the same lock, bars on the windows and before the stairs, lines on the floor,
 * names of the rooms, the key cabinet, the lamp under the lid of the old car. Everything is built before the light of the sky is counted, so walls shade as walls. */
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),PI=Math.PI,Y=Y0;
const m4=(x,y,z,ry=0,rx=0,rz=0,s=1)=>HOUSE.clone().multiply(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),V(s,s,s)));

/** the two locks: the middle of the floor just inside the door he comes in by (house), and the way through (turn: 0 looks along -z of the house) */
export const LOCKS={a:{x:-1.5,z:5.40,turn:0},b:{x:21.10,z:-1.80,turn:-PI/2}};
export const LOCK={half:1.0,len:2.5,h:2.5};
/** a point of a lock (u to the right of him who goes through, v along the way) in the house and in the world */
export const inLock=(k,u,v)=>{const L=LOCKS[k],c=Math.cos(L.turn),s=Math.sin(L.turn);return{x:L.x+u*c-v*s,z:L.z-u*s-v*c}};
export const lockPoint=(k,u,y,v)=>{const p=inLock(k,u,v);return inHouse(p.x,Y+y,p.z)};
/** where in a lock a point of the world is */
export const lockOf=(k,p)=>{const L=LOCKS[k],hx=p.z-4,hz=54-p.x,dx=hx-L.x,dz=hz-L.z,c=Math.cos(L.turn),s=Math.sin(L.turn);return{u:dx*c-dz*s,v:-dx*s-dz*c}};
export const YAW_AB=LOCKS.a.turn-LOCKS.b.turn;

export function buildPlace(scene,M,w,kit,P){
 const {inn,items,A,house}=w,L=kit.loop,out={spots:items.spots,movable:[],doors:{},lights:[]},R=rng(77);
 const add=(o,mt)=>{const q=o.isObject3D?o:new THREE.Mesh(o,mt);q.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true});scene.add(q);return q};
 const at=(o,x,y,z,ry=0,rx=0,rz=0)=>{m4(x,y,z,ry,rx,rz).decompose(o.position,o.quaternion,o.scale);return o};
 const node=(k,n)=>{const o=L[k].getObjectByName(n).clone();o.position.set(0,0,0);return o};
 const move=o=>{o.traverse(n=>{n.userData.noVis=true});out.movable.push(o);return o};
 const geo=(g,mt,surf='inside')=>{const o=add(new THREE.Mesh(g.build(),mt));o.applyMatrix4(HOUSE);addBoxes(g.boxes,HOUSE,surf);return o};

 // ---- the locks. Both are drawn from the same shape and lit by the same lamp: he must not notice that he goes in by one and comes out of the other
 const lit={wetK:0,spec:'iblIrradiance=vec3(.030,.029,.022)*gao;radiance*=.04;'},cw=set('concrete_wall_008',2.6),fl=set('worn_tile_floor',2);
 const NZ='vec4 nA=texture(uNoise,vMapUv*.31),nB=texture(uNoise,vMapUv*1.1+.3);';
 const mw=patch(new THREE.MeshStandardMaterial({roughness:1,...cw}),{...lit,vhead:'varying vec2 vUm;',head:'varying vec2 vUm;',vert:'vUm=uv;',color:NZ+`float ln=1.42+.004*sin(vUm.x*11.); float pk=smoothstep(.50,.56,nA.r*.55+nB.g*.45); vec3 oil=vec3(.115,.150,.128)*(.75+.5*nB.b); vec3 wh=vec3(.42,.41,.37)*(.7+.4*nA.g); vec3 c=mix(oil,wh,smoothstep(ln-.004,ln+.004,vUm.y)); diffuseColor.rgb=mix(c,diffuseColor.rgb*.8,pk*.75); diffuseColor.rgb*=mix(.5,1.,smoothstep(0.,.45,vUm.y)); gRough=mix(.55,.9,pk);`});
 const mf=patch(new THREE.MeshStandardMaterial({roughness:1,...fl}),{...lit,color:NZ+'diffuseColor.rgb*=mix(.40,.85,nB.r); gRough=mix(.6,.95,nA.r);'});
 const digit=n=>canvasTex(128,176,(c,W,H)=>{c.fillStyle='#1a1b18';c.fillRect(0,0,W,H);c.fillStyle='#d8cfae';c.font='700 168px "Arial Narrow",Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(String(n),W/2,H/2+10);c.fillStyle='rgba(0,0,0,.55)';c.fillRect(0,H/2-2,W,4);const r=rng(n+3);for(let i=0;i<70;i++){c.fillStyle=`rgba(30,26,20,${r()*.35})`;c.fillRect(r()*W,r()*H,1+r()*9,1+r()*3)}});
 const digits=Array.from({length:10},(_,n)=>digit(n));out.counters=[];
 for(const k of['a','b']){
  const C=LOCKS[k],T=new THREE.Matrix4().makeRotationY(C.turn).setPosition(C.x,Y,C.z),H=LOCK.half,N=LOCK.len,h=LOCK.h,W=.12,E=.16,own=HOUSE.clone().multiply(T),wa=new Geo,f=new Geo;
  // local: x to the right, -z the way through
  wa.box(-H-W,-H,0,h+.1,-N-E,k==='a'?0:E);wa.box(H,H+W,0,h+.1,-N-E,k==='a'?0:E);wa.box(-H,H,h,h+.1,-N,0);
  const op=[{a:-.602,b:.602,y0:0,y1:2.195}];wall(wa,'x',-H-(k==='a'?.1:W),H+(k==='a'?.1:W),0,E,0,h+.1,op,0);wall(wa,'x',-H-W,H+W,-N-E,-N,0,h+.1,op,0);
  f.box(-H,H,-.05,.006,-N,0,0,false);f.box(-.6,.6,-.05,.006,0,E,0,false);f.box(-.6,.6,-.05,.006,-N-E,-N,0,false);
  for(const [g,m] of[[wa,mw],[f,mf]]){const o=add(new THREE.Mesh(g.build(),m));o.applyMatrix4(own);addBoxes(g.boxes,own,'inside')}
  // the lamp: a tin bowl and a bulb in it, one for each lock
  const lampAt=new THREE.Matrix4().makeTranslation(0,h,-N/2),bowl=add(new THREE.Mesh(new THREE.CylinderGeometry(.05,.13,.10,24,1,true),M.steel));bowl.material.side=2;bowl.applyMatrix4(own.clone().multiply(lampAt).multiply(new THREE.Matrix4().makeTranslation(0,-.05,0)));
  const bm=new THREE.MeshBasicMaterial({color:0xffffff}),bulb=add(new THREE.Mesh(new THREE.SphereGeometry(.048,18,12),bm));bulb.castShadow=false;bulb.applyMatrix4(own.clone().multiply(lampAt).multiply(new THREE.Matrix4().makeTranslation(0,-.10,0)));move(bulb);
  out.lights.push({id:'lock'+k.toUpperCase(),at:lockPoint(k,0,h-.26,N/2),mat:bm,room:'lock'+k,hex:0xf0e6bf,rgb:[2.6,2.35,1.6],w:5.2,dist:5.6,v:1,to:1,t:99});
  // the number: a flap counter over the door he will leave by; the paper on a hook to the right of it
  const cc=add(node('counter','case'));cc.applyMatrix4(own.clone().multiply(new THREE.Matrix4().makeRotationY(PI/2).setPosition(-H,1.72,-1.45)));
  const flaps=[-.105,0,.105].map(x=>{const m=new THREE.MeshStandardMaterial({map:digits[0],roughness:.7}),q=add(new THREE.Mesh(new THREE.PlaneGeometry(.080,.110),patch(m,{...lit})));q.applyMatrix4(own.clone().multiply(new THREE.Matrix4().makeRotationY(PI/2).setPosition(-H,1.72,-1.45)).multiply(new THREE.Matrix4().makeTranslation(x,-.010,.050)));q.updateMatrix();return move(q)});
  out.counters.push({k,flaps,shown:[0,0,0],want:[0,0,0],t:[1,1,1],at:lockPoint(k,-H,1.72,1.45)});
 }
 /** the number on both walls at once; `now`: without the flaps turning */
 out.setNumber=(n,now)=>{const d=String(n).padStart(3,'0').split('').map(Number);for(const c of out.counters)d.forEach((q,i)=>{c.want[i]=q;if(now){c.shown[i]=q;c.t[i]=1;c.flaps[i].material.map=digits[q];c.flaps[i].scale.y=1}else if(c.shown[i]!==q)c.t[i]=0})};
 out.counters.forEach(c=>c.flaps.forEach(f=>{f.matrixAutoUpdate=true}));
 out.turnFlaps=dt=>{let turned=false;for(const c of out.counters)c.flaps.forEach((f,i)=>{if(c.t[i]>=1)return;const was=c.t[i];c.t[i]=Math.min(1,was+dt/.28);if(was<.5&&c.t[i]>=.5){c.shown[i]=c.want[i];f.material.map=digits[c.want[i]];turned=true}f.scale.y=Math.max(.04,Math.abs(1-2*c.t[i]))});return turned};
 // the paper of the shift: painted by the page (paper.ts), the same picture on both hooks
 const pc=document.createElement('canvas');pc.width=512;pc.height=720;const pt=new THREE.CanvasTexture(pc);pt.colorSpace=THREE.SRGBColorSpace;pt.anisotropy=8;out.sheet={canvas:pc,tex:pt};
 const pm=patch(new THREE.MeshStandardMaterial({map:pt,roughness:.92,side:2}),{...lit}),pg=new THREE.PlaneGeometry(.21,.295,4,8),pa=pg.attributes.position;for(let i=0;i<pa.count;i++)pa.setZ(i,.010*(.5-pa.getY(i)/.295)**2+.002*Math.sin(pa.getX(i)*40));pg.computeVertexNormals();
 out.papers=['a','b'].map(k=>{const C=LOCKS[k],own=HOUSE.clone().multiply(new THREE.Matrix4().makeRotationY(C.turn).setPosition(C.x,Y,C.z)),place=new THREE.Matrix4().makeRotationY(-PI/2).setPosition(LOCK.half-.006,1.42,-1.45),q=add(new THREE.Mesh(pg,pm));q.applyMatrix4(own.clone().multiply(place));q.castShadow=false;
  const hook=add(new THREE.Mesh(new THREE.TorusGeometry(.011,.0022,8,18,4.4),M.steel));hook.applyMatrix4(own.clone().multiply(place).multiply(new THREE.Matrix4().makeRotationY(PI/2).setPosition(0,.150,.004)));return move(q)});
 out.spots.order=lockPoint('a',LOCK.half,1.42,1.45);

 // ---- the four doors. Those he comes in by open towards him, those he leaves by away from him: no leaf ever swings inside a lock
 const J=.557,hang=(id,x,z,yaw,label)=>{const d=inn.hang(id,'SB',x,Y,z,yaw,1.114,2.149,{start:0,label});out.doors[id]=d;out.spots['door:'+id]=V();return d};
 hang('gateA',LOCKS.a.x-J,LOCKS.a.z+.16,0,'НИИ «ГОРИЗОНТ»');hang('lockA',LOCKS.a.x+J,LOCKS.a.z-LOCK.len-.16,PI);
 hang('gateB',LOCKS.b.x-.16,LOCKS.b.z-J,-PI/2,'ВОРОТА');hang('lockB',LOCKS.b.x+LOCK.len+.16,LOCKS.b.z+J,PI/2);
 out.spots.gateA=lockPoint('a',.36,1.05,-.16);out.spots.gateB=lockPoint('b',.36,1.05,-.16);
 // the front opening is wider than the door: the rest is walled up
 {const g=new Geo;wall(g,'x',-2.62,-.38,5.40,5.56,Y-.05,Y+2.52,[{a:-1.5-.602,b:-1.5+.602,y0:Y-.05,y1:Y+2.195}],0);geo(g,M.concrete)}

 // ---- bars: on every window of the ground floor, and a lattice before the stairs, locked for this shift
 {const g=new Geo,bar=(x0,x1,y0,y1,z0=-.012,z1=.012)=>g.box(x0,x1,y0,y1,z0,z1,0,false);for(let i=0;i<=11;i++){const x=-1.12+i*2.24/11;bar(x-.009,x+.009,0,1)}const b=g.build(),h2=new Geo;for(const y of[.03,.33,.66,.97])h2.box(-1.15,1.15,y-.011,y+.011,-.008,.020,0,false);
  const l=[];for(let k=0;k<16;k++)if(k!==7)l.push([-22.5+k*3,Y+.85,5.40+.17,1.9]);for(let k=0;k<16;k+=2)if(k!==6&&k!==8)l.push([-22.5+k*3,Y+1.0,-9-.17,1.75]);
  for(const q of[b,h2.build()]){const I=new THREE.InstancedMesh(q,M.steel,l.length);l.forEach(([x,y,z,h],i)=>I.setMatrixAt(i,HOUSE.clone().multiply(new THREE.Matrix4().makeScale(1,h,1).setPosition(x,y,z))));I.castShadow=I.receiveShadow=true;I.computeBoundingSphere();I.userData.noVis=true;scene.add(I)}
  const s=new Geo,x0=-4.7,x1=1.52,z=CZ0-.02;for(let x=x0+.07;x<x1;x+=.128)s.box(x-.009,x+.009,Y+.05,Y+3.28,z-.010,z+.010,0,false);for(const y of[.06,1.1,2.15,3.24])s.box(x0,x1,Y+y-.02,Y+y+.02,z-.016,z+.016,0,false);for(const x of[x0+.02,-1.65,x1-.02])s.box(x-.028,x+.028,Y,Y+3.3,z-.028,z+.028,0,false);s.box(-1.78,-1.52,Y+1.0,Y+1.2,z-.03,z+.06,0,false);
  s.boxes.push([x0,x1,Y,Y+3.3,z-.04,z+.04]);const o=geo(s,M.steel,'metal');o.userData.noVis=true}

 // ---- lines on the floor, worn by feet: yellow to the gate, red to the switchroom, blue to the canteen, white to the workshop
 {const strip=(hex,pts,seed)=>{const g=new Geo,W=.045,y=Y+.0045;for(let i=0;i<pts.length-1;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],a0=Math.min(ax,bx)-W,a1=Math.max(ax,bx)+W,c0=Math.min(az,bz)-W,c1=Math.max(az,bz)+W;g.quad([a0,y,c1],[a1,y,c1],[a1,y,c0],[a0,y,c0],[0,1,0],[a0,c1],[a1,c1],[a1,c0],[a0,c0])}
   const c=new THREE.Color(hex),m=patch(new THREE.MeshStandardMaterial({color:c,roughness:.75,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),{uniforms:{uSeed:{value:seed}},color:`vec4 nA=texture(uNoise,vWp.xz*.9+${seed.toFixed(2)}),nB=texture(uNoise,vWp.xz*3.7); if(nA.r*.55+nB.g*.45+.10*sin(vWp.z*.9+vWp.x*.7)>.575)discard; diffuseColor.rgb*=mix(.45,1.,nB.r);`,wetK:.3}),o=add(new THREE.Mesh(g.build(),m));o.applyMatrix4(HOUSE);o.castShadow=false;o.userData.noVis=true};
  strip(0xb08a1e,[[-1.5,2.6],[-1.5,-1.35],[20.8,-1.35]],.1);strip(0x7a1f16,[[-1.80,2.6],[-1.80,-2.25],[-19.65,-2.25],[-19.65,-2.95]],.4);strip(0x2c4a6e,[[-1.95,2.6],[-1.95,-1.35],[-18.9,-1.35],[-18.9,-.6]],.7);strip(0xb9b5a4,[[-1.65,2.6],[-1.65,-1.95],[-9.9,-1.95],[-9.9,-2.95]],.9)}
 // names in stencil at the fork, tin plates over the doors
 const words=(rows,w2,h2,x,y,z,ry)=>{const t=canvasTex(1024,Math.round(1024*h2/w2),(c,W,H)=>{c.clearRect(0,0,W,H);c.textBaseline='middle';const s=H/rows.length;rows.forEach(([txt,col],i)=>{c.fillStyle=col;c.font=`700 ${s*.74}px "Gate Stencil","Arial Narrow",Arial`;c.textAlign='center';c.fillText(txt,W/2,s*(i+.54),W*.96)});const r=rng(rows.length*7+W);c.globalCompositeOperation='destination-out';for(let i=0;i<900;i++){c.fillStyle=`rgba(0,0,0,${r()*.6})`;const q=r()*r()*16;c.fillRect(r()*W,r()*H,1+q,1+q*.7)}});
  const o=add(new THREE.Mesh(new THREE.PlaneGeometry(w2,h2),patch(new THREE.MeshStandardMaterial({map:t,alphaTest:.45,roughness:.85,polygonOffset:true,polygonOffsetFactor:-1}),{wetK:0})));at(o,x,y,z,ry);o.castShadow=false;o.userData.noVis=true;return o};
 out.words=()=>{   // after the stencil letters have come
  words([['◄ СТОЛОВАЯ','#5b7da6'],['◄ МАСТЕРСКАЯ','#c9c4b0'],['◄ ЩИТОВАЯ','#a33a2a']],1.7,.78,-6.3,Y+1.92,CZ0+.086,0);words([['ВОРОТА ►','#c79c2a']],1.25,.34,2.45,Y+1.86,CZ0+.086,0);words([['ВОРОТА ►','#c79c2a']],1.25,.34,9.4,Y+1.86,CZ0+.086,0);
  words([['ВОРОТА','#c79c2a']],1.0,.26,20.93,Y+2.42,-1.8,-PI/2)};
 const plate=(txt,x,z,ry)=>{const t=canvasTex(512,128,(c,W,H)=>{c.fillStyle='#b9b196';c.fillRect(0,0,W,H);c.strokeStyle='#26251f';c.lineWidth=8;c.strokeRect(8,8,W-16,H-16);c.fillStyle='#26251f';c.font='700 66px "Arial Narrow",Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,W/2,H/2+4,W-40);const r=rng(txt.length*5);for(let i=0;i<120;i++){c.fillStyle=`rgba(80,52,28,${r()*.3})`;c.fillRect(r()*W,r()*H,2+r()*14,1+r()*4)}});const o=add(new THREE.Mesh(new THREE.PlaneGeometry(.56,.14),patch(new THREE.MeshStandardMaterial({map:t,roughness:.6}),{wetK:0})));at(o,x,Y+2.30,z,ry);o.castShadow=false};
 plate('СТОЛОВАЯ',-18.9,CZ1-.088,PI);plate('ДЕЖУРКА',-6.8,CZ1-.088,PI);plate('МАСТЕРСКАЯ',-9.9,CZ0+.088,0);

 // ---- the switch of the corridor: a line box that has stood here since the wiring was changed; its red lamp is seen from the hall
 {const g=L.linebox.clone(),x=-5.62,z=CZ0+.26,pick=n=>g.getObjectByName(n);for(const n of[1,2,3])pick('plate'+n).removeFromParent();const parts=[pick('arm'),pick('lamp1'),pick('lamp2')];for(const o of parts){const p=o.position.clone();o.removeFromParent();at(o,x+p.x,Y-.012+p.y,z+p.z);scene.add(o);move(o)}
  at(g,x,Y-.012,z);add(g);const leds=parts.slice(1).map(o=>{const m=o.material=o.material.clone();patch(m,{wetK:0});m.emissive.set(0);return m.emissive});boxes.push({p:inHouse(x,Y+.65,z).toArray(),h:[.27,.66,.15],q:new THREE.Quaternion().setFromAxisAngle(V(0,1,0),-PI/2),s:'metal'});
  out.lever={arm:parts[0],leds,k:0};out.spots.hallSwitch=inHouse(x,Y+.92,z+.18)}

 // ---- the porch: a shelf for the accumulator, the bell, the lamp over the door
 {const x=.35,y=Y+.98,z=5.62;for(const n of['shelf','off0','off1','on0','on1']){const o=at(node('porch',n),x,y,z);add(o);move(o);out[n]=o}out.on0.visible=out.on1.visible=false;
  const b=[node('porch','bell'),node('porch','press')];b.forEach(o=>{add(at(o,-.26,Y+1.28,5.62));move(o)});out.press=b[1];
  const lp=[node('porch','lamp'),node('porch','glass')];lp.forEach(o=>{add(at(o,-1.5,Y+2.62,5.62));move(o)});const gm=lp[1].material=lp[1].material.clone();patch(gm,{wetK:0});gm.emissive.set(0);
  out.lights.push({id:'porch',at:inHouse(-1.5,Y+2.45,6.0),em:gm.emissive,room:'',hex:0xffd08a,rgb:[2.6,1.75,.8],w:9,dist:9,v:0,to:0,t:99});
  boxes.push({p:inHouse(x,y-.02,z+.157).toArray(),h:[.2,.02,.157],q:new THREE.Quaternion().setFromAxisAngle(V(0,1,0),-PI/2),s:'metal'});
  out.shelfAt=inHouse(x,y,z+.150);Object.assign(out.spots,{bell:inHouse(-.26,Y+1.27,5.65),shelf:inHouse(x,y+.10,z+.16),wire0:inHouse(x+.05,y+.19,z+.24),wire1:inHouse(x+.05,y+.19,z+.06)});
  const t=canvasTex(420,300,(c,W,H)=>{c.fillStyle='#c9bfa0';c.fillRect(0,0,W,H);const r=rng(9);for(let i=0;i<18;i++){c.fillStyle=`rgba(96,70,36,${r()*.14})`;c.beginPath();c.ellipse(r()*W,r()*H,r()*110,r()*80,0,0,7);c.fill()}c.fillStyle='#232842';c.font='italic 30px "Gate Hand","Segoe Script",cursive';['Семёнову.','Звонок сел. Новый','аккумулятор в машине','на площади, под капотом.','Переставь.          Ткач'].forEach((l,i)=>c.fillText(l,24,50+i*50,W-44))}),n=add(new THREE.Mesh(new THREE.PlaneGeometry(.21,.15),patch(new THREE.MeshStandardMaterial({map:t,roughness:.9,side:2}),{wetK:.2})));at(n,.02,Y+1.56,5.626,0,0,-.04);n.castShadow=false;n.userData.noVis=true;out.spots.porchNote=inHouse(.02,Y+1.55,5.64)}

 // ---- the window of the duty room, seen through the fog from the wrecked car: warm panes and the glow the fog makes of them
 {const g=canvasTex(128,128,c=>{const q=c.createRadialGradient(64,64,2,64,64,64);q.addColorStop(0,'rgba(255,214,140,1)');q.addColorStop(.25,'rgba(255,190,104,.42)');q.addColorStop(1,'rgba(255,170,80,0)');c.fillStyle=q;c.fillRect(0,0,128,128)});
  out.panes=new THREE.MeshBasicMaterial({color:0xffb964,transparent:true,opacity:0,depthWrite:false,side:2});out.halo=new THREE.MeshBasicMaterial({map:g,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:2});out.glow=[];
  for(const x of[-10.5,-7.5]){const a=at(new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.8),out.panes),x,Y+1.8,5.42),b=at(new THREE.Mesh(new THREE.PlaneGeometry(9,6.5),out.halo),x,Y+1.8,5.95);a.renderOrder=3;b.renderOrder=7;for(const o of[a,b]){o.userData.noVis=true;scene.add(o);out.movable.push(o);out.glow.push(o)}}}

 // ---- the duty room: the key cabinet; the canteen: the key
 {const x=-9.4,y=Y+1.52,z=CZ1+.084;for(const n of['box','tag']){const o=add(at(node('keybox',n),x,y,z));o.userData.noVis=true}out.spots.keyBox=inHouse(x,y+.05,z+.08);boxes.push({p:inHouse(x,y,z+.04).toArray(),h:[.18,.22,.04],q:new THREE.Quaternion().setFromAxisAngle(V(0,1,0),-PI/2),s:'metal'});
  items.lay('key3','keybox',inHouse(-20.72,Y+.775,3.52),-PI/2+.5,['key3','key3shadow']);out.keyAt=inHouse(-20.72,Y+.775,3.52)}

 // ---- the old car: its lid is shut and leaves lie on it; when he looks again it stands open with a lamp under it
 {const c=A.car,q=c.root;c.lid(0);q.updateMatrixWorld(true);const lf=new THREE.Shape([[-.048,0],[-.030,.012],[-.014,.022],[.006,.024],[.024,.015],[.044,.001],[.062,.003],[.062,-.001],[.044,-.002],[.024,-.016],[.004,-.023],[-.016,-.020],[-.032,-.010]].map(([x,y])=>new THREE.Vector2(x,y))),g=new THREE.ShapeGeometry(lf),a=g.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,.45*Math.abs(a.getY(i))+3.2*a.getX(i)**2);g.rotateX(-PI/2);g.computeVertexNormals();
  const m=patch(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,side:2}),{wetK:.5}),ray=new THREE.Raycaster,col=[0x5b4022,0x6e4a1f,0x4a3a22,0x7a5a26,0x3c3020],heap=(n,spot)=>{const I=new THREE.InstancedMesh(g,m,n);for(let i=0;i<n;i++){I.setMatrixAt(i,spot(i));I.setColorAt(i,new THREE.Color(col[R()*5|0]))}I.receiveShadow=true;I.castShadow=true;I.computeBoundingSphere();I.userData.noVis=true;scene.add(I);out.movable.push(I);return I};
  const lid=[];q.getObjectByName('hood')?.traverse(o=>{if(o.isMesh)lid.push(o)});
  out.leavesOn=heap(34,()=>{for(let k=0;k<20;k++){const p=q.localToWorld(V((R()-.5)*1.05,2.4,1.0+R()*.85));ray.set(p,V(0,-1,0));const h=ray.intersectObjects(lid,false)[0];if(h)return new THREE.Matrix4().compose(h.point.add(V(0,.006,0)),new THREE.Quaternion().setFromEuler(new THREE.Euler((R()-.5)*.5,R()*6.3,(R()-.5)*.5)),V(1,1,1).multiplyScalar(.8+R()*.6))}return new THREE.Matrix4().makeScale(0,0,0)});
  // a neat heap: nothing the wind would make
  const e=q.localToWorld(V(-1.25,0,1.75));out.heapAt=e.clone();out.leavesOff=heap(34,i=>{const r=.17*Math.sqrt(R()),f=R()*6.3,x=e.x+Math.cos(f)*r,z=e.z+Math.sin(f)*r;return new THREE.Matrix4().compose(V(x,height(x,z)+.012+(.17-r)*.42*R()+i*.0004,z),new THREE.Quaternion().setFromEuler(new THREE.Euler((R()-.5)*.8,R()*6.3,(R()-.5)*.8)),V(1,1,1).multiplyScalar(.8+R()*.6))});
  const bm=new THREE.MeshBasicMaterial({color:0x141008}),b=new THREE.Mesh(new THREE.SphereGeometry(.026,14,10),bm);b.position.copy(q.localToWorld(V(.30,1.06,1.05)));scene.add(b);move(b);out.bulb=b;
  const gl=new THREE.Mesh(new THREE.PlaneGeometry(1.7,1.7),new THREE.MeshBasicMaterial({map:out.halo.map,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));gl.position.copy(b.position);gl.renderOrder=7;scene.add(gl);move(gl);out.bulbGlow=gl;
  out.lights.push({id:'hood',at:b.position.clone().add(V(0,-.05,0)),mat:bm,room:'',hex:0xffc070,rgb:[4.2,2.9,1.3],w:2.6,dist:5.5,v:0,to:0,t:99});
  const part=c.part,near=n=>{const o=part[n],bb=new THREE.Box3().setFromObject(o);return bb.getCenter(V())};out.car=c;for(const i of[0,1])out.spots['clamp'+i]=near('clamp'+i).setY(near('battery').y+.10);out.accuHome=near('battery').add(V(0,.05,0));out.spots.accu=out.accuHome.clone();out.radioAt=q.localToWorld(V(0,1.0,.35));out.carAt=q.position.clone();
  // the accumulator as a thing of its own: it leaves the car
  const src=part.battery,g2=new THREE.Group,inner=src.clone();inner.traverse(o=>{o.userData.noVis=true;o.castShadow=o.receiveShadow=true});const bb=new THREE.Box3;inner.position.set(0,0,0);inner.rotation.set(0,0,0);inner.updateMatrixWorld(true);bb.setFromObject(inner);inner.position.set(-(bb.min.x+bb.max.x)/2,-bb.min.y,-(bb.min.z+bb.max.z)/2);g2.add(inner);scene.add(g2);out.movable.push(g2);out.accu=g2;out.accuSize=bb.getSize(V());out.accuPart=src;g2.visible=false}
 // wet prints on the way: his, and over them those of one who comes after him
 {const g=new THREE.PlaneGeometry(.108,.28).rotateX(-PI/2);g.setAttribute('dry',new THREE.Float32BufferAttribute([.235,.235,.235,.235],1));const I=out.prints=new THREE.InstancedMesh(g,printMaterial(true),80);I.count=0;I.renderOrder=2;I.receiveShadow=true;I.userData.noVis=true;scene.add(I);out.movable.push(I)}
 out.wheel=V().copy(A.wheelPos);out.spark=0;
 // what can be proved with the camera: seen by the eyes
 out.marks=buildMarks(scene);out.movable.push(...out.marks.first);
 // the same chair he sees in the canteen
 {let best=null,d0=9;const c=inHouse(-21.0,Y+.3,4.5);for(const e of P.dyn){const p=e.o.position,d=Math.hypot(p.x-c.x,p.z-c.z);if(d<d0&&e.mass<6&&e.mass>3){d0=d;best=e}}out.chair=best}
 return out}
