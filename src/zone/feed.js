import * as THREE from 'three';
/** The square through the old television cameras: one small extra picture a few times a second, only while a camera window is open. */
export const CAMERAS=[
 {id:'kpp',name:'КПП · ВЪЕЗД',from:[1.5,5.2,49],to:[9.5,.6,62],fov:58},
 {id:'square',name:'ПЛОЩАДЬ',from:[31,6.2,14],to:[4,.8,2],fov:62},
 {id:'wheel',name:'КОЛЕСО',from:[8,4.6,-17],to:[-7.5,4.6,-33],fov:60},
 {id:'gate',name:'ВОРОТА 100',from:[13.4,5.4,-51.5],to:[4,1.2,-66],fov:56}];
/** somebody stands where nobody is when you come to look; every time a camera is opened he is somewhere else */
const PLACES={kpp:[[6.5,55.5,2.6]],square:[[6,-1,1.2],[13.5,6,1.4],[23,10.5,1.9]],wheel:[[-3.2,-28.5,1.0]],gate:[[4,-69,.1]]};
export class Feed{constructor(w){this.w=w;this.rt=new THREE.WebGLRenderTarget(320,240,{type:THREE.HalfFloatType});this.cam=new THREE.PerspectiveCamera(60,4/3,.3,300);this.t=0;this.id='';this.seen=0;
  // a coat and a head: at this size and in this mist no more can be seen of him
  const g=new THREE.Group,m=new THREE.MeshBasicMaterial({color:0x05060a}),b=(q,x,y,z,s=[1,1,1])=>{const o=new THREE.Mesh(q,m);o.position.set(x,y,z);o.scale.set(...s);g.add(o)};
  b(new THREE.LatheGeometry([[.001,1.52],[.10,1.50],[.215,1.40],[.225,1.15],[.20,.95],[.25,.45],[.24,.42],[.001,.42]].map(p=>new THREE.Vector2(...p)),14),0,0,0,[1,1,.68]);b(new THREE.SphereGeometry(.112,14,12),0,1.68,.01,[.88,1.12,1]);b(new THREE.CylinderGeometry(.05,.06,.12,10),0,1.55,0);
  for(const s of[-1,1]){b(new THREE.CapsuleGeometry(.052,.62,4,8),s*.235,1.08,.02);b(new THREE.CylinderGeometry(.062,.05,.46,8),s*.085,.22,0)}
  g.visible=false;g.traverse(o=>{o.userData.noVis=true;o.frustumCulled=false});g.name='man';w.scene.add(g);w.mov.add(g);this.man=g;for(const s of w.con.screens)if(s.id=='main')s.mat.uniforms.cam.value=this.rt.texture}
 /** v: {id, man:boolean} */
 update(dt,v){this.t-=dt;const cut=v.id!==this.id;if(!cut&&this.t>0)return;this.t=.24;const w=this.w,c=CAMERAS.find(q=>q.id===v.id);if(!c)return;if(cut){this.id=v.id;this.seen++;const l=PLACES[c.id];this.place=l[this.seen%l.length]}
  const k=this.cam;k.fov=c.fov;k.position.set(...c.from);k.lookAt(...c.to);k.rotateZ(Math.sin(w.t*.7)*.0015);k.updateProjectionMatrix();k.updateMatrixWorld();
  const m=this.man;m.visible=v.man&&(w.t%19)>1.4;if(m.visible){m.position.set(this.place[0],0,this.place[1]);m.rotation.y=this.place[2]}
  const r=w.r,fl=w.fl.intensity,ex=r.toneMappingExposure,ring=w.veg.ring.value.clone(),back=k.position;w.fl.intensity=0;w.sky.position.copy(back);w.veg.update(k);w.cull.update(k,7,true);const small=w.small.map(e=>e.o.visible);w.small.forEach(e=>{e.o.visible=back.distanceTo(e.o.position.lengthSq()?e.o.position:e.c)<e.r*60});
  // its tube sees more at night than an eye does
  const U=w.wx.dust.material.uniforms,sky=U.uSky.value.clone(),fog=U.uFogC.value.clone();U.uSky.value.multiplyScalar(1+3.2*w.dusk);U.uFogC.value.multiplyScalar(1+5*w.dusk);r.setRenderTarget(this.rt);r.clear();r.render(w.scene,k);r.setRenderTarget(null);U.uSky.value.copy(sky);U.uFogC.value.copy(fog);
  m.visible=false;w.small.forEach((e,i)=>{e.o.visible=small[i]});w.fl.intensity=fl;w.sky.position.copy(w.cam.position);w.veg.ring.value.copy(ring);w.veg.update(w.cam);w.cull.update(w.cam,7,true);r.toneMappingExposure=ex}
 dispose(){this.rt.dispose()}}
