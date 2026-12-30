/** What he shows to those who come: the cross now, other things later. Pure rules: how long it has to be held, what it does and how it pays for that. */
export type Kind='ghost'|'body';
export type CharmId='cross';
/** every later thing is a row here, a place on the cloth (bag.ts) and a model in handheld.ts */
export const CHARMS:Record<CharmId,{on:readonly Kind[];reach:number;/** cosine of the angle from the middle of the picture */cone:number}>={cross:{on:['ghost'],reach:7,cone:Math.cos(25*Math.PI/180)}};
export const STOP=.4,HOLD=1.5,REST=20,REST_MAX=40;
export type Charm={/** seconds the wood still smoulders */rest:number;/** how many times it has worked */burnt:number;/** seconds he has been held before it */on:number;/** the one who does not mind has already looked at it */looked:boolean};
export const newCharm=(burnt=0,rest=0):Charm=>({rest,burnt,on:0,looked:false});
/** how long it rests after it has worked for the n-th time */
export const restOf=(n:number)=>Math.min(REST_MAX,REST+(n-1)*4);
/** how black it is, 0..1: never quite */
export const char=(n:number)=>n?Math.min(.92,.18+.12*n):0;
export type CharmEvent='stop'|'banish'|'wrong'|'let go';
/** `up`: it is before him; `sees`: who is in front of it, near and with no wall between */
export function show(c:Charm,dt:number,up:boolean,sees:Kind|undefined,id:CharmId='cross'):{c:Charm;event?:CharmEvent}{
  const n={...c,rest:Math.max(0,c.rest-dt)};
  if(!up||!sees){const was=c.on>=STOP;n.on=0;if(!up)n.looked=false;return{c:n,event:was?'let go':undefined};}
  if(n.rest>0){n.on=0;return{c:n,event:c.on>=STOP?'let go':undefined};}
  if(!CHARMS[id].on.includes(sees)){n.on=0;if(n.looked)return{c:n};n.looked=true;return{c:n,event:'wrong'};}
  n.on=c.on+dt;
  if(n.on>=STOP+HOLD){n.on=0;n.burnt++;n.rest=restOf(n.burnt);return{c:n,event:'banish'};}
  return{c:n,event:c.on<STOP&&n.on>=STOP?'stop':undefined};
}
/** how strongly the picture round him trembles, 0..1 */
export const grip=(c:Charm)=>c.on<STOP?0:Math.min(1,.35+(c.on-STOP)/HOLD*.65);
