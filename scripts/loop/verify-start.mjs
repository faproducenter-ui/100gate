// What stands before the menu: who sees what, the keys, the sizes. node scripts/loop/verify-start.mjs [picture folder] [part 1|2|3]. The dev server must be running.
import {launch,open} from './lib.mjs';import {mkdirSync} from 'node:fs';
const [dir,part='1,2,3']=process.argv.slice(2),on=n=>part.split(',').includes(String(n));if(dir)mkdirSync(dir,{recursive:true});
let bad=0;const ok=(t,name,more='')=>{console.log((t?'OK   ':'FAIL ')+name+(t?'':' '+more));if(!t)bad++;};
const b=await launch('strong'),shot=(p,n)=>dir&&p.screenshot({path:`${dir}/${n}.jpg`,type:'jpeg',quality:86});
const at=p=>p.evaluate(()=>{const s=document.querySelector('#start:not(.st-out)');return{warn:!!s?.querySelector('.st-warn:not(.st-off)'),story:!!s?.querySelector('.st-story:not(.st-gone)'),count:s?.querySelector('.st-count')?.textContent??'',any:!!s,mode:window.zone.state.mode,seen:JSON.parse(localStorage.getItem('100gate-start-seen-v1')??'null')};});
const wait=(p,f,ms=6000)=>p.waitForFunction(f,null,{timeout:ms}).then(()=>true,()=>false),lit=p=>wait(p,()=>!!document.querySelector('.st-slide.st-lit')),pause=(p,ms)=>p.waitForTimeout(ms);
/** everything that must be read or pressed lies inside the page and over nothing else */
const fit=p=>p.evaluate(()=>{const W=innerWidth,H=innerHeight,l=[...document.querySelectorAll('.st-age,.st-warn h1,.st-warn p,.st-calm,.st-skip,.st-count,.st-text h2,.st-text p,.st-go:not([hidden])')].map(e=>{const r=document.createRange();r.selectNodeContents(e);const q=e.matches('.st-go,.st-age,.st-calm')?e.getBoundingClientRect():r.getBoundingClientRect();return{n:e.className||e.tagName,x:q.left,y:q.top,r:q.right,b:q.bottom};}).filter(q=>q.r>q.x),out=[];
  for(const q of l)if(q.x<0||q.y<0||q.r>W+.5||q.b>H+.5)out.push(q.n+' outside');for(let i=0;i<l.length;i++)for(let k=i+1;k<l.length;k++){const a=l[i],c=l[k];if(a.x<c.r-1&&c.x<a.r-1&&a.y<c.b-1&&c.y<a.b-1)out.push(a.n+' over '+c.n);}
  for(const e of document.querySelectorAll('.st-go:not([hidden])')){const r=e.getBoundingClientRect();if(r.width<64||r.height<64)out.push('small target '+r.width+'x'+r.height);}return out;});
if(on(1)){
  const {page:p,errors}=await open(b,{start:true});await p.evaluate(()=>localStorage.removeItem('100gate-start-seen-v1'));let s=await at(p);ok(s.warn&&!s.story,'first visit: the warning',JSON.stringify(s));
  await p.keyboard.press('x');await pause(p,100);ok((await at(p)).warn,'a press in the first moments is not taken');await pause(p,3200);ok((await at(p)).warn,'the first time it waits');await shot(p,'warn');
  await p.keyboard.press('ArrowRight');ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('100gate.isometric.settings.v1')).reducedFlicker===true&&document.querySelector('.st-calm b').textContent==='включено'),'less flicker is saved at once');await p.keyboard.press('ArrowLeft');ok((await at(p)).warn,'the switch does not close it');
  await p.keyboard.press('x');ok(await lit(p),'then the story');s=await at(p);ok(s.story&&s.count==='1 / 6'&&s.mode==='title','slide one',JSON.stringify(s));ok(await p.evaluate(()=>document.querySelector('.st-prev').hidden),'no arrow back on the first');
  for(let n=2;n<=6;n++){await pause(p,600);await p.keyboard.press(n%2?'KeyD':'ArrowRight');ok(await wait(p,`document.querySelector('.st-count')?.textContent==='${n} / 6'&&!!document.querySelector('.st-slide.st-lit')`),'slide '+n);}
  await pause(p,600);await p.keyboard.press('KeyA');ok(await wait(p,()=>document.querySelector('.st-count')?.textContent==='5 / 6'),'back');await pause(p,1200);await p.keyboard.press('ArrowRight');await pause(p,1400);ok(await p.evaluate(()=>document.querySelector('.st-next').innerText.trim().toUpperCase()==='НАЧАТЬ'),'the last one says НАЧАТЬ');await shot(p,'last');
  await p.click('.st-next');ok(await wait(p,()=>!document.querySelector('#start')),'the menu comes');s=await at(p);ok(s.mode==='title'&&s.seen?.story&&s.seen?.warn,'it is remembered',JSON.stringify(s));await pause(p,900);await shot(p,'menu');
  await p.evaluate(()=>document.querySelector('[data-testid=iso-story]').click());ok(await lit(p),'the tape «История» shows it again');await pause(p,600);await p.keyboard.press('Escape');ok(await wait(p,()=>!document.querySelector('#start')),'Esc leaves');ok(!(await p.evaluate(()=>document.querySelector('.ui-title').dataset.pressed)),'the tape lies back');
  await p.evaluate(()=>document.querySelector('[data-testid=iso-start]').click());ok(await wait(p,()=>window.zone.state.mode!=='title'),'the game starts');ok(!errors.length,'no errors',errors.slice(0,2).join(' | '));
}
if(on(2)){
  const seen={'100gate-start-seen-v1':{warn:true,story:true}};
  {const {page:p}=await open(b,{start:true,storage:seen});ok((await at(p)).warn,'later visits: the warning');ok(await wait(p,()=>!document.querySelector('#start'),5500),'it leaves by itself');ok((await at(p)).mode==='title','then the menu');await p.context().close();}
  {const {page:p}=await open(b,{start:true,storage:seen});await pause(p,900);await p.keyboard.press('Space');const t=Date.now();ok(await wait(p,()=>!document.querySelector('#start:not(.st-out)'),2000),'or on a press');console.log('     after',Date.now()-t,'ms');await p.context().close();}
  {const {page:p}=await open(b,{start:true,save:{v:1}});await p.context().close();}
  {const {page:p}=await open(b,{start:true});const saved=await p.evaluate(()=>{window.zone.enter(window.zone.save);return 1;});await pause(p,3200);const save=await p.evaluate(()=>localStorage.getItem('100gate-zone-v1'));await p.context().close();const q=(await open(b,{start:true,save:JSON.parse(save)})).page;await pause(q,900);await q.keyboard.press('Space');await pause(q,1300);const s=await at(q);ok(!s.story&&s.mode==='title','with a game to go on with there is no story',JSON.stringify(s)+saved);await q.context().close();}
}
if(on(3)){
  // the start screens alone, on an empty page: every size, both languages, the usual and the largest letters
  const one=async([w,h,mobile])=>{for(const en of [false,true])for(const big of [false,true]){
    const n=`${w}x${h}${en?'-en':''}${big?'-150':''}`,ctx=await b.newContext({viewport:{width:w,height:h},...mobile?{isMobile:true,hasTouch:true}:{}}),p=await ctx.newPage(),base=process.env.BASE??'http://localhost:5173/';
    await p.route('**/__start.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module">import "/src/zone/ui.css";import "/src/loop/menu.css";import {setLang} from "/src/zone/lang.ts";import {runStart} from "/src/loop/start.ts";setLang('+JSON.stringify(en?'en':'ru')+');await document.fonts.load("30px \\"Gate Type\\"","Aя");await document.fonts.load("30px \\"Gate Stencil\\"","AЯ");runStart({warn:"ask",story:true},{wake(){},audio(){},patch(){},done(){window.done=1}});</script>'}));
    await p.addInitScript(t=>localStorage.setItem('100gate.isometric.settings.v1',JSON.stringify({textScale:t})),big?1.5:1);await p.goto(base+'__start.html');if(!await wait(p,()=>!!document.querySelector('.st-warn'),15000)){ok(false,'opens '+n);continue;}await pause(p,1000);
    let f=await fit(p);ok(!f.length,'warning '+n,f.join('; '));await shot(p,'warn-'+n);mobile?await p.touchscreen.tap(w*.5,h*.97):await p.mouse.click(w*.5,h*.97);ok(await lit(p),'story '+n);
    for(let k=1;k<=6;k++){await pause(p,620);f=await fit(p);ok(!f.length,`slide ${k} ${n}`,f.join('; '));if(k===3)await shot(p,'s3-'+n);if(k<6)await p.evaluate(()=>document.querySelector('.st-next').click());await wait(p,`document.querySelector('.st-count')?.textContent==='${Math.min(6,k+1)} / 6'&&!!document.querySelector('.st-slide.st-lit')`);}
    if(mobile){const c=await ctx.newCDPSession(p),swipe=async(a,z)=>{await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a,y:h*.4}]});for(let i=1;i<=5;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a+(z-a)*i/5,y:h*.4}]});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};await swipe(w*.3,w*.7);ok(await wait(p,()=>document.querySelector('.st-count')?.textContent==='5 / 6',3000),'a finger turns back '+n);}
    await ctx.close();}};
  await Promise.all([[1920,1080],[1366,768],[1024,768],[844,390,true]].map(one));
}
console.log(bad?`NOT PASSED ${bad}`:'ALL PASSED');await b.close();process.exit(bad?1:0);
