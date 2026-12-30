// The photographs with real presses: node scripts/loop/verify-photos.mjs [take|keep|unseen|cases|many|sizes|phone] [folder for pictures]
import {launch,open} from './lib.mjs';import {mkdirSync,writeFileSync} from 'node:fs';
const [parts='take',out]=process.argv.slice(2);if(out)mkdirSync(out,{recursive:true});let bad=0;const say=(ok,t,x='')=>{if(!ok)bad++;console.log(ok?'OK  ':'FAIL',t,x);};
const S0={x:55.8,y:.13,z:20,yaw:0,pitch:0,items:['camera','battery'],taken:[],read:[],doors:{switch:false,control:false},fuse:false,power:false,light:true,charge:92,rec:737},S1={...S0,shift:{n:2,done:['order'],tea:3,fear:0}};
const b=await launch(process.env.GPU??'strong'),up=()=>window.zone.w.hand.k===1,low=()=>window.zone.w.hand.k===0,steady=()=>window.zone.w.hand.steady;
const play=async(o={},touch=false)=>{const r=await open(b,{quality:'medium',save:S0,...o}),{page}=r;await page.getByTestId('iso-continue')[touch?'tap':'click']();await page.waitForFunction(()=>window.zone.state.mode==='play'&&!window.zone.state.panel,null,{timeout:20000});await page.waitForTimeout(700);
  r.till=(f,ms=4000,a=null)=>page.waitForFunction(f,a,{timeout:ms}).then(()=>true,()=>false);r.z=(f,a)=>page.evaluate(f,a);if(!touch){await page.mouse.move(640,360);await page.mouse.click(640,360);await page.waitForTimeout(450);}return r;};
/** the eyes go to a point of the world, the feet beside it */
const face=(r,at,to)=>r.z(([at,to])=>{const w=window.zone.w,d=[to[0]-at[0],to[1]-at[1]-1.62,to[2]-at[2]];w.pl.place(at[0],at[1],at[2],Math.atan2(-d[0],-d[2]));w.pl.pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]));},[at,to]);
const shots=r=>r.z(()=>window.zone.save.photos??[]),press=async r=>{const n=(await shots(r)).length;await r.page.mouse.down();await r.page.mouse.up();return r.till(n=>(window.zone.save.photos??[]).length>n,4000,n);};
const run={
  async take(){
    const r=await play(),{page,errors}=r;
    await page.mouse.down({button:'right'});say(await r.till(up),'the camera is up');say(await r.z(async()=>{let a=1;const t=performance.now();while(performance.now()-t<5000){await new Promise(requestAnimationFrame);a=Math.min(a,window.zone.w.hand.k);}return a;})===1,'five seconds: it stands still');
    say(await press(r),'the left button takes a photograph');const p=await shots(r);say(p.length===1&&p[0].n===1&&p[0].t>=737&&!p[0].tag,'it is in the save',JSON.stringify(p));say(await r.z(async()=>{const x=await window.zone.lens.album.get(1);return x?.size??0;})>3000,'its picture is in the store',await r.z(async()=>{const x=await window.zone.lens.album.get(1);return Math.round(x.size/1024)+' KB '+x.type;}));
    await r.till(steady);await page.mouse.up({button:'right'});await r.till(low);
    // before a door: the left button must not open it while the camera is up
    const door=await r.z(()=>{const w=window.zone.w,d=w.inn.leaves.find(d=>d.id.startsWith('0:')&&!d.metal),o=d.o.position,y=d.yaw,c=[o.x+Math.cos(y)*d.w/2,o.y+1.1,o.z-Math.sin(y)*d.w/2],s=w.free(c[0]+Math.sin(y)*1.2,c[2]+Math.cos(y)*1.2)?1:-1;return{id:d.id,c,at:[c[0]+Math.sin(y)*1.15*s,o.y,c[2]+Math.cos(y)*1.15*s]};});
    await face(r,door.at,door.c);await page.waitForTimeout(500);const angle=()=>r.z(id=>window.zone.w.inn.leaves.find(d=>d.id===id).angle,door.id),a0=await angle();
    let n0=(await shots(r)).length;for(let i=0;i<20;i++){await page.mouse.down({button:'right'});await page.waitForTimeout(i%4===3?720:60+i*22);await page.mouse.down();await page.mouse.up();if(i%4!==3)await page.waitForTimeout(30);else await page.waitForTimeout(140);await page.mouse.up({button:'right'});await page.waitForTimeout(40+i*9);}
    say(await r.till(low),'twenty times up and down, also in the middle of a photograph: it goes down');say(await r.z(()=>window.zone.state.locked),'the pointer is still caught');const a1=await angle();say(Math.abs(a1-a0)<.02,'the left button did not touch the door',`${a0.toFixed(2)} ${a1.toFixed(2)}`);
    await page.mouse.down({button:'right'});say(await r.till(steady),'and the screen is live again');const u=await r.z(()=>{const u=window.zone.w.hand.glass.uniforms;return[u.uStill.value,u.uShut.value];});say(u[0]===0&&u[1]===0,'no frame is stuck on it',u.join());console.log('     photographs in that time',(await shots(r)).length-n0);
    // the film is full
    await r.z(()=>{const z=window.zone;z.save={...z.save,photos:Array.from({length:24},(_,i)=>({n:i+1,gate:Math.min(100,z.save.shift.n),t:i}))};});await r.till(steady);await page.mouse.down();await page.mouse.up();await page.waitForTimeout(500);say((await shots(r)).length===24&&await r.z(()=>window.zone.w.hand.no>0),'the 25th is not taken, the counter blinks');if(out)await page.screenshot({path:out+'/full.jpg',type:'jpeg',quality:90});
    await page.mouse.up({button:'right'});say(!errors.length,'no errors',errors[0]??'');await page.context().close();
  },
  async keep(){
    const r=await play({save:S1}),{page,errors}=r,g=await r.z(()=>window.zone.w.items.spots.guardNote.toArray());
    // the note on the desk, from above
    const from=await r.z(g=>{const w=window.zone.w,V=w.cam.position.constructor,c=w.cam.position.clone(),room=(x,z)=>[.35,.9,1.5].every(y=>[[1,0],[-1,0],[0,1],[0,-1]].every(([a,b])=>!w.P.ray({x,y:.12+y,z},new V(a,0,b),.34,w.pl.c)));let at=null;
      for(let d=.55;d<1.3&&!at;d+=.08)for(let a=0;a<6.3&&!at;a+=.2){const x=g[0]+Math.cos(a)*d,z=g[2]+Math.sin(a)*d;if(!room(x,z))continue;w.cam.position.set(x,1.72,z);if(w.clear(new V(...g)))at=[x,.13,z];}
      w.cam.position.copy(c);return at;},g);
    say(!!from,'a place beside the note');await face(r,from,[g[0],g[1],g[2]]);await page.mouse.down({button:'right'});await r.till(up);await page.waitForTimeout(400);say(await press(r),'the note is photographed');let p=await shots(r);say(p.at(-1).tag==='doc:guardNote','and known for what it is',JSON.stringify(p.at(-1)));if(out)await page.screenshot({path:out+'/note-screen.jpg',type:'jpeg',quality:92});
    await r.till(steady);await page.mouse.up({button:'right'});await r.till(low);
    // the circle is wound back
    await r.z(()=>window.zone.run.catch?.());await page.waitForTimeout(3500);say((await shots(r)).length===p.length,'the circle is wound back, the photograph stays');
    await page.waitForTimeout(2800);const keep=await r.z(()=>localStorage.getItem('100gate-zone-v2'));say(JSON.parse(keep).photos?.length===p.length&&keep.length<4000,'the save holds only the list',keep.length+' bytes');
    // another day: the same browser, the page is loaded again
    await page.addInitScript(k=>localStorage.setItem('100gate-zone-v2',k),keep);await page.reload({waitUntil:'commit'});await page.waitForFunction(()=>!document.getElementById('boot')&&window.zone,null,{timeout:90000});await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play');await page.waitForFunction(()=>window.zone.bag(),null,{timeout:25000});await page.waitForTimeout(2200);
    await page.keyboard.press('Tab');await page.waitForFunction(()=>window.zone.bag()?.isOpen,null,{timeout:9000});await page.waitForTimeout(300);if(out)await page.screenshot({path:out+'/bag.jpg',type:'jpeg',quality:92});
    const [x,y]=await r.z(()=>{const p=window.zone.bag().where('photos');return[p.x*1280,p.y*720];});await page.mouse.move(x,y,{steps:4});await page.waitForTimeout(150);await page.mouse.down();await page.mouse.up();await page.waitForTimeout(600);await page.getByTestId('bag-act').click();await page.waitForTimeout(300);
    say(await page.getByTestId('print').count()===p.length,'the prints lie in the bag');say(await r.till(()=>[...document.querySelectorAll('.prints img')].every(i=>i.naturalWidth===640)&&document.querySelectorAll('.prints img').length>0),'with their pictures, 640 wide');if(out)await page.screenshot({path:out+'/prints.jpg',type:'jpeg',quality:92});
    await page.getByTestId('print').first().click();await page.waitForTimeout(400);say(/Семёнову/.test(await page.getByTestId('print-one').innerText()),'the words of the paper can be read');const box=await page.locator('.print-one .print-face').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);for(let i=0;i<4;i++)await page.mouse.wheel(0,-120);await page.waitForTimeout(200);say(/scale\((1\.9|2)/.test(await page.locator('.print-one img').getAttribute('style')),'the wheel brings it nearer',await page.locator('.print-one img').getAttribute('style'));if(out)await page.screenshot({path:out+'/print-near.jpg',type:'jpeg',quality:92});
    await page.getByTestId('print-wipe').click();say((await shots(r)).length===p.length,'one press does not wipe');await page.getByTestId('print-wipe').click();await page.waitForTimeout(400);say((await shots(r)).length===p.length-1&&!await r.z(async n=>await window.zone.lens.album.get(n),p.at(-1).n),'two do, and the frame is free');
    await page.keyboard.press('Escape');await page.waitForTimeout(300);say(await page.getByTestId('prints').count()===0,'Esc: back to the cloth');await page.keyboard.press('Tab');await r.till(()=>!window.zone.state.panel);say(!errors.length,'no errors',errors[0]??'');await page.context().close();
  },
  async unseen(){
    const r=await play({save:S1}),{page,errors}=r;await page.addStyleTag({content:'.ui{display:none!important}'});
    const d=await r.z(async()=>{
      const z=window.zone,w=z.w,h=w.hand,V=w.cam.position.constructor,u=z.lens.unseen;window.requestAnimationFrame=()=>0;w.auto=1e9;const px=(n=640,m=360)=>{const c=document.createElement('canvas');c.width=n;c.height=m;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(w.canvas,0,0,n,m);return g.getImageData(0,0,n,m).data;};
      const shot=(eye,to,k,on)=>{w.pl.place(eye[0],eye[1]-1.5,eye[2],0);w.first=true;w.t=100;let a;for(let i=0;i<46;i++){w.auto=1e9;h.want=k>0;h.k=k;h.t=10;u.her.visible=on;w.render(1/60,{shot:c=>{c.position.set(...eye);c.lookAt(...to);},fov:79,fish:.3,cut:i===0,torch:1});if(i>41){const p=px();a?a.forEach((v,j)=>a[j]=v+p[j]):a=Float32Array.from(p);}}return[a.map(v=>v/4),w.canvas.toDataURL('image/jpeg',.9)];};
      const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]+a[i+1]+a[i+2]-b[i]-b[i+1]-b[i+2])>36)n++;return n;};
      const E=[55.8,1.62,20],T=[55.8,1.4,0],R={};
      u.stand({x:55.8,y:.13,z:13},0,'stand');const a=shot(E,T,1,false),b=shot(E,T,1,true);R.seen=diff(a[0],b[0]);R.pic=b[1];
      for(const k of [.15,.4,.7]){const a=shot(E,T,k,false),b=shot(E,T,k,true);R['k'+k]=diff(a[0],b[0]);R['pic'+k]=b[1];}
      const a0=shot(E,T,0,false),b0=shot(E,T,0,true);R.eyes=diff(a0[0],b0[0]);
      // behind the wall of the corridor
      u.stand({x:59.6,y:.13,z:14},0,'stand');const Q=[60.5,1.4,13],c=shot(E,Q,1,false),e=shot(E,Q,1,true);R.wall=diff(c[0],e[0]);R.wallPic=e[1];R.inWorld=!!w.scene.getObjectById(u.her.id);u.stand();return R;});
    if(out)for(const k of Object.keys(d).filter(k=>/pic/i.test(k)))writeFileSync(`${out}/unseen-${k}.jpg`,Buffer.from(d[k].split(',')[1],'base64'));
    say(d.seen>400,'she stands on the screen',d.seen+' points');say(d.eyes<20&&!d.inWorld,'the eyes do not see her',d.eyes);for(const k of ['k0.15','k0.4','k0.7'])console.log('     half raised',k,d[k]);say(d.wall<40,'behind a wall she is not on the screen either',d.wall);say(!errors.length,'no errors',errors[0]??'');await page.context().close();
  },
  async cases(){
    const r=await play({save:S1}),{page,errors}=r,shot=n=>out&&page.screenshot({path:`${out}/case-${n}.jpg`,type:'jpeg',quality:92});await face(r,[55.8,.13,22],[55.8,1.5,-10]);await page.mouse.down({button:'right'});await r.till(up);await page.waitForTimeout(600);
    // 1: the corners take hold of nothing
    say(await r.z(()=>window.zone.lens.glimpses.empty()),'1: it begins');const way=await r.z(async()=>{const f=window.zone.lens.finder.focus,l=[],t=performance.now();while(window.zone.lens.glimpses.now==='empty'&&performance.now()-t<9000){await new Promise(requestAnimationFrame);l.push([f.x,f.y,f.s]);}return l;});say(Math.min(...way.map(p=>p[2]))<.55&&Math.max(...way.map(p=>p[2]))>1.2,'the corners shut, then grow as it comes',`${way.length} frames, ${Math.min(...way.map(p=>p[2])).toFixed(2)}..${Math.max(...way.map(p=>p[2])).toFixed(2)}`);
    say(await r.till(()=>{const f=window.zone.lens.finder.focus;return Math.abs(f.x-.5)<.01&&Math.abs(f.s-1)<.02;}),'and go back to the middle');say(await r.z(()=>!window.zone.lens.unseen.her.visible),'nobody was there');
    // 2: every photograph brings her nearer
    say(await r.z(()=>window.zone.lens.glimpses.closer()),'2: she stands at the end');const far=()=>r.z(()=>{const p=window.zone.lens.unseen.her.position,q=window.zone.w.pl.pos;return Math.hypot(p.x-q.x,p.z-q.z);}),l=[await far()];await page.waitForTimeout(300);await shot('2a');for(let i=0;i<3;i++){await press(r);await r.till(steady);await page.waitForTimeout(120);l.push(await far());if(i===0)await shot('2b');}await shot('2c');say(l[0]>6&&l[1]<3.2&&l[2]<l[1]&&l[3]<l[2],'far, three metres, nearer, nearer',l.map(x=>x.toFixed(1)).join(' '));
    await page.mouse.up({button:'right'});await r.till(low);say(await r.z(()=>!window.zone.lens.unseen.her.visible&&!window.zone.lens.glimpses.now),'the camera down: nobody');
    // 3: somebody on the print
    await page.mouse.down({button:'right'});await r.till(steady);const armed=await r.z(()=>window.zone.lens.glimpses.print());say(armed,'3: there is a place for him');const before=(await shots(r)).length;await page.mouse.down();await page.mouse.up();let seen=false;for(let i=0;i<30&&(await shots(r)).length===before;i++){seen||=await r.z(()=>window.zone.lens.unseen.her.visible);await page.waitForTimeout(30);}say(!seen,'the screen shows nobody');const n=(await shots(r)).at(-1).n,pic=await r.z(async n=>{const x=await window.zone.lens.album.get(n);return new Promise(o=>{const f=new FileReader();f.onload=()=>o(f.result);f.readAsDataURL(x);});},n);if(out){writeFileSync(out+'/case-3-print.webp',Buffer.from(pic.split(',')[1],'base64'));await shot('3-screen');}
    // the same place once more, without him: the two prints differ
    await r.till(steady);await press(r);const d=await r.z(async n=>{const q=async n=>{const i=await createImageBitmap(await window.zone.lens.album.get(n)),c=document.createElement('canvas');c.width=160;c.height=90;const g=c.getContext('2d');g.drawImage(i,0,0,160,90);return g.getImageData(0,0,160,90).data;},a=await q(n),b=await q(n+1);let k=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>14)k++;return k;},n);say(d>25,'he is on the print',d+' points of 14400');
    await page.mouse.up({button:'right'});say(!errors.length,'no errors',errors[0]??'');await page.context().close();
  },
  async many(){
    const r=await play(),{page,errors}=r;await page.mouse.down({button:'right'});await r.till(up);await press(r);await r.till(steady);
    const mem=()=>r.z(async()=>{window.gc?.();const i=window.zone.w.r.info.memory;return{g:i.geometries,t:i.textures,heap:Math.round(performance.memory.usedJSHeapSize/1e6)};}),a=await mem();
    // the second it stays on the screen is run through quicker
    const n=await r.z(async()=>{const z=window.zone,h=z.w.hand;let n=0;for(let i=0;i<40;i++){z.save={...z.save,photos:(z.save.photos??[]).slice(-3)};for(let k=0;k<200&&!h.steady;k++){if(h.shot>.6)h.shot=Math.max(h.shot,1.28);await new Promise(requestAnimationFrame);}const l=z.save.photos.at(-1)?.n;z.shoot();for(let k=0;k<200&&z.save.photos.at(-1)?.n===l;k++)await new Promise(requestAnimationFrame);if(z.save.photos.at(-1)?.n!==l)n++;}return n;});await page.waitForTimeout(600);
    const c=await mem();say(n===40,'forty photographs in a row',n);say(c.g<=a.g&&c.t<=a.t+1&&c.heap-a.heap<30,'nothing is left behind',JSON.stringify([a,c]));await page.mouse.up({button:'right'});say(!errors.length,'no errors',errors[0]??'');await page.context().close();
  },
  async sizes(){
    for(const [w,h] of [[1920,1080],[1024,768],[844,390]]){const {page,ctx,errors}=await open(b,{width:w,height:h,save:S0,quality:'medium'});await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play');await page.waitForTimeout(700);await page.mouse.move(w/2,h/2);await page.mouse.click(w/2,h/2);await page.waitForTimeout(400);await page.mouse.down({button:'right'});await page.waitForFunction(up,null,{timeout:5000});await page.waitForTimeout(700);
      const q=await page.evaluate(()=>{const g=window.zone.w.hand,m=g.body.children.at(-1),p=m.geometry.attributes.position,V=window.zone.w.cam.position.constructor;let x0=9,x1=-9,y0=9,y1=-9;for(let i=0;i<p.count;i++){const v=new V().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).project(g.cam);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);}return{x0,x1,y0,y1};});say(q.x0>-1&&q.x1<1&&q.y0>-1&&q.y1<1,`${w}x${h}: the whole screen is in the window`,`${Math.round((q.x1-q.x0)*50)} % wide`);if(out)await page.screenshot({path:`${out}/size-${w}.jpg`,type:'jpeg',quality:92});say(!errors.length,'no errors',errors[0]??'');await ctx.close();}
  },
  async phone(){
    const r=await play({mobile:true,width:844,height:390,quality:'low'},true),{page,errors}=r,t=page.getByRole('button',{name:'Камера',exact:true}),s=page.getByTestId('touch-snap');say(await s.count()===0,'no shutter while it is down');await t.dispatchEvent('pointerdown');await r.till(up);say(await s.waitFor({timeout:3000}).then(()=>true,()=>false),'the camera up: the shutter comes');const q=await s.boundingBox();say(q&&q.width>=64&&q.height>=64&&q.x>422&&q.x+q.width<=844&&q.y+q.height<=390,'64 points, on the right',JSON.stringify(q));if(out)await page.screenshot({path:out+'/phone.jpg',type:'jpeg',quality:92});await s.dispatchEvent('pointerdown');say(await r.till(()=>window.zone.save.photos?.length===1),'it takes a photograph');await t.dispatchEvent('pointerup');say(await r.till(low),'down again');say(!errors.length,'no errors',errors[0]??'');await page.context().close();
  },
};
for(const p of parts.split(',')){console.log('--',p);await run[p]();}
await b.close();console.log(bad?'NOT OK '+bad:'ALL OK');process.exit(bad?1:0);
