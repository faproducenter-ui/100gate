// Saves made before the doors remembered their angle (no `leaves`), at every stage of the story: «Продолжить» is pressed, the place, the things and the doors are as they were left, he can walk, and the next save is good.
// node scripts/loop/verify-save.mjs [?engine=lite]
import {launch,open} from './lib.mjs';
const [query='']=process.argv.slice(2),b=await launch('strong');let bad=0;
const base={v:1,yaw:0,pitch:0,items:['camera'],taken:[],read:[],doors:{switch:false,control:false},fuse:false,power:false,login:false,feeders:[false,false,false],line:false,gate:false,cut:false,arms:null,charge:63,light:false,ended:false};
const all={
  start:{...base,x:4,y:0,z:47},
  board:{...base,x:55.8,y:.12,z:-10,items:['camera','switchKey','tape'],taken:['fuse','switchKey','tape1'],doors:{switch:true,control:false},fuse:true,read:['guardNote']},
  control:{...base,x:55.8,y:3.62,z:-2,items:['camera','switchKey'],taken:['fuse','switchKey'],doors:{switch:true,control:true},fuse:true,power:true,login:true,feeders:[true,false,false],light:true},
  gate:{...base,x:4,y:0,z:-55,items:['camera','switchKey'],taken:['fuse','switchKey'],doors:{switch:true,control:true},fuse:true,power:true,login:true,feeders:[true,true,true],line:true,gate:true},
};
for(const [name,save] of Object.entries(all)){
  const {page,errors}=await open(b,{query,width:640,height:360,quality:'low',save});
  try{
    await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play',null,{timeout:15000});await page.waitForTimeout(700);
    if(!await page.evaluate(()=>window.zone.state.locked)){await page.mouse.click(320,180);await page.waitForTimeout(300);}
    const r=await page.evaluate(()=>{const z=window.zone,p=z.w.pl;return{at:[p.pos.x,p.feet,p.pos.z],s:z.save,doors:['switch','control'].map(i=>z.w.inn.doors[i].angle>.8),n:z.w.inn.leaves.length,lamp:z.save.light}});
    const d0=Math.hypot(r.at[0]-save.x,r.at[2]-save.z);
    // he walks: whichever way is free
    let walked=0;for(const k of ['KeyW','KeyS','KeyA','KeyD']){const a=await page.evaluate(()=>window.zone.w.pl.pos.toArray());await page.keyboard.down(k);await page.waitForTimeout(700);await page.keyboard.up(k);const c=await page.evaluate(()=>window.zone.w.pl.pos.toArray());walked=Math.max(walked,Math.hypot(a[0]-c[0],a[2]-c[2]));}
    await page.waitForTimeout(2700);const kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('100gate-zone-v1')));
    const same=['items','taken','fuse','power','login','line','gate','feeders'].every(k=>JSON.stringify(kept[k])===JSON.stringify(save[k])),ok=d0<.4&&Math.abs(r.at[1]-save.y)<.3&&walked>.4&&same&&r.doors[0]===save.doors.switch&&r.doors[1]===save.doors.control&&Object.keys(kept.leaves??{}).length===r.n&&!errors.length;
    if(!ok)bad++;console.log(ok?'OK  ':'FAIL',query||'site',name,JSON.stringify({moved:+d0.toFixed(2),y:+r.at[1].toFixed(2),walked:+walked.toFixed(2),same,doors:r.doors,leaves:Object.keys(kept.leaves??{}).length+'/'+r.n,errors:errors.slice(0,2)}));
  }catch(e){bad++;console.log('FAIL',name,String(e).slice(0,300));}
  await page.context().close();
}
await b.close();console.log(bad?bad+' BAD':'ALL OK');process.exit(bad?1:0);
