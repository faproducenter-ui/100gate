// Every door of the house, from both sides, from 0.4, 0.9 and 1.6 m and from the corner behind it: one press of E, two seconds later the way is free and he walks through and back.
// Real keys; only the clock is ours: the game is stepped 60 times a second as fast as the computer can, without pictures.
// node scripts/loop/verify-doors.mjs [?engine=lite] [ids]   (the dev server must be running)
import {launch,open} from './lib.mjs';
const query=process.argv[2]??'',only=process.argv[3]?.split(','),LINES=process.env.ALL,PARTS=3;let bad=0,n=0,least=9;
const save={v:1,x:46,y:.13,z:-6,yaw:0,pitch:0,items:['camera'],taken:['switchKey','fuse'],read:[],doors:{switch:false,control:false},fuse:true,power:true,login:false,feeders:[false,false,false],line:false,gate:false,cut:false,arms:null,charge:100,light:false,ended:false};
save.items.push('switchKey');
const b=await launch('strong');
const run=async part=>{
  const {page,errors}=await open(b,{query,save,width:480,height:270});await page.getByTestId('iso-continue').click({timeout:20000});await page.waitForFunction(()=>window.zone.state.mode==='play'&&window.zone.state.locked,null,{timeout:20000});
  const ids=await page.evaluate(()=>{
    const z=window.zone,w=z.w,pl=w.pl;window.requestAnimationFrame=()=>0;w.render=()=>w.cam.updateMatrixWorld();
    const T={door:id=>w.inn.leaves.find(d=>d.id===id),
      to:(d,x,q)=>{const y=d.spec.yaw,o=d.o.position;return[o.x+x*Math.cos(y)+q*Math.sin(y),o.z-x*Math.sin(y)+q*Math.cos(y)]},
      me:d=>{const y=d.spec.yaw,o=d.o.position,x=pl.pos.x-o.x,q=pl.pos.z-o.z;return[x*Math.cos(y)-q*Math.sin(y),x*Math.sin(y)+q*Math.cos(y)]},
      /** how deep the leaf is in the body: 0 or less when it is not */
      in:d=>{const [x,q]=T.me(d);return .27-d.m.near(d.m.a,x,q).d},
      /** what is left of the opening */
      way:d=>{const W=d.w+.006,a=d.m.a;return a<Math.PI/2?W-(d.w+.003)*Math.cos(a)-.046*Math.sin(a):W-.046},
      look:(x,y,q)=>{const c=w.cam.position;pl.yaw=Math.atan2(c.x-x,c.z-q);pl.pitch=Math.atan2(y-c.y,Math.hypot(x-c.x,q-c.z))},
      fits:(x,y,q)=>!w.P.w.intersectionWithShape({x,y:y+.95,z:q},{x:0,y:0,z:0,w:1},new w.P.R.Capsule(.55,.28),undefined,undefined,pl.c),
      run:(k,d)=>{let deep=0,fast=0;for(let i=0;i<k;i++){const x=pl.pos.x,q=pl.pos.z;z.step(1/60);if(d){deep=Math.max(deep,T.in(d));fast=Math.max(fast,Math.hypot(pl.pos.x-x,pl.pos.z-q)*60)}}return{deep,fast}},
      /** holds the course to a point of the door's own frame for at most k steps; the key is held by the keyboard */
      go:(d,x,q,k)=>{const [X,Z]=T.to(d,x,q);let deep=0;for(let i=0;i<k;i++){const [a,c]=T.me(d);if(Math.hypot(a-x,c-q)<.14)return{ok:true,deep};pl.yaw=Math.atan2(pl.pos.x-X,pl.pos.z-Z);pl.pitch=0;z.step(1/60);deep=Math.max(deep,T.in(d))}return{ok:false,deep,at:T.me(d).map(v=>+v.toFixed(2))}}};
    window.T=T;/* the doors of the locks open by the story only: gates-bot.mjs walks through them */return w.inn.leaves.map(d=>d.id).filter(i=>!/^(gate|lock)/.test(i))});
  const press=async()=>{await page.keyboard.down('KeyE');await page.evaluate(()=>T.run(2));await page.keyboard.up('KeyE');};
  const walk=async(id,pts)=>{let r;await page.keyboard.down('KeyW');for(const [x,q,k=150] of pts){r=await page.evaluate(([id,x,q,k])=>T.go(T.door(id),x,q,k),[id,x,q,k]);least=Math.min(least,-r.deep);if(!r.ok)break;}await page.keyboard.up('KeyW');await page.evaluate(()=>T.run(12));return r;};
  for(const [i,id] of ids.entries()){
    if(i%PARTS!==part||only&&!only.includes(id))continue;
    for(const side of [1,-1])for(const D of side>0?[.4,.9,1.6,'corner']:[.4,.9,1.6]){
      // he stands before the shut door and looks at it
      const set=await page.evaluate(([id,side,D])=>{const z=window.zone,w=z.w,d=T.door(id),W=d.w+.006;for(const l of w.inn.leaves)if(l!==d)l.set(0);d.set(0);w.pl.place(46,.12,-6,0);T.run(2);if(d.metal)z.save={...z.save,doors:{...z.save.doors,[id]:false},leaves:undefined};
        // the wall is 16 cm thick: behind it he can stand no nearer to the leaf than that and himself
        const mid=side>0?0:-.05,q=D==='corner'?.42:side*D+mid;let x=null;for(const t of D==='corner'?[.16,.24]:[.5,.4,.6,.3,.7,.8]){const [X,Z]=T.to(d,t*W,q);w.pl.place(X,d.o.position.y,Z,0);if(T.fits(X,d.o.position.y,Z)){x=t;break}}
        if(x===null)return null;T.run(8);const [X,Z]=T.to(d,d.w*.62,0);T.look(X,d.o.position.y+1.1,Z);T.run(6);return{x,label:z.state.thing?.verb??z.state.aimed}},[id,side,D]);
      const name=`${id} ${side>0?'room':'corridor'} ${D}`;if(!set){console.log('--  ',name,'there is no room to stand here');continue;}n++;
      await press();
      const r=await page.evaluate(id=>{const d=T.door(id),q=T.run(118,d);return{...q,way:T.way(d),a:d.m.a,goal:d.m.goal}},id);let why='';
      if(r.deep>.012)why+=` the leaf is ${(r.deep*1000).toFixed(0)} mm in him`;least=Math.min(least,-r.deep);
      if(D!=='corner'&&r.way<.75)why+=` the way is ${r.way.toFixed(2)} m (angle ${r.a.toFixed(2)})`;if(r.fast>1.15)why+=` thrown at ${r.fast.toFixed(2)} m/s`;
      // from wherever the leaf has moved him: round its edge, through, and back
      const at=await page.evaluate(id=>T.me(T.door(id)),id),pts=side>0?[...(at[0]<.1&&at[1]<1.2?[[-.42,1.3,200]]:[]),...(D===1.6?[]:[[1.0,1.2,250]]),[.55,.55,200],[.52,-.95]]:[[.52,-.62],[.52,.85]];
      let g=await walk(id,pts);if(!g.ok)why+=` could not walk through, stopped at ${g.at}`;
      else{const w2=await page.evaluate(id=>T.way(T.door(id)),id);if(w2<.75)why+=` after he has passed the way is ${w2.toFixed(2)}`;g=await walk(id,side>0?[[.52,.85]]:[[.52,-.95]]);if(!g.ok)why+=` could not come back, stopped at ${g.at}`;}
      if(why){bad++;console.log('FAIL',name,why,JSON.stringify(set));}else if(LINES)console.log('OK  ',name,'way',r.way.toFixed(2));
    }
    // closing: it waits for him who stands in the opening, and shuts when he has gone
    const c=await page.evaluate(id=>{const d=T.door(id);d.set(9);const [X,Z]=T.to(d,.5,-.02);window.zone.w.pl.place(X,d.o.position.y,Z,0);if(d.metal)window.zone.save={...window.zone.save,doors:{...window.zone.save.doors,[id]:true},leaves:{[id]:9}};T.run(8);const [u,v]=T.to(d,Math.cos(d.m.a)*d.w*.7,Math.sin(d.m.a)*d.w*.7);T.look(u,d.o.position.y+1.2,v);T.run(6);return{verb:window.zone.state.thing?.verb??window.zone.state.aimed}},id);n++;
    await press();const w1=await page.evaluate(id=>{const d=T.door(id),r=T.run(120,d);return{...r,a:d.m.a}},id);const o=await walk(id,[[.52,-1.0]]);const a2=await page.evaluate(id=>{T.run(110);return T.door(id).m.a},id);
    if(w1.a<.15||w1.deep>.012||!o.ok||a2>.001){bad++;console.log('FAIL',id,'closing',JSON.stringify({c,w1,o,a2}));}else if(LINES)console.log('OK  ',id,'waits at',w1.a.toFixed(2),'then shuts');
  }
  // ajar, it gives way to a shoulder from the corridor without any key
  for(const [i,id] of ids.entries()){if(i%PARTS!==part||only&&!only.includes(id))continue;n++;
    await page.evaluate(id=>{const d=T.door(id);d.set(0);window.zone.w.pl.place(46,.12,-6,0);T.run(2);d.set(.45);const [X,Z]=T.to(d,.6,-.9);window.zone.w.pl.place(X,d.o.position.y,Z,0);T.run(4)},id);
    const g=await walk(id,[[.62,1.1,200]]),a=await page.evaluate(id=>T.door(id).m.a,id);if(!g.ok||g.deep>.012){bad++;console.log('FAIL',id,'ajar',JSON.stringify({g,a}));}else if(LINES)console.log('OK  ',id,'pushed open to',a.toFixed(2));}
  if(errors.length){bad++;console.log('FAIL errors',errors.slice(0,3).join(' | ').slice(0,300));}
  await page.context().close();
};
await Promise.all([...Array(PARTS).keys()].map(run));await b.close();
console.log(bad?`NOT OK: ${bad} of ${n}`:`ALL OK: ${n} cases, the leaf never in the body`);process.exit(bad?1:0);
