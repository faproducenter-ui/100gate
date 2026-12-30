// Pictures of the instrument and the cross in his hands: node scripts/loop/dev-look.mjs <dir> [names]; SIZE=, GPU=weak
import {launch,open} from './lib.mjs';
const [dir='.',only='']=process.argv.slice(2),[W,H]=(process.env.SIZE??'1280x720').split('x').map(Number),b=await launch(process.env.GPU??'strong');
// house coordinates -> world: x=54-z, z=4+x
const at=(x,z,up=0)=>({x:54-z,y:.13+up*3.6,z:4+x});
const HALL={...at(3,-1.8),yaw:0};
const sets={
 desk:[{...at(-8.2,2.45),yaw:0,look:'sensor',light:true,taken:[],hands:{}}],chief:[{...at(3.0,3.0,1),look:'cross',light:true,taken:['sensor'],hands:{}}],
 none:[{...HALL,taken:[],hands:{phone:true},light:true}],calm0:[{...HALL,hands:{phone:true,app:0},light:true}],calm1:[{...HALL,hands:{phone:true,app:1}}],calm2:[{...HALL,hands:{phone:true,app:2},power:true}],
 near0:[{...HALL,hands:{phone:true,app:0},near:1}],near1:[{...HALL,hands:{phone:true,app:1},near:1,light:true}],near2:[{...HALL,hands:{phone:true,app:2},near:1}],
 barrel:[{...at(18.6,2.6),look:[20,.5,4.6],hands:{phone:true,app:0},light:true,wait:4000}],barrelnear:[{...at(18.6,3.2),look:[20,.5,4.6],hands:{phone:true,app:0},light:true,near:1,wait:3500}],
 shop:[{...at(-9,-6),look:[-9,.8,-8.4],hands:{phone:true,app:1},light:true,near:1,wait:3500}],store:[{...at(20.6,3.0),look:'battery4',light:true,hands:{}}],
 both:[{...HALL,hands:{phone:true,cross:true,app:0},light:true}],cross:[{...HALL,hands:{cross:true},light:true}],show:[{...HALL,hands:{cross:true},light:true,show:1}],
 burnt:[{...HALL,hands:{cross:true,burnt:2,rest:18},light:true,show:1}],coal:[{...HALL,hands:{cross:true,burnt:6,rest:36},show:1}],dark:[{...HALL,hands:{phone:true,cross:true,app:2}}],
 film1:[{...HALL,hands:{phone:true},light:true,harm:[.5,0]}],film2:[{...HALL,hands:{},light:true,harm:[.9,0]}],air1:[{...HALL,hands:{},light:true,harm:[0,.6]}],air2:[{...HALL,hands:{},light:true,harm:[0,.92]}],
 street:[{x:4,y:.1,z:20,yaw:0,hands:{phone:true,cross:true,app:1},light:true}],tram:[{x:-40,y:.1,z:-8,look:'tram',hands:{phone:true},light:true,wait:3000}],
};
const names=Object.keys(sets).filter(n=>!only||only.split(',').includes(n));
const base={x:0,y:0,z:0,yaw:0,pitch:0,items:['camera','sensor','cross'],taken:['sensor','cross'],read:[],doors:{},fuse:false,power:false,light:false,charge:90,rec:0,shift:{n:100}};
const f=sets[names[0]][0],{page,errors}=await open(b,{width:W,height:H,quality:process.env.Q??'medium',mobile:!!process.env.MOBILE,save:{...base,x:f.x,y:f.y,z:f.z}});
await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play');
for(const n of names){const s=sets[n][0];
  await page.evaluate(async s=>{const z=window.zone,T=s.taken??['sensor','cross'];window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyQ'}));window.dispatchEvent(new MouseEvent('mouseup',{button:0}));
    z.enter({...z.save,x:s.x,y:s.y,z:s.z,yaw:s.yaw??0,pitch:0,light:!!s.light,power:!!s.power,fuse:!!s.power,taken:T,items:['camera',...T],hands:s.hands,ended:false},true,true);
    if(s.look){const p=s.look==='tram'?{x:-46.2,y:1.1,z:-13.6}:Array.isArray(s.look)?{x:54-s.look[2],y:.14+s.look[1],z:4+s.look[0]}:z.w.items.spots[s.look],c={x:s.x,y:s.y+1.6,z:s.z};z.w.pl.yaw=Math.atan2(c.x-p.x,c.z-p.z);z.w.pl.pitch=Math.atan2(p.y-c.y,Math.hypot(p.x-c.x,p.z-c.z));}
  },s);
  await page.waitForTimeout(900);if(s.near)await page.keyboard.down('KeyQ');if(s.show)await page.evaluate(()=>{const z=window.zone;const w=z.w.hands,f=w.update.bind(w);w.update=(...a)=>{w.wish.show=true;f(...a);};});
  if(s.harm)await page.evaluate(h=>{const d=window.zone.danger;Object.defineProperty(d,'harm',{configurable:true,get:()=>({film:h[0],lungs:h[1]}),set(){}});},s.harm);
  await page.waitForTimeout(s.wait??1300);await page.screenshot({path:`${dir}/${n}.jpg`,type:'jpeg',quality:90});
  const r=await page.evaluate(()=>{const z=window.zone;delete z.w.hands.update;const n=z.danger.now;return Object.fromEntries(Object.entries({...n,at:z.w.here,rad0:z.danger.rad,phone:z.w.hands.phone}).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]));});console.log(n,JSON.stringify(r));
  if(s.near)await page.keyboard.up('KeyQ');await page.evaluate(()=>{delete window.zone.danger.harm;});}
console.log(errors.length?errors.slice(0,3):'ok');await b.close();
