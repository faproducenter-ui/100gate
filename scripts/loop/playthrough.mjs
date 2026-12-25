// The whole way to Gate 100 and through it, as a player goes: the mouse turns the head, W walks, E takes, opens and holds, the code is typed, the diagram is clicked.
// He finds the way himself (a search over the floor he can stand on). Only the clock is ours: 60 steps a second, as fast as the computer can.
// node scripts/loop/playthrough.mjs [?engine=lite] [folder for pictures] [dark|loop]     BASE=<url of the dev server>
import {launch,open} from './lib.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [query='',out='',end='dark']=process.argv.slice(2),tag=query.includes('lite')?'lite':'site',t0=Date.now();if(out)mkdirSync(out,{recursive:true});
const b=await launch('strong'),{page,errors}=await open(b,{query,width:960,height:540,quality:'medium'});const say=(...a)=>console.log(tag,((Date.now()-t0)/1000).toFixed(0)+'s',...a);
await page.getByTestId('iso-start').click();await page.waitForFunction(()=>window.zone.state.mode==='film',null,{timeout:20000});await page.waitForTimeout(1200);await page.keyboard.press('Space');
await page.waitForFunction(()=>window.zone.state.mode==='play'&&window.zone.state.locked,null,{timeout:20000}).catch(async()=>{await page.mouse.click(480,270);await page.waitForFunction(()=>window.zone.state.locked,null,{timeout:5000})});
await page.evaluate(()=>{
  const z=window.zone,w=z.w,pl=w.pl,P=w.P,R=P.R,real=w.render.bind(w),C=.25;window.requestAnimationFrame=()=>0;
  // nothing is drawn, but the game still learns from the picture's side whether he is in the house and near its screens
  const blind=()=>{w.cam.updateMatrixWorld();w.inside=w.indoors(w.cam.position);const l=w._l;w.near=l.x>-30&&l.x<30&&l.z<16&&l.z>-16?1:0};w.render=blind;
  const Q={x:0,y:0,z:0,w:1},cap=new R.Capsule(.52,.29),skip=c=>c!==pl.c&&!(P.doors.has(c.handle)&&P.doors.get(c.handle).m.a<.9);
  const under=(x,y,q)=>{const h=P.w.castRay(new R.Ray({x,y:y+.42,z:q},{x:0,y:-1,z:0}),1.1,true,undefined,undefined,undefined,undefined,skip);return h?y+.42-h.timeOfImpact:null};
  // the sole is wider than a crack: where the middle finds nothing near, the edges are asked
  const floor=(x,y,q)=>{const f=under(x,y,q);if(f!==null&&Math.abs(f-y)<.33)return f;for(const [a,c] of [[.14,0],[-.14,0],[0,.14],[0,-.14]]){const g=under(x+a,y,q+c);if(g!==null&&Math.abs(g-y)<.33)return g}return f};
  const fits=(x,y,q)=>!P.w.intersectionWithShape({x,y:y+.98,z:q},Q,cap,undefined,undefined,undefined,undefined,skip);
  const mouse=(x,y)=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:Math.round(x),movementY:Math.round(y),bubbles:true}));
  const y0=pl.yaw;mouse(100,0);const K=(y0-pl.yaw)/100;mouse(-100,0);const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const face=(X,Y,Z,f=.35)=>{const e=w.cam.position,d=wrap(pl.yaw-Math.atan2(e.x-X,e.z-Z)),p=pl.pitch-Math.atan2(Y-e.y,Math.hypot(X-e.x,Z-e.z));mouse(d*f/K,p*f/K);return Math.hypot(d,p)};
  const T=window.T={
    steps:0,run:n=>{for(let i=0;i<n;i++){z.step(1/60);T.steps++}},
    shot:()=>{w.render=real;for(let i=0;i<24;i++)z.step(1/60);const s=w.canvas.toDataURL('image/jpeg',.88);w.render=blind;return s},
    /** a way over the floor to where `ok(x,y,z)` holds; the cells already tried are not taken again */
    way:(goal,ok,bad)=>{const at=(x,q)=>x+','+q,sx=Math.round(pl.pos.x/C),sz=Math.round(pl.pos.z/C),y=pl.feet,open=[],seen=new Map,push=n=>{let i=open.length;open.push(n);while(i){const p=i-1>>1;if(open[p].f<=n.f)break;open[i]=open[p];i=p}open[i]=n},pop=()=>{const r=open[0],l=open.pop();if(open.length){let i=0;for(;;){let c=2*i+1;if(c>=open.length)break;if(c+1<open.length&&open[c+1].f<open[c].f)c++;if(open[c].f>=l.f)break;open[i]=open[c];i=c}open[i]=l}return r};
      const h=(x,yy,q)=>Math.max(0,Math.hypot(x*C-goal.x,q*C-goal.z)-1)+Math.abs(yy-goal.y>1.9?yy-goal.y:goal.y-yy>2.6?goal.y-yy:0)*2;push({x:sx,z:sz,y,g:0,f:h(sx,y,sz),p:null});let n=0;
      while(open.length&&n<260000){const c=pop(),k=c.x+','+c.z+','+Math.round(c.y/1.2);if(seen.has(k))continue;seen.set(k,1);n++;if(ok(c.x*C,c.y,c.z*C)&&!bad.has(k)){const l=[];for(let q=c;q;q=q.p)l.push([q.x*C,q.y,q.z*C]);return{l:l.reverse(),k,n}}
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=c.x+dx,q=c.z+dz,X=x*C,Z=q*C,f=floor(X,c.y,Z);if(f===null||Math.abs(f-c.y)>.33||f<-1.2)continue;if(seen.has(x+','+q+','+Math.round(f/1.2))||!fits(X,f,Z))continue;if(dx&&dz&&(!fits(X-dx*C,c.y,Z)||!fits(X,c.y,Z-dz*C)))continue;const near=fits(X+.12,f,Z)&&fits(X-.12,f,Z)&&fits(X,f,Z+.12)&&fits(X,f,Z-.12)?0:.35;const g=c.g+Math.hypot(dx,dz)*C+near;push({x,z:q,y:f,g,f:g+h(x,f,q),p:c})}}
      return null},
    /** walks it while W is held by the keyboard; stops at a shut door or when he is stuck */
    follow:l=>{let i=0,still=0,px=pl.pos.x,pz=pl.pos.z;for(let n=0;n<9000;n++){while(i<l.length-1&&Math.hypot(l[i][0]-pl.pos.x,l[i][2]-pl.pos.z)<(i<l.length-2?.42:.2))i++;const [X,Y,Z]=l[i],last=i===l.length-1&&Math.hypot(X-pl.pos.x,Z-pl.pos.z)<.2;if(last)return{done:true};
        for(const d of w.inn.leaves){if(d.m.a>.9||Math.abs(d.o.position.y-pl.feet)>1)continue;const c=d.spec.yaw,o=d.o.position,mx=o.x+Math.cos(c)*d.w/2,mz=o.z-Math.sin(c)*d.w/2;if(Math.hypot(mx-pl.pos.x,mz-pl.pos.z)<1.15&&l.slice(i,i+9).some(p=>Math.hypot(p[0]-mx,p[2]-mz)<.45))return{door:d.id,at:[mx,o.y+1.1,mz]}}
        const e=w.cam.position;face(X,e.y-.12,Z,.3);const off=Math.abs(wrap(pl.yaw-Math.atan2(e.x-X,e.z-Z)));T.run(1);if(n%60===59){const m=Math.hypot(pl.pos.x-px,pl.pos.z-pz);still=m<.12&&off<.6?still+1:0;px=pl.pos.x;pz=pl.pos.z;if(still>1)return{stuck:[pl.pos.x,pl.feet,pl.pos.z].map(v=>+v.toFixed(2)),to:[X,Y,Z]}}}return{stuck:'time'}},
    see:(p,x,y,q)=>{const e={x,y:y+1.69,z:q},d=Math.hypot(p.x-x,p.y-e.y,p.z-q);const h=P.w.castRay(new R.Ray(e,{x:(p.x-x)/d,y:(p.y-e.y)/d,z:(p.z-q)/d}),d,true,undefined,undefined,undefined,undefined,skip);return!h||h.timeOfImpact>d-.3||!!P.byH.get(h.collider?.handle)},
    look:([x,y,q],n=90)=>{for(let i=0;i<n;i++){const d=face(x,y,q);T.run(1);if(d<.008&&i>12)break}T.run(6);return{aimed:z.state.aimed,verb:z.state.thing?.verb}},
    spot:id=>{const p=w.items.spots[id];return[p.x,p.y,p.z]},
    glass:id=>{const d=z.desk,h=d.find(id);if(!h)return null;const X=h.x+h.w/2,Y=h.y+h.h/2;for(let i=0;i<60;i++){const a=X-d.x,c=Y-d.y;if(Math.hypot(a,c)<3)break;mouse(Math.sign(a)*Math.max(1,Math.abs(a)*.5),Math.sign(c)*Math.max(1,Math.abs(c)*.5));T.run(1)}return[Math.round(d.x),Math.round(d.y)]},
  };
});
const run=n=>page.evaluate(n=>T.run(n),n),state=()=>page.evaluate(()=>window.zone.state),save=()=>page.evaluate(()=>window.zone.save);let pics=0;
const shot=async name=>{if(!out)return;writeFileSync(`${out}/${tag}-${String(++pics).padStart(2,'0')}-${name}.jpg`,Buffer.from((await page.evaluate(()=>T.shot())).split(',')[1],'base64'));};
const tap=async(code,n=4)=>{await page.keyboard.down(code);await run(n);await page.keyboard.up(code);await run(2);};
const fail=async why=>{say('FAIL',why,JSON.stringify(await state()),errors.slice(0,3).join(' | '));await shot('fail');await b.close();process.exit(1);};
const relock=async()=>{await run(2);await page.waitForFunction(()=>window.zone.state.locked,null,{timeout:5000,polling:50}).catch(()=>fail('the mouse was not taken back'));};
/** goes to where the thing can be reached and looks at it; opens the doors on the way */
const goTo=async(id,reach=1.45)=>{const bad=[];let doors=0;
  for(let t=0;t<14;t++){
    const p=await page.evaluate(([id,reach,bad])=>{const [x,y,q]=T.spot(id),P={x,y,z:q};const r=T.way(P,(a,b,c)=>Math.hypot(a-x,c-q)<reach&&Math.hypot(a-x,c-q)>.45&&Math.hypot(a-x,b+1.69-y,c-q)<1.75&&T.see(P,a,b,c),new Set(bad));if(r)window.L=r.l;return r&&{n:r.n,len:r.l.length,k:r.k}},[id,reach,bad]);
    if(!p)await fail('no way to '+id);
    await page.keyboard.down('KeyW');const r=await page.evaluate(()=>T.follow(L));await page.keyboard.up('KeyW');await run(14);
    if(r.door){const a=await page.evaluate(at=>T.look(at),r.at);await tap('KeyE');await run(115);const s=await state();doors++;if(doors>9)await fail('cannot pass the door '+r.door+' '+JSON.stringify(a)+' '+s.notice);continue;}
    if(r.stuck){say('stuck on the way to',id,JSON.stringify(r));bad.push(p.k);await page.keyboard.down('KeyS');await run(30);await page.keyboard.up('KeyS');continue;}
    const a=await page.evaluate(id=>T.look(T.spot(id)),id);if(a.aimed===id){return;}bad.push(p.k);}
  await fail('could not look at '+id);};
const doc=async()=>{await run(4);await tap('KeyE');await relock();};
const need=async(what,f)=>{const s=await save();if(!f(s))await fail('expected: '+what);say(what);};
await shot('square');
await goTo('guardNote');await tap('KeyE');await need('read the note',s=>s.read.includes('guardNote'));await doc();
await goTo('switchKey');await shot('key');await tap('KeyE');await need('took the key',s=>s.items.includes('switchKey'));
await goTo('fuse');await shot('fuse');await tap('KeyE');await need('took the fuse',s=>s.items.includes('fuse'));
await goTo('socket',1.2);await tap('KeyE');await need('put the fuse in',s=>s.fuse);await shot('board');
await goTo('lever',1.2);await tap('KeyE',90);await run(30);await need('raised the switch',s=>s.power);
await goTo('board',2.4);await tap('KeyE');await need('read the code on the blackboard',s=>s.read.includes('board'));await doc();
await goTo('pc',1.1);await tap('KeyE',130);await run(200);if(!(await state()).pcOn)await fail('the computer did not open');
for(const d of '2604'){await page.keyboard.press('Digit'+d);await run(4);}await run(30);await need('typed the code',s=>s.login);await shot('computer');await tap('KeyE');await run(120);await page.waitForTimeout(100);
for(const n of [1,2,3]){await goTo('feeder'+n);await tap('KeyE',100);await run(20);await need('closed line box '+n,s=>s.feeders[n-1]);}
await shot('tram');
await goTo('pc',1.1);await tap('KeyE',130);await run(200);if(!(await state()).pcOn)await fail('the computer did not open again');
const click=async id=>{const p=await page.evaluate(id=>T.glass(id),id);if(!p)return false;await page.mouse.down();await run(3);await page.mouse.up();await run(6);return true;};
if(!await page.evaluate(()=>!!window.zone.desk.find('piece:0')))await click('icon:map');
const turns=await page.evaluate(async()=>{const W=await import('/src/zone/wiring.ts'),b=window.zone.desk.board,arms=[...b.arms],R=[];
  const fits=i=>{const x=i%b.w,y=Math.floor(i/b.w),a=arms[i];if(x===0&&!!(a&8)!==(i===b.source))return false;if(x===b.w-1&&!!(a&2)!==b.outputs.includes(i))return false;if(y===0&&a&1||y===b.h-1&&a&4)return false;if(x>0&&!!(a&8)!==!!(arms[i-1]&2))return false;return!(y>0&&!!(a&1)!==!!(arms[i-b.w]&4))};
  const place=i=>{if(i===arms.length)return W.solved({...b,arms});for(let n=0;n<4;n++){R[i]=n;if(fits(i)&&place(i+1))return true;arms[i]=W.turn(arms[i])}return false};return place(0)?R:null});
if(!turns)await fail('the diagram could not be solved');
for(const [i,k] of turns.entries())for(let j=0;j<k;j++)if(!await click('piece:'+i))await fail('no piece '+i);
await need('joined the line on the diagram',s=>s.line);await shot('diagram');
await click('icon:gate');if(!await click('gate:open')){const ids=await page.evaluate(()=>window.zone.desk.hits.map(h=>h.id).join(' '));for(const id of ids.split(' ').filter(i=>/gate|open/i.test(i)&&!/^(icon|task|body|title|close|min|cam)/.test(i)))await click(id);}
await need('opened Gate 100',s=>s.gate);await run(60);await shot('gate-camera');await tap('KeyE');await run(120);
if(end==='dark'){await goTo('lever',1.2);await tap('KeyE',90);await run(30);await need('switched the current off again',s=>s.cut);}
// out through the gate
{const p=await page.evaluate(()=>{const r=T.way({x:4,y:0,z:-69.4},(a,b,c)=>c<-69.1&&Math.abs(a-4)<4,new Set);if(r)window.L=r.l;return!!r});if(!p)await fail('no way through the gate');
 for(let i=0;i<6;i++){await page.keyboard.down('KeyW');const r=await page.evaluate(()=>T.follow(L));await page.keyboard.up('KeyW');if(r.door){await page.evaluate(at=>T.look(at),r.at);await tap('KeyE');await run(115);if(!await page.evaluate(()=>{const r=T.way({x:4,y:0,z:-69.4},(a,b,c)=>c<-69.1&&Math.abs(a-4)<4,new Set);if(r)window.L=r.l;return!!r}))await fail('no way');continue;}break;}}
await run(200);const s=await state();if(!s.ended)await fail('the end did not come');const text=(await page.locator('.zone-app').innerText()).split('\n').slice(0,3).join(' / ');say('the end:',text);
if(errors.length)await fail('errors in the console');say('ALL OK, minutes of play:',(await page.evaluate(()=>T.steps)/3600).toFixed(1));await b.close();
