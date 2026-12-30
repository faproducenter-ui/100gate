// How dark it is, with the lamp and without: node scripts/loop/dark-look.mjs <folder> [dusk] [only=names]
import {launch,open} from './lib.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [out,dusk='',only='']=process.argv.slice(2);mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page,errors}=await open(b,{width:960,height:540,quality:'medium'});await page.addStyleTag({content:'.ui{display:none!important}'});
await page.evaluate(()=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,V=w.cam.position.constructor;w.auto=1e9;
  window.shoot=(eye,to,torch,power,dusk)=>{w.setPower(!!power,true);if(dusk!=='')w.dusk=+dusk;w.wi=1;w.weather(0);const e=new V(...eye),q=new V(...to);w.pl.place(e.x,e.y-1.5,e.z,0);w.t=100;w.ex=undefined;w.first=true;for(let i=0;i<60;i++){w.auto=1e9;w.render(1/60,{shot:c=>{c.position.copy(e);c.lookAt(q);},fov:79,fish:.3,cut:i===0,torch});}return w.canvas.toDataURL('image/jpeg',.9);};});
const P={square:[[6.2,1.62,57.5],[2,2.2,20]],forest:[[-38,1.7,8],[-60,1.5,0]],facade:[[27,1.65,14],[40,2.4,16]],corridor:[[55.8,1.55,24.6],[55.8,1.35,-18]],lecture:[[49.4,1.5,17.8],[52.8,1.35,9.5]],hall:[[50.5,1.6,2],[42,1.4,3]]};
for(const n in P){if(only&&!only.split(',').includes(n))continue;for(const [k,t,p] of [['off',0,0],['lamp',1,0],['power',0,1]]){const s=await page.evaluate(a=>window.shoot(...a),[...P[n],t,p,dusk]);writeFileSync(`${out}/${n}-${k}.jpg`,Buffer.from(s.split(',')[1],'base64'));}}
console.log('errors',errors.length,errors.slice(0,2).join(' | ').slice(0,500));await b.close();
