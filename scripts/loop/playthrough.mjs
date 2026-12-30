// The whole way to Gate 100 and through it, as a player goes: the mouse turns the head, W walks, E takes, opens and holds, the code is typed, the diagram is clicked.
// He finds the way himself (a search over the floor he can stand on). Only the clock is ours: 60 steps a second, as fast as the computer can.
// node scripts/loop/playthrough.mjs [?engine=lite] [folder for pictures] [dark|loop]     BASE=<url of the dev server>
import {launch,open} from './lib.mjs';import {player} from './player.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [query='',out='',end='dark']=process.argv.slice(2),tag=query.includes('lite')?'lite':'site',t0=Date.now();if(out)mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page,errors}=await open(b,{query,width:960,height:540,quality:'medium'});const say=(...a)=>console.log(tag,((Date.now()-t0)/1000).toFixed(0)+'s',...a);
await page.getByTestId('iso-start').click();await page.waitForFunction(()=>window.zone.state.mode==='film',null,{timeout:20000});await page.waitForTimeout(1200);await page.keyboard.press('Space');
await page.waitForFunction(()=>window.zone.state.mode==='play'&&window.zone.state.locked,null,{timeout:20000}).catch(async()=>{await page.mouse.click(480,270);await page.waitForFunction(()=>window.zone.state.locked,null,{timeout:5000})});
await page.evaluate(()=>{const z=window.zone;z.save={...z.save,shift:{...z.save.shift,n:100}};z.run.enter();});await page.evaluate(player);
const run=n=>page.evaluate(n=>T.run(n),n),state=()=>page.evaluate(()=>window.zone.state),save=()=>page.evaluate(()=>window.zone.save);let pics=0;
const shot=async name=>{if(!out)return;writeFileSync(`${out}/${tag}-${String(++pics).padStart(2,'0')}-${name}.jpg`,Buffer.from((await page.evaluate(()=>T.shot())).split(',')[1],'base64'));};
const tap=async(code,n=4)=>{await page.keyboard.down(code);await run(n);await page.keyboard.up(code);await run(2);};
const fail=async why=>{say('FAIL',why,JSON.stringify(await state()),errors.slice(0,3).join(' | '));await shot('fail');await b.close();process.exit(1);};
const relock=async()=>{await run(2);await page.waitForFunction(()=>window.zone.state.locked,null,{timeout:5000,polling:50}).catch(()=>fail('the mouse was not taken back'));};
/** goes to where the thing can be reached and looks at it; opens the doors on the way */
const goTo=async(id,reach=1.45)=>{const bad=[];let doors=0;
  for(let t=0;t<14;t++){
    const p=await page.evaluate(([id,reach,bad])=>{const [x,y,q]=T.spot(id),P={x,y,z:q};const r=T.way(P,(a,b,c)=>Math.hypot(a-x,c-q)<reach&&Math.hypot(a-x,c-q)>.45&&Math.hypot(a-x,b+1.69-y,c-q)<1.75&&T.see(P,a,b,c),new Set(bad));if(r)window.L=r.l;return r&&{n:r.n,len:r.l.length,k:r.k}},[id,reach,bad]);
    if(!p)await fail('no way to '+id);
    await page.keyboard.down('KeyW');const r=await page.evaluate(()=>T.follow(L));await page.keyboard.up('KeyW');await run(14);
    if(r.door){const a=await page.evaluate(at=>T.look(at),r.at);await tap('KeyE');await run(115);const s=await state();doors++;if(doors>9)await fail('cannot pass the door '+r.door+' '+JSON.stringify(a)+' '+s.notice);continue;}
    if(r.stuck){say('stuck on the way to',id,JSON.stringify(r));bad.push(p.k);await page.keyboard.down('KeyS');await run(30);await page.keyboard.up('KeyS');continue;}
    const a=await page.evaluate(id=>T.look(T.spot(id)),id);if(a.aimed===id){return;}bad.push(p.k);}
  await fail('could not look at '+id);};
const doc=async()=>{await run(4);await tap('KeyE');await relock();};
const need=async(what,f)=>{const s=await save();if(!f(s))await fail('expected: '+what);say(what);};
await shot('square');
await goTo('guardNote');await tap('KeyE');await need('read the note',s=>s.read.includes('guardNote'));await doc();
await goTo('switchKey');await shot('key');await tap('KeyE');await need('took the key',s=>s.items.includes('switchKey'));
await goTo('fuse');await shot('fuse');await tap('KeyE');await need('took the fuse',s=>s.items.includes('fuse'));
await goTo('socket',1.2);await tap('KeyE');await need('put the fuse in',s=>s.fuse);await shot('board');
await goTo('lever',1.2);await tap('KeyE',90);await run(30);await need('raised the switch',s=>s.power);
await goTo('board',2.4);await tap('KeyE');await need('read the code on the blackboard',s=>s.read.includes('board'));await doc();
/* the stairs are behind a lattice until the seventh shift: he is put above */await page.evaluate(()=>{const p=window.zone.w.pl;if(p.pos.y<3)p.place(55.8,3.64,-2,p.yaw)});await run(20);await goTo('pc',1.1);await tap('KeyE',130);await run(200);if(!(await state()).pcOn)await fail('the computer did not open');
for(const d of '0312'){await page.keyboard.press('Digit'+d);await run(4);}await run(30);await need('typed the code',s=>s.login);await shot('computer');await tap('KeyE');await run(120);await page.waitForTimeout(100);
await page.evaluate(()=>{const p=window.zone.w.pl;p.place(4,0,47,0)});await run(20);for(const n of [1,2,3]){await goTo('feeder'+n);await tap('KeyE',100);await run(20);await need('closed line box '+n,s=>s.feeders[n-1]);}
await shot('tram');
/* the stairs are behind a lattice until the seventh shift: he is put above */await page.evaluate(()=>{const p=window.zone.w.pl;if(p.pos.y<3)p.place(55.8,3.64,-2,p.yaw)});await run(20);await goTo('pc',1.1);await tap('KeyE',130);await run(200);if(!(await state()).pcOn)await fail('the computer did not open again');
const click=async id=>{const p=await page.evaluate(id=>T.glass(id),id);if(!p)return false;await page.mouse.down();await run(3);await page.mouse.up();await run(6);return true;};
if(!await page.evaluate(()=>!!window.zone.desk.find('piece:0')))await click('icon:map');
const turns=await page.evaluate(async()=>{const W=await import('/src/zone/wiring.ts'),b=window.zone.desk.board,arms=[...b.arms],R=[];
  const fits=i=>{const x=i%b.w,y=Math.floor(i/b.w),a=arms[i];if(x===0&&!!(a&8)!==(i===b.source))return false;if(x===b.w-1&&!!(a&2)!==b.outputs.includes(i))return false;if(y===0&&a&1||y===b.h-1&&a&4)return false;if(x>0&&!!(a&8)!==!!(arms[i-1]&2))return false;return!(y>0&&!!(a&1)!==!!(arms[i-b.w]&4))};
  const place=i=>{if(i===arms.length)return W.solved({...b,arms});for(let n=0;n<4;n++){R[i]=n;if(fits(i)&&place(i+1))return true;arms[i]=W.turn(arms[i])}return false};return place(0)?R:null});
if(!turns)await fail('the diagram could not be solved');
for(const [i,k] of turns.entries())for(let j=0;j<k;j++)if(!await click('piece:'+i))await fail('no piece '+i);
await need('joined the line on the diagram',s=>s.line);await shot('diagram');
await click('icon:gate');if(!await click('gate:open')){const ids=await page.evaluate(()=>window.zone.desk.hits.map(h=>h.id).join(' '));for(const id of ids.split(' ').filter(i=>/gate|open/i.test(i)&&!/^(icon|task|body|title|close|min|cam)/.test(i)))await click(id);}
await need('opened Gate 100',s=>s.gate);await run(60);await shot('gate-camera');await tap('KeyE');await run(120);await page.evaluate(()=>{const p=window.zone.w.pl;p.place(4,0,47,0)});await run(20);
if(end==='dark'){await goTo('lever',1.2);await tap('KeyE',90);await run(30);await need('switched the current off again',s=>s.cut);}
// out through the gate
{const p=await page.evaluate(()=>{const r=T.way({x:4,y:0,z:-69.4},(a,b,c)=>c<-69.1&&Math.abs(a-4)<4,new Set);if(r)window.L=r.l;return!!r});if(!p)await fail('no way through the gate');
 for(let i=0;i<6;i++){await page.keyboard.down('KeyW');const r=await page.evaluate(()=>T.follow(L));await page.keyboard.up('KeyW');if(r.door){await page.evaluate(at=>T.look(at),r.at);await tap('KeyE');await run(115);if(!await page.evaluate(()=>{const r=T.way({x:4,y:0,z:-69.4},(a,b,c)=>c<-69.1&&Math.abs(a-4)<4,new Set);if(r)window.L=r.l;return!!r}))await fail('no way');continue;}break;}}
await run(200);const s=await state();if(!s.ended)await fail('the end did not come');const text=(await page.locator('.zone-app').innerText()).split('\n').slice(0,3).join(' / ');say('the end:',text);
if(errors.length)await fail('errors in the console');say('ALL OK, minutes of play:',(await page.evaluate(()=>T.steps)/3600).toFixed(1));await b.close();
