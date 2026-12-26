// Takes the loading picture out of the game: node scripts/loop/corridor.mjs <folder> [lamps,lamps..]; then corridor.py makes the layers
import {launch,open} from './lib.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [out,list='0,1,2,3,4,5,6,7,8,9,10',opt='{}']=process.argv.slice(2);mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page:p,errors}=await open(b,{quality:'high',width:1600,height:900});
await p.evaluate(async()=>{window.cor=await import('/scripts/loop/corridor-scene.js');cor.stage();cor.door('0:13.4',0);cor.door('0:6.1',.5);});
for(const n of list==='-'?[]:list.split(',').map(Number)){const u=await p.evaluate(([n,o])=>cor.shoot(n,o),[n,JSON.parse(opt)]);writeFileSync(`${out}/t${String(n).padStart(2,'0')}.png`,Buffer.from(u.split(',')[1],'base64'));}
if(process.env.WIDE){await p.evaluate(()=>cor.door('0:13.4',-1.25));for(const n of[0,2,10]){const u=await p.evaluate(([n,o])=>cor.shoot(n,o),[n,JSON.parse(opt)]);writeFileSync(`${out}/wide${n}.png`,Buffer.from(u.split(',')[1],'base64'));}}
if(process.env.HERO){await p.route('**/__hero.glb',r=>r.fulfill({path:process.env.HERO,contentType:'model/gltf-binary'}));for(const side of (process.env.SIDES??'0').split(',').map(Number)){const f=await p.evaluate(a=>cor.figure('/__hero.glb',1500,2.1,a),side);writeFileSync(`${out}/figure${side||''}.png`,Buffer.from(f.u.split(',')[1],'base64'));delete f.u;console.log(f);}}
console.log(errors.length?errors.slice(0,3):'no errors',await p.evaluate(()=>JSON.stringify(cor.doors())));await b.close();
