// Pictures of the opening film at given moments, one sheet: node scripts/loop/film-look.mjs <out.jpg> <t,t,... | bench,0,45,150@1.4,45x> [width]
// Builds the film alone, without the game; the dev server must be running.
import {launch,BASE} from './lib.mjs';import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {join} from 'node:path';import {tmpdir} from 'node:os';
const [out,list,W='1280']=process.argv.slice(2),b=await launch('strong'),page=await b.newPage({viewport:{width:1280,height:720}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await page.route('**/film-look.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body>'}));await page.goto(BASE+'film-look.html');
const shots=await page.evaluate(async ts=>{
  const m=await import('/src/film/still.ts'),bench=ts[0]==='bench',f=await(bench?m.createBench():m.createFilm());return ts.slice(bench?1:0).map(t=>f.shot(t));
},list.split(','));
const said=shots.map((x,i)=>{if(x[0]!=='{')return'';const o=JSON.parse(x);shots[i]=o.pic;return o.spec+' '+['l','r'].map(k=>k+' '+Object.entries(o.joints[k]).map(([n,v])=>n+' '+(+v).toFixed(n==='stretch'?2:0)).join(' ')+' at '+(o.hands[k].angle*57.3).toFixed(0)).join(' | ');}).filter(Boolean);if(said.length)console.log(said.join('\n'));
await b.close();const dir=mkdtempSync(join(tmpdir(),'film-'));shots.forEach((s,i)=>writeFileSync(join(dir,`${i}.jpg`),Buffer.from(s.split(',')[1],'base64')));
const cols=shots.length>1?2:1,r=spawnSync('ffmpeg',['-v','error','-y','-framerate','1','-i',join(dir,'%d.jpg'),'-vf',`scale=${cols>1?900:W}:-2,tile=${cols}x${Math.ceil(shots.length/cols)}`,'-frames:v','1',out],{stdio:'inherit'});
rmSync(dir,{recursive:true,force:true});console.log(r.status===0?`${out}: ${shots.length}`:'ffmpeg failed','errors',errors.length,errors.slice(0,3).join(' | ').slice(0,400));process.exit(errors.length?1:0);
