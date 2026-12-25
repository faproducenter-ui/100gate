// The menu in the running game, with real keys: every sheet, that nothing crosses anything, sizes and languages.
// node scripts/loop/verify-menu.mjs <folder for pictures> [WxH,WxH..] [ru|en] [text scale]
import {launch,open} from './lib.mjs';import {mkdirSync} from 'node:fs';
const [out,sizes='1920x1080',lang='ru',ts='1']=process.argv.slice(2);mkdirSync(out,{recursive:true});let bad=0;const say=(ok,t)=>{if(!ok)bad++;console.log(ok?'OK  ':'FAIL',t);};
const phone=sizes.startsWith('844'),b=await launch('strong');
const save={v:1,x:51.2,y:3.62,z:-9,yaw:.6,pitch:-.05,items:['camera','tape','battery'],taken:['tape1','tape2','tape4','fuse','switchKey','battery1'],read:['guardNote'],doors:{switch:true,control:true},fuse:true,power:true,login:true,feeders:[true,false,false],line:false,gate:false,cut:false,arms:null,charge:71,light:true,ended:false};
const [w0,h0]=sizes.split(',')[0].split('x').map(Number),{page:p,errors}=await open(b,{save,width:w0,height:h0,mobile:phone,storage:{'100gate-endings-v1':['loop'],'100gate.isometric.settings.v1':{quality:'medium',picked:true,ambient:false,lang,textScale:+ts,bright:1}}});
/** what is cut off, what lies on what */
const cross=()=>p.evaluate(()=>{const R=e=>e.getBoundingClientRect(),named=[['logo','.pm-logo'],['goal','.pm-goal'],['ask','.pm-ask'],['pause','.pm-osd'],['sheet','.pm-open'],['title','.pm-end h2'],['text','.pm-end>p']].flatMap(([n,q])=>[...document.querySelectorAll(q)].filter(e=>R(e).width).map(e=>[n,R(e)]));
  for(const e of document.querySelectorAll('.pm-list button span'))named.push([e.textContent,R(e)]);const o=[];
  for(const [n,a] of named)if(a.left<0||a.top<-1||a.right>innerWidth+1||a.bottom>innerHeight+1)o.push(n+' is cut off');
  for(let i=0;i<named.length;i++)for(let j=i+1;j<named.length;j++){const [n,a]=named[i],[m,c]=named[j],x=Math.min(a.right,c.right)-Math.max(a.left,c.left),y=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);if(x>1&&y>(n[0]===n[0].toUpperCase()&&m[0]===m[0].toUpperCase()?4:1))o.push(n+' on '+m);}
  for(const e of document.querySelectorAll('.pm-row,.pm-scroll,.pm-pick b,.pm-goal,.pm-panel footer'))if(e.scrollWidth>e.clientWidth+2)o.push('too wide: '+e.textContent.slice(0,30));
  if(innerHeight<560)for(const e of document.querySelectorAll('.pm-list button,.pm-row:not(.pm-fixed),.pm-panel footer button'))if(R(e).height<43.5)o.push('small for a finger: '+e.textContent.slice(0,20));return o;});
const panel=()=>p.evaluate(()=>zone.state.panel),shot=async n=>{await p.waitForTimeout(450);const c=await cross();say(!c.length,`${n} ${c.slice(0,4).join('; ')}`);await p.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:88});};
const key=async(k,wait=70)=>{await p.keyboard.press(k);await p.waitForTimeout(wait);};
await p.waitForSelector('.ui-title');await p.waitForTimeout(600);
const S=()=>p.viewportSize().width+'x'+p.viewportSize().height+(ts==='1'?'':'-'+ts)+(lang==='ru'?'':'-'+lang);
await p.evaluate(()=>document.querySelector('[data-testid=iso-title-settings]').click());await p.waitForSelector('.pm',{timeout:4000});await shot(`${S()}-title-settings`);await key('Escape',300);say(await p.locator('.pm').count()===0,'Esc closes the settings of the title');
await p.evaluate(()=>document.querySelector('[data-testid=iso-start]').click());await p.waitForSelector('.pm-ask',{timeout:4000});await shot(`${S()}-new`);say(await p.evaluate(()=>document.activeElement.textContent)===(lang==='ru'?'Назад':'Back'),'a new game is not chosen by itself');await key('Enter',300);
await p.evaluate(()=>document.querySelector('[data-testid=iso-continue]').click());await p.waitForFunction(()=>zone.state.mode==='play',null,{timeout:9000});await p.waitForTimeout(1600);
for(const size of sizes.split(',')){
  const [width,height]=size.split('x').map(Number);await p.setViewportSize({width,height});await p.waitForTimeout(400);
  await key('Escape',50);if(await panel()!=='pause')await key('Escape');await p.waitForSelector('.pm-osd',{timeout:3000});await shot(`${S()}-pause`);
  await key('KeyS');await key('Enter',120);say(await panel()==='task','S and Enter open the task');await shot(`${S()}-task`);
  await key('Escape');say(await panel()==='pause','Esc goes back to the words');await key('ArrowDown');await key('Enter',150);say(await panel()==='settings','the arrow and Enter open the settings');await shot(`${S()}-settings`);
  // down to the brightness, one step brighter, to the last row, the licences
  const row=()=>p.evaluate(()=>document.activeElement.closest('.pm-row')?.textContent??document.activeElement.textContent);
  const down=async(re)=>{for(let i=0;i<30&&!re.test(await row());i++)await key('ArrowDown',15);return re.test(await row());};
  say(await down(/^Яркость|^Brightness/),'the rows are walked with keys');const b0=await p.evaluate(()=>+document.activeElement.value);await key('ArrowRight');say(await p.evaluate(()=>+document.activeElement.value)>b0,'the right arrow makes it brighter');await key('ArrowLeft');
  say(await down(/^Лицензии|^Licences/),'the last row is reached');await shot(`${S()}-settings-end`);await key('Enter',150);say(await panel()==='credits','the licences open');await shot(`${S()}-licences`);await key('Escape');say(await panel()==='settings','Esc goes back to the settings');await key('Escape');
  await key('ArrowDown');await key('Enter',150);say(await panel()==='controls','the controls open');
  if(!phone){await key('Enter');await key('KeyS',150);await shot(`${S()}-controls`);say(await p.locator('[data-clash=true]').count()===1,'a taken key shows by what');await key('KeyT');say(await p.evaluate(()=>JSON.parse(localStorage['100gate.isometric.settings.v1']).keys.up)==='KeyT','a free key is taken');await key('Enter');await key('KeyW');}else await shot(`${S()}-controls`);
  await key('Escape');await key('Escape',400);say(await panel()===null,'Esc goes back to the game');
}
if(!phone){
  // the world is not drawn under the menu
  await key('Escape',300);const n=await p.evaluate(async()=>{const a=zone.w.n;await new Promise(r=>setTimeout(r,500));return zone.w.n-a;});say(n===0,`frames of the world drawn under the menu: ${n}`);
  await p.locator('[data-testid=iso-resume]').click();await p.waitForTimeout(500);say(await panel()===null&&await p.evaluate(async()=>{const a=zone.w.n;await new Promise(r=>setTimeout(r,400));return zone.w.n-a;})>3,'a click goes back, the world is drawn again');
}
await p.evaluate(()=>{const s=zone.save;zone.save={...s,read:[]};});
say(!errors.length,'no errors '+errors.slice(0,3).join(' | '));console.log(bad?bad+' BAD':'ALL OK');await b.close();process.exit(bad?1:0);
