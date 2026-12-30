import * as T from 'three';
import {GRID,LAMPS,MAP} from './charts.js';
import {HOUSE,CZ0,CZ1,Y0} from '../../zone/build.js';

/** Everything that stands still round the trial rooms, for the count of the light in Blender (scripts/loop/light-export.mjs). World coordinates, y up. */
const BOX=new T.Box3(new T.Vector3(40,-.6,-4),new T.Vector3(66,8.4,31));
const pixel=document.createElement('canvas');pixel.width=pixel.height=1;const P=pixel.getContext('2d',{willReadFrequently:true});
const lin=v=>{v/=255;return v<.04045?v/12.92:((v+.055)/1.055)**2.4};
function mean(m){const c=m.color?[m.color.r,m.color.g,m.color.b]:[.3,.3,.3];const i=m.map?.image;if(i){try{P.clearRect(0,0,1,1);P.imageSmoothingQuality='high';const k=document.createElement('canvas');k.width=k.height=32;const q=k.getContext('2d',{willReadFrequently:true});q.drawImage(i,0,0,32,32);const d=q.getImageData(0,0,32,32).data;const s=[0,0,0];let n=0;for(let j=0;j<d.length;j+=4)if(d[j+3]>128){n++;for(let a=0;a<3;a++)s[a]+=lin(d[j+a])}if(n)for(let a=0;a<3;a++)c[a]*=s[a]/n}catch{/* a picture that cannot be read counts as white */}}return c}
export function gather(scene,mov,house){scene.updateMatrixWorld(true);const own=house.light,skip=o=>{for(let p=o;p;p=p.parent)if(mov.has(p)||!p.visible)return true;return false};
 const palette=[],seen=new Map,pos=[],tri=[],lm=[],v=[new T.Vector3,new T.Vector3,new T.Vector3],b=new T.Box3,m=new T.Matrix4,left={};
 const color=(mt,name)=>{if(!seen.has(mt)){seen.set(mt,palette.length);palette.push({name,c:mean(mt)})}return seen.get(mt)};
 const names=['plaster','inner','floor','ceil','concrete'];
 scene.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||skip(o))return;const mt=Array.isArray(o.material)?o.material[0]:o.material;
  if(o.name==='lit'){const g=o.geometry,p=g.attributes.position,l=g.attributes.uvl,i=g.index.array,k=own.parts.find(q=>q.zone===o.userData.zone&&q.geo.p.length===p.count*3&&Math.abs(q.geo.p[0]-new T.Vector3().fromBufferAttribute(p,0).x)<1e-5);
   lm.push({zone:o.userData.zone,name:k.key,pos:[...i].flatMap(j=>v[0].fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld).toArray().map(x=>+x.toFixed(4))),uv:[...i].flatMap(j=>[l.getX(j),l.getY(j)])});return}
  if(o.name==='ground'||mt.transparent||mt.alphaTest>0||mt.isShaderMaterial||mt.isMeshBasicMaterial||o.userData.noVis||o.userData.onlyVis||o.geometry.isInstancedBufferGeometry)return;
  const g=o.geometry,p=g.attributes.position;if(!p)return;const n=o.isInstancedMesh?o.count:1,ix=g.index,cnt=ix?ix.count:p.count;if(!g.boundingBox)g.computeBoundingBox();
  for(let q=0;q<n;q++){if(o.isInstancedMesh){o.getMatrixAt(q,m);m.premultiply(o.matrixWorld)}else m.copy(o.matrixWorld);b.copy(g.boundingBox).applyMatrix4(m);if(!b.intersectsBox(BOX))continue;const c=color(mt,o.name||mt.name||mt.type);let used=0;
   for(let j=0;j<cnt;j+=3){b.makeEmpty();for(let a=0;a<3;a++){v[a].fromBufferAttribute(p,ix?ix.getX(j+a):j+a).applyMatrix4(m);b.expandByPoint(v[a])}if(!b.intersectsBox(BOX))continue;for(const w of v)pos.push(w.x,w.y,w.z);tri.push(c);used++}left[palette[c].name]=(left[palette[c].name]??0)+used}});
 const at=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(HOUSE).toArray(),box=(x0,x1,y0,y1,z0,z1)=>[at(x0,y0,z0),at(x1,y1,z1)].reduce((a,c)=>a.map((q,i)=>[Math.min(q[0],c[i]),Math.max(q[1],c[i])]),[[1e9,-1e9],[1e9,-1e9],[1e9,-1e9]]);
 // the leaves are not in the count: what a shut one does is done by a board in the opening
 const y=Y0,lect=box(6.1,7.1,y,y+2.12,CZ1-.03,CZ1+.03),shut=house.doors.filter(d=>!(d.y<1&&d.x===6.1)).map(d=>box(d.x,d.x+1,d.y,d.y+2.12,d.z-.03,d.z+.03));shut.push(box(21.16,21.22,y,y+2.2,-2.42,-1.18));
 const lamps={};for(const k of['a','b','c'])lamps[k]=[];for(const [x,ly,z,k] of house.tubes){const id='t'+x+':'+z,q=['a','b','c'].find(g=>LAMPS[g].includes(id));if(q)lamps[q].push(box(x-.58,x+.58,ly-.165,ly-.125,z-.045,z+.045));else if(id==='t0:2.4')lamps.a.push(box(x-.58,x+.58,ly-.165,ly-.125,z-.045,z+.045))}
 const texels=own.charts,solid=own.solids;
 return{head:{hash:own.hash,px:own.px,map:MAP,grid:GRID,palette,left,door:lect,hole:box(14.97,15.03,y,y+1.95,1,2.7),shut,lamps,front:54-5.4,house:{x0:54-5.4,x1:54+9,z0:4-24,z1:4+24,y1:7.3},charts:texels,solids:solid,lm:lm.map(l=>({zone:l.zone,name:l.name,n:l.pos.length/9}))},pos:new Float32Array(pos),tri:new Uint8Array(tri),lmPos:new Float32Array(lm.flatMap(l=>l.pos)),lmUv:new Float32Array(lm.flatMap(l=>l.uv))}}
