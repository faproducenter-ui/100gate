// Pictures of what the shifts add to the institute: node scripts/loop/place-look.mjs <out.jpg> <views.json>
// a view: {e:[eye in the house x,y,z] or w:[eye in the world], l:[target, same frame], f:fov, js:"what to do first, `w` the world, `p` its place"}
import {launch,open} from './lib.mjs';import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {join} from 'node:path';import {tmpdir} from 'node:os';
const [out,file]=process.argv.slice(2),views=JSON.parse(readFileSync(file,'utf8')),b=await launch('strong'),{page,errors}=await open(b,{quality:process.env.QUALITY??'medium'});
const shots=await page.evaluate(views=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,p=w.place;w.auto=1e9;w.wi=3;for(let i=0;i<40;i++)w.weather(5);w.setPower(false,true);w.power=0;p.words?.();
  const T=a=>[54-a[2],a[1]+.12,4+a[0]];
  return views.map(v=>{if(v.js)new Function('w','p',v.js)(w,p);const e=v.w??T(v.e),l=v.w?v.l:T(v.l);for(let i=0;i<70;i++){p.turnFlaps(1/60);w.render(1/60,{torch:v.torch??0,shot:c=>{c.position.set(...e);c.lookAt(...l);},fov:v.f??66,cut:i===0});}return w.canvas.toDataURL('image/jpeg',.92);});},views);
await b.close();const dir=mkdtempSync(join(tmpdir(),'look-'));shots.forEach((s,i)=>writeFileSync(join(dir,`${i}.jpg`),Buffer.from(s.split(',')[1],'base64')));
const cols=views.length>1?2:1,r=spawnSync('ffmpeg',['-v','error','-y','-framerate','1','-i',join(dir,'%d.jpg'),'-vf',`scale=${cols>1?900:1280}:-2,tile=${cols}x${Math.ceil(views.length/cols)}`,'-frames:v','1',out],{stdio:'inherit'});
rmSync(dir,{recursive:true,force:true});console.log('errors',errors.length,errors.slice(0,4).join(' | ').slice(0,900));process.exit(r.status||(errors.length?1:0));
