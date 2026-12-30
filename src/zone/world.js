import * as THREE from 'three';
import {WRECK_BARE} from './wreck.js';
import {U,makeNoise,buildMats,arrived,patch,LITE} from './engine/mats.js';
import {genTerrain,buildGround,height,smp} from './engine/terrain.js';
import {buildVeg} from './engine/veg.js';
import {loadSky,bakeVis,Mirror,buildWeather} from './engine/env.js';
import {initPhysics,Walker} from './engine/physics.js';
import {clamp,lerp} from './engine/util.js';
import {mergeStatic,freeze,Culler} from './engine/opt.js';
import {loadAll,loadBeasts,populate} from './props.js';
import {boxes,buildInstitute,buildBlock,buildGate,letters,GATE,HOUSE_INV,inHouse,FH,Y0} from './build.js';
import {SIDE} from './os';
import {buildConsole,DESK,FLOOR,SCREEN,sharpen} from './console.js';
import {furnish} from './interior.js';
import {buildItems} from './items.js';
import {Feed} from './feed.js';
import {TitleMenu} from './titleMenu';
import {buildPlace,LOCK,lockOf,LOCKS} from '../loop/place.js';
import {Beasts} from '../loop/monsters/beasts';
import {Baked} from '../loop/light/baked.js';
import {Rooms} from '../loop/light/rooms.js';
import {DUSK} from '../loop/tuning';
import {Camcorder} from '../loop/camcorder';import {Handheld} from '../loop/handheld';

/** Two engines draw the same world. The site has the full one (engine/post.js: occlusion, temporal upscaling, bloom); the build for Yandex Games has
 * a light one (engine/lite.js: one multisampled picture and one finishing pass), and the full one is not even in its files. */
export {LITE};
const engine=()=>LITE?import('./engine/lite.js'):import('./engine/post.js');

/** What each quality setting draws. `sc` is the size of the 3D picture before the temporal upscaling. */
const QS={
 low:{desk:1,out:1,sc:.58,ao:0,refl:0,sh:1024,grit:1200,ring:2200,ringR:14,ring2:5000,ringR2:44,spr:128,grass:2500,gd:18,trees:90,bush:80,shrub:60,litter:2500,belt:200,lodk:.6,vis:80,lamps:2,rain:3500},
 medium:{beam:[8,4],desk:1.4,out:1,sc:.67,ao:1,refl:.35,sh:1536,grit:2500,ring:4000,ringR:18,ring2:10000,ringR2:54,spr:160,grass:4000,gd:24,trees:130,bush:120,shrub:90,litter:5000,belt:330,lodk:.8,vis:120,lamps:3,rain:5000},
 high:{beam:[14,3],desk:1.6,out:1.5,sc:.85,ao:2,refl:.5,sh:2048,grit:4500,ring:6400,ringR:20,ring2:18000,ringR2:64,spr:192,grass:6500,gd:30,trees:160,bush:160,shrub:120,litter:8000,belt:450,lodk:1,vis:150,lamps:4,rain:8000}};
/** the light engine: no occlusion pass, no mirror, fewer plants, the picture nearer to the size of the screen because nothing is gathered over time */
if(LITE){Object.assign(QS.low,{sc:.62,msaa:2,ring:1300,ring2:2800,grass:1500,trees:70,bush:60,shrub:44,litter:1300,belt:140,rain:2200});Object.assign(QS.medium,{sc:.80,msaa:2,ao:0,refl:0,ring:2600,ring2:6500,grass:2800,litter:3200,belt:240});Object.assign(QS.high,{sc:1,out:1.25,msaa:4,ao:0,refl:.35,ring:4200,ring2:11000,grass:4500,litter:5000,belt:330})}
/** Overcast dusk that slowly changes: mist, drizzle, rain. */
const WEATHER=[
 {fog:.0135,rain:0,wet:.45,lvl:-.004,wind:.32,sky:[.40,.435,.47],fc:[.325,.355,.38],sun:.10,cl:.6},
 {fog:.0125,rain:.32,wet:.75,lvl:.004,wind:.5,sky:[.355,.39,.425],fc:[.285,.315,.34],sun:.06,cl:.9},
 {fog:.0155,rain:1,wet:1,lvl:.012,wind:.9,sky:[.275,.305,.335],fc:[.215,.24,.262],sun:.02,cl:1},
 {fog:.030,rain:0,wet:.55,lvl:-.002,wind:.15,sky:[.38,.41,.435],fc:[.325,.35,.365],sun:.03,cl:.2}];
const NEXT=[[1,3],[0,2,3],[1],[0,1]];
/** where the player comes in, and which way he looks (0 = north, to the gate) */
export const START={x:6.2,y:0,z:57.5,yaw:.10};

/** What graphics card is this? Used only until the player has chosen the quality himself. */
export function guessQuality(gl,coarse){const d=gl.getExtension('WEBGL_debug_renderer_info'),n=d?String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)):'';if(coarse||/Intel|UHD|Iris|SwiftShader|Basic|Mali|Adreno|PowerVR/i.test(n)&&!/Arc/.test(n))return 'low';if(/RTX|RX [67]\d|Arc|Apple M/i.test(n))return 'high';return 'medium'}

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),ease=k=>k*k*(3-2*k);
export class ZoneWorld{
 constructor(canvas){this.canvas=canvas;this.stop=1;const r=this.r=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});r.setPixelRatio(1);r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.toneMapping=THREE.NoToneMapping;r.info.autoReset=false;
  this.scene=new THREE.Scene;this.cam=new THREE.PerspectiveCamera(70,1,.05,460);this.cam.rotation.order='YXZ';this.t=0;this.acc=0;this.n=0;this.power=0;this.gate=0;this.gateTo=0;this.desk=0;this.ex=1;this.shT=0;this.lampT=0;this.wi=0;this.W=structuredClone(WEATHER[0]);this.auto=95;this.scale=1;this.fov=70;this.feedT=0;/* 0 a dull day, 1 late dusk: the same maps of light under a darker sky */this.dusk=DUSK;this.adapt=1;this.dir=V();this.tmp=V();this.on={}}
 /** Builds everything. ctl: the loading screen's controller. */
 async load(quality,ctl){
  const post=engine(),Q=this.Q=QS[quality]??QS.low,{r,scene,cam}=this,breathe=()=>new Promise(q=>setTimeout(q,0));this.quality=quality;
  ctl.start('engine');makeNoise();const M=this.M=buildMats();ctl.progress('engine',.2);await breathe();genTerrain(r);ctl.progress('engine',.4);this.sky=await loadSky(r,scene);ctl.progress('engine',.7);const P=this.P=await initPhysics();ctl.done('engine');
  ctl.start('models');const kit=await loadAll(M,k=>ctl.progress('models',k));ctl.done('models');
  ctl.start('build');await breathe();
  M.steel??=M.metal;
  const ground=this.ground=buildGround();scene.add(ground);{const og=new THREE.Mesh(new THREE.PlaneGeometry(900,900).rotateX(-Math.PI/2),patch(new THREE.MeshStandardMaterial({color:0x3a3c26,roughness:1}),{}));og.position.y=-.5;og.userData.noVis=true;scene.add(og)}
  const house=this.house=buildInstitute(M,scene);if(!LITE)this.baked=new Baked(r,quality==='low');
  for(const b of[{x:-24,z:-92,ry:0,w:64,fl:9},{x:48,z:-98,ry:0,w:42,fl:9},{x:-96,z:2,ry:Math.PI/2,w:70,fl:9},{x:-62,z:88,ry:.1,w:52,fl:5},{x:46,z:92,ry:0,w:60,fl:9},{x:4,z:-140,ry:0,w:26,fl:16,d:16}])buildBlock(M,scene,b);
  {const l=letters('ЗАРЯ',3.4,'#c9c8bd');l.position.set(-24,27.9,-86.3);scene.add(l)}
  ctl.progress('build',.2);await breathe();
  const A=this.A=populate(scene,M,kit,P,Q);ctl.progress('build',.4);await breathe();
  this.gateParts=buildGate(M,scene);
  // the four screens are painted by the page (os.ts); here they are only surfaces
  this.screens={};const tex={};for(const [id,w,h] of[['main',1120*Q.desk,700*Q.desk],['log',...SIDE.log],['state',...SIDE.state],['term',...SIDE.term]]){const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=id=='main';t.minFilter=id=='main'?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;t.anisotropy=8;t.premultiplyAlpha=false;tex[id]=t;this.screens[id]={canvas:c,tex:t}}
  const con=this.con=buildConsole(M,scene,P,kit.loop,tex);for(const m of con.screens)this.screens[m.id].mat=m.mat;
  const inn=this.inn=furnish(scene,M,kit,P,house,A);this.items=buildItems(scene,M,this,kit);this.buildStreet(scene,A);this.place=buildPlace(scene,M,this,kit,P);this.here='';this.dim=this.dimTo=0;this.lockYaw=LOCKS.a.turn-Math.PI/2;this.leafOf={};for(const q of house.rooms)if(!q.f&&q.id!=='hall')this.leafOf[q.id]=inn.leaves.find(d=>{const x=d.o.position.z-4,z=54-d.o.position.x;return d.o.position.y<2&&x>q.a-.3&&x<q.b+.3&&Math.min(Math.abs(z-q.z0),Math.abs(z-q.z1))<.35});
  this.menu=new TitleMenu(scene,V(DESK.x-.70,DESK.top,DESK.z+.33),V(SCREEN.x,SCREEN.y,SCREEN.z));ctl.progress('build',.6);await breathe();
  // [x,z,rx,rz,isRect]: nothing grows here
  const blocked=[[55.8,4,8.4,25,1],[23,-10,11.8,8.6,0],[23,-10,9.5,5.5,1],[-8,-33,8.5,4.6,0],[-44,-8.6,5.6,2.6,0],[12.6,18.6,2,2,1],[14.5,33.5,2.4,2.4,0],[-13.6,35.8,2.4,1.4,1],[15.2,24.6,.7,.7,1],[8,56,4,9,0],[-21,13,2,2,0],[4,-65,8.5,9,1],[13.1,-62,2.4,2.4,1],[19.4,-1.3,1.5,1.5,1],[-3.9,-27.2,.9,.9,1],[-1.4,-26.6,.8,.8,1],[16.6,21.6,.8,.8,1],[-39.2,-2.6,.8,.8,1],...WRECK_BARE];
  const veg=this.veg=await buildVeg(scene,kit.models,blocked,{...Q,msaa:LITE?Q.msaa:0,nobelt:[[-24,-92,36,10],[48,-98,25,10],[-96,2,10,38],[-62,88,30,11],[46,92,34,10],[4,-140,17,12]]},r);ctl.progress('build',.8);await breathe();
  // every solid thing is solid with the very shape that is drawn
  for(const b of boxes)P.box(b,b.s||(b.inv?null:'inside'));P.ground(ground.geometry);for(const [o,s] of A.colliders)P.mesh(o,s);for(const [x,z,rr,h] of veg.trunks)P.cyl(x,height(x,z)-.2,z,rr*1.05+.03,Math.min(h,6));
  this.gateBodies=this.gateParts.leaves.map(g=>{const b=P.w.createRigidBody(P.R.RigidBodyDesc.kinematicPositionBased().setTranslation(g.position.x,g.position.y,g.position.z)),c=P.w.createCollider(P.R.ColliderDesc.cuboid(GATE.half/2,GATE.h/2,.14).setTranslation(0,GATE.h/2,0),b);P.surf.set(c.handle,'metal');return b});
  P.w.step(P.ev);
  this.items.rest();for(const d of inn.leaves)d.measure();
  const mov=this.mov=new Set([...A.moving,...P.dyn.map(d=>d.o),...this.gateParts.leaves,this.gateParts.lamp,...inn.leaves.map(d=>d.o),inn.fuse,inn.lever,...inn.needles,inn.beacon,con.mouse,...con.screens.map(m=>m.root),con.bulb,...this.street.bulbs,...this.items.movable,...this.place.movable,this.menu.root,ground]);
  if(import.meta.env.DEV&&globalThis.__light){await arrived();globalThis.__light=(await import('../loop/light/gather.js')).gather(scene,mov,house)}
  sharpen(scene);mergeStatic(scene,mov);
  // a material no part of which is in the counted rooms does not ask about them (FAR in mats.js); what can be carried or walks may come there
  if(!LITE){const box=new THREE.Box3(V(48.2,-.2,5.8),V(57,3.8,25.4)),s=new THREE.Sphere,near=new Set,all=new Set;scene.updateMatrixWorld(true);scene.traverse(o=>{if(!o.isMesh)return;let q=false;for(let p=o;p;p=p.parent)if(mov.has(p)){q=true;break}if(!q){const g=o.isInstancedMesh?o:o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();q=!o.frustumCulled&&!o.isInstancedMesh||box.intersectsSphere(s.copy(g.boundingSphere).applyMatrix4(o.matrixWorld))}for(const m of[o.material].flat()){all.add(m);if(q)near.add(m)}});for(const m of all)if(!near.has(m)&&m.defines&&m.isMeshStandardMaterial){m.defines.FAR='';m.needsUpdate=true}
   this.walls=[];scene.traverse(o=>{if(o.isMesh&&o.renderOrder<0&&o.name!=='sky')this.walls.push([o,o.renderOrder])})}ctl.done('build');
  await ctl.track('textures',arrived());
  ctl.start('light');const wx=this.wx=buildWeather(scene,r,Q.rain);await bakeVis(r,scene,k=>ctl.progress('light',k),Q.vis);wx.bind();ctl.done('light');
  ctl.start('shaders');await breathe();
  const sun=this.sun=new THREE.DirectionalLight(0xfff1dc,.3);sun.castShadow=this.shadows!==false;sun.shadow.mapSize.set(Q.sh,Q.sh);Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:130});sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;sun.shadow.radius=5;scene.add(sun,sun.target);
  const fl=this.fl=new THREE.SpotLight(0xfff0d8,0,28,.70,1,1.6);cam.add(fl);fl.position.set(.20,-.22,.02);fl.target.position.set(0,-.02,-6);cam.add(fl.target);scene.add(cam);
  // things before the lamp throw shadows; it stands away from the eye, or every shadow would hide behind its own thing
  sun.shadow.autoUpdate=false;if(!LITE){fl.castShadow=true;const s=fl.shadow;s.autoUpdate=false;s.mapSize.setScalar(quality==='low'?512:1024);s.bias=-.0012;s.normalBias=.012;s.radius=2.2;s.camera.near=.12;const plain=Object.getPrototypeOf(Object.getPrototypeOf(s)).updateMatrices;s.updateMatrices=function(l){const c=this.camera;if(c.far!==15){c.fov=l.angle*2*180/Math.PI;c.far=15;c.updateProjectionMatrix()}plain.call(this,l)}}
  // a fixed handful of lamps that move to the nearest burning tubes: the number of lights, and so the shaders, never change
  this.lamps=Array.from({length:Q.lamps},()=>{const l=new THREE.PointLight(0xdfeadf,0,9.5,1.5);l.userData={at:null,k:0};scene.add(l);return l});
  this.glow=new THREE.PointLight(0xbfe0d2,0,4.2,1.7);this.glow.position.set(SCREEN.x,SCREEN.y+.12,SCREEN.z+.55);scene.add(this.glow);
  const mir=this.mir=new Mirror(r);U.uReflOn.value=Q.refl?1:0;this.noRefl=[];scene.traverse(o=>{if(o.userData.noRefl||o.name=='ground')this.noRefl.push(o)});
  this.feed=new Feed(this);
  const pl=this.pl=new Walker(P,cam,V(START.x,0,START.z));pl.home=[START.x,0,START.z,START.yaw];pl.place(...pl.home);
  this.post=(await post).makePost(r,scene,cam,Q);this.f=this.post.f;this.resize(this.canvas.clientWidth||innerWidth,this.canvas.clientHeight||innerHeight);this.weather(0);pl.view(1,.016,0);
  this.small=[];{const bs=new THREE.Box3,sp=new THREE.Sphere,lp=V();const reg=o=>{bs.setFromObject(o).getBoundingSphere(sp);if(sp.radius<4&&sp.radius>0){lp.copy(sp.center).applyMatrix4(HOUSE_INV);this.small.push({o,c:sp.center.clone(),r:sp.radius,ins:this.indoors(sp.center),low:o.worldToLocal(sp.center.clone())})}};for(const d of P.dyn)reg(d.o);scene.children.forEach(o=>{if(!mov.has(o)&&!o.isInstancedMesh&&!o.isLight&&!o.isCamera&&o!==this.sky&&o.name!='merged'&&!o.material?.isShaderMaterial&&!o.geometry?.isInstancedBufferGeometry)reg(o)})}
  this.cull=new Culler;this.cull.collect(scene,mov);freeze(scene,new Set([...mov,cam,this.sky,wx.rain,sun,sun.target,...this.lamps,this.glow]));
  veg.update(cam);ctl.progress('shaders',.1);r.setRenderTarget(this.post.rt);{const c=r.compileAsync(scene,cam);r.setRenderTarget(null);await c}ctl.progress('shaders',.8);await breathe();
  // one hidden picture of each kind, so that nothing is built in the middle of the game
  // the rooms as they are reflected in themselves: taken with the lamps of the corridor half on, so that both kinds of light are in the picture
  if(this.baked){this.baked.update(1,()=>.5,true);const R=this.rooms=new Rooms(this);R.take(p=>this.glare(p));this.baked.update(0,()=>0,true)}
  if(!LITE){this.hand=this.post.hand=new Camcorder(r,quality==='high'?4:2);/* its models are five megabytes: the menu does not wait for them */void this.hand.ready.then(()=>{if(!this.gone)this.hand.warm(this.post.rt)});
   this.hands=this.post.hands=new Handheld(r,kit.loop,quality==='high'?4:2);this.hands.phone=this.hands.cross=.99}
  this.first=true;this.render(.016,{});if(this.hands)this.hands.phone=this.hands.cross=0;ctl.done('shaders');this.late=LITE?Promise.resolve():Promise.all([this.hand.ready,this.meet(quality)]).catch(e=>console.warn('[100GATE] late',e))}
 /** The two who are not on the list of the shift. Their models are five megabytes: they come while he is in the menu, are built out of sight and drawn once under the ground, so that nothing is built in the middle of the game. */
 async meet(quality){const g=await loadBeasts();if(this.gone)return;const {r,scene,cam}=this,b=new Beasts(this,g,(m,fill)=>patch(m,{porous:.12,uniforms:{uFill:fill},head:'uniform float uFill;',spec:'iblIrradiance+=uFill*vec3(.95,1.,.96);'}),quality==='low');
  for(const o of b.objects){o.visible=true;o.position.set(cam.position.x,-30,cam.position.z)}
  const was=r.getRenderTarget();r.setRenderTarget(this.post.rt);const c=b.objects.map(o=>r.compileAsync(o,cam,scene));r.setRenderTarget(was);await Promise.all(c);if(this.gone)return;for(const o of b.objects)scene.add(o);this.beasts=b;this.fresh=2}
 indoors(p){const l=this._l??=V();l.copy(p).applyMatrix4(HOUSE_INV);return Math.abs(l.x)<24&&l.z<5.4&&l.z>-9&&l.y<Y0+2*FH}
 resize(w,h){if(!w||!h||w==this.w&&h==this.h)return;this.w=w;this.h=h;this.cam.aspect=w/h;this.cam.updateProjectionMatrix();this.size()}
 size(){if(!this.post||!this.w)return;const D=Math.min(devicePixelRatio||1,Math.max(this.Q.out,720/this.h));this.post.size(this.w,this.h,D,this.inScale(this.h*D));this.mir.size(this.w*D*(this.Q.refl||.1),this.h*D*(this.Q.refl||.1))}
 /** the governor asks for a smaller or larger 3D picture; the output stays as sharp as the screen */
 /** a phone's picture is only 390 points high: never fewer than 500 lines while the device keeps up */
 inScale(lines){return Math.max(this.Q.sc,Math.min(1,500/lines))*this.scale}
 setScale(k){if(Math.abs(k-this.scale)<.005)return;this.scale=k;this.post.inner(...this.post.o,this.inScale(this.post.o[1]))}
 weather(dt){const T=WEATHER[this.wi],W=this.W,k=dt?1-Math.exp(-dt/9):1,s=dt?1-Math.exp(-dt/18):1;for(const n of['fog','rain','wet','lvl','wind','sun','cl'])W[n]=lerp(W[n],T[n],n=='lvl'||n=='wet'?s:k);for(let i=0;i<3;i++){W.sky[i]=lerp(W.sky[i],T.sky[i],k);W.fc[i]=lerp(W.fc[i],T.fc[i],k)}U.uFogD.value=W.fog;U.uRain.value=W.rain;U.uWet.value=W.wet;U.uLevel.value=W.lvl;U.uWind.value=W.wind;U.uSky.value.fromArray(W.sky);U.uFogC.value.fromArray(W.fc);if(this.dusk>0){const q=this._dk??=new THREE.Color;const one=this._one??=new THREE.Color(1,1,1);q.setRGB(.135,.152,.160).lerp(one,1-this.dusk);U.uSky.value.multiply(q);q.setRGB(.062,.073,.080).lerp(one,1-this.dusk);U.uFogC.value.multiply(q)}U.uSpec.value=W.sky[1]/.6*(1-.8*this.dusk);this.sky.material.uniforms.uCl.value=W.cl;this.sun.intensity=W.sun*(1-this.dusk)}
 /** the street lamps, three groups, each on one of the line boxes; `lights` are the points the pool of lights may move to */
 buildStreet(scene,A){const S=this.street={bulbs:[],lights:[],k:[0,0,0],on:[false,false,false],t:[9,9,9],mats:[0,1,2].map(()=>new THREE.MeshBasicMaterial({color:0x101010}))},g=new THREE.PlaneGeometry(.46,.18).rotateX(Math.PI/2);
  A.lampHeads.forEach(([p,ry],i)=>{const f=[1,1,0,1,2,0,1,2,0,1][i],b=new THREE.Mesh(g,S.mats[f]);b.position.copy(p);b.rotation.y=ry;b.userData.noVis=true;scene.add(b);S.bulbs.push(b);S.lights.push({at:V(p.x,p.y-.35,p.z),f})});
  // inside the tram, when its line is live
  const t=new THREE.Mesh(new THREE.PlaneGeometry(4.6,.12).rotateX(Math.PI/2),S.mats[2]);t.position.set(-44,2.62,-8.6);t.rotation.set(.02,.32,.035);t.userData.noVis=true;scene.add(t);S.bulbs.push(t);S.lights.push({at:V(-44,1.9,-8.6),f:2,w:9})}
 // ---- the story's switches
 /** the line boxes that are closed; `now`: no striking of the lamps, it was so before */
 setFeeders(on,now=false){on.forEach((v,i)=>{if(v&&!this.street.on[i])this.street.t[i]=now?9:0;this.street.on[i]=v})}
 /** what answers on the square when a box is closed */
 feederEvent(i){if(i==0)this.A.kick(.16);this.wi=[1,3,2][i];this.auto=90}
 feederPlace(i){return[this.A.wheelPos,this.items.spots.phone,V(-44,2,-8.6)][i]}
 lightStreet(dt){const S=this.street;S.on.forEach((v,i)=>{const t=S.t[i]+=dt,to=!v||!this.powerOn?0:t<.5?0:t<2.4?(this.calm?.6:Math.sin(t*47)*Math.sin(t*19.3)>.1?.8:.05):1;S.k[i]+=(to-S.k[i])*Math.min(1,dt*14);const k=S.k[i];S.mats[i].color.setRGB(.05+4.6*k,.05+3.5*k,.045+2.1*k);
  const f=this.items.feeders[i];f.k+=((v?1:0)-f.k)*Math.min(1,dt*9);f.arm.rotation.x=2.5*(1-f.k);f.leds[0].color.setRGB(this.powerOn&&!v?2.6:.06,.05,.03);f.leds[1].color.setRGB(.04,this.powerOn&&v?2.4:.06,.08)})}
 /** current in the building: tubes flicker up one after another, then the screens warm */
 setPower(on,now=false){this.powerOn=on;this.powerT=now?99:0;if(!on)this.powerT=99}
 setGate(on,now=false){this.gateTo=on?1:0;if(now){this.gate=this.gateTo;this.poseGate()}}
 poseGate(){const a=ease(this.gate)*1.72;this.gateParts.leaves.forEach((g,i)=>{const k=i?1:-1,hx=GATE.x+k*GATE.half,ang=-k*a*-1;const dx=-k*GATE.half/2*Math.cos(a),dz=-GATE.half/2*Math.sin(a);g.position.set(hx+dx,.04,GATE.z+dz);g.rotation.y=-k*a;const q=this._q??=new THREE.Quaternion;q.setFromAxisAngle(V(0,1,0),g.rotation.y);this.gateBodies[i].setNextKinematicTranslation(g.position);this.gateBodies[i].setNextKinematicRotation(q)})}
 /** the thing right in front of the eyes */
 look(max=2.2){this.cam.getWorldDirection(this.dir);const h=this.P.ray(this.cam.position,this.dir,max,this.pl.c);if(!h)return null;const door=this.P.doors.get(h.collider.handle);return{e:this.P.byH.get(h.collider.handle),door:h.timeOfImpact<=1.9?door:undefined,h}}
 /** nothing solid between the eyes and the point (the thing itself may be solid) */
 clear(p,slack=.32){const d=this.tmp.copy(p).sub(this.cam.position),l=d.length();if(l<.4)return true;const h=this.P.ray(this.cam.position,d.divideScalar(l),l,this.pl.c);return !h||h.timeOfImpact>l-slack||!!this.P.byH.get(h.collider.handle)}
 swing(){const {cam,A}=this;cam.getWorldDirection(this.dir);const t=V();for(const s of A.swings){t.copy(s.o.position);t.y-=1.6;t.sub(cam.position);if(t.length()<2.6&&t.normalize().dot(this.dir)>.8)return{sw:s}}t.copy(A.mgr.o.position);t.y+=.7;t.sub(cam.position);if(t.length()<2.6&&t.normalize().dot(this.dir)>.6)return{mg:true};return null}
 /** hands without hands: take, let go, throw, push */
 grab(e){this.held=e;this.pl.hold=[...this.P.byH].find(([,v])=>v===e)[0];e.b.setGravityScale(0,true);e.b.setAngularDamping(6)}
 release(throwIt){const e=this.held;if(!e)return;this.held=null;this.pl.hold=null;e.b.setGravityScale(1,true);e.b.setAngularDamping(.4);if(throwIt){this.cam.getWorldDirection(this.dir);const d=this.dir,v=this.pl.v,f=Math.min(8,30/Math.sqrt(e.mass+6));e.b.setLinvel({x:d.x*f+v.x,y:d.y*f+1,z:d.z*f+v.z},true);e.b.setAngvel({x:Math.random()*4-2,y:Math.random()*4-2,z:Math.random()*4-2},true)}}
 push(l,k=1.5){const e=l.e,f=e.mass*k,d=this.dir;e.b.applyImpulseAtPoint({x:d.x*f,y:0,z:d.z*f},this.cam.position.clone().addScaledVector(d,l.h.timeOfImpact),true)}
 surface(){const p=this.pl.pos,h=this.P.ray({x:p.x,y:p.y,z:p.z},{x:0,y:-1,z:0},1.7,this.pl.c),s=h&&this.P.surf.get(h.collider.handle);if(s=='ground'||!s){if(height(p.x,p.z)<U.uLevel.value-.004)return'puddle';return smp(p.x,p.z,1)<.45||smp(p.x,p.z,2)>.6?'soft':'hard'}return s}
 /** Physics at a steady 60 steps a second, whatever the picture does. */
 physics(dt,cb){const {P,pl}=this;this.acc+=dt;let n=0;while(this.acc>=1/60&&n++<5){this.acc-=1/60;const h=this.held;if(h){this.cam.getWorldDirection(this.dir);const p=h.b.translation(),t=this.tmp.copy(this.cam.position).addScaledVector(this.dir,1.15).sub(p);t.y-=.16;if(t.length()>1.9)this.release();else{t.multiplyScalar(11);const m=t.length();if(m>7)t.multiplyScalar(7/m);h.b.setLinvel(t,true)}}
   pl.fixed(1/60,cb);for(const d of this.inn.leaves)d.fixed(1/60,pl);
   if(this.gate!==this.gateTo){this.gate=clamp(this.gate+Math.sign(this.gateTo-this.gate)/60/7.5);this.poseGate()}
   this.beasts?.limits();P.step(cb.hit);for(const a of this.A.anim)a(1/60,this.t,U.uWind.value,pl.pos)}if(n>5)this.acc=0;const a=this.acc*60;P.sync(a);return a}
 electric(dt){this.powerT=(this.powerT??99)+dt;const t=this.powerT,on=this.powerOn,L=this.inn;let k=on?1:0;if(on&&t<3.2){const s=this.calm?1:Math.sin(t*61)*Math.sin(t*23.7);k=t<.25?0:t<2.2?(s>.15?.75:.06):lerp(.6,1,(t-2.2))}this.power+=(k-this.power)*Math.min(1,dt*(on&&t<3?30:6));const p=this.power;
  this.burn(dt,p);this.con.out;this.con.board&&(this.con.board.emissiveIntensity=p*1.1);this.con.bulb.material.color.setRGB(.06+3.2*p,.05+2.4*p,.03+1.3*p);L.beacon.material.color.setRGB(...(p>.5&&Math.sin(this.t*2.1)>.2?[4.2,.42,.18]:[.10,.012,.008]));
  this.gateParts.lamp.material.color.setRGB(...(p<.5?[.09,.012,.01]:this.gateTo?[.25,3.2,.6]:[3.4,.22,.12]));L.needles.forEach((n,i)=>{const w=on?-.35+.03*Math.sin(this.t*3+i*2):.85;n.rotation.z+=(w-n.rotation.z)*Math.min(1,dt*2.5)});
  const warm=on?clamp((t-1.6)/1.6):0;for(const m of this.con.screens){const u=m.mat.uniforms;u.on.value=warm;u.time.value=this.t%1000;m.led.material.color.setRGB(.05,on?1.2:.06,.06)}for(const c of this.con.lamps)if((this.n+c.seed)%23==0){const q=this._c??=new THREE.Color;for(let i=0;i<c.n;i++){const lit=p>.5&&Math.sin(i*12.9+c.seed+Math.floor(this.t*(.4+i%3*.3)))>.1;q.setHex([0x4dff74,0xffb52a,0xff2a14][i%5%3]).multiplyScalar(lit?1.6:.04);c.I.setColorAt(i,q)}c.I.instanceColor.needsUpdate=true}
  // lamps go to the nearest tubes on this floor; they fade over so that none is seen jumping
  this.lampT-=dt;const c=this.cam.position;if(this.lampT<0){this.lampT=.25;const up=c.y>FLOOR-.2,out=!this.inside,near=(this.near||out)?[...(out&&p>.02?this.street.lights.filter(l=>this.street.on[l.f]):[]),...this.place.lights.filter(l=>l.to>0||l.v>.01),...L.lights.filter(l=>(p>.02||l.to>0||l.v>.01)&&(out||(l.at.y>FLOOR)==up))].filter(l=>l.f!==undefined||this.seen(l)>.01).map(l=>({l,d:l.at.distanceToSquared(c)})).sort((a,b)=>a.d-b.d).slice(0,this.lamps.length).map(q=>q.l):[];const free=near.filter(l=>!this.lamps.some(q=>q.userData.at===l));for(const q of this.lamps)if(!near.includes(q.userData.at))q.userData.next=free.shift()??null;else q.userData.next=undefined}
  for(const q of this.lamps){const u=q.userData,go=u.next!==undefined;u.k=clamp(u.k+(go?-1:1)*dt*5);if(go&&u.k<=0){u.at=u.next;u.next=undefined;if(u.at)q.position.copy(u.at.at)}const a=u.at,st=a?.f!==undefined;q.distance=st?17:a?.dist??9.5;q.color.setHex(st?0xffd9a0:a?.hex??0xdfeadf);q.intensity=!a?0:ease(u.k)*(st?p*(a.w??34)*this.street.k[a.f]:(a.w??7.5)*this.level(a)*this.seen(a))}this.lightStreet(dt)
  this.glow.intensity=warm*1.5*this.near}
 /** how bright it is in the air of a room whose light is counted */
 glare(p){const q=this.baked?.lit(p),s=U.uSky.value;return q?q[0]*(s.r+s.g+s.b)/3*U.uDim.value+q[1]*.95:0}
 /** soft dark patches under what can be pushed, under him and under the thin one: the fourteen nearest */
 patches(c){const L=(this._loose??=this.small.filter(e=>this.P.dyn.some(d=>d.o===e.o)).map(e=>({e,p:V(),d:0})));const out=U.uCap.value;let n=0;if(this.baked?.lit(c)){for(const l of L){l.p.copy(l.e.low).applyMatrix4(l.e.o.matrixWorld);l.d=l.p.distanceToSquared(c)}L.sort((a,b)=>a.d-b.d);out[n++].set(c.x,Math.max(.4,c.y-1.05),c.z,.26);const t=this.beasts?.thin.root;if(t?.visible)out[n++].set(t.position.x,t.position.y+.45,t.position.z,.34);for(const l of L){if(n>=(this.quality==='low'?7:14)||l.d>49||!l.e.o.visible)break;out[n++].set(l.p.x,l.p.y,l.p.z,Math.min(.40,l.e.r*.62))}}U.uCapN.value=n}
 capNow(){return U.uCap.value.slice(0,U.uCapN.value)}
 /** the same by the name of the lamp */
 tube(id){const l=(this._tubes??=new Map(this.inn.lights.map(l=>[l.id,l]))).get(id);return l?this.level(l):0}
 /** how bright a lamp burns now: the current of the whole house, or its own switch */
 level(l){return(l.n!==undefined?Math.max(this.power,l.v):l.v)*(l.sag??1)}
 /** A wall does not stop these lamps, so a lamp behind a shut door gives nothing: 0..1. Every room opens into the halls ('hall'), the halls through lock A into the open. */
 seen(l){const r=this.here,L=l.room;if(r===L)return 1;if(r==='up'||L==='up')return 0;const D=this.place.doors,o=d=>d?clamp(d.angle/.5):1,way=q=>q==='hall'?1:q===''?Math.min(o(D.gateA),o(D.lockA)):q==='locka'?o(D.lockA):q==='lockb'?o(D.gateB):o(this.leafOf[q]);
  if(r===''&&L==='locka'||r==='locka'&&L==='')return o(D.gateA);return Math.min(way(r),way(L))}
 /** something solid is right above him: he is under a table */
 under(){const p=this.pl.pos;return !!this.P.ray({x:p.x,y:p.y,z:p.z},{x:0,y:1,z:0},.8,this.pl.c)}
 /** nothing stands between him and a point of the floor */
 free(x,z){const p=this.pl.pos,d=V(x-p.x,-.25,z-p.z),l=d.length();return !this.P.ray({x:p.x,y:p.y,z:p.z},d.divideScalar(l),l+.16,this.pl.c)}
 /** the floor or the ground under a point */
 ground0(x,z){const y=height(x,z)+1.0,h=this.P.ray({x,y,z},{x:0,y:-1,z:0},3,this.pl.c);return h?y-h.timeOfImpact:height(x,z)}
 /** he has been moved without knowing it: nothing may fade over, and the lamp of one lock becomes the lamp of the other */
 jump(){this.cutNow=true;const L=this.place.lights,a=L.find(l=>l.id==='lockA'),b=L.find(l=>l.id==='lockB');for(const q of this.lamps)if(q.userData.at===b){q.userData.at=a;q.userData.next=undefined;q.position.copy(a.at)}this.lampT=0}
 /** the room of a point: a lock, a room below, the halls with the corridor, upstairs, or the open air */
 roomOf(p){const a=lockOf('a',p),b=lockOf('b',p);if(p.y<3.4&&Math.abs(a.u)<1.12&&a.v>-.02&&a.v<LOCK.len+.08)return'locka';if(p.y<3.4&&Math.abs(b.u)<1.12&&b.v>-.02&&b.v<LOCK.len+.2)return'lockb';if(!this.indoors(p))return'';if(p.y>FLOOR-.2)return'up';
  const x=p.z-4,z=54-p.x;for(const q of this.house.rooms)if(!q.f&&q.id!=='hall'&&x>q.a-.08&&x<q.b+.08&&z>q.z0-.08&&z<q.z1+.08)return q.id;return'hall'}
 /** the lamps that have their own switch: a tube strikes twice before it burns, a bulb only warms */
 burn(dt,p){const I=this.inn.tubes,c=this._bc??=new THREE.Color;let changed=false;
  for(const l of[...this.inn.lights,...this.place.lights]){l.t+=dt;const tube=l.n!==undefined,t=l.t,want=!l.to?0:!tube||this.calm||t>.9?l.to:t<.12?.9:t<.3?.04:t<.42?.8:t<.7?.05:1;l.v+=(want-l.v)*Math.min(1,dt*(tube?30:l.to?9:14));if(Math.abs(l.v-want)<.002)l.v=want;const k=(tube?Math.max(p,l.v):l.v)*(l.fade??1);
   if(tube){if(l.shown===undefined||Math.abs(k-l.shown)>.002){l.shown=k;c.setRGB(.05+2.3*k,.053+2.55*k,.053+2.3*k);I.setColorAt(l.n*2,c);I.setColorAt(l.n*2+1,c);changed=true}}
   else if(l.shown===undefined||Math.abs(k-l.shown)>.001){l.shown=k;l.mat?.color.setRGB(.03+l.rgb[0]*k,.028+l.rgb[1]*k,.02+l.rgb[2]*k);l.em?.setRGB(l.rgb[0]*k,l.rgb[1]*k,l.rgb[2]*k)}}
  if(changed)I.instanceColor.needsUpdate=true}
 /** the lamp of the house nearest to a point of the corridor and the like: put on or out; `now`: it was so before */
 lampTo(l,on,now=false){const to=on?1:0;if(l.to===to&&!now)return;l.to=to;l.t=now?99:0;if(now)l.v=to}
 /** light that falls on a point from the lamps that burn */
 lit(p){let e=0;const r=this.roomOf(p);for(const l of[...this.inn.lights,...this.place.lights]){const v=this.level(l);if(v<.05||l.room!==r)continue;const d2=l.at.distanceToSquared(p),D=l.dist??9.5;if(d2<D*D)e+=v*(l.w??7.5)/Math.max(1,d2)}return e+(this.power>.5&&this.indoors(p)?1:0)}
 /** One picture. view: {torch 0..1, cursor:[u,v]|null, shot:(cam,t)=>void} */
 render(dt,view){const {r,scene,cam,pl}=this,cut=view.cut||this.cutNow,first=this.first||this.cutNow;this.first=this.cutNow=false;this.t+=dt;const t=this.t;U.uTime.value=t;this.auto-=dt;if(this.auto<0){this.auto=80+Math.random()*80;const o=NEXT[this.wi];this.wi=o[Math.random()*o.length|0]}this.weather(first?0:dt);
  if(view.shot)view.shot(cam,t);view.pose?.(cam,t);cam.updateMatrixWorld();const c=cam.position;
  const ins=this.inside=this.indoors(c);{const l=this._l;this.near=l.x>-30&&l.x<30&&l.z<16&&l.z>-16?1:0}
  // indoors the walls are drawn first of all, outdoors in their turn
  if(this.walls&&this.wallsIn!==ins){this.wallsIn=ins;for(const[o,n]of this.walls)o.renderOrder=ins?n:0}
  this.here=this.roomOf(c);{const D=this.place.doors,k=this.here==='locka'?1-clamp((D.gateA.angle+D.lockA.angle)/.12):this.here==='lockb'?1-clamp((D.gateB.angle+D.lockB.angle)/.12):0;U.uLock.value=k;this.dim=cut?this.dimTo:lerp(this.dim,this.dimTo,1-Math.exp(-dt*1.6));U.uDim.value=1-.90*this.dim;this.fogDim=ins?1-.72*this.dim:1}
  this.electric(dt);this.baked?.update(ease(clamp(this.leafOf.lecture.angle/1.4)),id=>this.tube(id),first);this.beasts?.shade(first?1:dt);const far=view.torch?this.look(15):null;if(view.torch){const d=Math.min(2.4,far?far.h.timeOfImpact:2.4),g=Math.min(1,Math.pow((d+.12)/2.2,1.7));this.stop+=(g-this.stop)*(1-Math.exp(-dt*(g<this.stop?14:5)))}   // the camera closes its iris on what is right before it
  // pale skin right before the lamp would burn out: the iris closes on him as well
  {const b=this.beasts?.thin.root;let k=1;if(b?.visible){const d=Math.hypot(b.position.x-c.x,b.position.z-c.z);k=lerp(.16,1,clamp((d-.8)/4.2))}this.pale=lerp(this.pale??1,k,1-Math.exp(-dt*9))}
  this.fl.intensity=30*(view.torch??0)*this.stop*this.pale*(ins?1:1+1.1*this.dusk);this.fl.decay=ins?1.6:1.6-.42*this.dusk;this.fl.distance=ins?28:28+20*this.dusk;
  // the place it falls on throws a little of it back into the room
  if(far){const d=far.h.timeOfImpact,q=this.tmp.copy(this.dir).multiplyScalar(Math.max(.1,d-.2)).add(c),y=q.y%FH-Y0,a=!ins?[.10,.10,.07]:far.e?[.24,.23,.21]:y<.25?[.14,.13,.115]:y>3?[.27,.26,.235]:y<1.55?[.10,.155,.125]:[.40,.385,.34],k=this.fl.intensity*.40/Math.PI;U.uBnc.value.lerp(q,cut||U.uBnc.value.distanceToSquared(q)>4?1:1-Math.exp(-dt*12));U.uBncC.value.lerp(this._bn??=new THREE.Color,1);this._bn.setRGB(a[0]*k,a[1]*k*.94,a[2]*k*.82)}else U.uBncC.value.setRGB(0,0,0);
  this.veg.ring.value.copy(c);this.wx.center.copy(c);this.sky.position.copy(c);this.veg.update(cam);this.cull.update(cam,this.W.sun>.5?14:7,first);
  if((this.n&7)==3||view.shot||first)for(const e of this.small){const p=e.o.position.lengthSq()?e.o.position:e.c;e.o.visible=c.distanceTo(p)<e.r*(e.ins?55:170-70*this.dusk)+2}
  for(const o of this.A.near??[])o.visible=c.distanceTo(o.boundingSphere.center)-o.boundingSphere.radius<30;
  const fish=view.fish??0,want=view.fov??70+30*fish+(pl.run&&pl.speed>3?4:0);if(Math.abs(cam.fov-want)>.02){cam.fov=view.fov!==undefined?want:cam.fov+(want-cam.fov)*Math.min(1,dt*5);cam.updateProjectionMatrix()}
  this.cull.night=1+1.6*this.dusk;this.shT-=dt;r.shadowMap.autoUpdate=false;if(first||this.shT<=0&&this.sun.intensity>.0005){this.shT=.7;const g=64/this.Q.sh*8,x=Math.round(c.x/g)*g,z=Math.round(c.z/g)*g,ax=V(.38,.84,.32).normalize();this.sun.target.position.set(x,0,z);this.sun.position.set(x,0,z).addScaledVector(ax,70);this.sun.updateMatrixWorld();this.sun.target.updateMatrixWorld();this.sun.shadow.needsUpdate=r.shadowMap.needsUpdate=true}if(!LITE&&this.fl.intensity>.01){
   // drawn again when the lamp has moved; for what moves by itself in the beam every fourth picture is enough; the picture and its place always fit together
   const m=(this._sm??=new THREE.Matrix4),e=this.fl.matrixWorld.elements,g=this.fl.target.matrixWorld.elements,o=m.elements;let d=0;for(let i=0;i<3;i++)d+=Math.abs(e[12+i]-o[i])+Math.abs(g[12+i]-o[4+i]);if(first||view.cut||this.n%(d>.0008?this.quality==='high'?1:2:4)===0){for(let i=0;i<3;i++){o[i]=e[12+i];o[4+i]=g[12+i]}this.fl.shadow.needsUpdate=r.shadowMap.needsUpdate=true}}
  r.info.reset();const e=ins?1.45:1;this.ex=first||view.cut?e:lerp(this.ex,e,1-Math.exp(-dt*(e>this.ex?.8:1.8)));{const q=this.baked?.lit(c),D=far?far.h.timeOfImpact+.3:15,back=this.fl.intensity/(D*D+1)*.06,L=q?this.glare(c)+this.fl.intensity/(D*D+1)*.06:.33*lerp(1,.22+.78*clamp(this.lit(c)/1.5),this.dusk),want=clamp(Math.pow(.33/(L+.035),.34),.82,1.95);this.adapt=first||view.cut?want:lerp(this.adapt,want,1-Math.exp(-dt*(want>this.adapt?1.5:4.5)));
   if(this.hand){const s=U.uSky.value,o=this._hl??=new THREE.Color;if(ins){const k=q?this.glare(c)+.004:.010+.20*clamp(this.lit(c)/1.5);o.setRGB(k*.95,k,k*.93)}else o.copy(s).multiplyScalar(.35);this.hand.update(dt,{yaw:pl.yaw,pitch:pl.pitch,speed:pl.speed||0},o,Math.min(.5,back));this.hands.update(dt,{yaw:pl.yaw,pitch:pl.pitch,speed:pl.speed||0},o,Math.min(.5,back))}}
  this.patches(c);this.rooms?.set(this.here,c);this.post.beam?.set(cam,this.fl,this.fl.intensity*(ins?.0008:lerp(.0010,.00009,this.dusk)));{const u=U.uBmP.value,l=this.fl;l.getWorldPosition(this._lp??=V());u.set(this._lp.x,this._lp.y,this._lp.z,Math.min(1,l.intensity/20));const d=this._ld??=V();l.target.getWorldPosition(d).sub(this._lp).normalize();U.uBmD.value.set(d.x,d.y,d.z,Math.cos(l.angle))}r.toneMappingExposure=this.adapt*this.ex*(1.35+.35*this.W.rain)*lerp(1,.80,this.baked?.lit(c)?0:this.power*clamp((this.ex-1)/.45));{const q=this.baked?.lit(c),k=q?Math.min(1,(q[0]*.4+q[1])*1.1+.02):1;this.fogLit=first||view.cut?k:lerp(this.fogLit??1,k,1-Math.exp(-dt*2));U.uFogC.value.multiplyScalar(this.fogDim*this.fogLit)}U.uFogD.value=this.W.fog*lerp(1,.45,clamp((this.ex-1)/.45));this.wx.dust.material.uniforms.uIn.value=clamp((this.ex-1)/.45);
  if(view.feed)this.feed.update(dt,view.feed);
  if(this.Q.refl&&(first||view.shot||(this.n&1)==0)&&!(ins&&c.y>3))this.mir.render(scene,cam,this.noRefl);
  if(cut)this.post.T.reset=true;{const u=this.post.T.m.uniforms;u.uQuick.value=this.beasts?.quick(u.uLive.value)??0}const f=this.f;f.get('uT').value=t%100;f.get('uFade').value=view.fade??1;f.get('uFish').value=fish;f.get('uVhs').value=view.vhs??0;f.get('uSpoil').value=view.spoil??0;f.get('uAir').value=view.air??0;{const e=view.echo,v=f.get('uEcho').value;if(e){v.copy(e.at).project(cam);v.set(v.x*.5+.5,v.y*.5+.5,v.z<1?e.k:0)}else v.z=0}this.post.render(dt);this.n++;if(this.fresh&&!--this.fresh)for(const o of this.beasts.objects)if(o.position.y<-20)o.visible=false}
 dispose(){this.gone=true;this.hand?.dispose();this.hands?.dispose();this.feed?.dispose();this.post?.c.dispose();this.P?.w.free();this.r.dispose();this.r.forceContextLoss()}
}
export {FLOOR,SCREEN,DESK,GATE,inHouse,height};
