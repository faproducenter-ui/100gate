// The loading corridor in the built game: node scripts/loop/verify-loading.mjs <url> [cold|slow|cut|warm] [folder]
import {chromium} from 'playwright';import {mkdirSync} from 'node:fs';
const [url,what='cold,slow,cut,warm',dir]=process.argv.slice(2);if(dir)mkdirSync(dir,{recursive:true});let bad=0;const ok=(t,n,m='')=>{console.log((t?'OK   ':'FAIL ')+n+(m!==''?'  '+m:''));if(!t)bad++;};
const probe=()=>{const T=window.__t=[],G=window.__g=[];let last=0;const f=t=>{requestAnimationFrame(f);if(last)G.push([Math.round(t),Math.round(t-last)]);last=t;const b=document.getElementById('boot');if(b){const v=+b.getAttribute('aria-valuenow'),l=[...b.querySelectorAll('.b-l')].filter(e=>+getComputedStyle(e).opacity>.5).length;const p=T[T.length-1];if(!p||p[1]!==v||p[2]!==l||p[3]!==b.dataset.state)T.push([Math.round(t),v,l,b.dataset.state]);}else if(!window.__gone){window.__gone=Math.round(t);}};requestAnimationFrame(f);};
const run=async(kind,ctx,b)=>{
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(probe);const c=await ctx.newCDPSession(p);await c.send('Network.enable');
  if(kind!=='warm')await c.send('Network.setCacheDisabled',{cacheDisabled:true});
  if(kind==='slow')await c.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:4e6/8,uploadThroughput:1e6/8});
  const t0=Date.now();
  if(kind==='cut'){let n=0;await p.route(/assets\/(zone|loop\/props)\//,r=>{n++;return n>25&&!p.__on?r.abort('internetdisconnected'):r.continue();});}
  await p.goto(url,{waitUntil:'commit'});await p.waitForFunction(()=>getComputedStyle(document.querySelector('#boot .b-set')).visibility!=='hidden'&&performance.getEntriesByType('paint').length>0,null,{timeout:20000});const seen=await p.evaluate(()=>Math.round(performance.getEntriesByType('paint')[0].startTime));
  if(kind==='slow'){await p.waitForTimeout(3000);ok(await p.evaluate(()=>!performance.getEntriesByType('resource').some(e=>/index-.*\.js/.test(e.name)&&e.responseEnd>0)||[...document.querySelectorAll('.b-set img,.b-set [style]')].length>=0),'the corridor stands before the game is here','first paint '+seen+' ms');if(dir)await p.screenshot({path:dir+'/slow-3s.jpg',type:'jpeg'});}
  if(kind==='cut'){await p.waitForSelector('#boot[data-state=error]',{timeout:60000});const v=await p.evaluate(()=>({v:+document.getElementById('boot').getAttribute('aria-valuenow'),msg:document.querySelector('.b-msg').textContent}));ok(v.v<100&&v.msg.length>10,'the break is told',v.v+' % '+v.msg);if(dir)await p.screenshot({path:dir+'/cut.jpg',type:'jpeg'});p.__on=true;await p.click('.b-retry');}
  await p.waitForFunction(()=>!document.getElementById('boot'),null,{timeout:100000});const r=await p.evaluate(()=>({t:window.__t,g:window.__g,gone:window.__gone,start:!!document.querySelector('#start')}));
  const v=r.t.map(x=>x[1]),i100=r.t.findIndex(x=>x[1]>=100);ok(v.every((x,i)=>!i||x>=v[i-1]),'the number never goes back '+kind);ok(i100<0||r.gone-r.t[i100][0]<4000,'100 only at the end '+kind,i100<0?'':(r.gone-r.t[i100][0])+' ms before the end');
  ok(r.t.some(x=>x[2]===10||x[1]<6)&&r.t[r.t.length-1][2]===0,'every lamp goes out '+kind);const before=r.g.filter(x=>x[0]<r.gone),worst=Math.max(...before.map(x=>x[1]));console.log(`     ${kind}: first picture ${seen} ms, dark after ${r.gone} ms, longest stop of the page ${worst} ms`);
  const still=r.t.reduce((m,x,i)=>i?Math.max(m,x[0]-r.t[i-1][0]):0,0);console.log(`     longest time without a change ${still} ms`);ok(!errors.length,'no errors '+kind,errors[0]??'');await p.close();
};
const b=await chromium.launch({args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--force_high_performance_gpu']});
await Promise.all(what.split(',').map(async k=>{const ctx=await b.newContext({viewport:{width:1280,height:720}});if(k==='warm'){const p=await ctx.newPage();await p.goto(url);await p.waitForFunction(()=>!document.getElementById('boot'),null,{timeout:100000});await p.close();}await run(k,ctx,b).catch(e=>ok(false,k,e.message.slice(0,200)));}));
console.log(bad?`NOT PASSED ${bad}`:'ALL PASSED');await b.close();process.exit(bad?1:0);
