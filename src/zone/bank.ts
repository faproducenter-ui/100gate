import spans from './bank.json';
/** The recordings of the game (scripts/build-sound-bank.py): one file, every take is a span of it. Decoded once, played by both sound engines. */
export type Take=keyof typeof spans;
const takes=spans as unknown as Record<string,[number,number][]>,last:Record<string,number>={};
let buffer:AudioBuffer|undefined,loading:Promise<void>|undefined;
export const bankReady=()=>!!buffer;
export function loadBank(ctx:BaseAudioContext):Promise<void>{
  return loading??=fetch('assets/zone/audio/bank-1.mp3').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{buffer=b;}).catch(e=>{loading=undefined;console.warn('[100GATE] sounds',e);});
}
export type Shot={/** loudness */v?:number;rate?:number;/** seconds from now */at?:number;/** low-pass, Hz */lp?:number;/** a certain take, not a random one */take?:number;/** how far pitch and loudness may wander */loose?:number};
/** Plays one take of a recording into `out`, never the same take twice in a row, a touch higher or lower each time. */
export function shot(ctx:AudioContext,out:AudioNode,name:string,{v=1,rate=1,at=0,lp=0,take,loose=1}:Shot={}):boolean{
  const list=takes[name];if(!buffer||!list?.length||ctx.state!=='running')return false;
  let i=take??Math.floor(Math.random()*list.length);if(take===undefined&&list.length>1&&last[name]===i)i=(i+1)%list.length;last[name]=i;
  const [from,len]=list[i]!,s=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime+at;s.buffer=buffer;s.playbackRate.value=rate*(1+(Math.random()-.5)*.14*loose);g.gain.value=v*(1+(Math.random()-.5)*.26*loose);
  let q:AudioNode=s;if(lp){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;s.connect(f);q=f;}
  q.connect(g).connect(out);s.start(t,from,len);s.onended=()=>{g.disconnect();};return true;
}
