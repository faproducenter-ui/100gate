// The one who stands in the dark: our own man (public/assets/iso/alexei-10.glb of the git history, before 6b0c119) in a jacket with a hood, his backpack on. For the pictures only, he is not in the game.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
/** `sit`: on a chair 0.45 m high, hands on the desk */
export async function dress({hero='/__hero.glb',bag:withBag=true,sit=false,color=0x1b1f1e}={}){
  const load=u=>{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);return l.loadAsync(u);},[g,bag]=await Promise.all([load(hero),load('/assets/iso/trailer/backpack-lite.glb')]);
  const sc=new THREE.Group,man=g.scene;sc.add(man);const mix=new THREE.AnimationMixer(man);mix.clipAction(g.animations.find(a=>a.name==='Idle')).play();mix.update(.4);man.updateMatrixWorld(true);
  const bone=n=>man.getObjectByName(n),wq=new THREE.Quaternion,turn=(n,x,y,z)=>{const b=bone(n);b.parent.getWorldQuaternion(wq);const e=new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));b.quaternion.premultiply(wq.clone().invert().multiply(e).multiply(wq));man.updateMatrixWorld(true);};
  // the weight on one leg, a shoulder lower, the head a little down and aside
  turn('spine_01',.05,0,.035);turn('spine_03',.10,.06,.03);turn('neck_01',.16,0,.05);turn('head',.10,-.10,.10);turn('upperarm_l',0,0,-.10);turn('upperarm_r',.04,0,.13);turn('lowerarm_l',-.12,0,0);turn('thigh_l',-.03,0,-.045);turn('thigh_r',.05,.10,.035);
  if(sit){for(const s of['l','r']){turn('thigh_'+s,-1.5,0,0);turn('calf_'+s,1.5,0,0);turn('upperarm_'+s,-.55,0,0);turn('lowerarm_'+s,-.75,0,0);}turn('spine_02',.12,0,0);man.position.y-=.45;man.updateMatrixWorld(true);}
  // the sweater becomes a loose jacket, the trousers get folds
  man.traverse(o=>{if(!o.isMesh)return;const n=o.material.name,g=o.geometry=o.geometry.clone(),a=g.attributes.position,q=g.attributes.normal;g.computeBoundingBox();const H=g.boundingBox.max.y-g.boundingBox.min.y,un=H>10?100:1,d=/sweater/.test(n)?.030:/pants/.test(n)?.013:0;if(d)for(let i=0;i<a.count;i++){const x=a.getX(i)/un,y=a.getY(i)/un,z=a.getZ(i)/un,f=d*(1+.16*Math.sin(y*27+x*31+z*12)+.20*Math.sin(y*11-z*31+x*19));a.setXYZ(i,a.getX(i)+q.getX(i)*f*un,a.getY(i)+q.getY(i)*f*un*.5,a.getZ(i)+q.getZ(i)*f*un);}});
  // the hood: a cloth shell round the head that runs down onto the shoulders
  {const hp=bone('head').getWorldPosition(new THREE.Vector3),pr=[[0,.222],[.034,.217],[.068,.198],[.092,.165],[.104,.12],[.107,.07],[.104,.03],[.104,-.01],[.113,-.04],[.124,-.068],[.128,-.095],[.115,-.13]],hg=new THREE.LatheGeometry(new THREE.SplineCurve(pr.map(p=>new THREE.Vector2(...p))).getPoints(40),64),a=hg.attributes.position;
   for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),an=Math.atan2(x,z),w=.002*Math.sin(an*5+y*30)+.0015*Math.sin(an*9-y*47);a.setXYZ(i,x*(1+w/.12),y+(y>.18?.012*Math.sin(an+.6):0),z*1.12*(1+w/.12)-.012);}hg.computeVertexNormals();const hood=new THREE.Mesh(hg);hood.position.set(hp.x,hp.y-.005,hp.z+.012);hood.rotation.set(.12,0,-.07);sc.add(hood);}
  const box=new THREE.Box3().setFromObject(bag.scene),sz=box.getSize(new THREE.Vector3),k=.70/sz.y,sp=bone('spine_03').getWorldPosition(new THREE.Vector3);const b=new THREE.Group;bag.scene.position.sub(box.getCenter(new THREE.Vector3));b.add(bag.scene);b.scale.set(k*1.32,k,k*.75);b.rotation.set(0,Math.PI,0);b.visible=withBag;b.position.set(sp.x+.015,sp.y+.25,sp.z-.10);sc.add(b);
  sc.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.material=new THREE.MeshStandardMaterial({color:color,roughness:.9,side:2});}});
  return {group:sc,man,bag:b};
}
