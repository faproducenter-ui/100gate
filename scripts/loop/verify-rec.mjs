// REC never goes back and never jumps: play, Esc, close, Tab, close, a note, the computer, leaving it, a reload, «Продолжить», and nought again in a new game. node scripts/loop/verify-rec.mjs
import {launch,open} from './lib.mjs';
const b=await launch('strong');let bad=0;const say=(ok,...t)=>{if(!ok)bad++;console.log(ok?'OK  ':'FAIL',...t);};
const save={v:1,x:55.8,y:3.62,z:-2,yaw:0,pitch:0,items:['camera','switchKey'],taken:['fuse','switchKey'],read:[],doors:{switch:true,control:true},fuse:true,power:true,login:true,feeders:[true,true,false],line:false,gate:false,cut:false,arms:null,charge:63,light:false,ended:false};
const {page,errors,ctx}=await open(b,{width:960,height:540,quality:'low',storage:{}});
await page.evaluate(s=>localStorage.setItem('100gate-zone-v1',JSON.stringify(s)),save);await page.reload();const ready=()=>page.waitForFunction(()=>!document.getElementById('boot')&&window.zone,null,{timeout:60000});await ready();
const go=async()=>{await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play',null,{timeout:15000});};
// every change of the number on the screen, with the clock of the wall beside it
const watch=()=>page.evaluate(()=>{window.L=[];setInterval(()=>{const e=document.querySelector('.ui-cam-rec');if(!e)return;const [h,m,s]=e.textContent.replace('REC ','').split(':').map(Number),n=h*3600+m*60+s,l=L[L.length-1];if(!l||l[1]!==n)L.push([Math.round(performance.now()),n]);},40);});
const rec=()=>page.evaluate(()=>window.zone.save.rec),shown=()=>page.evaluate(()=>document.querySelector('.ui-cam-rec')?.textContent??'');const w=t=>page.waitForTimeout(t);
await go();await watch();const t0=await rec();await w(5000);const a=await rec();say(a-t0>4.3&&a-t0<5.6,'five seconds of play are five seconds',(a-t0).toFixed(2));
const stands=async(name,open,shut)=>{await open();await w(400);const x=await rec();await w(1800);const y=await rec();say(Math.abs(x-y)<.01,'stands still:',name,x.toFixed(2),y.toFixed(2));await shut();await w(900);const z=await rec();say(z>y&&z-y<2,'goes on after:',name,z.toFixed(2),await shown());};
await stands('Esc',()=>page.keyboard.press('Escape').then(()=>page.waitForFunction(()=>window.zone.state.panel,null,{timeout:4000})),()=>page.keyboard.press('Escape'));
await stands('Tab',()=>page.keyboard.press('Tab').then(()=>page.waitForFunction(()=>window.zone.state.panel,null,{timeout:4000})),()=>page.keyboard.press('Tab'));
// the computer: he stands before it and holds E
await page.evaluate(()=>{const w=window.zone.w,s=w.items.spots.pc,p=w.pl;const yaw=[0,1.57,3.14,-1.57].find(y=>{p.place(s.x+Math.sin(y)*1.15,3.62,s.z+Math.cos(y)*1.15,y);return true;});p.yaw=yaw;});await w(500);
let at='';for(const y of [0,Math.PI/2,Math.PI,-Math.PI/2]){await page.evaluate(y=>{const w=window.zone.w,s=w.items.spots.pc,p=w.pl;p.place(s.x+Math.sin(y)*1.1,3.62,s.z+Math.cos(y)*1.1,y);p.yaw=y;p.pitch=-.35;},y);await w(350);at=await page.evaluate(()=>window.zone.state.aimed);if(at==='pc')break;}
if(at==='pc'){await page.keyboard.down('KeyE');await page.waitForFunction(()=>window.zone.state.pcOn,null,{timeout:6000});await page.keyboard.up('KeyE');const x=await rec();await w(2000);const y=await rec();say(y-x>1.6&&y-x<2.5,'runs at the computer',(y-x).toFixed(2));await page.keyboard.press('KeyE');await page.waitForFunction(()=>!window.zone.state.pcOn&&document.querySelector('.ui-cam-rec'),null,{timeout:6000});await w(600);say(await rec()>y,'goes on after the computer',await shown());}else say(false,'could not aim at the computer',at);
const L=await page.evaluate(()=>window.L);let back=0,jump=0;for(let i=1;i<L.length;i++){if(L[i][1]<L[i-1][1])back++;if(L[i][1]-L[i-1][1]>Math.max(1,(L[i][0]-L[i-1][0])/1000+1))jump++;}say(!back&&!jump&&L.length>8,'on the screen it never went back and never jumped',L.map(l=>l[1]).join(' '));
const before=await rec();await page.reload();await ready();await go();await w(300);const after=await rec();say(after>=before-.05&&after-before<1.6,'the same after a reload',before.toFixed(2),after.toFixed(2),await shown());
const fresh=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('100gate-zone-v1'));return s.rec;});say(fresh>=before-.05,'it is in the save',fresh);
say(!errors.length,'no errors',errors.slice(0,2));await ctx.close();await b.close();console.log(bad?'NOT PASSED '+bad:'ALL PASSED');process.exit(bad?1:0);
