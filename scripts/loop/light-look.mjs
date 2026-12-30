// The pairs before and after of docs/specs/GATE-100-LIGHT.md, section 7: node scripts/loop/light-look.mjs <folder> [quality] [only=names]
import {launch,open} from './lib.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [out,quality='medium',only='']=process.argv.slice(2);mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page,errors}=await open(b,{width:1280,height:720,quality});
await page.addStyleTag({content:'.ui{display:none!important}'});
await page.evaluate(()=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,p=w.cam.position.constructor;w.auto=1e9;w.setScale(1);w.wi=1;w.weather(0);for(let i=0;i<40;i++)w.weather(5);
  // from the frame of the house, where the assignment gives its points
  const at=(x,y,z)=>new p(54-z,y,4+x);
  window.leaf=(id,a)=>{const d=w.leafOf[id];d.set(a);};
  window.shoot=(eye,to,fov,{torch=0,power=0,sky=1,dusk=0,lamps={},door=1.45,n=70}={})=>{const L=w.inn.lights;w.setPower(!!power,true);leaf('lecture',door);w.wi=sky;w.dusk=dusk;w.weather(0);for(let i=0;i<40;i++)w.weather(5);
    for(const l of L){l.sag=1;w.lampTo(l,!!power,true);}for(const id in lamps)for(const l of L)if(l.id===id)w.lampTo(l,!!lamps[id],true);
    const e=at(...eye),q=at(...to);w.pl.place(e.x,.14,e.z,0);w.t=100;w.ex=undefined;w.first=true;for(let i=0;i<n;i++){w.auto=1e9;w.render(1/60,{shot:c=>{c.position.copy(e);c.lookAt(q);},fov,cut:i===0,torch});}window.__lit=w.baked?.lit?.({x:e.x,y:e.y,z:e.z});return w.canvas.toDataURL('image/jpeg',.92);};});
const lamps=await page.evaluate(()=>window.zone.w.inn.lights.map(l=>[l.id,l.room,...l.at.toArray().map(v=>+v.toFixed(1)),l.w,l.dist]));if(process.env.WHY)console.log(JSON.stringify(lamps));
const A=[[13.8,1.5,4.6],[5.5,1.35,1.2],60],C=[[20.6,1.55,-1.75],[-23,1.35,-1.85],58],P={
  'room-day':[...A,{}],'room-torch':[...A,{torch:1,dusk:1}],'room-power':[...A,{power:1}],'room-door':[...A,{power:1,dusk:1}],
  'hall-day':[...C,{}],'hall-torch':[...C,{torch:1,dusk:1}],'hall-power':[...C,{power:1}],'hall-one':[...C,{dusk:1,lamps:{'t7:-1.8':1}}]};
for(const n in P){if(only&&!only.split(',').includes(n))continue;const s=await page.evaluate(a=>window.shoot(...a),P[n]);if(process.env.WHY)console.log(n,JSON.stringify(await page.evaluate(()=>window.__lit)));writeFileSync(`${out}/${n}.jpg`,Buffer.from(s.split(',')[1],'base64'));}
console.log('errors',errors.length,errors.slice(0,2).join(' | ').slice(0,900));await b.close();
