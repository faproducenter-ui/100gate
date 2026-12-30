import * as THREE from 'three';
import {canvasTex,rng} from '../zone/engine/util.js';
import {patch} from '../zone/engine/mats.js';
import {HOUSE,inHouse,Y0,CZ0,CZ1} from '../zone/build.js';
import {printMaterial} from '../zone/wreck.js';

/** What can be proved in the first ten gates (evidence.ts). Three things are seen by the eyes, and stand here; where the two that only the camera sees belong is told as well. */
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),PI=Math.PI,Y=Y0;
const m4=(x,y,z,ry=0,rx=0,rz=0)=>HOUSE.clone().multiply(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),V(1,1,1)));
export const MARK_AT={
 /** wet soles on the tiles before the door he has just come in by */soles:[-1.42,Y+.0062,1.62],
 /** the timesheet, on the wall of the duty room to the left of the keys */roll:[-10.15,Y+1.52,CZ1+.090],
 /** a palm on the window of the canteen, on the side where nobody can stand */glass:[-16.02,Y+1.52,5.40],
 /** a man has leaned here */shape:[12.6,Y+.92,CZ0+.094],
 /** the gate: along the leaf, up, from its face */palm:[.62,1.32,.012]};
export function buildMarks(scene){
 const out={first:[],at:{},shape:null},add=o=>{o.castShadow=false;o.userData.noVis=true;scene.add(o);out.first.push(o);return o};
 const put=(o,p,ry=0,rx=0,rz=0)=>{m4(...p,ry,rx,rz).decompose(o.position,o.quaternion,o.scale);return o};
 // ---- two wet soles, the toes to the door
 {const g=new THREE.PlaneGeometry(.108,.28).rotateX(-PI/2);g.setAttribute('dry',new THREE.Float32BufferAttribute([.12,.12,.12,.12],1));
  const I=new THREE.InstancedMesh(g,printMaterial(),2);for(const i of[0,1]){const s=i?1:-1;I.setMatrixAt(i,m4(MARK_AT.soles[0]+s*.105,MARK_AT.soles[1],MARK_AT.soles[2]+(i?.05:-.02),PI-s*.12).multiply(new THREE.Matrix4().makeScale(s,1,1)))}
  I.material.side=2;I.renderOrder=2;I.receiveShadow=true;I.computeBoundingSphere();add(I);out.at.soles=inHouse(...MARK_AT.soles)}
 // ---- the timesheet: ten days, ten men, one hand
 {const names=['Ковальчук','Ткач','Семёнов','Ковальчук','Ткач','Семёнов','Ковальчук','Ткач','Семёнов','Семёнов'];
  const sign=(g,x,y,k)=>{const r=rng(77),q=rng(k*13+5);g.save();g.translate(x+(q()-.5)*7,y+(q()-.5)*4);g.scale(1+(q()-.5)*.05,1);g.lineWidth=2.5;g.lineCap=g.lineJoin='round';g.strokeStyle='#27306a';g.beginPath();g.moveTo(0,4);let px=0;g.bezierCurveTo(6,-26,20,-24,14,-2);g.bezierCurveTo(10,12,2,8,16,-4);for(let i=0;i<6;i++){const nx=px+16+r()*7,h=5+r()*9;g.quadraticCurveTo(px+19,-h,nx+2,2+r()*3);px=nx-4}g.bezierCurveTo(px+30,-20,px+16,16,px-34,12);g.stroke();g.restore()};
  const t=canvasTex(700,980,(g,W,H)=>{const r=rng(31);g.fillStyle='#c3b998';g.fillRect(0,0,W,H);for(let i=0;i<26;i++){g.fillStyle=`rgba(98,70,34,${r()*.11})`;g.beginPath();g.ellipse(r()*W,r()*H,r()*170,r()*140,0,0,7);g.fill()}
   g.fillStyle=g.strokeStyle='#26241f';g.textAlign='center';g.textBaseline='alphabetic';g.font='700 46px "Arial Narrow",Arial';g.fillText('ТАБЕЛЬ ДЕЖУРСТВ',W/2,86);g.font='24px "Courier New"';g.fillText('Ворота 100. Осень 1987',W/2,122);
   const x0=44,x1=W-44,y0=156,h=70,cols=[x0,x0+118,x0+336,x1];g.lineWidth=2;for(let i=0;i<=11;i++){g.beginPath();g.moveTo(x0,y0+i*h);g.lineTo(x1,y0+i*h);g.stroke()}for(const x of cols){g.beginPath();g.moveTo(x,y0);g.lineTo(x,y0+11*h);g.stroke()}
   g.font='700 25px "Arial Narrow",Arial';['Число','Дежурный','Сдал. Подпись'].forEach((s,i)=>g.fillText(s,(cols[i]+cols[i+1])/2,y0+44));
   names.forEach((n,i)=>{const y=y0+(i+1)*h+46,d=24+i;g.fillStyle='#26241f';g.font='25px "Courier New"';g.textAlign='center';g.fillText(d<=30?`${d}.11`:`${String(d-30).padStart(2,'0')}.12`,(cols[0]+cols[1])/2,y);g.textAlign='left';g.font='27px "Courier New"';g.fillText(n,cols[1]+16,y);sign(g,cols[2]+34,y-8,i)})});
  const g=new THREE.PlaneGeometry(.30,.42,5,7),a=g.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,.0035*Math.sin(a.getX(i)*26+1)*Math.cos(a.getY(i)*19)+.004*Math.max(0,-a.getY(i)/.21)**3);g.computeVertexNormals();
  const o=put(new THREE.Mesh(g,patch(new THREE.MeshStandardMaterial({map:t,side:2,roughness:.92}),{wetK:0,color:'vec4 nA=texture(uNoise,vMapUv*.7); diffuseColor.rgb*=mix(.72,1.02,nA.r);'})),MARK_AT.roll,0,0,.014);o.receiveShadow=true;add(o);out.at.roll=inHouse(MARK_AT.roll[0],MARK_AT.roll[1],MARK_AT.roll[2]+.03);
  const pin=add(new THREE.Mesh(new THREE.SphereGeometry(.0055,10,8),new THREE.MeshStandardMaterial({color:0x5d5a50,roughness:.35,metalness:.7})));put(pin,[MARK_AT.roll[0],MARK_AT.roll[1]+.197,MARK_AT.roll[2]+.006])}
 // ---- the palm on the glass: grease and breath, pale against the night, with a thumb on the side that says it was pressed from outside
 {const t=canvasTex(256,320,(g,W,H)=>{g.clearRect(0,0,W,H);const r=rng(5);g.fillStyle=g.strokeStyle='#fff';g.lineCap='round';g.filter='blur(2.2px)';const pad=(x,y,a,b,k,o)=>{g.globalAlpha=o;g.beginPath();g.ellipse(x,y,a,b,k,0,7);g.fill()};
   pad(132,226,50,40,.2,.62);pad(100,206,26,44,.35,.66);pad(150,188,44,22,-.1,.70);for(const [x,y,k,l] of[[92,110,-.16,1],[126,84,-.04,1.12],[160,92,.09,1.05],[194,124,.24,.86]]){for(const [d,a,b] of[[0,13,20],[37*l,12,17],[70*l,13,17]]){pad(x-Math.sin(-k)*d*-1,y+Math.cos(k)*d,a,b,k,.72)}}pad(48,196,14,24,-.75,.68);pad(70,226,16,22,-.8,.5);
   g.filter='none';g.globalAlpha=1;g.globalCompositeOperation='destination-out';for(let i=0;i<900;i++){g.fillStyle=`rgba(0,0,0,${r()*.55})`;g.fillRect(r()*W,r()*H,1+r()*2,1+r()*5)}g.lineWidth=1.4;for(let y=4;y<H;y+=5){g.strokeStyle='rgba(0,0,0,.26)';g.beginPath();g.moveTo(0,y);g.bezierCurveTo(80,y-14,170,y+16,W,y-4);g.stroke()}
   // the fingers slid down a little before they let go
   g.globalCompositeOperation='destination-over';g.filter='blur(3px)';for(const [x,y] of[[92,150],[126,130],[160,136],[194,160]]){const q=g.createLinearGradient(0,y,0,y+120);q.addColorStop(0,'rgba(255,255,255,.22)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(x-9,y,18,120)}});
  const m=new THREE.MeshStandardMaterial({map:t,color:0xaeb4ae,roughness:.55,transparent:true,opacity:.62,depthWrite:false,side:2});patch(m,{wetK:0});const o=put(new THREE.Mesh(new THREE.PlaneGeometry(.185,.231),m),MARK_AT.glass,PI,0,-.10);o.renderOrder=3;add(o);out.at.glass=inHouse(MARK_AT.glass[0],MARK_AT.glass[1],MARK_AT.glass[2]-.04)}
 out.shapeAt={p:inHouse(...MARK_AT.shape),yaw:-PI/2};out.at.shape=inHouse(MARK_AT.shape[0],MARK_AT.shape[1]+.25,MARK_AT.shape[2]+.05);
 return out}
