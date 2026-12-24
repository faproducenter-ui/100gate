// Pictures of places in the running game, one sheet: node scripts/loop/look.mjs <out.jpg> <views.json | name> [?engine=lite]
// a view is [eye x,y,z, target x,y,z, field of view]; the dev server must be running.
import {launch,open} from './lib.mjs';import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {join} from 'node:path';import {tmpdir} from 'node:os';
const at=(x,z,ry,d,s,h)=>[x+Math.sin(ry)*d+Math.cos(ry)*s,h,z+Math.cos(ry)*d-Math.sin(ry)*s];
const VIEWS={boxes:[[...at(-1.4,-26.6,.12,1.9,.8,1.5),-1.4,.85,-26.6,60],[...at(-1.4,-26.6,.12,.75,.1,1.35),-1.4,.98,-26.5,60],[...at(16.6,21.6,-1.4,1.6,-.7,1.5),16.6,.85,21.6,60],[...at(-39.2,-2.6,.3,1.5,.5,1.5),-39.2,.9,-2.6,60]]};
// a thing of the story from close by: `item:fuse`, seen from above and in front
const [out,what,query='']=process.argv.slice(2),items=what.startsWith('item:')?what.slice(5).split(','):null,views=items??VIEWS[what]??JSON.parse(readFileSync(what,'utf8'));
const b=await launch('strong'),{page,errors}=await open(b,{quality:process.env.QUALITY??'medium',query});
const shots=await page.evaluate(views=>{window.requestAnimationFrame=()=>0;const w=window.zone.w;w.auto=1e9;w.wi=1;for(let i=0;i<40;i++)w.weather(5);w.setPower(true,true);w.setFeeders([true,false,false],true);for(let i=0;i<60;i++)w.lightStreet?.(1/30);
  return views.map(v=>{if(typeof v==='string'){const p=w.items.spots[v],y=w.items.take[v]?.rotation.y??0,d=v==='socket'?.8:.34;v=[p.x+Math.sin(y)*d*.8+.05,p.y+(v==='switchKey'?-.02:d*.8),p.z+Math.cos(y)*d*.8,p.x,p.y-(v==='switchKey'?.07:0),p.z,50];}for(let i=0;i<40;i++)w.render(1/60,{shot:c=>{c.position.set(v[0],v[1],v[2]);c.lookAt(v[3],v[4],v[5]);},fov:v[6]??60,cut:i===0});return w.canvas.toDataURL('image/jpeg',.92);});},views);
await b.close();
const dir=mkdtempSync(join(tmpdir(),'look-'));shots.forEach((s,i)=>writeFileSync(join(dir,`${i}.jpg`),Buffer.from(s.split(',')[1],'base64')));
const cols=views.length>1?2:1,r=spawnSync('ffmpeg',['-v','error','-y','-framerate','1','-i',join(dir,'%d.jpg'),'-vf',`scale=${cols>1?900:1280}:-2,tile=${cols}x${Math.ceil(views.length/cols)}`,'-frames:v','1',out],{stdio:'inherit'});
rmSync(dir,{recursive:true,force:true});console.log(r.status===0?`${out}: ${views.length} views`:'ffmpeg failed','errors',errors.length,errors.slice(0,3).join(' | ').slice(0,300));process.exit(r.status||(errors.length?1:0));
