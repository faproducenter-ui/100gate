// The start of the shift and the first gates, by real keys: node scripts/loop/gates-bot.mjs [calm|run] [folder for pictures]     BASE=<url of the dev server>
// calm: breathes when he is told to. run: always runs and never breathes. Both must come through, and nobody may hang.
import {launch,open} from './lib.mjs';import {player} from './player.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [how='calm',out='']=process.argv.slice(2),t0=Date.now();if(out)mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page,errors}=await open(b,{width:960,height:540,quality:'medium',storage:{'100gate-zone-v1':{v:1}}});
const T_=()=>page.evaluate(()=>(T.steps/60).toFixed(0)).catch(()=>0),say=async(...a)=>console.log(how,((Date.now()-t0)/1000).toFixed(0)+'s',(await T_())+' game s',...a);
const old=await page.evaluate(()=>document.querySelector('.ui-old')?.textContent??'');console.log(old?'OK   the player is told that the old game does not fit':'FAIL no word about the old save');
await page.getByTestId('iso-start').click();await page.waitForFunction(()=>window.zone.state.mode==='film',null,{timeout:20000});await page.waitForTimeout(900);await page.keyboard.press('Space');
await page.waitForFunction(()=>window.zone.state.mode==='play'&&window.zone.state.locked,null,{timeout:20000}).catch(async()=>{await page.mouse.click(480,270);await page.waitForFunction(()=>window.zone.state.locked,null,{timeout:5000})});
await page.evaluate(player);
await page.evaluate(()=>{window.LOG=[];let was='',f=0,here='';const st=window.zone.step;let n=0;T.watch=()=>{const s=window.zone.state,r=window.zone.run,k=s.notice;if(k&&k!==was)LOG.push('   · '+k);was=k;if(r.n.fear>f+9)LOG.push('   fear '+Math.round(r.n.fear)+' ('+window.zone.w.here+')');f=r.n.fear;const h=window.zone.w.here;if(h!==here){LOG.push('   → '+(h||'outside'));here=h}};const run=T.run;T.run=k=>{for(let i=0;i<k;i++){run(1);T.watch()}}});
const run=n=>page.evaluate(n=>T.run(n),n),state=()=>page.evaluate(()=>window.zone.state),save=()=>page.evaluate(()=>window.zone.save),shift=async()=>(await save()).shift;let pics=0;
const log=async()=>{for(const l of await page.evaluate(()=>LOG.splice(0)))console.log(l);};
const shot=async name=>{if(!out)return;writeFileSync(`${out}/${how}-${String(++pics).padStart(2,'0')}-${name}.jpg`,Buffer.from((await page.evaluate(()=>T.shot())).split(',')[1],'base64'));};
const tap=async(code,n=4)=>{await page.keyboard.down(code);await run(n);await page.keyboard.up(code);await run(3);};
const fail=async why=>{await log();await say('FAIL',why,JSON.stringify(await state()).slice(0,400),JSON.stringify(await shift()),JSON.stringify(await page.evaluate(()=>({p:window.zone.w.pl.pos,here:window.zone.w.here,a:Object.fromEntries(Object.entries(window.zone.w.place.doors).map(([k,d])=>[k,+d.angle.toFixed(2)]))}))),errors.slice(0,3).join(' | '));await shot('fail');await b.close();process.exit(1);};
const relock=async()=>{await run(2);await page.waitForFunction(()=>window.zone.state.locked,null,{timeout:5000,polling:50}).catch(()=>fail('the mouse was not taken back'));};
/** to a place in the world; `look`: a thing that has to be looked at from there */
const go=async(p,{near=.35,id,walk=false}={})=>{const bad=[];let doors=0,downs=0;
  for(let t=0;t<16;t++){
    const r=await page.evaluate(([p,near,id,bad])=>{const P=id?(([x,y,z])=>({x,y,z}))(T.spot(id)):p;const W=window.zone.w,q=W.cam.position.clone(),R=W.roomOf(q.set(P.x,P.y,P.z));const r=T.way(P,(a,y,c)=>{const d=Math.hypot(a-P.x,c-P.z);return id?d<near&&d>.45&&T.see(P,a,y,c)&&W.roomOf(q.set(a,y+1,c))===R:d<near},new Set(bad));if(r)window.L=r.l;return r&&{k:r.k,len:r.l.length*.25}},[p,near,id,bad]);
    if(!r)await fail('no way to '+(id??JSON.stringify(p)));
    if(how==='run'&&!walk)await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyW');const f=await page.evaluate(()=>T.follow(L));await page.keyboard.up('KeyW');await page.keyboard.up('ShiftLeft');await run(8);
    if(f.door){await page.evaluate(at=>T.look(at),f.at);await tap('KeyE');await run(100);if(++doors>7)await fail('cannot pass the door '+f.door);continue;}
    if(f.stuck){await say('stuck on the way to',id??'',JSON.stringify(f));bad.push(r.k);await page.keyboard.down('KeyS');await run(30);await page.keyboard.up('KeyS');continue;}
    if(!id)return;const a=await page.evaluate(id=>T.look(T.spot(id)),id);if(a.aimed===id)return;bad.push(r.k);}
  await fail('could not come to '+(id??''));};
const need=async(what,f)=>{const s=await shift();await log();if(!f(s))await fail('expected: '+what);await say('OK  ',what,'fear',Math.round(s.fear),'pulse',await page.evaluate(()=>window.zone.run.pulse));};
const has=(s,d)=>s.done.includes(d);
/** holds the key until it is done; a frightened hand slips and tries again */
const hold=async(id,ok)=>{for(let i=0;i<8;i++){await page.keyboard.down('KeyE');await run(200);await page.keyboard.up('KeyE');await run(4);if(ok(await shift()))return;await page.evaluate(id=>T.look(T.spot(id)),id);}await fail('held '+id+' in vain');};
await shot('start');
await go(0,{id:'bell',near:1.4});await tap('KeyE');await need('the bell is dead',s=>has(s,'bell'));
await page.evaluate(()=>T.look(T.spot('porchNote')));await shot('porch');await tap('KeyE');await run(160);await tap('KeyE');await relock();await need('read the note',s=>has(s,'note'));
await go(0,{id:'clamp0',near:1.5});await shot('hood');await need('the lid is open',s=>s.scares.includes('hood'));await hold('clamp0',s=>has(s,'clamp0'));
if((await page.evaluate(()=>T.look(T.spot('clamp1')))).aimed!=='clamp1')await go(0,{id:'clamp1',near:1.5});await hold('clamp1',s=>has(s,'clamp1'));await run(200);await need('the clamps are off, the lamp is out',s=>has(s,'radio'));
if((await page.evaluate(()=>T.look(T.spot('accu')))).aimed!=='accu')await go(0,{id:'accu',near:1.5});await hold('accu',s=>s.accu.at==='hand');await shot('carry');
// the load: at most two stops
{let stops=0;const from=await page.evaluate(()=>T.steps);for(;;){const s=await shift();if(s.accu.at==='shelf')break;
  if(s.accu.at==='ground'){if(++stops>3)await fail('too many stops with the load');await page.evaluate(()=>{const p=window.zone.w.pl;T.look([p.pos.x+Math.sin(p.yaw)*6,1.2,p.pos.z+Math.cos(p.yaw)*6],160)});await run(60);await shot('prints');await run(240);await go(0,{id:'accu',near:1.5,walk:true});await hold('accu',s=>s.accu.at==='hand');}
  const r=await page.evaluate(()=>{const P=(([x,y,z])=>({x,y,z}))(T.spot('shelf'));const w=T.way(P,(a,y,c)=>{const d=Math.hypot(a-P.x,c-P.z);return d<1.4&&d>.6&&T.see(P,a,y,c)},new Set);window.L=w.l;return w.l.length});
  await page.keyboard.down('KeyW');await page.evaluate(()=>{const l=L;for(const [i,p] of l.entries()){if(window.zone.save.shift.accu.at!=='hand')break;if(i%6&&i!==l.length-1)continue;const was=T.steps;T.follow(l.slice(Math.max(0,i-6),i+1));if(T.steps-was>60*20)break}});await page.keyboard.up('KeyW');await run(6);
  if((await shift()).accu.at==='hand'){const a=await page.evaluate(()=>T.look(T.spot('shelf')));if(a.aimed==='shelf'){await tap('KeyE');}else await fail('the shelf is not offered: '+a.aimed);}
  await log();}
 await say('OK   the load is on the shelf, stops:',stops,'seconds:',await page.evaluate(f=>((T.steps-f)/60).toFixed(0),from));}
for(const id of ['wire0','wire1']){if((await page.evaluate(id=>T.look(T.spot(id)),id)).aimed!==id)await go(0,{id,near:1.4});await hold(id,s=>has(s,id));}
if((await page.evaluate(()=>T.look(T.spot('bell')))).aimed!=='bell')await go(0,{id:'bell',near:1.4});await hold('bell',s=>has(s,'ring'));await run(60);await shot('ring');await run(300);await need('the door is open',s=>has(s,'ring'));
/** out of one lock into the next */
const lock=async n=>{const at=await page.evaluate(()=>window.zone.w.here==='lockb'||window.zone.save.shift.n>1?0:1);
  const p=await page.evaluate(()=>{const n=window.zone.save.shift.n,q=n===1?[-1.5,5.40-1.5]:[21.10+1.5,-1.8];return{x:54-q[1],y:.2,z:4+q[0]}});await go(p,{near:.28,walk:true});await run(260);const s=await shift();if(s.n!==n)await fail('no new gate after the lock');await shot('lock'+n);await run(200);
  await go(0,{id:'order',near:1.3,walk:true});await tap('KeyE');await run(40);await page.keyboard.down('KeyR');await run(50);if(!await page.evaluate(()=>document.querySelector('.ui-sheet')?.dataset.up==='true'))await fail('the order does not come up');if(out)await page.screenshot({path:`${out}/${how}-${String(++pics).padStart(2,'0')}-order${n}.jpg`,type:'jpeg',quality:85});await page.keyboard.up('KeyR');await run(120);await need('took the order of gate '+n,s=>has(s,'order'));};
await lock(2);
await go(0,{id:'hallSwitch',near:1.4});await shot('switch');await hold('hallSwitch',s=>has(s,'lamps'));await run(120);await shot('lamps');
await go(0,{id:'gateB',near:1.5});await shot('gate2');await need('came to the gate',s=>has(s,'walk'));await hold('gateB',s=>has(s,'gate'));await run(150);await need('gate 2 is open',s=>has(s,'gate'));
await lock(3);
await go(0,{id:'keyBox',near:1.4});await shot('keybox');await tap('KeyE');await need('the hook is empty',s=>has(s,'cabinet'));
await go(0,{id:'key3',near:1.5});await shot('key3');await tap('KeyE');await need('took the key',s=>has(s,'key'));
await run(620);await log();await shot('dark');
if(how==='calm'){for(let i=0;i<9&&!(await shift()).scares.includes('lit');i++){await page.keyboard.down('KeyV');await run(135);await page.keyboard.up('KeyV');await run(170);}await need('three breaths: the light is back',s=>s.scares.includes('lit'));await run(80);}
await go(0,{id:'gateB',near:1.5});await shot('gate3');await hold('gateB',s=>has(s,'gate'));await run(150);await need('gate 3 is open',s=>has(s,'gate'));
{const p=await page.evaluate(()=>({x:54+1.8,y:.2,z:4+22.6}));await go(p,{near:.28,walk:true});await run(420);const s=await shift();await log();if(s.n!==4)await fail('not at gate 4');const later=await page.evaluate(()=>{window.requestAnimationFrame;return !!document.querySelector('[data-testid=zone-later]')});console.log(later?'OK   it is said that the rest is not built yet':'FAIL no last card');await say('caught:',s.caught,'scares:',s.scares.join(' '),'errors:',errors.length,errors.slice(0,3).join(' | '));if(out)await page.screenshot({path:`${out}/${how}-99-later.jpg`,type:'jpeg',quality:85});}
await b.close();
