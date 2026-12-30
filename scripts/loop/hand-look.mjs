// The camera in the hand, at moments of its way up: node scripts/loop/hand-look.mjs <folder> [quality]
import {launch,open} from './lib.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [out,quality='medium',only='']=process.argv.slice(2);mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page,errors}=await open(b,{width:1280,height:720,quality});await page.addStyleTag({content:'.ui{display:none!important}'});
await page.evaluate(()=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,V=w.cam.position.constructor;w.auto=1e9;
  window.shoot=(eye,to,torch,power,k)=>{w.setPower(!!power,true);w.wi=1;w.weather(0);const e=new V(...eye),q=new V(...to);w.pl.place(e.x,e.y-1.5,e.z,0);w.t=100;w.ex=undefined;w.first=true;const h=w.hand;h.signs={charge:92,rec:737,pulse:84,word:'ПУЛЬС'};
    for(let i=0;i<50;i++){w.auto=1e9;h.want=k>=1;h.k=k;w.render(1/60,{shot:c=>{c.position.copy(e);c.lookAt(q);},fov:79,fish:.3,cut:i===0,torch});}return w.canvas.toDataURL('image/jpeg',.92);};});
const L=[[49.4,1.5,17.8],[52.8,1.35,9.5]],C=[[55.8,1.55,24.6],[55.8,1.35,-18]],S=[[6.2,1.62,57.5],[2,2.2,20]],P={k35:[...C,1,0,.35],k25:[...C,1,0,.25],k50:[...C,1,0,.5],k62:[...C,1,0,.62],k75:[...C,1,0,.75],lamp:[...C,1,0,1],dark:[...L,0,0,1],power:[...C,0,1,1],street:[...S,1,0,1],room:[...L,1,0,1]};
for(const n in P){if(only&&!only.split(',').includes(n))continue;const s=await page.evaluate(a=>window.shoot(...a),P[n]);writeFileSync(`${out}/${n}.jpg`,Buffer.from(s.split(',')[1],'base64'));}
console.log('errors',errors.length,errors.slice(0,2).join(' | ').slice(0,700));await b.close();
