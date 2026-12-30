// Section 7 of docs/specs/GATE-100-LIGHT.md: node scripts/loop/verify-light.mjs [folder for pictures]
import {launch,open} from './lib.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.argv[2];if(out)mkdirSync(out,{recursive:true});let bad=0;const say=(ok,t)=>{console.log(ok?'OK  ':'BAD ',t);if(!ok)bad++;};
const b=await launch('strong'),{page,errors}=await open(b,{width:960,height:540,quality:'medium'});await page.addStyleTag({content:'.ui{display:none!important}'});
await page.evaluate(()=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,V=w.cam.position.constructor;w.auto=1e9;w.wi=1;w.setScale(1);
  window.at=(x,y,z)=>new V(54-z,y,4+x);const g=w.r.getContext();
  window.go=(eye,to,o={})=>{const e=at(...eye),q=at(...to);if(!o.keep){w.t=100;w.first=true;}for(let i=0;i<(o.n??50);i++){w.auto=1e9;w.render(1/60,{shot:c=>{c.position.copy(e);c.lookAt(q);},fov:o.fov??60,cut:i===0&&!o.keep,torch:o.torch??0});}
    // the light itself, before the finishing of the picture: means over a grid of the visible picture
    const c=document.createElement('canvas');c.width=48;c.height=27;const x=c.getContext('2d');x.drawImage(w.canvas,0,0,48,27);const d=x.getImageData(0,0,48,27).data;let s=0,mx=0,white=0;for(let i=0;i<d.length;i+=4){const l=(d[i]*.3+d[i+1]*.59+d[i+2]*.11)/255;s+=l;mx=Math.max(mx,l);if(l>.97)white++;}return{mean:+(s/(48*27)).toFixed(4),max:+mx.toFixed(3),white:white/(48*27),url:o.pic?w.canvas.toDataURL('image/jpeg',.9):''};};
  window.power=v=>{w.setPower(!!v,true);for(const l of w.inn.lights){l.sag=1;w.lampTo(l,!!v,true);}};window.door=a=>w.leafOf.lecture.set(a);window.glare=(x,y,z)=>w.baked.lit(at(x,y,z));});
const shot=async(n,...a)=>{const r=await page.evaluate(a=>window.go(...a),[a[0],a[1],{...a[2],pic:!!out}]);if(out)writeFileSync(`${out}/${n}.jpg`,Buffer.from(r.url.split(',')[1],'base64'));return r;};
const E=(f,a)=>page.evaluate(f,a);
// 3. a shut door lets nothing in, an opening one more and more
{await E(()=>{window.zone.w.dusk=1;power(1);door(0);});const inRoom=async()=>{await shot('door',[9.6,1.5,4.2],[6.4,.3,-.4]);return(await E(()=>glare(6.6,.4,.6)))[1];};const v=[];for(const a of[0,.15,.35,.6,.9,1.2,1.45]){await E(a=>door(a),a);v.push(await inRoom());}
 // the opening into the store has no door: a hundredth comes round that way
 say(v[0]<.02&&v[0]<v[6]/30,`door shut: light of the lamps behind it ${v[0].toFixed(4)}`);say(v.every((x,i)=>!i||x>v[i-1]),`opens smoothly: ${v.map(x=>x.toFixed(3)).join(' ')}`);say(v[6]>v[0]*8,'open door lights the floor');}
// 4. current off: no light of lamps is left anywhere
{await E(()=>{power(0);});await shot('off',[13,1.5,-1.8],[2,1.3,-1.8],{n:240});const l=await E(()=>{const w=window.zone.w;let m=0;for(let i=4;i<w.baked.now.length;i+=8)m=Math.max(m,w.baked.now[i]);return[m,...w.lamps.map(q=>q.intensity)];});say(Math.max(...l)<.05,`current off: brightest left ${Math.max(...l).toFixed(4)}`);}
// one lamp alone: its neighbours stay dark
{const v=await E(()=>{const w=window.zone.w;const out=[];for(const id of['t7:-1.8','t13:-1.8','t19:-1.8']){for(const l of w.inn.lights)w.lampTo(l,l.id===id,true);go([13,1.5,-1.8],[2,1.3,-1.8],{n:4});out.push([7,13,19].map(x=>+glare(x,1.5,-1.8)[1].toFixed(3)));}return out;});say(v.every((r,i)=>r.every((x,j)=>i===j||x<r[i]*.62)),`each lamp alone: ${JSON.stringify(v)}`);}
// 5. a chair is pushed: its patch goes with it
{const r=await E(()=>{const w=window.zone.w;power(0);w.dusk=0;go([9,1.5,3],[7,.3,2],{n:4});const e=w._loose.filter(l=>{const p=l.e.o.position;return p.x<54&&p.z>9.2&&p.z<18.8;})[0].e.o;const u=w.capNow();const a=u.some(q=>Math.hypot(q.x-e.position.x,q.z-e.position.z)<.35);const was=e.position.clone();e.position.x+=1;e.updateMatrixWorld(true);go([9,1.5,3],[7,.3,2],{n:2});const v=w.capNow(),b=v.some(q=>Math.hypot(q.x-e.position.x,q.z-e.position.z)<.35),c=v.some(q=>Math.hypot(q.x-was.x,q.z-was.z)<.2);e.position.copy(was);return[a,b,c];});say(r[0]&&r[1]&&!r[2],`patch under a chair before, after the push, none left behind: ${r}`);}
// 6. four weathers and dusk
for(const wi of[0,1,2,3]){await E(wi=>{const w=window.zone.w;w.dusk=0;w.wi=wi;w.weather(0);for(let i=0;i<40;i++)w.weather(5);},wi);const r=await shot('weather'+wi,[13.8,1.5,4.6],[5.5,1.35,1.2]);say(r.mean>.03&&r.mean<.35&&r.white<.03,`weather ${wi}: mean ${r.mean} brightest ${r.max}`);}
await E(()=>{const w=window.zone.w;w.dusk=1;w.wi=1;w.weather(0);for(let i=0;i<40;i++)w.weather(5);});{const r=await shot('dusk',[13.8,1.5,4.6],[5.5,1.35,1.2]);say(r.mean>.012&&r.mean<.15,`dusk: mean ${r.mean}`);}
// 7. the lamp close to a wall does not burn it white
for(const [n,e,t] of[['near-wall',[14.3,1.5,3],[14.95,1.5,3]],['near-white',[14.4,2.3,3],[14.95,2.3,3]],['near-board',[5.75,1.6,2.3],[5.1,1.6,2.3]]]){const r=await shot(n,e,t,{torch:1,n:90});say(r.white<.05,`${n}: ${(r.white*100).toFixed(1)} % white, mean ${r.mean}`);}
// 2. joints of walls, plinths, openings from close by
await E(()=>{const w=window.zone.w;w.dusk=0;w.weather(0);power(1);door(1.45);});
for(const [n,e,t] of[['corner-floor',[14.2,.6,1.0],[14.95,.12,-.6]],['corner-ceil',[6.2,2.2,4.2],[5.1,3.42,5.3]],['opening',[7.6,1.2,.4],[6.5,1.2,-.7]],['cut-wall',[9.6,2.2,-1.2],[7.0,2.3,-.78]],['fade',[8,1.5,-1.8],[2,1.3,-1.8]],['window',[7.5,1.4,4.4],[7.5,1.6,5.6]]])await shot(n,e,t,{n:60});
say(!errors.length,`errors ${errors.length} ${errors[0]?.slice(0,300)??''}`);console.log(bad?'BAD':'ALL OK');await b.close();process.exit(bad?1:0);
