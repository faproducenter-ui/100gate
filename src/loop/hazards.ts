/** What cannot be seen and can be measured: radiation, air, fields. Pure: where it is and what it does to him; the picture and the sounds of it are elsewhere (scanner.ts, shift page). */
export type P3={x:number;y:number;z:number};
export type Source={at:P3;/** what it gives at one metre */power:number;/** the field in front counts more than the one behind */name:string};
export type Air={o2:number;co:number;h2s:number;dust:number};
export type Reading={rad:number;o2:number;co:number;h2s:number;dust:number;emf:number};
export const CLEAN:Air={o2:20.9,co:0,h2s:0,dust:.03};
/** normal everywhere, and where the instrument begins to warn and to scream */
export const LIMIT={rad:.30,radRed:30,o2:19.5,co:35,h2s:10,dust:.5,emf:10} as const;
export const BACKGROUND=.11,FIELD=.9;
const d2=(a:P3,b:P3)=>(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2;
/** radiation falls with the square of the distance; every wall in between halves it */
export const dose=(at:P3,list:readonly Source[],walls:(a:P3,b:P3)=>number)=>list.reduce((s,q)=>s+q.power/Math.max(.09,d2(at,q.at))*.5**walls(q.at,at),BACKGROUND);
/** a field falls faster and does not mind walls much; behind his back the sensor hears half of it */
export const field=(at:P3,look:P3,list:readonly Source[])=>list.reduce((s,q)=>{const r=Math.sqrt(d2(at,q.at)),x=q.at.x-at.x,y=q.at.y-at.y,z=q.at.z-at.z,f=r<.3||x*look.x+y*look.y+z*look.z>0?1:.5;return s+q.power*f/Math.max(.25,r**2.4);},FIELD);
/** two rooms with an open door between them grow alike in about eight seconds; the open air never changes */
export function mix(air:Record<string,Air>,links:readonly (readonly [string,string,number])[],dt:number,own:Record<string,Partial<Air>>):Record<string,Air>{
  const out:Record<string,Air>={};for(const k in air)out[k]={...air[k]!};
  for(const [a,b,open] of links){if(open<=0)continue;const A=air[a]??CLEAN,B=air[b]??CLEAN,k=(1-Math.exp(-dt/8*2))*open*.5;for(const g of ['o2','co','h2s','dust'] as const){const d=(B[g]-A[g])*k;if(out[a])out[a]![g]+=d;if(out[b])out[b]![g]-=d;}}
  // what is bad in a room comes back once it is shut again
  for(const k in own)if(out[k]){const shut=!links.some(([a,b,o])=>o>.05&&(a===k||b===k));for(const g in own[k]){const n=g as keyof Air;out[k]![n]+=(own[k]![n]!-out[k]![n])*(1-Math.exp(-dt/(shut?25:60)));}}
  return out;
}
/** the instrument is slow: a second and a half behind the truth */
export const follow=(was:Reading,now:Reading,dt:number):Reading=>{const k=1-Math.exp(-dt/.55),o={...was};for(const n in now){const g=n as keyof Reading;o[g]+=(now[g]-was[g])*k;}return o;};
export type Harm={/** 0..1, at 1 the tape is spoilt and wound back */film:number;lungs:number};
export const FILM_SECONDS=20,LUNG_SECONDS=25,WARN=5,RECOVER=15;
export const badAir=(r:Pick<Reading,'o2'|'co'|'h2s'>)=>r.o2<LIMIT.o2||r.co>LIMIT.co||r.h2s>LIMIT.h2s;
/** what the places do to him; `true` of `out`: this tape is over */
export function suffer(h:Harm,rad:number,air:Air,dt:number):{harm:Harm;out:'film'|'lungs'|''}{
  const go=(v:number,on:boolean,s:number)=>Math.min(1,Math.max(0,v+(on?dt/s:-dt/RECOVER))),harm={film:go(h.film,rad>LIMIT.radRed,FILM_SECONDS),lungs:go(h.lungs,badAir(air),LUNG_SECONDS)};
  return{harm,out:harm.film>=1?'film':harm.lungs>=1?'lungs':''};
}
/** how loudly the picture warns: nothing at first, then more and more, plain in the last five seconds */
export const warning=(v:number,seconds:number)=>{const left=(1-v)*seconds;return v<=0?0:left>WARN?v*.55:.55+.45*(1-left/WARN);};
/** clicks of the counter: single ones, at chance moments, their number follows the dose */
export const clicks=(rad:number,dt:number,chance:number)=>chance<1-Math.exp(-dt*Math.min(38,.35+rad*1.25));
