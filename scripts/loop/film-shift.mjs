// The start of the shift and gates 1-3 as a player sees and hears them, in real time, by real keys: node scripts/loop/film-shift.mjs <out.mp4> [first|3]    3: only gate 3
import {launch,open} from './lib.mjs';import {player} from './player.mjs';import {taps} from './tape.mjs';import {writeFileSync,rmSync} from 'node:fs';import {spawn,spawnSync} from 'node:child_process';
const [out,part='first']=process.argv.slice(2),b=await launch('strong'),old=b.newContext.bind(b);b.newContext=async o=>{const c=await old(o);await c.addInitScript(taps);
  await c.addInitScript(()=>{window.__rec=()=>{const r=new MediaRecorder(window.__sound().stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000}),p=[],t=Date.now();r.ondataavailable=e=>p.push(e.data);r.start(500);setInterval(()=>window.__sound(),200);window.__end=()=>new Promise(ok=>{r.onstop=async()=>{const u=new Uint8Array(await new Blob(p).arrayBuffer());let a='';for(let i=0;i<u.length;i+=32768)a+=String.fromCharCode(...u.subarray(i,i+32768));ok(btoa(a));};r.stop();});return t;};});return c;};
const three=part==='3',{page,errors}=await open(b,{width:1280,height:720,quality:'medium',seed:false,save:three?{x:50.9,y:.14,z:2.5,yaw:-1.57,pitch:0,items:['camera'],taken:[],read:[],charge:90,light:false,shift:{n:3,done:[],accu:{at:'shelf',x:0,z:0},scares:['light','hood','prints','step2'],fear:0}}:undefined});
const w=t=>page.waitForTimeout(t),t0=Date.now(),shift=()=>page.evaluate(()=>window.zone.save.shift),log=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',...a),until=(f,a,t=9000)=>page.waitForFunction(f,a,{timeout:t,polling:60}).then(()=>true).catch(()=>false);
if(three)await page.getByTestId('iso-continue').click();else{await page.getByTestId('iso-start').click();await until(()=>window.zone.state.mode==='film',null,20000);await w(900);await page.keyboard.press('Space');}
await until(()=>window.zone.state.mode==='play',null,20000);if(!await until(()=>window.zone.state.locked,null,2500)){await page.mouse.click(640,360);await until(()=>window.zone.state.locked);}
await page.evaluate(player,true);
// the picture goes straight into the film, 30 a second by the clock of the browser
const FF=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-c:v','libx264','-crf','25','-preset','veryfast','-pix_fmt','yuv420p',out+'.v.mp4'],{stdio:['pipe','inherit','inherit']});
const cdp=await page.context().newCDPSession(page);let last=null,start=0,n=0,count=0;const put=t=>{while(last&&start+n/30<t){FF.stdin.write(last);n++;}};
cdp.on('Page.screencastFrame',f=>{const t=f.metadata.timestamp;start||=t;put(t);last=Buffer.from(f.data,'base64');count++;void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
await cdp.send('Page.startScreencast',{format:'jpeg',quality:84,maxWidth:1280,maxHeight:720,everyNthFrame:1});const heard=await page.evaluate(()=>window.__rec());
const look=async(p,t=900,speed=4)=>{await page.evaluate(([p,s])=>{LIVE.path=null;LIVE.speed=s;LIVE.aim=typeof p==='string'?T.spot(p):p},[p,speed]);await w(t);};
const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k),E=()=>page.keyboard.press('KeyE',{delay:70});
const walk=async(p,{near=.35,id,run=false}={})=>{if(id&&await page.evaluate(id=>window.zone.state.aimed===id,id))return true;const bad=[];for(let t=0;t<9;t++){
  const ok=await page.evaluate(([p,near,id,bad])=>{const W=window.zone.w,q=W.cam.position.clone(),P=id?(([x,y,z])=>({x,y,z}))(T.spot(id)):p,R=id?W.roomOf(q.set(P.x,P.y,P.z)):'';const r=T.way(P,(a,y,c)=>{const d=Math.hypot(a-P.x,c-P.z);return id?d<near&&d>.6&&T.see(P,a,y,c)&&W.roomOf(q.set(a,y+1,c))===R:d<near},new Set(bad));if(!r)return false;LIVE.i=0;LIVE.done=LIVE.stuck=false;LIVE.door='';LIVE.path=r.l;return r.k},[p,near,id,bad]);
  if(!ok){log('no way to',id??JSON.stringify(p));return false;}
  await until(()=>LIVE.off<.7,null,2500);if(run)await down('ShiftLeft');await down('KeyW');await until(()=>LIVE.done||LIVE.stuck||LIVE.door||window.zone.run.back>0,null,60000);await up('KeyW');await up('ShiftLeft');
  const s=await page.evaluate(()=>({done:LIVE.done,door:LIVE.door,at:LIVE.doorAt}));if(s.door){await look(s.at,500);await E();await w(900);continue;}
  if(process.env.WHY&&!s.done)log('stuck',JSON.stringify(s));if(!s.done){await down('KeyS');await w(350);await up('KeyS');continue;}
  if(!id)return true;await look(id,700);if(await until(id=>window.zone.state.aimed===id,id,1200))return true;bad.push(ok);if(process.env.WHY)log(id,'try',t,JSON.stringify(await page.evaluate(()=>({p:window.zone.w.pl.pos.toArray().map(v=>+v.toFixed(2)),here:window.zone.w.here,yaw:+window.zone.w.pl.yaw.toFixed(2),pitch:+window.zone.w.pl.pitch.toFixed(2),aimed:window.zone.state.aimed,off:+LIVE.off.toFixed(3),end:LIVE.path?.at(-1),aim:LIVE.aim}))));}
  log('did not come to',id);return false;};
const hold=async(id,done)=>{for(let i=0;i<5;i++){await look(id,350);await down('KeyE');await until(([d])=>window.zone.save.shift.done.includes(d)||d==='lift'&&window.zone.save.shift.accu.at==='hand',[done],5200);await up('KeyE');const s=await shift();if(s.done.includes(done)||done==='lift'&&s.accu.at==='hand')return;}log('held in vain',id);};
const breathe=async n=>{for(let i=0;i<n;i++){await down('KeyV');await w(2250);await up('KeyV');await w(2750);}};
const lock=async n=>{const [x,z]=n===2?[54-(5.40-1.5),4-1.5]:[54+1.8,4+22.6];await walk({x,y:.2,z},{near:.3});await w(700);log('gate',n,await until(n=>window.zone.save.shift.n===n,n,9000));await w(3000);};
const order=async()=>{await walk(0,{id:'order',near:1.3});await E();await w(3400);await down('KeyR');await w(2600);await up('KeyR');await w(500);};
if(!three){
  await w(1500);await walk(0,{id:'bell',near:1.4});log('at the door');await E();await w(1500);await look('porchNote',800);await E();await w(5200);await E();await until(()=>window.zone.state.locked,null,3000);await w(1500);
  await look([46,1.6,14],1600);await walk(0,{id:'clamp0',near:1.5});log('at the car');await w(1600);await hold('clamp0','clamp0');await walk(0,{id:'clamp1',near:1.5});await hold('clamp1','radio');await w(4200);
  await walk(0,{id:'accu',near:1.5});await hold('accu','lift');log('carries');
  // half of the way, he stops and looks back
  {const to=await page.evaluate(()=>{const P=(([x,y,z])=>({x,y,z}))(T.spot('shelf')),r=T.way(P,(a,y,c)=>{const d=Math.hypot(a-P.x,c-P.z);return d<1.5&&d>.7&&T.see(P,a,y,c)},new Set);window.WAY=r.l;return r.l.length});
   const leg=async(a,e)=>{await page.evaluate(([a,e])=>{LIVE.i=0;LIVE.done=LIVE.stuck=false;LIVE.path=WAY.slice(a,e)},[a,e]);await until(()=>LIVE.off<.6,null,2500);await down('KeyW');await until(()=>LIVE.done||LIVE.stuck||window.zone.save.shift.accu.at!=='hand',null,45000);await up('KeyW');};
   await leg(0,Math.floor(to*.62));await w(2300);await page.evaluate(()=>{const p=window.zone.w.pl.pos,q=WAY[Math.max(0,WAY.findIndex(c=>Math.hypot(c[0]-p.x,c[2]-p.z)<.5)-14)];LIVE.path=null;LIVE.speed=3;LIVE.aim=[q[0],.1,q[2]]});await w(3600);log('looked back, prints',await page.evaluate(()=>window.zone.w.place.prints.count));
   if((await shift()).accu.at==='hand')await leg(Math.floor(to*.62),to);
   while((await shift()).accu.at!=='shelf'){const s=await shift();if(s.accu.at==='ground'){log('rests');await w(3200);await walk(0,{id:'accu',near:1.5});await hold('accu','lift');}
     await page.evaluate(()=>{const P=(([x,y,z])=>({x,y,z}))(T.spot('shelf')),r=T.way(P,(a,y,c)=>{const d=Math.hypot(a-P.x,c-P.z);return d<1.4&&d>.6&&T.see(P,a,y,c)},new Set);window.WAY=r.l});await leg(0,999);await look('shelf',700);if(await until(()=>window.zone.state.aimed==='shelf',null,900)){await E();await w(500);}if(Date.now()-t0>4e5)break;}}
  log('on the shelf');for(const i of [0,1]){await walk(0,{id:'wire'+i,near:1.4});await hold('wire'+i,'wire'+i);}
  await walk(0,{id:'bell',near:1.4});await hold('bell','ring');await w(6500);await lock(2);await order();log('order 2');
  await walk(0,{id:'hallSwitch',near:1.4});await hold('hallSwitch','lamps');await look([54+1.8,1.6,24],3600,2.2);await walk(0,{id:'gateB',near:1.5});await hold('gateB','gate');await w(1500);await lock(3);}
else await w(1200);
await order();log('order 3');await walk(0,{id:'keyBox',near:1.4});await w(500);await E();await w(2500);await walk(0,{id:'key3',near:1.5});await E();log('key');await w(3000);
// he looks out: the lamps go out towards him
await page.evaluate(()=>{const d=window.zone.w.leafOf.canteen;d.place(window.Q=window.zone.w.cam.position.clone())});await walk({x:55.9,y:.2,z:4-18.9},{near:.4});await look([55.8,1.5,24],5200,2.4);log('dark',await page.evaluate(()=>window.zone.run.outside));await w(1200);
await breathe(3);await w(1800);log('light',(await shift()).scares.join(' '));await look([55.8,1.0,4-10],1500,2);await w(1500);
await walk(0,{id:'gateB',near:1.5});await hold('gateB','gate');await w(1500);{await walk({x:54+1.8,y:.2,z:4+22.6},{near:.3});await w(700);log('gate 4',await until(()=>window.zone.save.shift.n===4,null,9000));}
await until(()=>document.querySelector('[data-testid=zone-later]'),null,9000);await w(3500);
const audio=await page.evaluate(()=>window.__end());await cdp.send('Page.stopScreencast');put(start+(Date.now()/1000-start));const at0=start;await b.close();FF.stdin.end();await new Promise(ok=>FF.on('close',ok));writeFileSync(out+'.webm',Buffer.from(audio,'base64'));
const off=heard/1000-at0;const r=spawnSync('ffmpeg',['-v','error','-y','-i',out+'.v.mp4','-itsoffset',off.toFixed(3),'-i',out+'.webm','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','128k','-af','volume=5dB,alimiter=limit=.9','-shortest','-movflags','+faststart',out],{stdio:'inherit'});rmSync(out+'.v.mp4');rmSync(out+'.webm');
log('pictures a second',(count/(n/30)).toFixed(0),'length',(n/30).toFixed(0),'errors',errors.length,errors.slice(0,3).join(' | '));process.exit(r.status);
