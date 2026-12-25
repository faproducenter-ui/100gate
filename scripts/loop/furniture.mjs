// The large surfaces the player walks right up to, from 35-70 cm: node scripts/loop/furniture.mjs <folder> [?engine=lite or ''] [names]
import {mkdirSync,writeFileSync} from 'node:fs';import {launch,open} from './lib.mjs';
const [out,query='',only]=process.argv.slice(2);mkdirSync(out,{recursive:true});const b=await launch('strong');
const {page,errors}=await open(b,{query,width:900,height:640,quality:'medium'});
const all=await page.evaluate(async only=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,V=w.cam.position.constructor;w.auto=1e9;w.wi=0;for(let i=0;i<40;i++)w.weather(5);w.setPower(true,true);{const no=()=>{};for(let i=0;i<200;i++)w.physics(1/60,{step:no,land:no,jump:no,hit:no});}
  const I=(lx,ly,lz)=>new V(54-lz,ly,lx+4),F=3.62,G=.12,v=(x,y,z)=>new V(x,y,z),B=(X,Z,r)=>(x,y,z)=>new V(X+x*Math.cos(r)+z*Math.sin(r),w.items.spots.fuse.y-1.066+y,Z-x*Math.sin(r)+z*Math.cos(r)),K=B(19.4,-1.3,.25),k0=w.items.spots.switchKey,P=(x,y,z)=>new V(-3.9+x*Math.cos(.12)+z*Math.sin(.12),k0.y-.64+y,-27.2-x*Math.sin(.12)+z*Math.cos(.12));
  const L={desk:[v(56.6,4.85,-6.75),v(56.0,4.36,-7.5)],drawers:[v(57.0,4.35,-6.6),v(57.35,3.95,-7.3)],side:[v(51.9,4.75,-5.9),v(52.45,4.42,-6.95)],keys:[v(55.72,4.72,-7.05),v(55.85,4.39,-7.42)],silver:[v(55.25,4.75,-7.2),v(55.2,4.58,-7.75)],chair:[v(57.2,4.6,-5.7),v(56.72,4.2,-6.58)],
   board:[I(-20.3,G+1.45,-7.55),I(-20.4,G+1.25,-8.3)],insul:[I(-20.35,G+1.35,-7.95),I(-20.55,G+1.24,-8.28)],drawer2:[I(-8.2,G+.95,1.9),I(-7.5,G+.5,2.5)],cot:[I(-10.3,G+.95,1.1),I(-11.1,G+.45,1.4)],cabinet:[I(14.6,G+1.45,-7.2),I(14.5,G+1.2,-8.1)],
   booth:[K(.2,1.35,1.5),K(-.1,.75,.6)],boothin:[K(.1,1.5,.9),K(.5,1.4,-.5)],pult:[P(.25,1.35,.62),P(0,.92,.05)],pultside:[P(.65,.75,.5),P(.1,.55,.05)],lamp:[I(-19,2.2,-1.1),I(-19,3.28,-1.8)]};
  const res={};for(const k in L){if(only&&!only.split(',').includes(k))continue;for(let i=0;i<30;i++)w.render(1/60,{torch:.12,shot:c=>{c.position.copy(L[k][0]);c.lookAt(L[k][1]);},fov:58,cut:i===0});res[k]=w.canvas.toDataURL('image/jpeg',.92);await new Promise(q=>setTimeout(q,0));}return res;},only);
for(const k in all)writeFileSync(`${out}/${k}.jpg`,Buffer.from(all[k].split(',')[1],'base64'));
console.log(Object.keys(all).join(' '),errors.length?errors.slice(0,4):'no errors');await b.close();
