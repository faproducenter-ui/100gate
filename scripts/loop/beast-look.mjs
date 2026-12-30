// Both creatures where they really stand in the institute: node scripts/loop/beast-look.mjs <folder> [quality]
import {launch,open} from './lib.mjs';import {mkdirSync} from 'node:fs';
const [out,quality='medium']=process.argv.slice(2);mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page,errors}=await open(b,{width:1280,height:720,quality,save:{x:55.8,y:.14,z:-2,yaw:0,pitch:0,items:['camera'],taken:[],read:[],charge:90,light:false,shift:{n:3,done:['order','cabinet','key'],scares:['light','hood','prints','!dark','lit'],fear:0}}});
const T=(f,a)=>page.evaluate(f,a),shot=n=>page.screenshot({path:`${out}/${n}.jpg`,quality:88,type:'jpeg'});
await page.getByTestId('iso-continue').click({timeout:20000});await page.waitForFunction(()=>window.zone.state.mode==='play');await page.mouse.click(640,360);await page.waitForTimeout(700);
// the player is put, the creature is put, and nobody decides anything by himself
await T(()=>{const w=window.zone.w,b=w.beasts;window.B=b;window.zone.run.t=99;b.spook=function(dt){this.ghost.update(dt,{target:w.cam.position,camera:w.cam});};
  window.stand=(x,z,yaw,pitch=0,light=false)=>{w.pl.place(x,.14,z,yaw);w.pl.pitch=pitch;const s=window.zone.save;if(s.light!==light)window.zone.save={...s,light};};
  window.thin=(x,z,clip,t)=>{b.put({x,z},Math.atan2(w.pl.pos.x-x,w.pl.pos.z-z),'stand');b.thin.play(clip,{fade:0,from:t});};
  window.ghost=(x,z,clip,t,off=0)=>{b.ghost.put(x,.14,z,Math.atan2(w.pl.pos.x-x,w.pl.pos.z-z)+off);b.ghost.play(clip,{fade:0,from:t});b.ghost.fade=1;b.ghost.show(.1);};
  window.none=()=>{b.banish(false);b.ghost.hide(.01);};});
const shots=[
 ['thin-far',()=>{stand(55.8,2,0);thin(55.8,-13,'idle',1);}],
 ['thin-near',()=>{none();stand(55.8,2,0);thin(55.8,-1.4,'walk',.5);}],
 ['thin-scream',()=>{none();stand(55.8,2,0,.02,true);thin(55.7,-.3,'scream',.7);}],
 ['thin-face',()=>{none();stand(55.8,2,0,.05,true);thin(55.8,.4,'idle',.7);}],
 ['ghost-hall',()=>{none();stand(55.8,2,0);ghost(55.8,-2.4,'stand',1);}],
 ['ghost-near',()=>{none();stand(55.8,2,0,0,true);ghost(55.6,-.5,'stand',1);}],
 ['ghost-laugh',()=>{none();stand(55.8,2,0);ghost(55.9,-1.8,'laugh',2);}],
];
for(const [n,f] of shots){await T(f);await page.waitForTimeout(n==='thin-scream'?260:420);await shot(n);}
console.log(errors.slice(0,5));await b.close();
