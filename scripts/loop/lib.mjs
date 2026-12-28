// Shared by the checks of the hundred gates: opens the game in a browser with a real graphics card, with chance and time under control.
import {chromium} from 'playwright';
export const BASE=process.env.BASE??'http://localhost:5173/';
/** gpu 'weak' is the card built into the processor, 'strong' the separate one, where there are two */
export const launch=(gpu='weak')=>chromium.launch({args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu',gpu==='strong'?'--force_high_performance_gpu':'--force_low_power_gpu','--autoplay-policy=no-user-gesture-required']});
/** the same "random" numbers in every run */
const seeded=()=>{let s=12345;Math.random=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
export async function open(browser,{query='',width=1280,height=720,quality='low',seed=true,save,mobile=false,start=false,storage={}}={}){
  // the warning and the story stand before the menu: only the checks of the start itself want them
  if(!start)storage={'100gate-start-seen-v1':{skip:true},...storage};
  const ctx=await browser.newContext({viewport:{width,height},...mobile?{isMobile:true,hasTouch:true,deviceScaleFactor:2}:{}}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  if(seed)await page.addInitScript(seeded);
  await page.addInitScript(([q,s,more])=>{localStorage.setItem('100gate.isometric.settings.v1',JSON.stringify({quality:q,picked:true,ambient:false}));if(s)localStorage.setItem('100gate-zone-v2',JSON.stringify({shift:{n:100},...s,v:2}));for(const k in more)localStorage.setItem(k,JSON.stringify(more[k]));},[quality,save,storage]);
  await page.goto(BASE+query,{waitUntil:'commit'});
  // a start that failed is said at once, not after the whole wait
  const failed=new Promise((_,no)=>page.on('console',m=>{if(/start failed/.test(m.text()))no(new Error(m.text().slice(0,600)));}));failed.catch(()=>{});
  await Promise.race([failed,page.waitForFunction(()=>!document.getElementById('boot')&&window.zone,null,{timeout:150000})]);
  return {page,ctx,errors};
}
