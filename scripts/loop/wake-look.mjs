// The second half of the opening at given moments, one sheet: node scripts/loop/wake-look.mjs <out.jpg> <t,t,...>  (or `after`: what is left for the player, from around the car)
import {launch,open} from './lib.mjs';import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {join} from 'node:path';import {tmpdir} from 'node:os';
const [out,what]=process.argv.slice(2),b=await launch('strong'),{page,errors}=await open(b,{quality:process.env.QUALITY??'medium',width:+(process.env.W??1280),height:+(process.env.H??720)});
const shots=await page.evaluate(async what=>{
  window.requestAnimationFrame=()=>0;const w=window.zone.w,m=await import('/src/zone/wake.ts'),{START}=await import('/src/zone/world.js');w.auto=1e9;w.wi=3;w.dusk=+(new URLSearchParams(location.search).get('dusk')??.1);w.weather(0);w.setPower(false,true);w.menu.update(0,0,w.cam,false,false);w.pl.place(START.x,0,START.z,START.yaw);w.pl.pitch=0;
  const k=new m.Wake(w,await m.loadWake()),shot=()=>w.canvas.toDataURL('image/jpeg',.92),o=[];
  if(what==='after'){k.dispose();const M=w.A.wreck.root,P=(x,y,z)=>M.localToWorld(M.position.clone().set(x,y,z));for(const [e,l,f] of [[[3.4,1.6,3.6],[0,.7,.6],50],[[-3.6,1.6,3.0],[0,.7,.5],50],[[3.6,1.6,-3.4],[0,.7,-.6],50],[[-3.4,1.6,-3.2],[0,.7,-.4],50],[[1.3,1.5,2.6],[0,.8,1.5],55],[[-.2,6.5,-7.5],[0,.2,-1],50],[[-1.8,1.6,-.4],[-3.6,0,-1.6],60],[[0,1.7,-9],[0,.6,0],45]])for(let i=0,a=P(...e),t=P(...l);i<30;i++){w.render(1/60,{shot:c=>{c.position.copy(a);c.up.set(0,1,0);c.lookAt(t);},fov:f,cut:i===0});if(i===29)o.push(shot());}}
  else for(const t of what.split(',').map(Number))for(let i=0;i<30;i++){w.pl.view(1,1/60,0);w.render(1/60,{pose:c=>k.pose(t,c),fov:k.fov,cut:i===0});if(i===29)o.push(shot());}
  return o;},what);
await b.close();
const dir=mkdtempSync(join(tmpdir(),'look-'));shots.forEach((s,i)=>writeFileSync(join(dir,`${i}.jpg`),Buffer.from(s.split(',')[1],'base64')));
const r=spawnSync('ffmpeg',['-v','error','-y','-framerate','1','-i',join(dir,'%d.jpg'),'-vf',`scale=900:-2,tile=2x${Math.ceil(shots.length/2)}`,'-frames:v','1',out],{stdio:'inherit'});
rmSync(dir,{recursive:true,force:true});console.log(r.status===0?`${out}: ${shots.length}`:'ffmpeg failed','errors',errors.length,errors.slice(0,3).join(' | ').slice(0,500));process.exit(r.status||(errors.length?1:0));
