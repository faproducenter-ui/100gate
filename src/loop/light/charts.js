import {Geo} from '../../zone/engine/util.js';

/** Where the light of the lamps and of the windows is counted beforehand (docs/specs/GATE-100-LIGHT.md). Boxes in the frame of the house:
 * [x0,x1,y0,y1,z0,z1]. A side of a wall belongs to a zone when the air right before it does. */
export const ZONES=[
 {id:'lecture',box:[5.07,15.09,.11,3.43,-.79,5.63]},
 {id:'corridor',box:[2,21.13,.11,3.43,-2.83,-.77]}];
/** width and height of the map, texels per metre, empty texels round a chart */
export const MAP={w:1024,h:1024,px:36,pad:2};
/** the corridor goes over to the old light between these two (house x) */
export const FADE=[2,5];

/** points in the air, for all that moves: [least corner, size, how many] in the world; the block they lie in is 18 x 7 x 39, the corridor from x=13 */
export const GRID=[{lo:[48.75,.27,9.23],size:[5.72,3.0,9.54],n:[13,7,20],at:0},{lo:[54.93,.27,6.15],size:[1.74,3.0,18.8],n:[5,7,39],at:13}];
export const BLOCK=[18,7,39];
/** the lamps that are counted, by groups: neighbours are never in one group, so any of them can go out alone. dx: where on the map group A passes from its first lamp to its last (house x) */
export const LAMPS={a:['t0:-1.8','t19:-1.8'],b:['t7:-1.8'],c:['t13:-1.8'],split:10};

const EPS=1e-4;
/** a quad of Geo: corner, two edges, normal, texture corner and its two edges */
const quads=g=>{const out=[];for(let o=0;o<g.p.length/3;o+=4){const v=k=>[0,1,2].map(i=>g.p[(o+k)*3+i]),t=k=>[g.u[(o+k)*2],g.u[(o+k)*2+1]],a=v(0),b=v(1),d=v(3),ua=t(0),ub=t(1),ud=t(3);
 out.push({a,e:b.map((q,i)=>q-a[i]),f:d.map((q,i)=>q-a[i]),n:[0,1,2].map(i=>g.n[o*3+i]),ua,ue:ub.map((q,i)=>q-ua[i]),uf:ud.map((q,i)=>q-ua[i])})}return out};
const part=(q,s0,s1,t0,t1)=>{const at=(a,e,f,i)=>a[i]+e[i]*s0+f[i]*t0;return{...q,a:[0,1,2].map(i=>at(q.a,q.e,q.f,i)),e:q.e.map(v=>v*(s1-s0)),f:q.f.map(v=>v*(t1-t0)),ua:[0,1].map(i=>at(q.ua,q.ue,q.uf,i)),ue:q.ue.map(v=>v*(s1-s0)),uf:q.uf.map(v=>v*(t1-t0))}};
const axis=v=>v.reduce((m,x,i)=>Math.abs(x)>Math.abs(v[m])?i:m,0);
/** the part of a quad inside a box, and the rest of it */
function clip(q,b){const k=axis(q.n),air=q.a[k]+q.n[k]*.03;if(air<b[k*2]||air>b[k*2+1])return{out:[q]};
 const span=e=>{const i=axis(e),x=(b[i*2]-q.a[i])/e[i],y=(b[i*2+1]-q.a[i])/e[i];return[Math.max(0,Math.min(x,y)),Math.min(1,Math.max(x,y))]},len=e=>Math.abs(e[axis(e)]);
 const [s0,s1]=span(q.e),[t0,t1]=span(q.f),E=EPS/len(q.e),F=EPS/len(q.f);if(s1-s0<E||t1-t0<F)return{out:[q]};
 const out=[];if(s0>E)out.push(part(q,0,s0,0,1));if(s1<1-E)out.push(part(q,s1,1,0,1));if(t0>F)out.push(part(q,s0,s1,0,t0));if(t1<1-F)out.push(part(q,s0,s1,t1,1));return{in:part(q,s0,s1,t0,t1),out}}
const inside=(p,S)=>S.some(b=>p[0]>b[0]&&p[0]<b[1]&&p[1]>b[2]&&p[1]<b[3]&&p[2]>b[4]&&p[2]<b[5]);
const seen=(q,S)=>{for(let i=0;i<7;i++)for(let j=0;j<7;j++){const s=(i+.5)/7,t=(j+.5)/7;if(!inside([0,1,2].map(k=>q.a[k]+q.e[k]*s+q.f[k]*t+q.n[k]*.012),S))return true}return false};

/** Takes the quads of the zones out of the geometries and gives every side of a wall one rectangle of the map, so that a wall cut by its doors has no seams.
 * Returns {parts:[{key,zone,geo}], charts, solids, hash}; a geo has an extra list `l`: the corners on the map. */
export function chart(geos){const S=[];for(const k in geos)S.push(...geos[k].all);
 const pieces=[];for(const key in geos){const g=geos[key],rest=[];let L=quads(g);
  for(const z of ZONES){const next=[];for(const q of L){const c=clip(q,z.box);next.push(...c.out);if(c.in)(seen(c.in,S)?pieces:next).push(c.in===q?q:{...c.in,key,zone:z.id})}L=next}
  rest.push(...L);g.p=[];g.n=[];g.u=[];g.i=[];for(const q of rest)push(g,q)}
 // one chart: the same plane, the same side, the same zone
 const C={};for(const q of pieces){const k=axis(q.n),id=[q.zone,k,Math.sign(q.n[k]),q.a[k].toFixed(3)].join();const c=C[id]??={id,k,zone:q.zone,q:[],lo:[1e9,1e9],hi:[-1e9,-1e9],ax:[0,1,2].filter(i=>i!==k)};c.q.push(q);c.ax.forEach((i,j)=>{for(const v of[q.a[i],q.a[i]+q.e[i]+q.f[i]]){c.lo[j]=Math.min(c.lo[j],v);c.hi[j]=Math.max(c.hi[j],v)}})}
 const charts=Object.values(C).sort((a,b)=>a.id<b.id?-1:1);let px=MAP.px;for(;px>8&&!pack(charts,px);px-=.5);
 const parts={};for(const c of charts)for(const q of c.q){const pt=parts[q.key+'|'+q.zone]??={key:q.key,zone:q.zone,geo:Object.assign(new Geo,{l:[]})};push(pt.geo,q);for(const [s,t] of[[0,0],[1,0],[1,1],[0,1]]){const v=c.ax.map((i,j)=>(q.a[i]+q.e[i]*s+q.f[i]*t-c.lo[j])*px),[u,w]=c.turn?[v[1],v[0]]:v;pt.geo.l.push((c.x+MAP.pad+.5+u)/MAP.w,(c.y+MAP.pad+.5+w)/MAP.h)}}
 return{parts:Object.values(parts),charts:charts.map(({k,zone,lo,hi,ax,x,y,w,h,turn,q})=>({k,n:q[0].n[k],at:q[0].a[k],zone,lo,hi,ax,x,y,w,h,turn:!!turn})),solids:S,px,hash:hash(charts,px)}}
const push=(g,q)=>{const at=(s,t)=>[0,1,2].map(i=>q.a[i]+q.e[i]*s+q.f[i]*t),tx=(s,t)=>[0,1].map(i=>q.ua[i]+q.ue[i]*s+q.uf[i]*t);g.quad(at(0,0),at(1,0),at(1,1),at(0,1),q.n,tx(0,0),tx(1,0),tx(1,1),tx(0,1))};
/** shelves, the tallest charts first */
function pack(L,px){for(const c of L){const a=Math.ceil((c.hi[0]-c.lo[0])*px)+1+MAP.pad*2,b=Math.ceil((c.hi[1]-c.lo[1])*px)+1+MAP.pad*2;c.turn=b>a;c.w=Math.max(a,b)+1&~1;c.h=Math.min(a,b)+1&~1;if(c.w>MAP.w)return false}
 const shelves=[];let y=0;for(const c of[...L].sort((a,b)=>b.h-a.h||b.w-a.w||(a.id<b.id?-1:1))){let s=shelves.find(s=>s.x+c.w<=MAP.w&&c.h<=s.h);if(!s){s={x:0,y,h:c.h};y+=c.h;if(y>MAP.h)return false;shelves.push(s)}c.x=s.x;c.y=s.y;s.x+=c.w}return true}
function hash(L,px){let h=2166136261;const eat=s=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)};eat(px+'');for(const c of L){eat(c.id+c.x+','+c.y);for(const q of c.q)eat([...q.a,...q.e,...q.f].map(v=>v.toFixed(3)).join())}return(h>>>0).toString(16).padStart(8,'0')}
