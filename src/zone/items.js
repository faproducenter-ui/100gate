import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {canvasTex} from './engine/util.js';
import {patch} from './engine/mats.js';
import {dusty,DESK,FLOOR} from './console.js';
import {boxes,inHouse,FH,Y0,GATE,CZ0} from './build.js';
import {height} from './engine/terrain.js';

/** Things of the story that lie in the world, and the points the player can act on. */
export function buildItems(scene,M,w){
 const V=(x,y,z)=>new THREE.Vector3(x,y,z),out={movable:[],take:{},spots:{}},{inn,con}=w;
 const std=(p,wet=0)=>patch(new THREE.MeshStandardMaterial(p),{wetK:wet});
 const put=(id,g,p,ry=0,rx=0,rz=0)=>{g.position.copy(p);g.rotation.set(rx,ry,rz,'YXZ');g.traverse(o=>{o.castShadow=o.receiveShadow=true;o.userData.noVis=true});scene.add(g);out.movable.push(g);out.take[id]=g;out.spots[id]=p.clone();return g};
 // the autodrome's ticket booth: three walls, a counter, a roof; the wheel's control stand: a pillar with an inclined lid
 const solid=(p,h,ry,sf)=>boxes.push({p:[p.x,p.y,p.z],h,q:new THREE.Quaternion().setFromAxisAngle(V(0,1,0),ry),s:sf});
 const stand=(x,z,ry)=>{const g=new THREE.Group,y=height(x,z);g.position.set(x,y,z);g.rotation.y=ry;scene.add(g);
  const part=(w,h,d,px,py,pz,m,o={})=>{const b=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(.008,d/3,h/3,w/3)),m);b.position.set(px,py,pz);b.rotation.set(o.rx??0,0,0);b.castShadow=b.receiveShadow=true;g.add(b);if(o.solid!==false){const q=V(px,py,pz).applyAxisAngle(V(0,1,0),ry);solid(V(x+q.x,y+q.y,z+q.z),[w/2,h/2,d/2],ry,'metal')}return b};
  const label=(w,h,px,py,pz,text,bg,fg,rx=0)=>{const t=canvasTex(512,Math.round(512*h/w),(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=`700 ${H*.62|0}px "Arial Narrow",Arial`;c.fillText(text,W/2,H*.54,W*.92);for(let i=0;i<260;i++){c.fillStyle=`rgba(70,48,30,${Math.random()*.22})`;c.fillRect(Math.random()*W,Math.random()*H,Math.random()*26,1+Math.random()*4)}});const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),std({map:t,roughness:.7},.3));m.position.set(px,py,pz);m.rotation.x=rx;g.add(m)};
  const at=(px,py,pz)=>V(px,py,pz).applyAxisAngle(V(0,1,0),ry).add(V(x,y,z));return{g,part,label,at}};
 const blue=dusty(0x3f6470,.55,.7,.35),cream=dusty(0x9c9478,.6,.8,.35),dark=dusty(0x23261f,.5,2,.3);
 const booth=stand(19.4,-1.3,.25);
 {const {part,label}=booth;part(1.6,.06,1.3,0,.0,0,dark);part(1.6,2.1,.05,0,1.05,-.62,blue);for(const k of[-1,1])part(.05,2.1,1.28,k*.78,1.05,0,blue);part(1.52,.98,.05,0,.50,.60,cream);part(1.56,.045,.42,0,1.01,.52,M.wood2);part(1.8,.07,1.62,0,2.14,.06,dark);part(1.56,.36,.05,0,1.92,.62,blue);label(1.2,.26,0,1.92,.652,'КАССА','#c9c0a0','#6b2018')}
 const pult=stand(-3.9,-27.2,.12);
 {const {part,label}=pult;part(.62,.05,.46,0,.02,0,dark);part(.50,.92,.34,0,.48,0,cream);part(.60,.05,.46,0,.985,0,blue,{rx:.38});label(.34,.10,0,.74,.172,'ПУСК КОЛЕСА','#6b2018','#d8cfae');
  for(let i=0;i<6;i++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.018,.020,.024,14),dusty([0x7a1410,0x274a2c,0x1c1c1a][i%3],.4,6,.1));b.position.set(-.18+i%3*.18,1.03-(i/3|0)*.055,-.06+(i/3|0)*.14);b.rotation.x=.38;pult.g.add(b)}
  part(.012,.012,.05,.17,.64,.195,M.copper,{solid:false})}
 // three line boxes on the square: a steel cabinet on legs, a door with a knife switch, two signal lamps
 out.feeders=[];for(const [n,x,z,ry,name] of[[1,-1.4,-26.6,.12,'КОЛЕСО'],[2,16.6,21.6,-1.4,'КИОСК'],[3,-39.2,-2.6,.3,'ТРАМВАЙ']]){const f=stand(x,z,ry),{part,label}=f;
  part(.60,.05,.34,0,.06,0,dark);for(const k of[-1,1])part(.04,.44,.04,k*.22,.29,0,dark,{solid:false});part(.54,.76,.26,0,.88,0,cream);part(.62,.03,.36,0,1.275,.01,dark);part(.47,.69,.012,0,.88,.136,blue,{solid:false});
  label(.36,.085,0,1.135,.1435,'ЛИНЕЙНЫЙ ЯЩИК '+n,'#c9c0a0','#2a2116');label(.30,.075,0,.60,.1435,name,'#6b2018','#e2d8b6');
  for(const [k,h] of[[-1,.88],[1,.88]])part(.014,.05,.03,k*.255,h+k*.16,.139,M.steel,{solid:false});
  part(.13,.20,.016,0,.86,.148,dark,{solid:false});
  const arm=new THREE.Group;arm.position.set(...f.at(0,.86,.158).toArray());arm.rotation.y=ry;const bar=new THREE.Mesh(new RoundedBoxGeometry(.020,.135,.014,2,.004),M.steel),knob=new THREE.Mesh(new THREE.CapsuleGeometry(.017,.045,4,12).rotateZ(Math.PI/2),dusty(0x7a1410,.45,4,.15));bar.position.y=.055;knob.position.y=.122;arm.add(bar,knob);arm.traverse(o=>{o.castShadow=true;o.userData.noVis=true});scene.add(arm);out.movable.push(arm);
  const leds=[-1,1].map(k=>{const m=new THREE.MeshBasicMaterial({color:0x000000}),b=new THREE.Mesh(new THREE.SphereGeometry(.013,12,8),m);b.position.copy(f.at(k*.055,1.035,.147));b.userData.noVis=true;scene.add(b);out.movable.push(b);return m});
  out.feeders.push({arm,leds,k:0});out.spots['feeder'+n]=f.at(0,.92,.18)}
 // the fuse on the counter of the autodrome's ticket desk
 {const g=new THREE.Group,b=new THREE.Mesh(new THREE.CylinderGeometry(.030,.030,.15,18).rotateZ(Math.PI/2),dusty(0xb9ad92,.4,4,.1));g.add(b);for(const s of[-1,1]){const c=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.03,18).rotateZ(Math.PI/2),M.copper);c.position.x=s*.075;const k=new THREE.Mesh(new THREE.BoxGeometry(.06,.02,.006),M.copper);k.position.x=s*.115;g.add(c,k)}put('fuse',g,booth.at(.22,1.066,.50),.6)}
 // the key of the switchroom with its tin tag
 {const g=new THREE.Group,m=std({color:0x8d8468,roughness:.35,metalness:.85}),a=(q,x,y,z)=>{const o=new THREE.Mesh(q,m);o.position.set(x,y,z);g.add(o);return o};a(new THREE.TorusGeometry(.016,.0035,8,20),0,-.026,0);a(new THREE.CylinderGeometry(.0034,.0034,.055,10),0,-.068,0);a(new THREE.BoxGeometry(.017,.012,.003),.009,-.088,0);a(new THREE.TorusGeometry(.013,.0013,6,18),0,-.004,0).rotation.y=1.2;
  const t=canvasTex(256,160,(c,W,H)=>{c.fillStyle='#8f8a74';c.fillRect(0,0,W,H);c.fillStyle='#2a2116';c.font='700 58px "Arial Narrow",Arial';c.textAlign='center';c.fillText('ЩИТ.',W/2,100)});const tag=new THREE.Mesh(new THREE.BoxGeometry(.050,.031,.0016),std({map:t,roughness:.4,metalness:.4}));tag.position.set(-.026,-.040,.008);tag.rotation.z=.5;g.add(tag);g.scale.setScalar(1.35);put('switchKey',g,pult.at(.17,.632,.212),.12)}
 // batteries for the camcorder and its light
 const bat=(id,p,ry)=>{const g=new THREE.Group,t=canvasTex(256,256,(c,W,H)=>{c.fillStyle='#20282c';c.fillRect(0,0,W,H);c.fillStyle='#a8431f';c.fillRect(0,0,W,84);c.fillStyle='#d8d0b8';c.font='700 60px "Arial Narrow",Arial';c.textAlign='center';c.fillText('КРОНА',W/2,60);c.font='700 74px "Arial Narrow",Arial';c.fillText('9 В',W/2,186)});const b=new THREE.Mesh(new RoundedBoxGeometry(.026,.048,.017,2,.002),std({map:t,roughness:.45}));g.add(b);for(const s of[-1,1]){const c=new THREE.Mesh(new THREE.CylinderGeometry(.0035,.0035,.004,10),M.copper);c.position.set(s*.006,.026,0);g.add(c)}g.scale.setScalar(1.25);put(id,g,p,ry,-Math.PI/2+.02)};
 bat('battery1',inHouse(-21.2,Y0+.775,1.25),.6);bat('battery2',inHouse(8.3,Y0+FH+.777,1.35),-.8);bat('battery3',inHouse(-9.9,Y0+.777,-8.1),2);
 // the cassettes of the one who filmed here before; each lies on what is under it (settle)
 const cassette=(n,p,ry)=>{const g=new THREE.Group,t=canvasTex(512,320,(c,W,H)=>{c.fillStyle='#16181a';c.fillRect(0,0,W,H);c.fillStyle='#cfc7ad';c.fillRect(34,30,W-68,118);c.fillStyle='#8c2f1f';c.fillRect(34,30,W-68,20);c.fillStyle='#24303a';c.font='600 62px "Gate Mono",monospace';c.textAlign='left';c.fillText('ЗАПИСЬ '+n,58,122);c.fillStyle='#0a0b0c';c.fillRect(120,176,W-240,84);c.fillStyle='#d8d4c6';for(const x of[176,336]){c.beginPath();c.arc(x,218,30,0,7);c.fill();c.fillStyle='#0a0b0c';c.beginPath();c.arc(x,218,13,0,7);c.fill();c.fillStyle='#d8d4c6'}});
  const side=std({color:0x17191b,roughness:.55}),top=std({map:t,roughness:.5});g.add(new THREE.Mesh(new THREE.BoxGeometry(.112,.017,.070),[side,side,top,side,side,side]));put('tape'+n,g,p,ry);out.settle.push(['tape'+n,g])};out.settle=[];
 cassette(1,V(1.15,.9,17.98),.5);cassette(2,V(-19.2,1.4,12.6),-.7);cassette(3,V(-1.75,.9,-21.4),1.1);cassette(4,inHouse(-15.0,Y0+1.2,3.85),.4);cassette(5,inHouse(10.8,Y0+FH+1.2,4.7),-.3);cassette(6,V(52.5,FLOOR+1.25,-6.8),.9);
 // what is already standing there
 const w3=o=>{o.updateWorldMatrix(true,true);return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)};
 out.spots.guardNote=w3(inn.guardNote);out.spots.chiefNote=w3(inn.chiefNote);out.spots.board=w3(inn.board);out.spots.socket=w3(inn.fuse);out.spots.lever=w3(inn.lever).add(V(0,.05,0));
 out.spots.pc=V(DESK.x,DESK.top+.26,DESK.z+.1);out.spots.gate=V(GATE.x,1.5,GATE.z);
 out.spots['door:switch']=inHouse(-19.35,Y0+1.05,CZ0);out.spots['door:control']=inHouse(-5,Y0+FH+1.05,-1.95);
 out.spots.phone=V(15.2,1.35,24.6);out.spots.orders=inHouse(3.1,Y0+1.6,5.2);
 inn.fuse.visible=false;return out}
