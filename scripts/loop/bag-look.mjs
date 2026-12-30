// Pictures of the bag: empty, full, a thing under the pointer, things held: node scripts/loop/bag-look.mjs <dir> [names] ; GPU=strong, SIZE=1280x720
import {launch,open} from './lib.mjs';
const [dir='.',only='']=process.argv.slice(2),[W,H]=(process.env.SIZE??'1280x720').split('x').map(Number),b=await launch(process.env.GPU??'strong');
const base={x:0,y:0,z:0,yaw:0,pitch:0,taken:[],read:[],doors:{},fuse:false,power:false,light:true,charge:80,rec:0};
const full={items:['camera','battery','battery','battery','fuse','switchKey','tape'],taken:['fuse','switchKey','tape1','tape2','tape4','tape5'],read:['guardNote','chiefNote'],shift:{n:2,tea:3,done:[]}};
const HALL={x:55.5,y:.1,z:-2},OUT={x:4,y:.1,z:20};
const sets={empty:[{items:['camera'],shift:{n:100},...HALL}],full:[{...full,...HALL}],hover:[{...full,...HALL},'fuse'],held:[{...full,...HALL},'fuse',1],key:[{...full,...HALL},'switchKey',1],tape:[{...full,...HALL},'tape4',1],book:[{...full,...HALL},'notebook',2],listen:[{...full,...HALL},'tape4',2],read:[{...full,...HALL},'doc:guardNote',2],tea:[{...full,...HALL},'thermos',1],dark:[{...full,...HALL,light:false}],street:[{...full,...OUT}],
  half:[{...full,...HALL},'','',.45]};
// one start of the game for all of them
const names=Object.keys(sets).filter(n=>!only||only.split(',').includes(n)),first=sets[names[0]][0];
const {page,errors}=await open(b,{width:W,height:H,quality:'medium',save:{...base,...first},mobile:!!process.env.MOBILE});
await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play');await page.waitForFunction(()=>window.zone.bag(),null,{timeout:20000});await page.waitForTimeout(1500);
for(const name of names){const [s,id,hold,part]=sets[name];
  await page.evaluate(s=>{const z=window.zone;z.save={...z.save,items:s.items,taken:s.taken??[],read:s.read??[],light:s.light??true};z.w.pl.place(s.x,s.y,s.z,0);},s);await page.waitForTimeout(700);
  await page.mouse.move(5,5);await page.keyboard.press('Tab');if(part)await page.waitForTimeout(part*1000);else{await page.waitForFunction(()=>window.zone.bag().isOpen,null,{timeout:15000});await page.waitForTimeout(400);}
  if(id){const p=await page.evaluate(i=>window.zone.bag().where(i),id);await page.mouse.move(p.x*W,p.y*H);await page.waitForTimeout(400);if(hold){await page.mouse.down();await page.mouse.up();await page.waitForTimeout(700);if(hold>1){await page.keyboard.press('KeyE');await page.waitForTimeout(500);}}}
  await page.screenshot({path:`${dir}/${name}.jpg`,quality:90});await page.keyboard.press('Tab');await page.waitForTimeout(100);await page.waitForFunction(()=>!window.zone.state.panel,null,{timeout:8000});}
console.log(names.join(' '),errors.length?errors.slice(0,3):'ok');await b.close();
