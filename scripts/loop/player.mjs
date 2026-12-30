// A player made of the game's own keyboard and mouse events, for the checks: finds his way over the floor, walks it with W, looks at things. Runs inside the page; the clock is ours.
export const player=live=>{
  const z=window.zone,w=z.w,pl=w.pl,P=w.P,R=P.R,real=w.render.bind(w),C=.25;if(!live)window.requestAnimationFrame=()=>0;
  // nothing is drawn, but the game still learns from the picture's side whether he is in the house and near its screens
  const blind=()=>{w.cam.updateMatrixWorld();w.inside=w.indoors(w.cam.position);const l=w._l;w.near=l.x>-30&&l.x<30&&l.z<16&&l.z>-16?1:0;w.here=w.roomOf(w.cam.position);w.electric(1/60)};if(!live)w.render=blind;
  const Q={x:0,y:0,z:0,w:1},cap=new R.Capsule(.52,.29),skip=c=>c!==pl.c&&!(P.doors.has(c.handle)&&P.doors.get(c.handle).m.a<.9);
  const under=(x,y,q)=>{const h=P.w.castRay(new R.Ray({x,y:y+.42,z:q},{x:0,y:-1,z:0}),1.1,true,undefined,undefined,undefined,undefined,skip);return h?y+.42-h.timeOfImpact:null};
  // the sole is wider than a crack: where the middle finds nothing near, the edges are asked
  const floor=(x,y,q)=>{const f=under(x,y,q);if(f!==null&&Math.abs(f-y)<.33)return f;for(const [a,c] of [[.14,0],[-.14,0],[0,.14],[0,-.14]]){const g=under(x+a,y,q+c);if(g!==null&&Math.abs(g-y)<.33)return g}return f};
  const fits=(x,y,q)=>!P.w.intersectionWithShape({x,y:y+.98,z:q},Q,cap,undefined,undefined,undefined,undefined,skip);
  const mouse=(x,y)=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:Math.round(x),movementY:Math.round(y),bubbles:true}));
  const y0=pl.yaw;mouse(100,0);const K=(y0-pl.yaw)/100;mouse(-100,0);const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const face=(X,Y,Z,f=.35)=>{const e=w.cam.position,d=wrap(pl.yaw-Math.atan2(e.x-X,e.z-Z)),p=pl.pitch-Math.atan2(Y-e.y,Math.hypot(X-e.x,Z-e.z));mouse(d*f/K,p*f/K);return Math.hypot(d,p)};
  // in real time the head is turned a little in every picture, towards LIVE.aim or along LIVE.path
  if(live){const L=window.LIVE={path:null,i:0,aim:null,off:9,at:0};let was=performance.now(),px=0,pz=0,still=0;const turn=t=>{requestAnimationFrame(turn);const dt=Math.min(.05,(t-was)/1000);was=t;
      if(L.path){const l=L.path,p=pl.pos;while(L.i<l.length-1&&Math.hypot(l[L.i][0]-p.x,l[L.i][2]-p.z)<(L.i<l.length-2?.5:.22))L.i++;const n=l[Math.min(l.length-1,L.i+2)],q=l[L.i],e=w.cam.position,k=Math.hypot(q[0]-p.x,q[2]-p.z);
        const far=l[Math.min(l.length-1,L.i+5)],y=e.y-.10;L.off=face(L.i<l.length-3?(n[0]+far[0])/2:q[0],L.aimY??y,L.i<l.length-3?(n[2]+far[2])/2:q[2],1-Math.exp(-dt*4.5));L.done=L.i===l.length-1&&k<.24;
        L.door='';for(const d of w.inn.leaves){if(d.m.a>.9||Math.abs(d.o.position.y-pl.feet)>1)continue;const c=d.spec.yaw,o=d.o.position,mx=o.x+Math.cos(c)*d.w/2,mz=o.z-Math.sin(c)*d.w/2;if(Math.hypot(mx-p.x,mz-p.z)<1.3&&l.slice(L.i,L.i+9).some(v=>Math.hypot(v[0]-mx,v[2]-mz)<.45)){L.door=d.id;L.doorAt=[mx,o.y+1.1,mz]}}
        still=Math.hypot(p.x-px,p.z-pz)<.004?still+dt:0;px=p.x;pz=p.z;L.stuck=still>1.4}
      else if(L.aim)L.off=face(...L.aim,1-Math.exp(-dt*(L.speed??5)))};requestAnimationFrame(turn)}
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
};
