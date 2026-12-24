// The line boxes on the square, with real keys: walk up, be stopped by the steel, hold E, the handle comes up, the lamp turns green.
// node scripts/loop/verify-boxes.mjs [?engine=lite]   (the dev server must be running)
import {launch,open} from './lib.mjs';
const query=process.argv[2]??'',BOX=[[-1.4,-26.6,.12],[16.6,21.6,-1.4],[-39.2,-2.6,.3]];let bad=0;
const say=(ok,t)=>{console.log(ok?'OK  ':'FAIL',t);if(!ok)bad++;};
const save={v:1,x:0,y:0,z:0,yaw:0,pitch:0,items:['camera'],taken:['fuse'],read:[],doors:{switch:true,control:true},fuse:true,power:true,login:false,feeders:[false,false,false],line:false,gate:false,cut:false,arms:null,charge:100,light:false,ended:false};
const b=await launch('strong');
await Promise.all(BOX.map(async([x,z,ry],i)=>{
  const s={...save,x:x+Math.sin(ry)*2.6,z:z+Math.cos(ry)*2.6,yaw:ry,pitch:-.2},{page,errors}=await open(b,{query,save:s,seed:false,width:960,height:540});
  await page.getByTestId('iso-continue').click({timeout:20000});await page.waitForTimeout(1500);
  await page.evaluate(([x,z,ry])=>{const p=window.zone.w.pl;p.place(x+Math.sin(ry)*2.6,p.pos.y,z+Math.cos(ry)*2.6,ry);p.pitch=-.35;},[x,z,ry]);
  await page.keyboard.down('KeyW');await page.waitForTimeout(3500);await page.keyboard.up('KeyW');
  const d=await page.evaluate(([x,z])=>Math.hypot(window.zone.w.pl.pos.x-x,window.zone.w.pl.pos.z-z),[x,z]);say(d>.3&&d<1,`box ${i+1}: the walker is stopped at ${d.toFixed(2)} m`);
  // a step back, and the eyes on the handle
  await page.keyboard.down('KeyS');await page.waitForTimeout(450);await page.keyboard.up('KeyS');await page.waitForTimeout(500);
  await page.evaluate(i=>{const w=window.zone.w,p=w.items.spots['feeder'+(i+1)],c=w.cam.position;w.pl.yaw=Math.atan2(c.x-p.x,c.z-p.z);w.pl.pitch=Math.atan2(p.y-c.y,Math.hypot(p.x-c.x,p.z-c.z));},i);await page.waitForTimeout(400);
  await page.keyboard.down('KeyE');await page.waitForTimeout(2600);await page.keyboard.up('KeyE');await page.waitForTimeout(900);
  const r=await page.evaluate(i=>{const f=window.zone.w.items.feeders[i];return{on:window.zone.save.feeders[i],a:f.arm.rotation.x,g:f.leds[1].color.g,r:f.leds[0].color.r}},i);
  say(r.on&&Math.abs(r.a)<.05&&r.g>1&&r.r<.2,`box ${i+1}: closed by holding E, handle ${r.a.toFixed(2)}, green ${r.g.toFixed(1)}, red ${r.r.toFixed(2)}`);
  if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/boxes-${i+1}.jpg`,quality:80,type:'jpeg'});
  say(!errors.length,`box ${i+1}: no errors ${errors.slice(0,2).join(' | ').slice(0,200)}`);await page.context().close();
}));
await b.close();console.log(bad?`NOT OK: ${bad}`:'ALL OK');process.exit(bad?1:0);
