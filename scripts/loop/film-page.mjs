// The opening film in the real page, started from the menu with real keys: whole, or skipped at given seconds.
// node scripts/loop/film-page.mjs <outdir> <full|s1,s2,...>
import {launch,open} from './lib.mjs';import {mkdirSync} from 'node:fs';
const [out,what='1,25,50']=process.argv.slice(2);mkdirSync(out,{recursive:true});let bad=0;
const pic=(p,n)=>p.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:80});
const state=p=>p.evaluate(()=>{const z=window.zone,w=z.w,c=w.cam;return{mode:z.state.mode,t:+z.state.filmT.toFixed(2),x:+c.position.x.toFixed(2),z:+c.position.z.toFixed(2),fov:+c.fov.toFixed(1),wi:w.wi,bar:document.querySelector('.ui-card')?.textContent??''};});
async function start(){
  const b=await launch('strong'),{page,errors}=await open(b,{quality:'medium',width:1280,height:720});
  await page.waitForTimeout(1200);await page.locator('button',{hasText:/Новая игра/i}).first().click({timeout:6000}).catch(()=>page.mouse.click(340,372));
  await page.waitForFunction(()=>window.zone.state.mode==='film'&&window.zone.state.filmT>.05,null,{timeout:40000}).catch(async()=>{errors.push('the film did not start: '+JSON.stringify(await state(page)));await pic(page,'nostart');});
  return{b,page,errors};
}
async function skip(at){
  const {b,page,errors}=await start();await page.waitForFunction(a=>window.zone.state.filmT>=a,at,{timeout:80000}).catch(()=>errors.push('never came to '+at));
  const t=(await state(page)).t;await page.keyboard.press('Space');await page.waitForTimeout(1200);const card=await state(page);await pic(page,`skip${at}`);await page.waitForTimeout(3600);const s=await state(page);await pic(page,`skip${at}-play`);
  const ok=s.mode==='play'&&Math.hypot(s.x-6.2,s.z-57.5)<.3&&card.bar.length>20&&!errors.length;if(!ok)bad++;console.log(ok?'OK  ':'FAIL',`skip at ${t}`,JSON.stringify(card),JSON.stringify(s),errors.slice(0,3).join(' | ').slice(0,400));await b.close();
}
async function full(){
  const {b,page,errors}=await start();
  // how long each picture takes, and the greatest jump of the camera between two pictures in the last seconds
  await page.evaluate(()=>{const g=window.__g={d:[],jump:0,late:[]};let last=performance.now(),p;const f=()=>{const n=performance.now(),z=window.zone,t=z.state.filmT;g.d.push(n-last);if(n-last>120)g.late.push([+t.toFixed(1),Math.round(n-last)]);last=n;const c=z.w.cam;if(t>59){const q=[c.position.x,c.position.y,c.position.z];if(p)g.jump=Math.max(g.jump,Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]));p=q;}requestAnimationFrame(f);};requestAnimationFrame(f);});
  for(const t of [3,14,30,34,47,58,61]){await page.waitForFunction(a=>window.zone.state.filmT>=a||window.zone.state.mode!=='film',t,{timeout:60000});await pic(page,`full${t}`);}
  await page.waitForFunction(()=>window.zone.state.mode!=='film',null,{timeout:30000}).catch(()=>errors.push('the film never ended'));await page.waitForTimeout(1500);const s=await state(page);await pic(page,'full-play');
  const g=await page.evaluate(()=>{const g=window.__g,d=[...g.d].sort((a,b)=>a-b);return{frames:d.length,median:+d[d.length>>1].toFixed(1),p95:+d[Math.floor(d.length*.95)].toFixed(1),worst:Math.round(d.at(-1)),late:g.late.slice(0,12),jump:+g.jump.toFixed(3)};});
  const ok=s.mode==='play'&&Math.hypot(s.x-6.2,s.z-57.5)<.3&&!errors.length;if(!ok)bad++;console.log(ok?'OK  ':'FAIL','full',JSON.stringify(s),JSON.stringify(g),errors.slice(0,3).join(' | ').slice(0,400));await b.close();
}
if(what==='full')await full();else await Promise.all(what.split(',').map(s=>skip(+s)));process.exit(bad?1:0);
