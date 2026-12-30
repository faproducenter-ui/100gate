import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {canvasTex} from './engine/util.js';
import {patch} from './engine/mats.js';
import {dusty,DESK,FLOOR} from './console.js';
import {boxes,inHouse,FH,Y0,GATE,CZ0} from './build.js';
import {height} from './engine/terrain.js';

/** Things of the story that lie in the world, and the points the player can act on. */
export function buildItems(scene,M,w,kit){
 const V=(x,y,z)=>new THREE.Vector3(x,y,z),out={movable:[],take:{},spots:{}},{inn,con}=w;
 const std=(p,wet=0)=>patch(new THREE.MeshStandardMaterial(p),{wetK:wet});
 const put=(id,g,p,ry=0,rx=0,rz=0)=>{g.position.copy(p);g.rotation.set(rx,ry,rz,'YXZ');g.traverse(o=>{if(!/shadow/.test(o.name))o.castShadow=o.receiveShadow=true;o.userData.noVis=true});scene.add(g);out.movable.push(g);out.take[id]=g;out.spots[id]=p.clone();return g};
 // the autodrome's ticket booth: three walls, a counter, a roof; the wheel's control stand: a pillar with an inclined lid
 const solid=(p,h,ry,sf)=>boxes.push({p:[p.x,p.y,p.z],h,q:new THREE.Quaternion().setFromAxisAngle(V(0,1,0),ry),s:sf});
 const stand=(x,z,ry)=>{const g=new THREE.Group,y=height(x,z);g.position.set(x,y,z);g.rotation.y=ry;scene.add(g);
  const part=(w,h,d,px,py,pz,m,o={})=>{const b=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(.008,d/3,h/3,w/3)),m);b.position.set(px,py,pz);b.rotation.set(o.rx??0,0,0);b.castShadow=b.receiveShadow=true;g.add(b);if(o.solid!==false){const q=V(px,py,pz).applyAxisAngle(V(0,1,0),ry);solid(V(x+q.x,y+q.y,z+q.z),[w/2,h/2,d/2],ry,'metal')}return b};
  const label=(w,h,px,py,pz,text,bg,fg,rx=0)=>{const t=canvasTex(512,Math.round(512*h/w),(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=`700 ${H*.62|0}px "Arial Narrow",Arial`;c.fillText(text,W/2,H*.54,W*.92);for(let i=0;i<260;i++){c.fillStyle=`rgba(70,48,30,${Math.random()*.22})`;c.fillRect(Math.random()*W,Math.random()*H,Math.random()*26,1+Math.random()*4)}});const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),std({map:t,roughness:.7},.3));m.position.set(px,py,pz);m.rotation.x=rx;g.add(m)};
  const at=(px,py,pz)=>V(px,py,pz).applyAxisAngle(V(0,1,0),ry).add(V(x,y,z));return{g,part,label,at}};
 const blue=dusty(0x3f6470,.55,.35),cream=dusty(0x9c9478,.6,.35),dark=dusty(0x23261f,.5,.3);
 const booth=stand(19.4,-1.3,.25);
 {const {part,label}=booth;part(1.6,.06,1.3,0,.0,0,dark);part(1.6,2.1,.05,0,1.05,-.62,blue);for(const k of[-1,1])part(.05,2.1,1.28,k*.78,1.05,0,blue);part(1.52,.98,.05,0,.50,.60,cream);{const t=kit.loop.tops.getObjectByName('booth').clone(),q=booth.at(0,1.01,.52);t.position.set(0,1.01,.52);booth.g.add(t);solid(q,[.78,.0225,.21],.25,'wood')}part(1.8,.07,1.62,0,2.14,.06,dark);part(1.56,.36,.05,0,1.92,.62,blue);label(1.2,.26,0,1.92,.652,'КАССА','#c9c0a0','#6b2018')}
 const pult=stand(-3.9,-27.2,.12);
 {const {part,label}=pult;part(.62,.05,.46,0,.02,0,dark);part(.50,.92,.34,0,.48,0,cream);part(.60,.05,.46,0,.985,0,blue,{rx:.38});label(.34,.10,0,.74,.172,'ПУСК КОЛЕСА','#6b2018','#d8cfae');
  for(let i=0;i<6;i++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.018,.020,.024,14),dusty([0x7a1410,0x274a2c,0x1c1c1a][i%3],.4,.1,'plastic'));b.position.set(-.18+i%3*.18,1.03-(i/3|0)*.055,-.06+(i/3|0)*.14);b.rotation.x=.38;pult.g.add(b)}
  }
 // three line boxes on the square (linebox.glb): a steel cabinet on a stand, a handle that comes up, two signal lamps
 out.feeders=[];for(const [n,x,z,ry] of[[1,-1.4,-26.6,.12],[2,16.6,21.6,-1.4],[3,-39.2,-2.6,.3]]){
  const g=kit.loop.linebox.clone(),y=height(x,z),at=(px,py,pz)=>V(px,py,pz).applyAxisAngle(V(0,1,0),ry).add(V(x,y,z)),part=k=>g.getObjectByName(k);
  for(const k of[1,2,3])if(k!==n)part('plate'+k).removeFromParent();
  const arm=part('arm'),lamps=[part('lamp1'),part('lamp2')];for(const o of[arm,...lamps]){o.position.copy(at(o.position.x,o.position.y,o.position.z));o.rotation.set(0,ry,0,'YXZ');o.userData.noVis=true;scene.add(o);out.movable.push(o)}
  g.position.set(x,y-.012,z);g.rotation.y=ry;scene.add(g);
  const leds=lamps.map(o=>{const m=o.material=o.material.clone();patch(m,{wetK:0});m.emissive.set(0x000000);return{color:m.emissive}});
  for(const [w2,h,d,py] of[[.33,.029,.20,.029],[.255,.23,.12,.28],[.27,.38,.145,.89],[.31,.025,.175,1.29]])solid(at(0,py,0),[w2,h,d],ry,'metal');
  out.feeders.push({arm,leds,k:0});out.spots['feeder'+n]=at(0,.92,.18)}
 // small things (handheld.py): each comes with the soft shade it leaves on what it touches
 const L=kit.loop,node=(k,n)=>{const o=L[k].getObjectByName(n).clone();o.userData.noVis=true;return o};
 // a thing that lies: its lowest face is y = 0 of the model; rest() puts it on what is really drawn under it
 const lying=[],lay=(id,k,p,ry,parts=[k,'shadow'],s=1)=>{const g=new THREE.Group,q=new THREE.Group;q.scale.setScalar(s);for(const n of parts)q.add(node(k,n));g.add(q);put(id,g,p,ry);const b=new THREE.Box3().setFromObject(q.children[0].isMesh?new THREE.Mesh(q.children[0].geometry):q.children[0]);lying.push({id,g,ry,x:(b.max.x-b.min.x)*s/2,z:(b.max.z-b.min.z)*s/2,h:b.max.y*s})};
 out.lay=lay;lay('fuse','fuse',booth.at(.22,1.066,.50),.6);
 for(const [id,p,ry] of[['battery1',inHouse(-21.2,Y0+.775,1.25),.6],['battery2',inHouse(8.3,Y0+FH+.777,1.35),-.8],['battery3',inHouse(-9.9,Y0+.777,-8.1),2]])lay(id,'battery',p,ry);
 lay('battery4','battery',inHouse(22.9,Y0+1.6,3.75),1.1);
 // the block of sensors by the note of the guard, and the cross of the chief: made to stand, here they lie
 const flat=(k,n)=>{const o=L[k].getObjectByName(n).clone(),g=o.geometry=o.geometry.clone().rotateX(-Math.PI/2);g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);g.computeBoundingBox();const h=new THREE.Group;h.add(o);h.traverse(q=>{q.updateMatrix()});return h};
 L.sensorflat=flat('scanner','sensor');L.crossflat=flat('cross','cross');
 lay('sensor','sensorflat',inHouse(-7.22,Y0+.80,2.33),1.9,['sensor']);lay('cross','crossflat',inHouse(1.72,Y0+FH+.80,3.2),1.2,['cross']);
 // the cassettes of the one who filmed here before
 for(const [n,p,ry] of[[1,V(1.20,.9,18.0),1.57],[2,V(-19.2,1.4,12.6),-.7],[3,V(-1.75,.9,-21.43),.52],[4,inHouse(-15.0,Y0+1.2,3.85),.4],[5,inHouse(10.8,Y0+FH+1.2,4.7),-.3],[6,V(52.5,FLOOR+1.25,-6.8),.9]])lay('tape'+n,'tape',p,ry,['tape','n'+n,'shadow'],1.175);
 // the key of the switchroom: a hook that stays on the pillar, and the ring with the key and the tag that is taken from it
 {const at=pult.at(.17,.64,.17);for(const n of['hook','hookshadow']){const o=node('key',n);o.position.copy(at);o.rotation.y=.12;scene.add(o)}
  const g=new THREE.Group;for(const n of['key','shadow']){const o=node('key',n);o.position.set(0,.008,-.042);g.add(o)}put('switchKey',g,pult.at(.17,.632,.212),.12)}
 /** Lays every small thing on the drawn surface under it: flat where it is flat, leaning where it leans. Called while the furniture is still apart. */
 out.rest=()=>{scene.updateMatrixWorld(true);const all=[],own=new Set;for(const o of out.movable)o.traverse(q=>own.add(q));scene.traverse(o=>{if(o.isMesh&&!own.has(o)&&!o.material.transparent&&!o.isSkinnedMesh&&!o.geometry.isInstancedBufferGeometry)all.push(o)});
  const ray=new THREE.Raycaster,down=V(0,-1,0),bb=new THREE.Box3,ball=new THREE.Sphere,im=new THREE.Matrix4;ray.far=3;
  /** the few triangles under a thing, out of the whole scene: forty-nine rays through everything took six seconds */
  const under=(near,c,R)=>{const out=[],P=new Float64Array(9);
   for(const o of near){const G=o.geometry,a=G.attributes.position,ix=G.index,n=ix?ix.count:a.count,side=o.material.side??0;if(!G.boundingSphere)G.computeBoundingSphere();
    for(let k=0,m=o.isInstancedMesh?o.count:1;k<m;k++){let M=o.matrixWorld;if(o.isInstancedMesh){o.getMatrixAt(k,im);M=im.premultiply(o.matrixWorld)}
     ball.copy(G.boundingSphere).applyMatrix4(M);if(Math.hypot(ball.center.x-c.x,ball.center.z-c.z)>ball.radius+R||ball.center.y-ball.radius>c.y+.03)continue;
     const e=M.elements,flip=M.determinant()<0?-1:1;
     for(let i=0;i<n;i+=3){for(let j=0;j<3;j++){const v=ix?ix.getX(i+j):i+j,x=a.getX(v),y=a.getY(v),z=a.getZ(v);P[j*3]=e[0]*x+e[4]*y+e[8]*z+e[12];P[j*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];P[j*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
      if(Math.min(P[0],P[3],P[6])>c.x+R||Math.max(P[0],P[3],P[6])<c.x-R||Math.min(P[2],P[5],P[8])>c.z+R||Math.max(P[2],P[5],P[8])<c.z-R||Math.min(P[1],P[4],P[7])>c.y+.03||Math.max(P[1],P[4],P[7])<c.y-3)continue;
      const up=((P[5]-P[2])*(P[6]-P[0])-(P[3]-P[0])*(P[8]-P[2]))*flip;if(side===THREE.FrontSide&&up<=0||side===THREE.BackSide&&up>=0)continue;out.push(...P)}}}
   return new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(out,3)),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}))};
  for(const t of lying){const {g,ry}=t,c=g.position,near=all.filter(o=>{if(o.isInstancedMesh)return true;bb.copy(o.geometry.boundingBox??(o.geometry.computeBoundingBox(),o.geometry.boundingBox)).applyMatrix4(o.matrixWorld).expandByScalar(.02);return bb.min.x<c.x+.2&&bb.max.x>c.x-.2&&bb.min.z<c.z+.2&&bb.max.z>c.z-.2&&bb.min.y<c.y}),pts=[],few=under(near,c,Math.hypot(t.x,t.z)+.01);
   for(let i=-3;i<=3;i++)for(let k=-3;k<=3;k++){const p=V(t.x*i/3*.995,.03,t.z*k/3*.995).applyAxisAngle(V(0,1,0),ry).add(c);ray.set(p,down);const h=ray.intersectObject(few,false)[0];if(h)pts.push(h.point.clone().sub(c))}
   if(!pts.length)continue;const top=Math.max(...pts.map(p=>p.y)),l=pts.filter(p=>p.y>top-.02);
   // where it is uneven, a hard thing stands on three points: of all planes over the surface the one that is lowest under its middle
   let a=0,b=0,best=top;if(l.some(p=>p.y<top-.0004)){const n=l.length;for(let i=0;i<n;i++)for(let k=i+1;k<n;k++)for(let q=k+1;q<n;q++){const A=l[i],B=l[k],C=l[q],x1=B.x-A.x,z1=B.z-A.z,y1=B.y-A.y,x2=C.x-A.x,z2=C.z-A.z,y2=C.y-A.y,D=x1*z2-x2*z1;if(Math.abs(D)<1e-7)continue;const u=(y1*z2-y2*z1)/D,v=(x1*y2-x2*y1)/D,h=A.y-u*A.x-v*A.z;if(h>=best-1e-7||Math.hypot(u,v)>.4||l.some(p=>p.y>u*p.x+v*p.z+h+1e-5))continue;best=h;a=u;b=v}}
   const d=Math.max(...l.map(p=>p.y-a*p.x-b*p.z));c.y+=d+.0001;g.quaternion.setFromUnitVectors(V(0,1,0),V(-a,1,-b).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,1,0),ry));
   t.gap=Math.max(...l.map(p=>d-(p.y-a*p.x-b*p.z)))+.0001;t.lean=Math.hypot(a,b);out.spots[t.id].copy(c).y+=t.h/2}out.lying=lying};
 // what is already standing there
 const w3=o=>{o.updateWorldMatrix(true,true);return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)};
 out.spots.guardNote=w3(inn.guardNote);out.spots.chiefNote=w3(inn.chiefNote);out.spots.board=w3(inn.board);out.spots.socket=w3(inn.fuse);out.spots.lever=w3(inn.lever).add(V(0,.05,0));
 out.spots.pc=V(DESK.x,DESK.top+.26,DESK.z+.1);out.spots.gate=V(GATE.x,1.5,GATE.z);
 out.spots['door:switch']=inHouse(-19.35,Y0+1.05,CZ0);out.spots['door:control']=inHouse(-5,Y0+FH+1.05,-1.95);
 out.spots.phone=V(15.2,1.35,24.6);out.spots.orders=inHouse(3.1,Y0+1.6,5.2);
 inn.fuse.visible=false;return out}
