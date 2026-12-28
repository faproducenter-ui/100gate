// Every frame of the opening: are the hands those of a living man? node scripts/loop/verify-hands.mjs [fps]
// (the shoulder may come after the hand by an eighth of the arm: a body leans)
// Wrist up and down <=40, sideways <=25, elbow 80..155, no finger inside the rim, the open end of a sleeve never in the picture.
// Angles are looked at only while the hand is in the picture. The dev server must be running.
import {launch,open,BASE} from './lib.mjs';
const fps=+(process.argv[2]??30),half=process.argv[3],b=await launch('strong'),errors=[];
const LIMIT={flex:40,side:25,low:80,high:155};
// runs in the page: one function for both halves
const inside=`(function(T,d,cam){
  const v=new T.Vector3(),out=[];
  const seen=p=>{v.copy(p).project(cam);const q=p.clone().applyMatrix4(cam.matrixWorldInverse);return q.z<-.02&&Math.abs(v.x)<1&&Math.abs(v.y)<1;};
  const at=o=>o.getWorldPosition(new T.Vector3());
  for(const s of ['l','r']){const a=d.gestures.arms[s],j=d.joints[s];if(!a||!j)continue;const hand=seen(at(a.hand));
    const m=d.sleeves[s],p=m&&m.geometry.getAttribute('position');let edge=false;if(p)for(let i=0;i<15;i++){const q=new T.Vector3().fromBufferAttribute(p,i);m.parent.localToWorld(q);if(seen(q)){edge=true;break;}}
    const f=[];a.hand.traverse(o=>{if(o.isBone&&o!==a.hand)f.push([o.name,at(o)]);});
    out.push({s,hand,edge,flex:j.flex,side:j.side,elbow:j.elbow,stretch:j.stretch,f});}
  return out;})`;
const first=async()=>{
  const page=await b.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route('**/film-look.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body>'}));await page.goto(BASE+'film-look.html');
  return page.evaluate(async([fps,src])=>{
    const {createFilm}=await import('/src/film/still.ts'),T=await import('/node_modules/.vite/deps/three.js').catch(()=>import('three')),{HUB,COLUMN,RIM}=await import('/src/film/car.ts'),look=(0,eval)(src),f=await createFilm(640,360),i=f.intro,d=i.driver,rows=[];
    for(let k=0;k<=33*fps;k++){const t=k/fps;i.update(t,16/9);if(!d.root.visible)continue;d.root.updateMatrixWorld(true);const inv=i.hero.root.matrixWorld.clone().invert();
      for(const h of look(T,d,i.camera)){
        // how deep the nearest bone of a finger lies inside the tube of the rim
        let near=9,who='';for(const [n,p] of h.f){if(/metacarpal|_01_/.test(n))continue;const q=p.clone().applyMatrix4(inv).sub(HUB),y=q.dot(COLUMN),r=q.addScaledVector(COLUMN,-y).length();const e=Math.hypot(r-RIM,y);if(e<near){near=e;who=n;}}
        rows.push([t,h.s,h.hand,h.edge,h.flex,h.side,h.elbow,h.stretch,near,who]);}}
    return rows;},[fps,inside]);
};
const second=async()=>{
  const {page,errors:e}=await open(b,{quality:'low',width:960,height:540});
  const r=await page.evaluate(async([fps,src])=>{
    window.requestAnimationFrame=()=>0;const w=window.zone.w,m=await import('/src/zone/wake.ts'),{START}=await import('/src/zone/world.js'),look=(0,eval)(src),k=new m.Wake(w,await m.loadWake()),rows=[];const V=w.cam.position.constructor,T={Vector3:V};
    for(let i=33*fps;i<=62*fps;i++){const t=i/fps;w.cam.position.set(START.x,1.62,START.z);w.cam.aspect=16/9;k.pose(t,w.cam);w.cam.fov=k.fov;w.cam.updateProjectionMatrix();w.cam.updateMatrixWorld(true);if(!k.driver.root.visible)continue;k.driver.root.updateMatrixWorld(true);
      for(const h of look(T,k.driver,w.cam))rows.push([t,h.s,h.hand,h.edge,h.flex,h.side,h.elbow,h.stretch,9]);}
    return rows;},[fps,inside]);errors.push(...e);return r;
};
const rows=(await Promise.all([half==='2'?[]:first(),half==='1'?[]:second()])).flat();await b.close();
const kinds={'wrist up/down':r=>r[2]&&Math.abs(r[4])>LIMIT.flex&&r[4],'wrist sideways':r=>r[2]&&Math.abs(r[5])>LIMIT.side&&r[5],'elbow':r=>r[2]&&(r[6]<LIMIT.low||r[6]>LIMIT.high)&&r[6],'arm too short':r=>r[2]&&r[7]>1.13&&r[7],'finger in the rim':r=>r[8]<.0145&&r[8]*1000,'sleeve edge':r=>r[3]&&1};
let bad=0;
for(const [name,f] of Object.entries(kinds)){const hits=rows.map(r=>[r,f(r)]).filter(x=>x[1]!==false&&x[1]!==0&&x[1]!==undefined);bad+=hits.length;const spans=[];for(const [r,v] of hits){const l=spans.at(-1),q=spans.filter(s=>s.s===r[1]).at(-1);if(q&&r[0]-q.b<=2.5/fps){q.b=r[0];if(Math.abs(v)>Math.abs(q.v))q.v=v;}else spans.push({s:r[1],a:r[0],b:r[0],v});void l;}
  console.log(hits.length?'BAD ':'OK  ',name,hits.length,spans.slice(0,14).map(s=>`${s.s} ${s.a.toFixed(1)}-${s.b.toFixed(1)}: ${(+s.v).toFixed(1)}`).join(', '));}
const by={};for(const r of rows)if(r[8]<.0145)by[r[9]]=(by[r[9]]??0)+1;if(Object.keys(by).length)console.log('    bones in the rim',JSON.stringify(by));
console.log('frames',new Set(rows.map(r=>r[0])).size,'errors',errors.length,errors.slice(0,2).join(' | ').slice(0,300));process.exit(bad||errors.length?1:0);
