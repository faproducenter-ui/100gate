// Runs inside the game's page (dev server): the six slides of the story, each twice, without and with the thing that hides in its dark.
import * as THREE from 'three';
import {inHouse,HOUSE,GATE} from '/src/zone/build.js';
import {DESK} from '/src/zone/console.js';
import {U} from '/src/zone/engine/mats.js';
import {dress} from './man.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const V=(x,y,z)=>new THREE.Vector3(x,y,z),YH=Math.PI/2;
let w;const lit=[];
export function stage(){w=window.zone.w;window.requestAnimationFrame=()=>0;w.auto=1e9;w.setPower(false,true);w.menu?.root?.removeFromParent();}
const lamp=(c,i,p,d=12,k=1.6)=>{const l=new THREE.PointLight(c,i,d,k);l.position.copy(p);w.scene.add(l);lit.push(l);return l;};
const put=(o,p,ry=0)=>{o.position.copy(p);o.rotation.y=ry;w.scene.add(o);o.updateMatrixWorld(true);o.traverse(m=>{m.frustumCulled=false;});return o;};
/** sky: how much of the daylight is left; wi: the weather */
function shoot({eye,at,fov,sky=1,wi=0,frames=30,dusk=0}){
  w.dusk=dusk;   // the slides are lit by the lamp of the projector: the place itself stands in the last daylight, not in the night of the shift
  w.wi=wi;w.scene.traverse(o=>{if(o.isMesh&&o.material&&!o.userData.seen){o.userData.seen=1;for(const m of[o.material].flat())m.needsUpdate=true;}});
  for(let i=0;i<frames;i++){for(let k=0;k<(i?1:60);k++)w.weather(5);U.uSky.value.multiplyScalar(sky);const W=w.weather,sun=w.sun.intensity;w.sun.intensity*=sky;w.weather=()=>{};
    w.render(1/60,{shot:c=>{c.position.copy(eye);c.lookAt(at);},fov,cut:i===0});w.weather=W;w.sun.intensity=sun;}
  return w.canvas.toDataURL('image/png');
}
const S={
  // the wheel in the fog; at its foot stands a man
  async 1(){const he=(await dress({color:0x0c0f0e})).group;put(he,V(-3.1,.03,-24.6),.35);return{v:{eye:V(5.5,1.45,-9.5),at:V(-6.6,8.0,-33),fov:58,wi:0,sky:.55},hide:[he]};},
  // Gate 100, shut; there is a gap under the leaf, and somebody's boots in it
  async 2(){w.setGate(false,true);for(const g of w.gateParts.leaves){g.position.y+=.17;g.updateMatrixWorld(true);}const he=(await dress({bag:false,color:0x1c1a17})).group;put(he,V(GATE.x+1.25,.03,GATE.z-.42),.1);const L=lamp(0xa8c8c0,2.2,V(GATE.x+2.6,1.5,GATE.z-4.5),10);
    return{v:{eye:V(GATE.x-.6,.72,GATE.z+6.4),at:V(GATE.x+.35,1.65,GATE.z),fov:62,wi:0,sky:.5},hide:[he]};},
  // the lecture hall; somebody sits at the far desk
  async 3(){const he=(await dress({bag:false,sit:true,color:0x0d100f})).group;const p=(window.SEAT??[8.55,3.8]);put(he,inHouse(p[0],.12,p[1]),window.SEATRY??Math.PI+.12);lamp(0xa9c6bd,1.1,inHouse(5.6,2.6,4.6),9);lamp(0xa9c6bd,.7,inHouse(9.6,2.6,3.4),8);
    return{v:{eye:inHouse(13.8,1.5,4.6),at:inHouse(5.5,1.35,1.2),fov:60,wi:1,sky:1},hide:[he]};},
  // the operator's desk: tapes, a dead monitor; two stand in its glass
  async 4(){
    const m=w.con.screens[0].root.getWorldPosition(V(0,0,0)),T=DESK.top,src=w.items.take.tape1;
    // the tapes that came in the parcel: a pile, one leaning on it, one by itself
    const own=[];for(const[x,y,z,ry,rz]of[[-.30,.013,.34,.12,0],[-.31,.039,.335,-.16,0],[-.295,.065,.345,.32,0],[.20,.013,.15,-.52,0],[-.47,.013,.27,.9,0]]){const t=src.clone();t.visible=true;t.rotation.set(0,ry,rz);t.position.set(m.x+x,T+y,m.z+z);w.scene.add(t);t.updateMatrixWorld(true);own.push(t);}
    // what the dead glass gives back: a lit doorway behind, and two who stand in it
    const c=document.createElement('canvas');c.width=1024;c.height=640;const g=c.getContext('2d'),he=await new Promise(ok=>{const i=new Image;i.onload=()=>ok(i);i.src='/assets/loop/start/he.webp';});
    const L=g.createLinearGradient(0,60,0,640);L.addColorStop(0,'rgba(150,164,156,.20)');L.addColorStop(.7,'rgba(120,132,126,.13)');L.addColorStop(1,'rgba(90,100,96,0)');g.filter='blur(34px)';g.fillStyle=L;g.fillRect(190,40,640,560);g.filter='blur(3px)';
    g.save();g.translate(1010,0);g.scale(-1,1);g.drawImage(he,470,70,450,750);g.restore();g.drawImage(he,500,190,360,600);
    g.globalCompositeOperation='destination-in';g.filter='none';const F=g.createLinearGradient(0,330,0,630);F.addColorStop(0,'#000');F.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=F;g.fillRect(0,0,1024,640);
    const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;const pl=new THREE.Mesh(new THREE.PlaneGeometry(...(window.GLASS??[.52,.325])),new THREE.MeshBasicMaterial({map:tx,transparent:true,opacity:.72,depthWrite:false,fog:false}));pl.position.set(m.x,m.y+(window.GY??0),m.z+(window.GZ??.03));w.scene.add(pl);pl.updateMatrixWorld(true);
    lamp(0xb4cfc4,1.0,V(m.x-1.3,m.y+.9,m.z+1.5),6);lamp(0xffd9a8,.22,V(m.x+.9,m.y+.4,m.z+.9),3);
    return{v:{eye:V(m.x+.16,m.y+.13,m.z+1.05),at:V(m.x-.03,m.y-.13,m.z+.05),fov:50,wi:1,sky:.6,frames:120},hide:[pl],drop:own,info:src.position.toArray()};},
  // the corridor; one door is ajar and somebody looks out
  async 5(){const d=w.inn.leaves.find(d=>d.id==='0:6.1');d.set(.95);const he=(await dress({bag:false,color:0x0f1312})).group;const p=window.PEEK??[5.42,-.76];put(he,inHouse(p[0],.12,p[1]),window.PEEKRY??-.25);lamp(0xa8c8c0,1.2,inHouse(-20,1.8,-1.8),24,1.1);lamp(0x9fbab2,.9,inHouse(9.0,2.7,-1.9),9);
    return{v:{eye:inHouse(11.6,1.55,-2.05),at:inHouse(-4,1.3,-1.45),fov:58,wi:1,sky:.8},hide:[he]};},
  // what to remember: the camera, the telephone and the cross on the tarpaulin; on the cassette next to them there is a name
  async 6(){
    await document.fonts.load('60px "Gate Hand"','Илья');const o=inHouse(...(window.TARP??[9.4,1.02,2.2])),own=[],lay=async(n,x,y,z,rx,ry,rz=0)=>{const g=(await loader.loadAsync('/assets/loop/props/'+n+'.glb')).scene;g.rotation.order='YXZ';g.rotation.set(rx,ry,rz);put(g,V(o.x+x,o.y+y,o.z+z));g.rotation.set(rx,ry,rz);g.updateMatrixWorld(true);g.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;}});own.push(g);return g;};
    const top=.009;await lay('tarp',0,0,0,0,0);await lay('cam',-.29,top,-.05,0,.72);const ph=await lay('scanner',.0,top+.006,-.03,-YH,.10);await lay('cross',.25,top+.009,-.05,-YH,-.22);
    // the telephone is on: always the same time, and a line that trembles
    const c=document.createElement('canvas');c.width=330;c.height=685;const g=c.getContext('2d');g.fillStyle='#06100e';g.fillRect(0,0,330,685);g.fillStyle='#a9c9bc';g.textAlign='center';g.font='82px "Gate Mono"';g.fillText('03:12',165,170);g.strokeStyle='#7fb09c';g.lineWidth=3;g.beginPath();for(let x=24;x<306;x+=3){const k=Math.exp(-(((x-190)/46)**2));g.lineTo(x,400+Math.sin(x*.55)*k*74+Math.sin(x*1.7)*5);}g.stroke();g.font='25px "Gate Mono"';g.fillStyle='#6d9385';g.fillText('поле 0,12',165,560);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const sc=new THREE.Mesh(new THREE.PlaneGeometry(.0645,.1345),new THREE.MeshBasicMaterial({map:t,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,fog:false,color:0x9a9a9a}));sc.position.set(0,-.001,.0053);ph.add(sc);
    const he=new THREE.Group(),tp=w.items.take.tape1.clone();tp.visible=true;tp.position.set(0,0,0);tp.rotation.set(0,0,0);he.add(tp);const bx=new THREE.Box3().setFromObject(tp),sz=bx.getSize(V(0,0,0)),k=1.24/(sz.x/.16);tp.scale.multiplyScalar(k);he.position.set(o.x+.36,o.y+top,o.z+.12);he.rotation.y=-.34;w.scene.add(he);
    const n=document.createElement('canvas');n.width=840;n.height=235;const q=n.getContext('2d');q.fillStyle='#a79d82';q.fillRect(0,0,840,235);for(let i=0;i<1500;i++){q.fillStyle=`rgba(${Math.random()<.5?'60,50,32':'196,186,158'},${Math.random()*.16})`;q.fillRect(Math.random()*840,Math.random()*235,1+Math.random()*26,1+Math.random()*2);}q.fillStyle='#7c3022';q.fillRect(0,0,840,24);q.fillStyle='#1d2433';q.font='190px "Gate Hand"';q.textAlign='center';q.textBaseline='middle';q.fillText('Илья',420,134);
    const nt=new THREE.CanvasTexture(n);nt.colorSpace=THREE.SRGBColorSpace;nt.anisotropy=8;const lb=new THREE.Mesh(new THREE.PlaneGeometry(.0838*1.24,.0234*1.24),new THREE.MeshStandardMaterial({map:nt,roughness:.8}));lb.rotation.x=-YH;lb.position.set(0,bx.max.y*k+.0004,-.0172*1.24);he.add(lb);he.updateMatrixWorld(true);
    const L=new THREE.SpotLight(0xd6e4dc,window.KEY??1.5,4,.62,.8,1.6);L.position.set(o.x-.75,o.y+1.35,o.z-.75);L.target.position.set(o.x+.05,o.y,o.z);L.castShadow=true;L.shadow.mapSize.set(2048,2048);L.shadow.bias=-.0004;L.shadow.radius=5;w.scene.add(L,L.target);lit.push(L,L.target);lamp(0xffd9a8,.10,V(o.x+.8,o.y+.5,o.z+.5),3);
    return{v:{eye:V(o.x+.05,o.y+.86,o.z+.52),at:V(o.x+.05,o.y,o.z+.07),fov:33,wi:1,sky:.12,frames:60},hide:[he],drop:own,note:[sz.x,sz.y,sz.z,k]};},
};
export async function slide(n,over={}){const s=await S[n]();if(!s.v)return s;const v={...s.v,...over},out=[];for(const o of s.hide)o.visible=false;out.push(shoot(v));for(const o of s.hide)o.visible=true;out.push(shoot(v));for(const o of[...s.hide,...s.drop??[]])o.removeFromParent();for(const l of lit.splice(0))l.removeFromParent();return{a:out[0],b:out[1],info:s.note};}
