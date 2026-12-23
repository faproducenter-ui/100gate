/**
 * The drive and the crash of the opening, computed once by tools/film/crash.ts with real suspension, tyres and mass, and played back here.
 * 60 frames a second; between frames everything is interpolated, so the film can be stopped or scrubbed at any time.
 */
/** The car of the film, metres: its frame stands on the ground between the axles, +z forward, +x to its left. */
export const CAR={scale:1.12,lift:.687*1.12,front:1.108*1.12,rear:-1.205*1.12,track:.628*1.12,wheel:.318*1.12,nose:1.74*1.12,tail:-1.80*1.12,side:.757*1.12};
export const RATE=60,BODY=18,PIECES=16;
/** per car and frame: position 3, quaternion 4, four suspension travels, four wheel angles, steering of the front wheels, speed, how far the crushing plane has gone in */
export type Pose={p:[number,number,number];q:[number,number,number,number];travel:number[];spin:number[];steer:number;speed:number;crush:number};
export type Motion={start:number;crash:number;frames:number;debrisFrames:number;/** the plane each nose is crushed behind, in the car's own frame */planes:{n:[number,number,number];from:number}[];data:Float32Array};

export async function loadMotion(url:string):Promise<Motion>{
  const r=await fetch(url);if(!r.ok)throw Error(`${url}: ${r.status}`);return unpack(await r.arrayBuffer());
}
export function unpack(b:ArrayBuffer):Motion{
  const h=new Float32Array(b,0,16);
  return{start:h[0]!,crash:h[1]!,frames:h[2]!,debrisFrames:h[3]!,planes:[0,1].map(i=>({n:[h[4+i*4]!,h[5+i*4]!,h[6+i*4]!],from:h[7+i*4]!})),data:new Float32Array(b,64)};
}
const mixQuat=(a:Float32Array,i:number,j:number,u:number):[number,number,number,number]=>{
  let dot=0;for(let k=0;k<4;k++)dot+=a[i+k]!*a[j+k]!;const s=dot<0?-1:1,q=[0,1,2,3].map(k=>a[i+k]!*(1-u)+a[j+k]!*u*s),l=Math.hypot(...q)||1;
  return q.map(v=>v/l) as [number,number,number,number];
};
const frame=(t:number,count:number)=>{const f=Math.min(count-1.0001,Math.max(0,t*RATE)),i=Math.floor(f);return[i,f-i] as const;};
/** car 0 is the player's */
export function pose(m:Motion,car:0|1,t:number):Pose{
  const [i,u]=frame(t-m.start,m.frames),a=(i*2+car)*BODY,b=a+BODY*2,d=m.data,mix=(k:number)=>d[a+k]!*(1-u)+d[b+k]!*u;
  return{p:[mix(0),mix(1),mix(2)],q:mixQuat(d,a+3,b+3,u),travel:[7,8,9,10].map(mix),spin:[11,12,13,14].map(mix),steer:mix(15),speed:mix(16),crush:mix(17)};
}
export function piece(m:Motion,k:number,t:number){
  const [i,u]=frame(t-m.crash,m.debrisFrames),o=m.frames*2*BODY,a=o+(i*PIECES+k)*7,b=a+PIECES*7,d=m.data,mix=(j:number)=>d[a+j]!*(1-u)+d[b+j]!*u;
  return{p:[mix(0),mix(1),mix(2)] as [number,number,number],q:mixQuat(d,a+3,b+3,u)};
}
