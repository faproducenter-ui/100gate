import * as THREE from 'three';
import {patch,U} from './engine/mats.js';
import {height} from './engine/terrain.js';
import {rng,canvasTex} from './engine/util.js';
import {Dash} from '../film/panel';
import {plateAt,plateShape,plateTexture} from '../film/plate';
import {Steam} from '../film/weather';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),UP=V(0,1,0);
/** Ilya's car against the tree, where the film ends and the game begins. It stays for good. `tree`: the trunk; the rest follows from how the model was made (scripts/art/loop/hatch.py). */
export const WRECK=(()=>{const tree=V(-.6,0,58),f=V(-.62,0,-.78).normalize(),ry=Math.atan2(f.x,f.z),l=V(Math.cos(ry),0,-Math.sin(ry));return{tree,trunk:.235,ry,f,l,at:tree.clone().addScaledVector(f,-1.684).addScaledVector(l,-.13)}})();
const OPEN=1.0;   // how wide the passenger's door stands (hatch.py)
/** nothing grows here: the car itself, the way it came, the place at the tree. [x,z,rx,rz,isRect] as the planting wants it */
export const WRECK_BARE=(()=>{const o=[];for(let k=-1.6;k<8;k+=1.1){const p=WRECK.at.clone().addScaledVector(WRECK.f,-k+.6);o.push([p.x,p.z,1.25,1.25,0])}return o})();
/** the grass the shader sows knows only two boxes: where the car stands, in its own frame */
export const wreckMask={value:new THREE.Vector4(WRECK.at.x,WRECK.at.z,WRECK.f.x,WRECK.f.z)};

/** What a car takes away from the sky: its floor and nothing more. The engine bay and the cabin stay open to the light, their own shade is in the pictures of the model. */
export function hollow(w,l){const o=new THREE.Mesh(new THREE.BoxGeometry(w,.05,l),new THREE.MeshBasicMaterial);o.position.y=.22;o.visible=false;o.userData.onlyVis=true;return o}
/** Sheets of metal throw the light to each other: what looks down or sideways into a hollow of theirs is not black. */
/** a car has windows all round: what is inside gets light from every side */
export const CABIN='bounce+=vec3(.24,.25,.26)*V0.x;';
/** where somebody wet has sat: the middle of the passenger's seat, in the world */
const uSeat={value:new THREE.Vector3(0,-99,0)};
export const SHEET='bounce+=vec3(.19,.19,.175)*(V0.x*.8+.25*V1.x)*(.45+up);';

/** the materials of the two files the car comes in */
export function dress(m){
 const q=m.material;m.castShadow=m.receiveShadow=true;
 if(m.name=='dash'){const d=new Dash();d.draw({speed:0,revs:0,clock:192,light:.5,hazard:false,dead:true,fuel:.4,odo:84371});m.material=patch(new THREE.MeshStandardMaterial({color:0x0c0c0c,roughness:.16,emissive:0xffffff,emissiveMap:d.texture,emissiveIntensity:.10}),{porous:0});m.castShadow=false;m.userData.dash=d;return}
 if(/^mirror/.test(m.name)){m.material=patch(new THREE.MeshStandardMaterial({color:0x9aa1a4,roughness:.04,metalness:1}),{porous:0});return}
 if(/glass/.test(m.name)){m.castShadow=false;m.userData.noVis=true;m.renderOrder=3;if(!q.userData.p){q.userData.p=1;q.transparent=true;q.depthWrite=false;q.side=THREE.DoubleSide;q.metalness=0;q.roughness=.07;if(q.map)q.map.anisotropy=8;patch(q,{porous:0})}return}
 if(q.userData.p){if(m.name=='lamp_r')lampOf(m,q);return}q.userData.p=1;q.side=THREE.DoubleSide;for(const x of[q.map,q.normalMap,q.roughnessMap])if(x)x.anisotropy=8;
 /* black plastic is never as black as the model has it */
 const inside=/^(in|door_in|door_r|steer)$/.test(m.name);patch(q,{porous:.05,uniforms:{uSeat},head:'uniform vec3 uSeat;',color:(m.name==='in'?'{vec3 q=vWp-uSeat;vec4 b=texture(uNoise,vWp.xz*2.3+vWp.y);float w=smoothstep(.31,.24,length(q*vec3(1.,.3,1.))+(b.r-.5)*.16);diffuseColor.rgb*=mix(1.,.22,w);if(w>.02)gRough=mix(.85,.16,w);}':'')+'{float l=dot(diffuseColor.rgb,vec3(.333));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*pow(max(l,1e-4),-.34)*.62+vec3(.016),smoothstep(.40,.0,l));}',ao:inside?SHEET+CABIN:SHEET});if(q.aoMap)q.aoMapIntensity=.6;if(m.name=='lamp_r')lampOf(m,q);
}
/** the lamp that still burns when he wakes up: a light of its own on the same picture */
function lampOf(m,q){const e=q.clone();e.emissive=new THREE.Color(0xfff0d0);e.emissiveMap=q.map;e.emissiveIntensity=0;patch(e,{porous:.05,ao:SHEET});m.material=e}
const canvas=(w,h,d)=>canvasTex(w,h,d);
/** A strip that lies on the ground: `path(t)` the middle, `half` its half width, `lift(t,u)` how high over the ground. */
function strip(path,n,m,half,lift){
 const p=[],uv=[],ix=[],a=V(),b=V(),s=V();let run=0;const last=V();
 for(let i=0;i<=n;i++){const t=i/n;path(t,a);path(Math.min(1,t+.01),b);path(Math.max(0,t-.01),s);const d=b.sub(s).setY(0).normalize(),side=V(d.z,0,-d.x);if(i)run+=a.distanceTo(last);last.copy(a);
  for(let j=0;j<=m;j++){const u=j/m*2-1,x=a.x+side.x*u*half,z=a.z+side.z*u*half;p.push(x,height(x,z)+lift(t,u),z);uv.push(u*.5+.5,run);if(i<n&&j<m){const k=i*(m+1)+j;ix.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1)}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();if(g.attributes.normal.getY(4)<0){for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];g.setIndex(ix);g.computeVertexNormals()}return g;
}
/** The way the car came: out of the bend by the barrier, over the kerb and through the grass. */
const way=(s,out)=>out.copy(WRECK.at).addScaledVector(WRECK.f,-s).addScaledVector(WRECK.l,-.010*Math.max(0,s-1)**2);

export function buildWreck(scene,A,L){
 const root=new THREE.Group,W=L.hatchwreck,C=L.hatchin,all={},get=(k,n)=>all[n]??=k.getObjectByName(n)??null,part={},near=new THREE.Group,lod=new THREE.LOD,far=new THREE.Group;
 // --- the car: what does not move is one group, what the film moves hangs on its own hinge
 for(const n of['wreck','airbag','lamp_r','scar'])near.add(part[n]=get(W,n));
 const wheel=get(W,'wheel'),at={LF:[.7036,.3561,1.2413],RF:[-.7036,.3561,1.2413],LB:[.7036,.3561,-1.3499],RB:[-.7036,.3561,-1.3499]};
 for(const k in at){const w=wheel.clone(true);w.position.set(...at[k]);if(k[0]=='R')w.rotation.y=Math.PI;if(k=='LF'){w.position.add(V(.02,0,-.075));w.rotation.set(0,-.30,-.10,'YXZ')}near.add(w)}
 near.add(part.cabin=get(C,'in'));lod.addLevel(near,0);
 for(const n of['wreck_far','trunk_far','door_out_far']){const m=get(W,n);if(m)far.add(m)}
 {const f=get(W,'wheel_far');if(f)for(const k in at){const w=f.clone();w.position.set(...at[k]);if(k[0]=='R')w.rotation.y=Math.PI;far.add(w)}}
 lod.addLevel(far,24,.06);root.add(lod);
 const hang=(name,list)=>{const g=part[name]=new THREE.Group;let p;for(const m of list){if(!m)continue;p??=m.position.clone();m.position.sub(p);g.add(m)}if(p)g.position.copy(p);near.add(g);return g};
 hang('door',[get(W,'door_out'),get(C,'door_in'),get(W,'glass_door'),get(C,'mirror_l')]);hang('trunk',[get(W,'trunk'),get(W,'glass_trunk')]);hang('wiper',[get(W,'wiper')]);hang('steer',[get(C,'steer')]).scale.setScalar(1.22);
 {const d=get(C,'door_r'),m=get(C,'mirror_r');if(d){hang('doorr',[d,m]).rotation.y=OPEN}}
 for(const n of['glass','lampglass']){const m=get(W,n);if(m)near.add(part[n]=m)}
 for(const n of['mirror_mid','dash']){const m=get(C,n);if(m)near.add(part[n]=m)}
 // --- its place: on the ground, the nose a little up on the roots, sunk into the soft earth
 const o=WRECK.at,h=(z,x)=>{const p=o.clone().addScaledVector(WRECK.f,z).addScaledVector(WRECK.l,x);return height(p.x,p.z)},F=(h(1.24,.7)+h(1.24,-.7))/2,B=(h(-1.35,.7)+h(-1.35,-.7))/2,Lh=(h(1.24,.7)+h(-1.35,.7))/2,R=(h(1.24,-.7)+h(-1.35,-.7))/2;
 root.position.set(o.x,(F+B)/2-.035,o.z);root.rotation.set(-Math.atan2(F-B,2.59)-.012,WRECK.ry,Math.atan2(Lh-R,1.4)+.010,'YXZ');scene.add(root);root.updateMatrixWorld(true);uSeat.value.set(-.36,.62,.10).applyMatrix4(root.matrixWorld);
 // --- number plates: the back one in its place, the front one in the grass
 const pm=patch(new THREE.MeshStandardMaterial({map:plateTexture(),roughness:.45,side:THREE.DoubleSide}),{porous:.1}),pg=plateShape();
 {const z=plateAt(get(W,'wreck'),.62,-1);part.plate=new THREE.Mesh(pg,pm);part.plate.position.set(0,.62,z??-2.0);part.plate.rotation.y=Math.PI;near.add(part.plate)}{const q=pg.clone(),a=q.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,0);const m=new THREE.Mesh(q,pm),p=V();way(-.4,p).addScaledVector(WRECK.l,1.55);m.position.set(p.x,height(p.x,p.z)+.045,p.z);m.rotation.set(-1.35,WRECK.ry+.7,.12,'YXZ');m.castShadow=m.receiveShadow=true;scene.add(m)}
 // --- two ruts with raised edges, from the asphalt to the wheels
 const mud=patch(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.92,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),{porous:.05,vhead:'varying vec2 vR;',vert:'vR=uv;',head:'varying vec2 vR;',
  color:`{vec4 a=texture(uNoise,vR*vec2(.16,.31)),b=texture(uNoise,vWp.xz*.83),c=texture(uNoise,vWp.xz*2.9);float u=abs(vR.x*2.-1.);float tread=smoothstep(.35,.65,.5+.5*sin(vR.y*46.+sign(vR.x-.5)*2.4*(1.-u)*6.))*smoothstep(.55,.35,u);
   vec3 e=mix(vec3(.060,.045,.030),vec3(.125,.098,.066),b.r*.6+c.g*.4);e*=mix(1.,.62,smoothstep(.62,.30,u))*mix(1.,.72,tread*.8);diffuseColor.rgb=e;gRough=mix(.95,.30,smoothstep(.55,.15,u)*smoothstep(.40,.62,a.g));
   diffuseColor.a=smoothstep(1.,.62,u+(b.g-.5)*.55+(c.r-.5)*.25)*smoothstep(7.4,6.2,vR.y+b.r)*smoothstep(-.05,.2,vR.y);}`});
 for(const s of[1,-1])for(const [a,b] of[[-1.30,7.2]]){const p=V(),g=strip((t,q)=>{way(a+(b-a)*t,q).addScaledVector(WRECK.l,s*.70+.03*Math.sin(t*9+s))},56,10,.27,(t,u)=>{const e=Math.abs(u);return .012+.050*Math.exp(-(((e-.70)/.17)**2))*(.6+.4*Math.sin(t*61+u*5))*Math.min(1,(1-t)*5+.1)-.0*p.x});const m=new THREE.Mesh(g,mud);m.receiveShadow=true;m.renderOrder=1;scene.add(m)}
 // --- what ran out of the cooler
 {const p=way(-1.35,V()),g=strip((t,q)=>{q.copy(p).addScaledVector(WRECK.f,(t-.5)*1.25-.25).addScaledVector(WRECK.l,-.15)},14,14,.55,()=>.016);
  const m=new THREE.Mesh(g,patch(new THREE.MeshStandardMaterial({color:0x0b120c,roughness:.03,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),{porous:0,vhead:'varying vec2 vR;',vert:'vR=vec2(uv.x*2.-1.,uv.y/.625-1.);',head:'varying vec2 vR;',color:'{vec4 b=texture(uNoise,vWp.xz*.52+.3),c=texture(uNoise,vWp.xz*1.9);float d=length(vR)+(b.r-.5)*.9+(c.g-.5)*.22;diffuseColor.a=smoothstep(.80,.66,d)*.74;diffuseColor.rgb=mix(vec3(.010,.022,.012),vec3(.05,.045,.03),smoothstep(.55,.8,d));gRough=.03;}'}));m.receiveShadow=true;m.renderOrder=1;scene.add(m);part.puddle=m}
 // --- somebody has walked away from the passenger's door
 A.steps=footprints(scene);
 A.moving.push(root);for(const m of[get(W,'wreck_far'),get(W,'trunk_far'),get(W,'door_out_far')])if(m)A.colliders.push([m,'metal']);if(part.doorr)A.colliders.push([part.doorr.children[0],'metal']);
 root.traverse(o=>{if(o.isMesh)o.userData.noVis=true});root.add(hollow(1.45,3.5));
 // --- the cooler still steams for a few minutes after he wakes up
 const steam=new Steam(60,.55);steam.points.position.set(.05,.86,1.62);steam.points.userData.noVis=true;root.add(steam.points);
 A.wreck={root,part,lod,near,far,steam:0};A.anim.push((dt,t)=>{const w=A.wreck;w.steam=Math.max(0,w.steam-dt/170);const c=U.uFogC.value;steam.light(c.r,c.g,c.b);steam.update(t,Math.min(1,w.steam*1.6)*.55,900)});steam.update(0,0);return A.wreck;
}
/** where the passenger stood when he got out, in the world */
const beside=(x,z)=>WRECK.at.clone().addScaledVector(WRECK.l,x).addScaledVector(WRECK.f,z);
/** Wet prints of the hero's own size (27 cm) from the open door to the place where the player takes over, and on toward the square. */
export const TRACK=(()=>{const c=new THREE.CatmullRomCurve3([beside(-1.15,.15),beside(-1.75,-.55),V(3.8,0,58.7),V(5.4,0,57.9),V(6.1,0,56.2),V(6.5,0,52),V(5.6,0,47),V(2.5,0,42.5),V(-2,0,39.8),V(-4.6,0,38.4)]);return c})();
/** a wet sole: pressed and dark in the grass, clay on the asphalt; the geometry says how dry it is, 0..1 */
export const printMaterial=(fresh=false)=>{
 const sole=canvas(128,320,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#fff';const f=(x,y,a,b)=>{g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill()};f(62,96,46,84);f(58,176,30,60);f(62,256,36,50);
  g.globalCompositeOperation='destination-out';g.lineWidth=5;g.strokeStyle='#000';for(let y=22;y<176;y+=15){g.beginPath();g.moveTo(8,y+8);g.lineTo(64,y);g.lineTo(120,y+8);g.stroke()}for(let y=218;y<306;y+=14){g.beginPath();g.moveTo(16,y);g.lineTo(112,y);g.stroke()}g.fillRect(0,198,w,8)});
 return patch(new THREE.MeshStandardMaterial({alphaMap:null,color:0xffffff,roughness:.5,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),{porous:0,uniforms:{tSole:{value:sole}},vhead:'attribute float dry;varying vec3 vR;',vert:'vR=vec3(uv,dry);',head:'varying vec3 vR;uniform sampler2D tSole;',color:'{float a=texture(tSole,vR.xy).a;vec4 b=texture(uNoise,vWp.xz*3.1);float w=smoothstep(.35,.7,b.g),out_=smoothstep(.19,.25,vR.z);/* pressed and dark in the grass, clay on the asphalt */diffuseColor.rgb=mix(vec3(.006,.005,.004),mix(vec3(.21,.16,.105),vec3(.36,.29,.20),w),out_);diffuseColor.a=a*mix(.92,.42,vR.z)*smoothstep(vR.z*.45-.1,vR.z*.45+.22,b.r+.18);gRough=mix(.75,mix(.35,.8,w),out_);}'+(fresh?'{vec4 b=texture(uNoise,vWp.xz*3.1);/* just made: thick wet clay that shows from ten metres */diffuseColor.rgb=vec3(.36,.285,.19)*mix(.62,1.05,b.g);diffuseColor.a=texture(tSole,vR.xy).a*smoothstep(-.1,.16,b.r-.06);gRough=.42;}':'')});};
function footprints(scene){const m=printMaterial();
 const p=[],uv=[],dry=[],ix=[],n=Math.floor(TRACK.getLength()/.70),spots=[];
 for(let i=0;i<=n;i++){const t=i/n,c=TRACK.getPointAt(t),d=TRACK.getTangentAt(t).setY(0).normalize(),s=i%2?1:-1,side=V(d.z,0,-d.x),o=c.clone().addScaledVector(side,s*.095),fw=d.clone().applyAxisAngle(UP,s*.10),sd=V(fw.z,0,-fw.x),k=p.length/3;spots.push(o.clone());
  for(let a=0;a<=3;a++)for(let b=0;b<=1;b++){const q=o.clone().addScaledVector(fw,(a/3-.5)*.275).addScaledVector(sd,(b-.5)*.105);p.push(q.x,height(q.x,q.z)+.03,q.z);uv.push(s>0?b:1-b,a/3);dry.push(t);}
  for(let a=0;a<3;a++){const q=k+a*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('dry',new THREE.Float32BufferAttribute(dry,1));g.setIndex(ix);g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];g.setIndex(ix);g.computeVertexNormals()}
 const o=new THREE.Mesh(g,m);o.receiveShadow=true;o.renderOrder=2;scene.add(o);return{mesh:o,spots};
}
