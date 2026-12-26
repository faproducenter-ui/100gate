// Runs inside the game's page (dev server): the corridor of the institute with ten lamps, for the loading picture.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {inHouse,HOUSE} from '/src/zone/build.js';
import {U} from '/src/zone/engine/mats.js';
export const EYE=[21.6,1.62,-1.52],AT=[-23,1.36,-1.86],FOV=58,Y=.12,CE=3.42;
/** from the nearest to the farthest; the first is right above the eyes */
export const LAMPS=[20.6,17.4,13.6,9.4,5.2,1,-3.4,-8,-13,-18.5];
let w,ten=[],far,q;
export function stage(){
  w=window.zone.w;window.requestAnimationFrame=()=>0;w.auto=1e9;w.wi=1;w.setPower(false,true);
  // its own seven lamps go, ten of ours hang in their place
  w.scene.traverse(o=>{if(o.isInstancedMesh&&o.count<=26&&(o.material===w.inn.tubeMat||o.material===w.inn.deadMat))o.visible=false;});
  const tin=new THREE.MeshStandardMaterial({color:0x34372f,roughness:.9,metalness:0,envMapIntensity:0});
  const put=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.applyMatrix4(HOUSE.clone().multiply(new THREE.Matrix4().makeTranslation(x,y,z)));o.frustumCulled=false;w.scene.add(o);o.updateMatrixWorld(true);return o;};
  const box=new THREE.BoxGeometry(1.24,.07,.15),tube=new THREE.CylinderGeometry(.017,.017,1.16,10).rotateZ(Math.PI/2);
  LAMPS.forEach((x,i)=>{const mat=new THREE.MeshBasicMaterial({color:0x101111});put(box,tin,x,CE-.035,-1.8);for(const s of[-.035,.035])put(tube,mat,x,CE-.12,-1.8+s);
    const l=new THREE.PointLight(0xd2ecd8,0,13,1.6),b=new THREE.PointLight(0xb9d0bf,0,9,1.2);l.position.copy(inHouse(x,CE-.26,-1.8));b.position.copy(inHouse(x,.7,-1.8));w.scene.add(l,b);ten.push({mat,l,b});});
  // a faint cold light from the far end: against it he is seen when the lamps are out
  far=new THREE.PointLight(0xa8c8c0,0,26,1.1);far.position.copy(inHouse(-22,1.7,-1.8));w.scene.add(far);
  w.lamps.forEach(l=>l.visible=false);
  w.scene.traverse(o=>{if(o.material){for(const m of [o.material].flat())m.needsUpdate=true;}});
}
export const doors=()=>w.inn.leaves.map(d=>({id:d.id,a:d.m.a,p:d.o.position.clone().applyMatrix4(HOUSE.clone().invert()).toArray().map(v=>+v.toFixed(2))}));
export function door(id,a){const d=w.inn.leaves.find(d=>d.id===id);d.set(Math.max(0,a));if(a<0)d.o.rotation.y-=a;d.o.updateMatrixWorld(true);}
/** the picture with the nearest n lamps burning */
export function shoot(n,{sky=.10,k=2.1,bounce=.34,back=.55,frames=36}={}){
  ten.forEach((t,i)=>{const on=i<n;t.l.intensity=on?k:0;t.b.intensity=on?bounce:0;t.mat.color.setRGB(...(on?[2.0,2.35,2.1]:[.03,.034,.034]));});far.intensity=back;
  for(let i=0;i<frames;i++){w.weather(5);U.uSky.value.multiplyScalar(sky);const W=w.weather;w.weather=()=>{};
    w.render(1/60,{shot:c=>{c.position.copy(inHouse(...EYE));c.lookAt(inHouse(...AT));},fov:FOV,cut:i===0});w.weather=W;}
  return w.canvas.toDataURL('image/png');
}

/** The one who stands in the dark: our own man with his backpack, black, a thin cold edge on the shoulders. Transparent picture; the eyes' height is the point he grows from. */
export async function figure(hero,H=1500,D=2.1,side=0){
  const load=u=>{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);return l.loadAsync(u);},[g,bag]=await Promise.all([load(hero),load('/assets/iso/trailer/backpack-lite.glb')]);
  const r=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(H*.6,H);r.setClearColor(0,0);r.toneMapping=THREE.ACESFilmicToneMapping;
  const sc=new THREE.Scene,man=g.scene;sc.add(man);const mix=new THREE.AnimationMixer(man);mix.clipAction(g.animations.find(a=>a.name==='Idle')).play();mix.update(.4);man.updateMatrixWorld(true);
  const bone=n=>man.getObjectByName(n),wq=new THREE.Quaternion,turn=(n,x,y,z)=>{const b=bone(n);b.parent.getWorldQuaternion(wq);const e=new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));b.quaternion.premultiply(wq.clone().invert().multiply(e).multiply(wq));man.updateMatrixWorld(true);};
  // the weight on one leg, a shoulder lower, the head a little down and aside
  turn('spine_01',.05,0,.035);turn('spine_03',.10,.06,.03);turn('neck_01',.16,0,.05);turn('head',.10,-.10,.10);turn('upperarm_l',0,0,-.10);turn('upperarm_r',.04,0,.13);turn('lowerarm_l',-.12,0,0);turn('thigh_l',-.03,0,-.045);turn('thigh_r',.05,.10,.035);
  // the sweater becomes a loose jacket, the trousers get folds
  man.traverse(o=>{if(!o.isMesh)return;const n=o.material.name,g=o.geometry=o.geometry.clone(),a=g.attributes.position,q=g.attributes.normal;g.computeBoundingBox();const H=g.boundingBox.max.y-g.boundingBox.min.y,un=H>10?100:1,d=/sweater/.test(n)?.030:/pants/.test(n)?.013:0;if(d)for(let i=0;i<a.count;i++){const x=a.getX(i)/un,y=a.getY(i)/un,z=a.getZ(i)/un,f=d*(1+.16*Math.sin(y*27+x*31+z*12)+.20*Math.sin(y*11-z*31+x*19));a.setXYZ(i,a.getX(i)+q.getX(i)*f*un,a.getY(i)+q.getY(i)*f*un*.5,a.getZ(i)+q.getZ(i)*f*un);}});
  // the hood: a cloth shell round the head that runs down onto the shoulders
  {const hp=bone('head').getWorldPosition(new THREE.Vector3),pr=[[0,.222],[.034,.217],[.068,.198],[.092,.165],[.104,.12],[.107,.07],[.104,.03],[.104,-.01],[.113,-.04],[.124,-.068],[.128,-.095],[.115,-.13]],hg=new THREE.LatheGeometry(new THREE.SplineCurve(pr.map(p=>new THREE.Vector2(...p))).getPoints(40),64),a=hg.attributes.position;
   for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),an=Math.atan2(x,z),w=.002*Math.sin(an*5+y*30)+.0015*Math.sin(an*9-y*47);a.setXYZ(i,x*(1+w/.12),y+(y>.18?.012*Math.sin(an+.6):0),z*1.12*(1+w/.12)-.012);}hg.computeVertexNormals();const hood=new THREE.Mesh(hg);hood.position.set(hp.x,hp.y-.005,hp.z+.012);hood.rotation.set(.12,0,-.07);sc.add(hood);}
  const box=new THREE.Box3().setFromObject(bag.scene),sz=box.getSize(new THREE.Vector3),k=.70/sz.y,sp=bone('spine_03').getWorldPosition(new THREE.Vector3);const b=new THREE.Group;bag.scene.position.sub(box.getCenter(new THREE.Vector3));b.add(bag.scene);b.scale.set(k*1.32,k,k*.75);b.rotation.set(0,Math.PI,0);b.position.set(sp.x+.015,sp.y+.25,sp.z-.10);sc.add(b);
  sc.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.material=new THREE.MeshStandardMaterial({color:0x1b1f1e,roughness:.9,side:2});}});
  const L=(c,i,x,y,z)=>{const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);sc.add(l);};L(0xb7d6cf,1.5,-.9,1.5,-2.2);L(0xb7d6cf,1.2,1.1,1.2,-2.4);L(0xa9bdb2,.10,.2,2.4,2);
  const cam=new THREE.PerspectiveCamera(2*Math.atan(.98/D)*180/Math.PI,.6,.05,20);cam.position.set(D*Math.sin(side),.93,D*Math.cos(side));cam.lookAt(0,.93,0);r.render(sc,cam);
  const u=r.domElement.toDataURL('image/png');const top=new THREE.Box3().setFromObject(man);r.dispose();return {u,top:top.max.y,k,sz:sz.toArray(),sp:sp.toArray()};
}
