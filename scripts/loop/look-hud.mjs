// What lies over the running game: hints, messages, notes, endings. node scripts/loop/look-hud.mjs <folder> [phone]
import {launch,open} from './lib.mjs';import {mkdirSync} from 'node:fs';
const [out,phone]=process.argv.slice(2);mkdirSync(out,{recursive:true});const b=await launch('strong'),n=phone?'ph-':'';
const save={v:1,x:51.2,y:3.62,z:-9,yaw:.6,pitch:-.05,items:['camera','tape','battery'],taken:['tape1','tape2','fuse','switchKey','battery1'],read:['guardNote'],doors:{switch:true,control:true},fuse:true,power:true,login:true,feeders:[true,false,false],line:false,gate:false,cut:false,arms:null,charge:71,light:true,ended:false};
const {page:p,errors}=await open(b,{save,width:phone?844:1600,height:phone?390:900,mobile:!!phone,quality:'medium',storage:{'100gate-endings-v1':['loop']}});
const shot=async k=>{await p.screenshot({path:`${out}/${n}${k}.jpg`,type:'jpeg',quality:88});};
await p.waitForSelector('.ui-title');await p.waitForTimeout(500);await shot('title');
await p.evaluate(()=>document.querySelector('[data-testid=iso-continue]').click());await p.waitForFunction(()=>zone.state.mode==='play',null,{timeout:9000});await p.waitForTimeout(700);await shot('goal');
/** stand before a point and look at it */
const face=(id,d)=>p.evaluate(([id,d])=>{const w=zone.w,s=w.items.spots[id],pl=w.pl;let best;for(let i=0;i<48;i++){const a=i/48*6.283,x=s.x+Math.sin(a)*d,z=s.z+Math.cos(a)*d;pl.place(x,s.y>3.4?3.62:s.x>30?.12:0,z,0);if(Math.hypot(pl.pos.x-x,pl.pos.z-z)<.02){const e=w.cam.position.clone().set(x,(s.y>3.4?3.62:s.x>30?.12:0)+1.62,z);if(w.clear(e.clone().copy(s))||1){best=[x,z,a];const dx=s.x-x,dz=s.z-z,dy=s.y-e.y;pl.yaw=Math.atan2(-dx,-dz);pl.pitch=Math.atan2(dy,Math.hypot(dx,dz));return id;}}}},[id,d]);
for(const [id,d] of [['guardNote',1.1],['feeder2',1.3]]){await face(id,d);await p.waitForTimeout(600);await shot('at-'+id);}
await face('guardNote',1.1);await p.waitForTimeout(500);if(phone)await p.locator('.ui-touch-use').click();else await p.keyboard.press('KeyE');await p.waitForTimeout(500);await shot('note');console.log('doc',await p.locator('.pm-note').count());if(phone)await p.locator('.pm-note').click();else await p.keyboard.press('KeyE');await p.waitForTimeout(300);
await face('tape3',1.1);await p.waitForTimeout(500);if(phone)await p.evaluate(()=>document.querySelector('.ui-touch-use').click());else await p.keyboard.press('KeyE');await p.waitForTimeout(500);await shot('tape');await p.keyboard.press('KeyE');if(phone&&await p.locator('.pm-note').count())await p.locator('.pm-note').click();await p.waitForTimeout(200);
await p.evaluate(()=>{const s=zone.save;zone.enter({...s,gate:true,line:true,feeders:[true,true,true],x:s.x},true);});await p.evaluate(()=>{const g=zone.w.items.spots.gate;zone.w.pl.place(g.x,0,g.z-8,0);});await p.waitForSelector('.pm-end',{timeout:15000});await p.waitForTimeout(2800);await shot('end');
console.log(errors.length?errors.slice(0,3):'no errors');await b.close();
