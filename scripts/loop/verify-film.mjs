// The opening: skipped at any second it leads to the same place; its words fit every screen; how long a frame takes.
// node scripts/loop/verify-film.mjs skip|fit|speed [weak|strong]
import {launch,open} from './lib.mjs';
const [what='skip',gpu='strong']=process.argv.slice(2),b=await launch(gpu);let bad=0;const ok=(c,t)=>{console.log(c?'OK  ':'BAD ',t);if(!c)bad++;};
const start=async(o={})=>{const g=await open(b,{seed:false,...o});const B=g.page.getByTestId('iso-start');await(o.mobile?B.tap():B.click());const yes=g.page.getByTestId('iso-confirm');if(await yes.isVisible().catch(()=>false))await yes.click();
  await g.page.waitForFunction(()=>window.zone?.state.mode==='film'&&window.zone.state.filmT>.2,null,{timeout:60000});return g;};
const T0=Date.now(),log=t=>process.env.LOG&&console.log(((Date.now()-T0)/1000).toFixed(1),t);
const seek=async(page,t)=>{await page.evaluate(t=>window.zone.film(t),t);await page.waitForTimeout(700);};
if(what==='skip'){
  const cases=[[1,'Space'],[10,'Enter'],[25,'Escape'],[31,'click'],[50,'tap']].filter(c=>!process.env.AT||process.env.AT.split(',').includes(String(c[0]))),seen=[];
  const one=async([t,how])=>{const {page,errors,ctx}=await start({mobile:how==='tap',...how==='tap'?{width:844,height:390}:{}});log(t+' film');await seek(page,t);log(t+' there');const at=await page.evaluate(()=>window.zone.state.filmT);
    if(how==='click'){/* the pointer belongs to the game from the first click, there is nothing to point with: when he lets it go (Esc), the film ends by itself */log('locked '+await page.evaluate(()=>{const l=!!document.pointerLockElement;document.exitPointerLock();return l;}));await page.waitForTimeout(300);const S=page.locator('.ui-skip');if(await S.isVisible())await S.click({timeout:4000});}else if(how==='tap')await page.locator('.ui-skip').tap();else await page.keyboard.press(how);log(t+' pressed');
    await page.waitForTimeout(400);const s=await page.evaluate(()=>{const z=window.zone,w=z.w,p=w.pl.body?.translation?.()??w.cam.position;return{mode:z.state.mode,card:!!document.querySelector('.ui-card,[class*=card]'),p:[p.x,p.z].map(v=>+v.toFixed(1)),yaw:+w.pl.yaw.toFixed(2),items:z.save.items.join(),car:!!w.A.wreck.root?.visible||!!w.A.wreck.part.door.visible,door:+w.A.wreck.part.door.rotation.y.toFixed(2),wet:w.wi,sky:+w.sun.intensity.toFixed(3)};});
    ok(s.mode==='play'&&s.car&&!errors.length,`${t}s ${how} (was at ${at.toFixed(1)}) ${JSON.stringify(s)} errors ${errors.length} ${errors[0]?.slice(0,120)??''}`);seen.push(JSON.stringify([s.p,s.items,s.door,s.wet]));await ctx.close();};
  for(let i=0;i<cases.length;i+=2)await Promise.all(cases.slice(i,i+2).map(one));
  ok(new Set(seen).size===1,'always the same place');
}
if(what==='fit'){
  const one=async([width,height,mobile])=>{const {page,errors,ctx}=await start({width,height,mobile});
    for(const t of [2,12,16,24,31,38.5,54]){await seek(page,t);const r=await page.evaluate(()=>[...document.querySelectorAll('.ui-caption,.ui-film-prompt,.ui-skip')].map(e=>{const q=e.getBoundingClientRect();return[e.className,q.left,q.top,q.right,q.bottom].map(v=>typeof v==='number'?Math.round(v):v);}));
      const inside=r.every(q=>q[1]>=0&&q[2]>=0&&q[3]<=width&&q[4]<=height),hit=r.some((a,i)=>r.some((c,j)=>j>i&&a[1]<c[3]&&c[1]<a[3]&&a[2]<c[4]&&c[2]<a[4]));if(!inside||hit||r.length<2)ok(false,`${width}x${height} ${t}s ${JSON.stringify(r)}`);}
    ok(!errors.length,`${width}x${height} every caption inside, none on another`);await ctx.close();};
  const W=[[1920,1080,false],[1366,768,false],[844,390,true]].filter(s=>!process.env.SIZE||process.env.SIZE.split(',').includes(String(s[0])));for(let i=0;i<W.length;i+=2)await Promise.all(W.slice(i,i+2).map(one));
}
if(what==='speed'){
  const {page,errors}=await start({quality:'medium'});await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(200);
  for(const [name,t] of [['с высоты',2.5],['обочина',6.2],['салон',12],['сон, фары',27],['удар',28.3],['пробуждение',37.5],['дверь',43.4],['багажник',48.5],['силуэт',55.5],['дорога',60]])
    console.log(name,await page.evaluate(async t=>{const z=window.zone,w=z.w,g=w.r.getContext(),px=new Uint8Array(4),T=[];z.film(t);let calls=0,tris=0;w.r.info.autoReset=false;
      for(let i=0;i<44;i++){w.r.info.reset();const a=performance.now();z.step(1/600);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(i>9)T.push(performance.now()-a);calls=Math.max(calls,w.r.info.render.calls);tris=Math.max(tris,w.r.info.render.triangles);if(i%8===0)await new Promise(q=>setTimeout(q,0));}
      T.sort((x,y)=>x-y);return`${T[17].toFixed(1)} мс, худший ${T[32].toFixed(1)}, вызовов ${calls}, треугольников ${(tris/1000).toFixed(0)}k`;},t));
  ok(!errors.length,'errors '+errors.length);
}
await b.close();process.exit(bad?1:0);
