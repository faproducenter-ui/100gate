import * as THREE from 'three';
import {Geo,rng,canvasTex} from './engine/util.js';
import {patch,LITE,lit} from './engine/mats.js';
import {chart} from '../loop/light/charts.js';

/**
 * The institute "Горизонт", the blocks behind it and Gate 100. Everything solid is a box that is both drawn and collided with,
 * so nothing can be walked through and nothing invisible stands in the way. Colliders: {p,h,q,s(urface)}.
 */
export const boxes=[];
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export function addBoxes(list,mat,surf){const q=new THREE.Quaternion(),p=V(),s=V();mat.decompose(p,q,s);for(const b of list){const c=V((b[0]+b[1])/2,(b[2]+b[3])/2,(b[4]+b[5])/2).applyMatrix4(mat);boxes.push({p:c.toArray(),h:[(b[1]-b[0])/2,(b[3]-b[2])/2,(b[5]-b[4])/2],q:q.clone(),s:surf})}}
/** wall along x or z with openings [{a,b,y0,y1}] */
export function wall(g,ax,from,to,c0,c1,y0,y1,ops,vb,solid=true){const put=(a,b,p,q)=>ax=='x'?g.box(a,b,p,q,c0,c1,vb,solid):g.box(c0,c1,p,q,a,b,vb,solid);
 let x=from;for(const o of [...ops].sort((a,b)=>a.a-b.a)){put(x,o.a,y0,y1);put(o.a,o.b,y0,o.y0);put(o.a,o.b,o.y1,y1);x=o.b}put(x,to,y0,y1)}

// The building's own frame: x along the facade, z out of it (the facade faces the square, -x of the world).
export const FH=3.5,L=24,F=5.4,B=-9,Y0=.12;
export const HOUSE=new THREE.Matrix4().makeRotationY(-Math.PI/2).setPosition(54,0,4);
export const HOUSE_INV=HOUSE.clone().invert();
/** a point of the building in the world */
export const inHouse=(x,y,z)=>V(x,y,z).applyMatrix4(HOUSE);
/** corridor between the front and the rear rooms */
export const CZ0=-2.9,CZ1=-.7;
const T=.08,DW=1.0,DH=2.12;
/** stairs: [x0,x1,z0,z1] of the well */
const WELL=[-4.6,1.3,-8.9,-3.35];

export function buildInstitute(M,scene){
 const R=rng(11),pl=new Geo,inn=new Geo,fl=new Geo,cl=new Geo,con=new Geo,fr=new Geo,gl=new Geo,out={rooms:[],doors:[],rad:[],tubes:[]};
 /** openings for a door in a partition; `leaf` false: no leaf hangs there */
 const door=(a,y,w=DW)=>({a,b:a+w,y0:y,y1:y+DH});
 for(let f=0;f<2;f++){const y=Y0+f*FH,t=y+FH,ce=t-.2;
  const wins=[];for(let k=0;k<16;k++){const c=-22.5+k*3;wins.push({a:c-1.15,b:c+1.15,y0:y+.85,y1:y+2.75,k})}
  // --- the shell
  const front=wins.filter(w=>f||w.k!=7).map(w=>w),fo=f?front:[...front,{a:-2.6,b:-.4,y0:y,y1:y+2.5}];
  const back=wins.filter(w=>f?w.k>7&&w.k!=8:(w.k%2==0&&w.k!=6&&w.k!=8)).map(w=>({...w,y0:y+1.0}));
  if(f)back.push({a:-3.1,b:-.2,y0:y+1.0,y1:y+2.75,k:7});
  wall(pl,'x',-L,L,F,F+.22,y-.12,t-.12,fo,0);wall(inn,'x',-L+.1,L-.1,F-.1,F,y,ce,fo,y,false);
  wall(pl,'x',-L,L,B-.22,B,y-.12,t-.12,back,0);wall(inn,'x',-L+.1,L-.1,B,B+.1,y,ce,back,y,false);
  const side=[{a:-2.35,b:-1.25,y0:y+.95,y1:y+2.6}];
  for(const s of[-1,1]){const sw=s>0?side:[];wall(pl,'z',B-.22,F+.22,s>0?L:-L-.22,s>0?L+.22:-L,y-.12,t-.12,sw,0);wall(inn,'z',B,F,s>0?L-.1:-L,s>0?L:-L+.1,y,ce,sw,y,false)}
  // --- partitions
  const wx=(a,b,z,ops=[])=>wall(inn,'x',a,b,z-T,z+T,y,ce,ops,y),wz=(a,b,x,ops=[])=>wall(inn,'z',a,b,x-T,x+T,y,ce,ops,y);
  const leaf=(x,z,axis,side=1,kind='wood')=>out.doors.push({x,y,z,axis,side,kind,r:R()});
  const room=(id,a,b,z0,z1)=>out.rooms.push({id,a:a+T,b:b-T,z0:z0+T,z1:z1-T,y,f});
  if(!f){
   // ground floor: hall in the middle, guard and canteen to the left, lecture hall and store to the right, switchroom and machine hall behind
   wx(-L+.1,-5,CZ1,[door(-19.4,y),door(-7.3,y)]);wx(5,L-.1,CZ1,[door(6.1,y),door(16.2,y)]);
   leaf(-19.4,CZ1,'x');leaf(-7.3,CZ1,'x');leaf(6.1,CZ1,'x');
   wz(CZ1,F-.1,-5);wz(CZ1,F-.1,5);wz(CZ1,F-.1,-12);wz(CZ1,F-.1,15,[{a:1,b:2.7,y0:y+.0,y1:y+1.95}]);
   wx(-L+.1,WELL[0]-.1,CZ0,[door(-20.2,y,1.1),door(-10.4,y)]);wx(1.5,L-.1,CZ0,[door(3.4,y),door(13.4,y)]);
   leaf(-10.4,CZ0,'x',-1);leaf(13.4,CZ0,'x',-1);
   wz(B+.1,CZ0,-14);wz(B+.1,CZ0,WELL[0]-.18);wz(B+.1,CZ0,1.5);wz(B+.1,CZ0,12);
   room('canteen',-24,-12,CZ1,F);room('guard',-12,-5,CZ1,F);room('hall',-5,5,CZ1,F);room('lecture',5,15,CZ1,F);room('store',15,24,CZ1,F);
   room('switch',-24,-14,B,CZ0);room('workshop',-14,WELL[0]-.18,B,CZ0);room('archive',1.5,12,B,CZ0);room('machines',12,24,B,CZ0);
   out.tubes.push(...[-19,-13,-7,0,7,13,19].map(x=>[x,ce,-1.8,0]),[0,ce,2.4,0],[-19,ce,-6,0],[-8.5,ce,2.4,0]);
  }else{
   // first floor: the control room takes the whole left wing, from the front windows to the back wall
   wz(B+.1,F-.1,-17);wz(B+.1,F-.1,-5,[{a:-2.4,b:-1.2,y0:y,y1:y+2.2}]);
   wx(-5,L-.1,CZ1,[door(-3.4,y),door(6.1,y),door(16.2,y)]);leaf(-3.4,CZ1,'x');leaf(6.1,CZ1,'x');
   wz(CZ1,F-.1,5);wz(CZ1,F-.1,15,[{a:1,b:2.6,y0:y,y1:y+2.0}]);
   wx(1.5,L-.1,CZ0,[door(3.4,y),door(13.4,y)]);leaf(13.4,CZ0,'x',-1);wz(B+.1,CZ0,1.5);wz(B+.1,CZ0,12);
   room('control',-17,-5,B,F);room('chief',-5,5,CZ1,F);room('lab',5,15,CZ1,F);room('lab2',15,24,CZ1,F);room('papers',1.5,12,B,CZ0);room('racks',12,24,B,CZ0);
   for(const x of[-14.4,-8.0])for(const z of[-5.4,2.0])con.box(x-.2,x+.2,y,ce,z-.2,z+.2,0,true);
   out.tubes.push(...[2,8,14,20].map(x=>[x,ce,-1.8,0]),...[-14,-11,-8].flatMap(x=>[-6.6,-1.8,3.2].map(z=>[x,ce,z,1])),[0,ce,2.4,0]);
  }
  // --- floors and ceilings, with the stair well cut out
  const parts=f==0?[[-L,L,B,F]]:[[-L,WELL[0],B,F],[WELL[1],L,B,F],[WELL[0],WELL[1],B,WELL[2]],[WELL[0],WELL[1],WELL[3],F]];
  for(const p of parts)fl.box(p[0]+.005,p[1]-.005,y-(f?.06:.3),y,p[2]+.005,p[3]-.005,0,true);
  if(f)for(const p of parts)cl.box(p[0]+.005,p[1]-.005,y-.2,y-.06,p[2]+.005,p[3]-.005,0,true);
  for(const x of[-21,-18,-9,9,12,18,21])cl.box(x-.12,x+.12,ce-.3,ce,CZ1,F,0,false);
  // --- windows: casements, broken panes, sills, radiators
  const cas=(o,z,inward)=>{const w=o.b-o.a,hh=o.y1-o.y0,W=.05,D=.06;const b=(x0,x1,a,c)=>fr.box(x0,x1,a,c,z,z+D,0,false);b(o.a,o.a+W,o.y0,o.y1);b(o.b-W,o.b,o.y0,o.y1);b(o.a,o.b,o.y0,o.y0+W);b(o.a,o.b,o.y1-W,o.y1);
   const m1=o.a+w/3,m2=o.a+w*2/3,dm=R();b(m1-.03,m1+.03,o.y0,o.y1);b(m2-.03,m2+.03,o.y0,o.y1);if(dm>.35){b(o.a,m1,o.y1-.6,o.y1-.54);b(m2,o.b,o.y1-.6,o.y1-.54)}
   const whole=f&&o.b<-5;   // the control room is the one place where the glass is still in
   for(const [p,q] of[[o.a,m1],[m1,m2],[m2,o.b]]){const r=whole?.95:R();if(r<.5)continue;const zz=z+D/2;if(r<.8){const e=o.y0+hh*(.2+R()*.5),e2=o.y0+hh*(.1+R()*.6),o0=gl.p.length/3;gl.p.push(p,o.y0,zz,q,o.y0,zz,q,e2,zz,(p+q)/2,o.y0+hh*(.05+R()*.4),zz,p,e,zz);for(let k=0;k<5;k++)gl.n.push(0,0,1);gl.u.push(0,0,1,0,1,1,.5,1,0,1);gl.i.push(o0,o0+3,o0+4,o0,o0+1,o0+3,o0+1,o0+2,o0+3)}else gl.quad([p,o.y0,zz],[q,o.y0,zz],[q,o.y1,zz],[p,o.y1,zz],[0,0,1],[0,0],[1,0],[1,1],[0,1])}
   // nobody climbs through a window: the frame is solid whether the glass is there or not
   boxes.push({p:inHouse((o.a+o.b)/2,(o.y0+o.y1)/2,z+D/2).toArray(),h:[w/2,hh/2,.04],q:new THREE.Quaternion().setFromRotationMatrix(HOUSE)});
   con.box(o.a-.06,o.b+.06,o.y0-.05,o.y0,inward>0?F-.16:B-.32,inward>0?F+.32:B+.16,0,false);if(inward>0&&R()<.8&&!(f==0&&o.k==7))out.rad.push([(o.a+o.b)/2,y,F-.28])};
  fo.filter(o=>o.y0>y).forEach(o=>cas(o,F+.05,1));back.forEach(o=>cas(o,B-.12,-1));
  // --- stairs: two flights with a landing
  if(!f){const n=11,rh=FH/2/n,rd=.30,z0=-3.35,ze=z0-n*rd;
   const flight=(x0,x1,yy,dir,zs)=>{for(let i=0;i<n;i++){const a=zs+dir*i*rd,b=a+dir*rd;con.box(x0,x1,yy+i*rh-.14,yy+(i+1)*rh,Math.min(a,b),Math.max(a,b),0,false)}
    const A=Math.atan2(FH/2,n*rd),ln=Math.hypot(FH/2,n*rd),m=new THREE.Matrix4().makeRotationX(-A*dir).setPosition((x0+x1)/2,yy+FH/4+rh/2-.075,zs+dir*n*rd/2);
    addBoxes([[-(x1-x0)/2,(x1-x0)/2,-.06,.06,-ln/2-.04,ln/2+.04]],HOUSE.clone().multiply(m),'inside')};
   flight(-4.5,-1.8,y,-1,z0);flight(-1.5,1.2,y+FH/2,1,ze);con.box(-4.5,1.4,y+FH/2-.2,y+FH/2,B+.1,ze,0,true);
   // railings between the flights and round the well above
   for(let i=0;i<=n;i+=2){const z=z0-i*rd;fr.box(-1.78,-1.75,y+i*rh,y+i*rh+.95,z-.015,z+.015,0,false);const q=ze+i*rd;fr.box(-1.55,-1.52,y+FH/2+i*rh,y+FH/2+i*rh+.95,q-.015,q+.015,0,false)}
   for(const [x,yy,d] of[[-1.765,y,-1],[-1.535,y+FH/2,1]]){const A=Math.atan2(FH/2,n*rd),ln=Math.hypot(FH/2,n*rd),m=new THREE.Matrix4().makeRotationX(-A*d).setPosition(x,yy+FH/4+.95,(z0+ze)/2);out.rails??=[];out.rails.push([HOUSE.clone().multiply(m),ln]);
    addBoxes([[-.03,.03,-1.0,.03,-ln/2,ln/2]],HOUSE.clone().multiply(m))}
   const yy=y+FH;con.box(-4.6,-1.65,yy,yy+.95,WELL[3]-.02,WELL[3]+.1,0,true);
  }
 }
 // --- roof, parapet, plinth, porch
 const top=Y0+2*FH;cl.box(-L,L,top-.2,top-.06,B,F,0,true);con.box(-L-.4,L+.4,top-.06,top+.12,B-.5,F+.5,0,true);
 for(const z of[B-.25,F+.05])pl.box(-L-.22,L+.22,top+.1,top+.85,z,z+.2,0,true);for(const x of[-L-.22,L+.02])pl.box(x,x+.2,top+.1,top+.85,B,F+.1,0,true);
 pl.box(-15,-7,top+.1,top+2.9,-7.5,-1.5,0,true);con.box(-15.3,-6.7,top+2.9,top+3.06,-7.8,-1.2,0,true);
 con.box(-L-.3,L+.3,-.4,.10,B-.32,F+.32,0,true);con.box(-4.1,1.1,-.3,.06,F+.3,F+2.6,0,true);con.box(-4.2,1.2,3.0,3.18,F+.2,F+2.5,0,true);for(const x of[-4.0,.78])pl.box(x,x+.22,.05,3.0,F+2.1,F+2.32,0,true);
 // where the light is counted beforehand: these sides of the walls leave the common pile and carry their place on the map
 const lm=out.light=LITE?null:chart({plaster:pl,inner:inn,floor:fl,ceil:cl,concrete:con});if(lm)for(const {key,zone,geo} of lm.parts){const g=geo.build();g.setAttribute('uvl',new THREE.Float32BufferAttribute(geo.l,2));const me=new THREE.Mesh(g,lit(M[key],zone));me.applyMatrix4(HOUSE);me.castShadow=me.receiveShadow=true;me.name='lit';me.userData.zone=zone;/* first of all: what they hide is then not painted for nothing */me.renderOrder=-2;scene.add(me)}
 const add=(g,m,sh=true,surf='inside')=>{const me=new THREE.Mesh(g.build(),m);me.applyMatrix4(HOUSE);me.castShadow=sh;me.receiveShadow=true;scene.add(me);addBoxes(g.boxes,HOUSE,surf);return me};
 for(const [g,m] of[[pl,M.plaster],[inn,M.inner],[fl,M.floor],[cl,M.ceil],[con,M.concrete]])add(g,m).renderOrder=-1;add(fr,M.frame);const gm=add(gl,M.glass,false);gm.renderOrder=2;gm.userData.noVis=true;
 {const g=new THREE.CylinderGeometry(.022,.022,1,8).rotateX(Math.PI/2);for(const [m,ln] of out.rails){const r=new THREE.Mesh(g,M.steel);r.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeScale(1,1,ln)));r.castShadow=true;scene.add(r)}}
 return out}

/** Panel block for the misty background */
export function buildBlock(M,scene,{x,z,ry,w,fl,d=11,balc=true}){
 const g=new Geo,c=new Geo,H=fl*2.8+1,mat=new THREE.Matrix4().makeRotationY(ry).setPosition(x,0,z);
 g.box(-w/2,w/2,-.5,H,-d/2,d/2);c.box(-w/2-.3,w/2+.3,H,H+.5,-d/2-.3,d/2+.3);for(let k=0;k<w/18;k++)c.box(-w/2+7+k*18,-w/2+11+k*18,H+.5,H+3,-2.5,2.5);
 const a=new THREE.Mesh(g.build(),M.panel),b=new THREE.Mesh(c.build(),M.concrete);const wn=new Geo;wn.box(-.75,.75,0,1.45,-.02,.02);const fr=new Geo;fr.box(-.8,.8,-.06,0,0,.09);fr.box(-.8,.8,1.45,1.51,0,.09);for(const q of[-.8,-.03,.74])fr.box(q,q+.06,0,1.45,0,.09);
 const bl=new Geo;bl.box(-1.6,1.6,-.12,0,0,1.1);bl.box(-1.6,1.6,0,1.0,1.03,1.1);bl.box(-1.6,-1.54,0,1,0,1.1);bl.box(1.54,1.6,0,1,0,1.1);
 const wi=[],ba=[];const n=Math.floor(w/3.2);for(const s of[1,-1])for(let f=0;f<fl;f++)for(let k=0;k<n;k++){const X=-w/2+(k+.5)*(w/n),Y=f*2.8+1.5;const m=new THREE.Matrix4().makeRotationY(s>0?0:Math.PI).setPosition(X,Y,s*(d/2+.01));wi.push(m);if(balc&&f&&k%4==1)ba.push(new THREE.Matrix4().makeRotationY(s>0?0:Math.PI).setPosition(X,Y-.75,s*(d/2)))}
 const inst=(geo,m,l)=>{const i=new THREE.InstancedMesh(geo.build(),m,l.length);l.forEach((q,k)=>i.setMatrixAt(k,mat.clone().multiply(q)));i.computeBoundingSphere();scene.add(i);return i};
 for(const o of[a,b]){o.applyMatrix4(mat);scene.add(o)}inst(wn,M.darkglass,wi);inst(fr,M.frame,wi);if(ba.length)inst(bl,M.concrete,ba)}

export function letters(txt,h,color){const t=canvasTex(2048,256,(g,w,H)=>{g.clearRect(0,0,w,H);g.font='700 210px "Arial Narrow",Arial';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(txt.split('').join(' '),w/2,H/2+10,w*.96)});
 return new THREE.Mesh(new THREE.PlaneGeometry(h*8,h),patch(new THREE.MeshStandardMaterial({map:t,alphaTest:.5,side:2,roughness:.8}),{}))}

/** Gate 100 in the northern fence: two steel leaves on rails between concrete posts, a signal lamp and a watch box. */
export const GATE={x:4,z:-65.2,half:5.2,h:3.7};
export function buildGate(M,scene){
 const c=new Geo,s=new Geo,{x,z,half,h}=GATE;
 for(const k of[-1,1]){const a=x+k*(half+.45);c.box(a-.45,a+.45,-.3,4.5,z-.45,z+.45);c.box(a-.55,a+.55,4.5,4.68,z-.55,z+.55)}
 c.box(x-half-.9,x+half+.9,-.4,.045,z-.6,z+.6);   // the sill the rollers run on
 s.box(x-half-.9,x+half+.9,4.05,4.35,z-.16,z+.16);
 // watch box to the right of the gate
 const bx=x+9.1,bz=z+3.2;c.box(bx-1.5,bx+1.5,-.3,.16,bz-1.3,bz+1.3);wall(c,'x',bx-1.4,bx+1.4,bz-1.2,bz-1.08,.16,2.7,[],0);wall(c,'x',bx-1.4,bx+1.4,bz+1.08,bz+1.2,.16,2.7,[{a:bx-.9,b:bx+.9,y0:1.15,y1:2.1}],0);
 wall(c,'z',bz-1.08,bz+1.08,bx+1.28,bx+1.4,.16,2.7,[],0);wall(c,'z',bz-1.08,bz+1.08,bx-1.4,bx-1.28,.16,2.7,[{a:bz-.45,b:bz+.5,y0:.16,y1:2.2}],0);c.box(bx-1.7,bx+1.7,2.7,2.86,bz-1.5,bz+1.5);
 const add=(g,m,surf)=>{const me=new THREE.Mesh(g.build(),m);me.castShadow=me.receiveShadow=true;scene.add(me);addBoxes(g.boxes,new THREE.Matrix4(),surf);return me};add(c,M.concrete);add(s,M.steel,'metal');
 // leaves: ribbed steel, the number painted over both
 const paint=canvasTex(1024,512,(g,w,H)=>{g.fillStyle='#4a5148';g.fillRect(0,0,w,H);const r=rng(5);g.fillStyle='#c9c4ae';g.font='700 400px "Arial Narrow",Arial';g.textAlign='center';g.textBaseline='middle';g.save();g.translate(w/2,H/2+18);g.scale(1.15,1);g.fillText('100',0,0);g.restore();
  g.fillStyle='#4a5148';for(const x of[402,632])g.fillRect(x-6,0,12,H);   // stencil bridges
  g.fillStyle='#b39a32';for(let i=-2;i<24;i++){g.beginPath();g.moveTo(i*48,H);g.lineTo(i*48+24,H);g.lineTo(i*48+64,H-40);g.lineTo(i*48+40,H-40);g.fill()}
  for(let i=0;i<900;i++){g.fillStyle=`rgba(${r()<.6?'92,48,24':'40,40,34'},${r()*.35})`;const a=r()*r()*46;g.fillRect(r()*w,r()*H,2+a*.35,2+a*(.4+r()*2.2))}
  for(let i=0;i<90;i++){const X=r()*w;g.fillStyle=`rgba(86,44,22,${.1+r()*.25})`;g.fillRect(X,r()*H*.6,1+r()*4,60+r()*260)}});
 const face=patch(new THREE.MeshStandardMaterial({map:paint,roughness:.72}),{color:'vec4 nA=texture(uNoise,vOp.xy*.3); diffuseColor.rgb*=mix(.55,1.05,nA.r); gRough=mix(.5,.9,nA.g);'});
 const leaves=[-1,1].map(k=>{const g=new THREE.Group,rib=new Geo;rib.box(-half/2,half/2,.10,h,-.05,.05,0,false);const bar=new Geo;for(let i=0;i<=5;i++){const X=-half/2+.05+i*(half-.1)/5;bar.box(X-.05,X+.05,.1,h,-.13,.13)}bar.box(-half/2,half/2,.08,.22,-.14,.14);bar.box(-half/2,half/2,h-.12,h,-.14,.14);bar.box(-half/2,half/2,1.8,1.92,-.12,.12);
  const a=new THREE.Mesh(rib.build(),M.steel),b=new THREE.Mesh(bar.build(),M.steel);g.add(a,b);
  for(const s of[1,-1]){const p=new THREE.PlaneGeometry(half,h-.1),uv=p.attributes.uv;for(let i=0;i<uv.count;i++){const u=uv.getX(i);uv.setX(i,s*k<0?u*.5:.5+u*.5)}const m=new THREE.Mesh(p,face);m.position.set(0,h/2+.05,s*.053);if(s<0)m.rotation.y=Math.PI;g.add(m)}
  g.position.set(x+k*half/2,.04,z);g.traverse(o=>{o.castShadow=o.receiveShadow=true;o.userData.noVis=true});scene.add(g);return g});
 const lamp=new THREE.Mesh(new THREE.SphereGeometry(.12,16,10),new THREE.MeshBasicMaterial({color:0x3a0604}));lamp.position.set(x+half+.45,4.86,z);lamp.userData.noVis=true;scene.add(lamp);
 return {leaves,lamp,booth:V(bx,.16,bz)}}
