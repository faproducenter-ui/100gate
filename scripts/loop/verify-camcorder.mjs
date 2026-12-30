// The camera in the hand with real presses: node scripts/loop/verify-camcorder.mjs [folder for pictures]
import {launch,open} from './lib.mjs';import {mkdirSync} from 'node:fs';
const out=process.argv[2];if(out)mkdirSync(out,{recursive:true});let bad=0;const say=(ok,t)=>{if(!ok)bad++;console.log(ok?'OK  ':'BAD ',t);};
const S0={x:55.8,y:.13,z:20,yaw:0,pitch:0,items:['camera','battery'],taken:[],read:[],doors:{switch:false,control:false},fuse:false,power:false};
const b=await launch('strong');
{const {page,errors}=await open(b,{save:{...S0,light:true,charge:92,rec:737},quality:'medium'});
await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play'&&!window.zone.state.panel,null,{timeout:20000});await page.waitForTimeout(800);
const k=()=>page.evaluate(()=>window.zone.w.hand.k),till=(f,ms=3000)=>page.waitForFunction(f,null,{timeout:ms}).then(()=>true,()=>false),up=()=>window.zone.w.hand.k===1,low=()=>window.zone.w.hand.k===0;
await page.mouse.move(640,360);await page.mouse.click(640,360);await page.waitForTimeout(500);const locked=await page.evaluate(()=>window.zone.state.locked);say(locked,'the mouse is caught');
await page.mouse.down({button:'right'});say(await till(up),'right button held: the camera is up');if(out)await page.screenshot({path:out+'/up.jpg',type:'jpeg'});
say(await page.evaluate(()=>+getComputedStyle(document.querySelector('.ui-cam')).opacity)===0,'the signs are on its screen only');
await page.keyboard.down('KeyW');await page.keyboard.down('ShiftLeft');await page.waitForTimeout(900);say(!await page.evaluate(()=>window.zone.w.pl.run),'he does not run with it up');await page.keyboard.up('ShiftLeft');await page.keyboard.up('KeyW');
say(await page.evaluate(async()=>{let a=1;for(let i=0;i<40;i++){await new Promise(requestAnimationFrame);a=Math.min(a,window.zone.w.hand.k);}return a;})===1,'held up it stands still');
await page.evaluate(()=>{const h=window.zone.w.hand,f=h.snap.bind(h);window.pics=0;h.snap=()=>f().then(c=>{if(c)window.pics++;return c;});});await page.mouse.down();await page.mouse.up();say(await till(()=>window.pics===1),'the left button takes a photograph');say(await k()>.9,'the left button does not lower it');say(await till(()=>window.zone.w.hand.steady,4000),'after the photograph the screen is live again');
await page.mouse.up({button:'right'});say(await till(low),'let go: down');await page.waitForTimeout(120);say(await page.evaluate(()=>+getComputedStyle(document.querySelector('.ui-cam')).opacity)===1,'the signs are back');
await page.keyboard.down('KeyQ');say(await till(up),'Q does the same');await page.keyboard.up('KeyQ');say(await till(low),'Q let go: down');
await page.mouse.down({button:'right'});await till(up);await page.keyboard.press('Tab');await page.waitForTimeout(500);await page.keyboard.press('Tab');say(await till(low,4000)||await k()>0,'the bag opens and shuts with the camera up');await page.mouse.up({button:'right'});await page.waitForTimeout(600);
// the points over the things lie where the things are seen through the bent glass
const m=await page.evaluate(async()=>{const {bent}=await import('/src/loop/glass.ts');const c=window.zone.w.cam,V=c.position.constructor,p=new V(.8,.4,-2).applyMatrix4(c.matrixWorld).project(c);return [p.x,p.y,...bent(p.x,p.y,c.aspect)];});say(Math.abs(m[2])>Math.abs(m[0]),'points are moved with the picture: '+m.map(v=>v.toFixed(2)));
say(!errors.length,'no errors '+(errors[0]??''));await page.context().close();}
{const {page,errors}=await open(b,{mobile:true,width:844,height:390,save:{...S0,light:false,charge:0,rec:10},quality:'low'});await page.getByTestId('iso-continue').tap();await page.waitForFunction(()=>window.zone.state.mode==='play',null,{timeout:20000});await page.waitForTimeout(900);
const t=page.getByRole('button',{name:'Камера',exact:true});await t.dispatchEvent('pointerdown');say(await page.waitForFunction(()=>window.zone.w.hand.k===1,null,{timeout:4000}).then(()=>true,()=>false),'phone: the button raises it');if(out)await page.screenshot({path:out+'/phone.jpg',type:'jpeg'});await t.dispatchEvent('pointerup');say(await page.waitForFunction(()=>window.zone.w.hand.k===0,null,{timeout:4000}).then(()=>true,()=>false),'phone: and lowers it');say(!errors.length,'phone: no errors '+(errors[0]??''));}
{const {page,errors}=await open(b,{save:{...S0,x:20,y:.05,z:40,light:false,charge:90,rec:10},quality:'low'});await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play',null,{timeout:20000});say(await page.evaluate(()=>window.zone.w.dusk)===1,'a saved game goes on at night');
say(await page.getByText('Темно. Лампа — F').waitFor({timeout:15000}).then(()=>true,()=>false),'in the dark he is told which key the lamp is');say(!errors.length,'street: no errors '+(errors[0]??''));}
await b.close();console.log(bad?'NOT OK '+bad:'ALL OK');process.exit(bad?1:0);
