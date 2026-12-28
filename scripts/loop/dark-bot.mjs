// What saves a player in the dark corridor of gate 3, by real keys: node scripts/loop/dark-bot.mjs [folder]
// caught: stands and waits, is caught, gets the game back within 2.5 s, stamps kept. hold: shuts himself in and holds the door. quiet: shut in, sits, makes no sound. open: shut in, does nothing, is caught.
import {launch,open} from './lib.mjs';import {player} from './player.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.argv[2]??'',b=await launch('strong');if(out)mkdirSync(out,{recursive:true});let bad=0;
const line=(ok,...a)=>{if(!ok)bad++;console.log(ok?'OK  ':'FAIL',...a);};
for(const how of (process.argv[3]??'caught,hold,quiet,open').split(',')){
  const {page,errors}=await open(b,{width:640,height:360,quality:'low',save:{x:55.8,y:.14,z:-2,yaw:0,pitch:0,items:['camera'],taken:[],read:[],charge:90,light:false,shift:{n:3,done:['order','cabinet','key'],scares:['light','hood','prints','!dark'],fear:20}}});
  const T=(f,a)=>page.evaluate(f,a),run=n=>T(n=>window.T.run(n),n),shift=()=>T(()=>window.zone.save.shift);
  await page.getByTestId('iso-continue').click({timeout:20000});
  await page.waitForFunction(()=>window.zone.state.mode==='play',null,{timeout:20000});await page.mouse.click(320,180);await page.waitForFunction(()=>window.zone.state.locked,null,{timeout:6000}).catch(()=>{});
  await T(player);const say=[];const note=async()=>{const n=await T(()=>window.zone.state.notice);if(n&&n!==say.at(-1))say.push(n);};
  // he stands in the corridor, before the door of the workshop, and the lamps are out
  await T(()=>{const w=window.zone.w,d=w.leafOf.workshop;window.D=d;w.pl.place(54+1.8,.14,d.o.position.z+.45,Math.PI/2);d.set(1.6);window.zone.run.outside='dark';window.zone.run.t=9;});
  await run(330);let walker=await T(()=>!!window.zone.run.walker);line(walker,how,'somebody follows him in the dark');
  if(how==='caught'){let t=0;while(!(await T(()=>window.zone.run.back>0))&&t++<120)await run(10);let k=0;while(await T(()=>window.zone.run.back>0)&&k++<400)await run(1);const s=await shift();line(t<120&&s.caught===1,how,'caught after',(t/6).toFixed(1),'s; the game is his again after',(k/60).toFixed(2),'s');line(k/60<=2.5&&s.done.join()==='order,cabinet,key',how,'stamps kept:',s.done.join(' '),'fear',s.fear);await run(200);line(!(await T(()=>window.zone.run.back>0)),how,'nothing touches him for the first seconds');}
  else{
    // into the room and shut the door with all his strength
    await T(()=>{const w=window.zone.w,p=D.o.position;w.pl.place(p.x+1.0,.14,p.z+.45,0);const q=D.place(w.cam.position.clone());window.T.look([q.x,1.1,q.z]);});await run(6);
    const room=await T(()=>window.zone.w.here);await page.keyboard.down('ShiftLeft');await T(()=>window.T.look(D.place(window.zone.w.cam.position.clone()).toArray()));await page.keyboard.press('KeyE');await run(40);await page.keyboard.up('ShiftLeft');
    line(room==='workshop'&&await T(()=>D.angle===0),how,'the door is slammed; he is in',room);
    if(how==='quiet')await page.keyboard.down('KeyC');
    await T(()=>window.T.look(D.place(window.zone.w.cam.position.clone()).toArray()));
    let held=false,t=0,end='';for(;t<160;t++){await run(10);await note();const s=await T(()=>({p:window.zone.run.pushed,w:!!window.zone.run.walker,gone:window.zone.run.walker?.gone,back:window.zone.run.back,st:window.zone.run.n.strength}));
      if(s.p&&how==='hold'&&!held){held=true;await T(()=>window.T.look(D.place(window.zone.w.cam.position.clone()).toArray()));await page.keyboard.down('KeyE');if(out)writeFileSync(`${out}/hold.jpg`,Buffer.from((await T(()=>window.T.shot())).split(',')[1],'base64'));}
      if(s.back>0){end='caught';break;}if(!s.w){end='it left, strength '+Math.round(s.st);break;}}
    await page.keyboard.up('KeyE');line(how==='open'?end==='caught':end.startsWith('it left'),how,'→',end||'nothing in '+(t/6|0)+' s','|',say.join(' / '));
  }
  line(!errors.length,how,'errors',errors.slice(0,2).join(' | '));await page.close();}
await b.close();process.exit(bad?1:0);
