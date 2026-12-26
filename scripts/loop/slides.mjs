// The slides of the story out of the game: HERO=<alexei-10.glb> node scripts/loop/slides.mjs <folder> [1,2,3..] [json]; then slides.py. The dev server must be running.
import {launch,open} from './lib.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [out,list='1,2,3,4,5,6',opt='{}']=process.argv.slice(2),size=process.env.DRAFT?{width:1280,height:720}:{width:1920,height:1080};mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page:p,errors}=await open(b,{quality:'high',...size});await p.route('**/__hero.glb',r=>r.fulfill({path:process.env.HERO,contentType:'model/gltf-binary'}));
// models fresh from the workshop, not in the game yet: BAKE=<folder>
if(process.env.BAKE)await p.route(/loop\/props\/(cam|scanner|cross|tarp)\.glb/,r=>r.fulfill({path:process.env.BAKE+'/'+r.request().url().split('/').pop(),contentType:'model/gltf-binary'}));
await p.evaluate(async o=>{Object.assign(window,o.set??{});window.sl=await import('/scripts/loop/slides-scene.js');sl.stage();},JSON.parse(opt));
for(const n of list.split(',')){const r=await p.evaluate(([n,o])=>sl.slide(n,o),[n,JSON.parse(opt)[n]??{}]);if(!r.a){console.log(n,JSON.stringify(r));continue;}if(r.info)console.log(n,r.info);for(const k of['a','b'])writeFileSync(`${out}/s${n}${k}.png`,Buffer.from(r[k].split(',')[1],'base64'));}
console.log(errors.length?errors.slice(0,3):'no errors');await b.close();
