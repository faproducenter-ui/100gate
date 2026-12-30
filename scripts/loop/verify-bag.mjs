// The bag with real presses: node scripts/loop/verify-bag.mjs [mouse|keys|touch|many]
import {launch,open} from './lib.mjs';
const part=process.argv[2]??'mouse',b=await launch(process.env.GPU??'strong');let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK  ':'FAIL',n,x);};
const save={x:55.5,y:.1,z:-2,yaw:0,pitch:0,items:['camera','battery','battery','fuse','switchKey','tape'],taken:['fuse','switchKey','tape1','tape4'],read:['guardNote'],doors:{},fuse:false,power:false,light:true,charge:30,rec:0,shift:{n:2,tea:3,done:[],fear:40}};
const {page,errors}=await open(b,{width:part==='touch'?844:1280,height:part==='touch'?390:720,quality:'medium',save,mobile:part==='touch'}),W=part==='touch'?844:1280,H=part==='touch'?390:720;
const z=f=>page.evaluate(f),view=()=>z(()=>{const g=window.zone.bag();return{open:g?.isOpen,gone:g?.gone,held:g?.held?.item.id,over:g?.hover?.item.id,panel:window.zone.state.panel,n:g?.things.length};}),wait=ms=>page.waitForTimeout(ms),opened=()=>page.waitForFunction(()=>window.zone.bag()?.isOpen,null,{timeout:9000}),shut=()=>page.waitForFunction(()=>!window.zone.state.panel,null,{timeout:9000});
const spot=async id=>{const p=await page.evaluate(i=>window.zone.bag().where(i),id);return[p.x*W,p.y*H];},click=async(id,o={})=>{const [x,y]=await spot(id);await page.mouse.move(x,y,{steps:3});await wait(150);await page.mouse.down(o);await page.mouse.up(o);await wait(500);};
await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play');await page.waitForFunction(()=>window.zone.bag(),null,{timeout:25000});await wait(2500);
// how long the longest stop of the page is while it opens for the first time
await z(()=>{window.__gap=0;let l=performance.now();const f=t=>{window.__gap=Math.max(window.__gap,t-l);l=t;requestAnimationFrame(f);};requestAnimationFrame(f);});
if(part==='mouse'){
  const t0=Date.now();await page.keyboard.press('Tab');await opened();const first=Date.now()-t0;await wait(300);ok('the first opening is about a second',first<1900,first+' ms');ok('no stop longer than 120 ms',await z(()=>window.__gap)<120,Math.round(await z(()=>window.__gap))+' ms');
  ok('everything he has lies there',(await view()).n===2+1+1+2+1+1+1+/* the phone is always with him */1,(await view()).n);
  let [x,y]=await spot('fuse');await page.mouse.move(x,y,{steps:4});await wait(250);ok('the fuse is pointed at',(await view()).over==='fuse');ok('its tag hangs there',await page.locator('.bag-tag b').innerText()==='Предохранитель ПН-2');
  await page.mouse.down();await page.mouse.up();await wait(500);ok('taken with the left button',(await view()).held==='fuse');
  const q=await z(()=>window.zone.bag().held.spin.toArray());await page.mouse.move(x+140,y+30,{steps:5});ok('turned with the mouse',JSON.stringify(q)!==JSON.stringify(await z(()=>window.zone.bag().held.spin.toArray())));
  await page.mouse.click(x,y,{button:'right'});await wait(450);ok('laid back with the right button',!(await view()).held&&(await view()).panel==='inventory');
  await click('battery0');await page.getByTestId('bag-act').click();await wait(500);const s=await z(()=>({c:window.zone.save.charge,n:window.zone.save.items.filter(i=>i==='battery').length}));ok('the battery goes into the camera',s.c>95&&s.n===1,JSON.stringify(s));{const n=(await view()).n;ok('one battery less on the cloth',n===9,n);}
  await click('thermos');const f=await z(()=>window.zone.save.shift.tea);await page.getByTestId('bag-act').click();await wait(500);ok('a sip of tea',await z(()=>window.zone.save.shift.tea)===f-1);
  await click('tape4');await page.getByTestId('bag-act').click();await wait(300);ok('the tape is heard',await page.locator('.pm-heard').count()===1);await page.mouse.click(400,300,{button:'right'});await wait(200);ok('and ended',await page.locator('.pm-heard').count()===0&&(await view()).held==='tape4');
  await page.keyboard.press('Escape');await wait(400);ok('Esc lays it back',!(await view()).held&&(await view()).panel==='inventory');
  const t1=Date.now();await page.keyboard.press('Tab');await shut();ok('packed in under .8 s',Date.now()-t1<800,Date.now()-t1+' ms');ok('the game goes on',(await z(()=>window.zone.state.mode))==='play');
}
if(part==='keys'){
  await page.keyboard.press('Tab');await wait(120);await page.keyboard.press('Tab');await wait(1500);ok('Tab while it opens is not lost',!(await view()).panel);
  const t0=Date.now();await page.keyboard.press('Tab');await opened();ok('later openings are quicker',Date.now()-t0<1300,Date.now()-t0+' ms');
  await page.keyboard.press('ArrowRight');await wait(200);const a=(await view()).over;ok('an arrow points at a thing',!!a,a);await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');await wait(200);ok('arrows go on',(await view()).over!==a,(await view()).over);
  for(let i=0;i<12&&(await view()).over!=='notebook';i++){const [p,q]=await z(()=>{const g=window.zone.bag(),n=g.things.find(t=>t.item.id==='notebook').root.position,h=g.hover.root.position;return[n.x-h.x,n.z-h.z];});await page.keyboard.press(Math.abs(p)>Math.abs(q)?p>0?'ArrowRight':'ArrowLeft':q>0?'ArrowDown':'ArrowUp');await wait(80);}
  ok('arrows reach the notebook',(await view()).over==='notebook',(await view()).over);await page.keyboard.press('Enter');await wait(450);ok('Enter takes it',(await view()).held==='notebook');await page.keyboard.press('KeyE');await wait(300);ok('E reads it',await page.locator('.bag-paper').count()===1);
  await page.keyboard.press('Escape');await wait(200);ok('Esc closes the page',await page.locator('.bag-paper').count()===0&&(await view()).held==='notebook');await page.keyboard.press('Escape');await wait(300);await page.keyboard.press('Escape');await shut();ok('Esc, Esc: laid back, packed',true);
  await page.keyboard.press('Escape');await wait(600);ok('the pause is still the pause',(await view()).panel==='pause');ok('no bag in the list',!/Сумка/.test(await page.locator('.pm-list').innerText()));
}
if(part==='touch'){
  await page.getByRole('button',{name:'Сумка'}).tap();await opened();await wait(300);const [x,y]=await spot('switchKey');await page.touchscreen.tap(x,y);await wait(600);ok('a tap takes the key',(await view()).held==='switchKey');ok('a tag with words',/ЩИТ/.test(await page.locator('.bag-tag').innerText()));
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT+'/touch.jpg',quality:90});await page.touchscreen.tap(700,60);await wait(500);ok('another tap lays it back',!(await view()).held);await page.getByTestId('bag-away').tap();await shut();ok('the button packs the bag',true);
}
if(part==='many'){
  const mem=()=>z(()=>{const m=window.zone.w.r.info.memory;return{g:m.geometries,t:m.textures,p:window.zone.w.r.info.programs.length};});await page.keyboard.press('Tab');await opened();const calls=await z(()=>{const i=window.zone.w.r.info;i.autoReset=false;i.reset();window.zone.bag().frame(1/60,1280,720);const c=i.render.calls,t=i.render.triangles;i.autoReset=true;return[c,t];});ok('no more than 60 calls with the shadow',calls[0]<=60,calls.join(' calls, ')+' triangles');
  await page.keyboard.press('Tab');await shut();const a=await mem();await z(()=>{const g=window.zone.bag(),l=g.things.map(t=>t.item),c=document.createElement('canvas');c.width=64;c.height=36;const C=g.sky.color.constructor;for(let i=0;i<100;i++){g.open(l.length?l:[{id:'fuse',model:'fuse'},{id:'tape1',model:'tape',n:1}],{floor:'tile',wet:0,sky:new C(.1,.1,.1),lamp:true,motion:true,first:false,still:c});for(let k=0;k<4;k++)g.frame(.3,1280,720);g.close();for(let k=0;k<4;k++)g.frame(.3,1280,720);}});
  const c=await mem();ok('a hundred openings leave nothing behind',c.g-a.g<=2&&c.t-a.t<=1,JSON.stringify([a,c]));
}
ok('no errors',!errors.length,errors.slice(0,3).join(' | '));console.log(bad?'BAD '+bad:'ALL OK');await b.close();process.exit(bad?1:0);
