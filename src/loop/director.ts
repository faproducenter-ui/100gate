/** Remembers what has frightened him and decides whether anything new may happen now. */
import {FEAR,SCARE} from './tuning';
export type Vec={x:number;y:number;z:number};
/** a loud hit is written with "!" before it: one for a shift */
export function mayScare(seen:readonly string[],id:string,since:number,fear:number,soft=false):boolean{
  if(seen.includes(id)||fear>=FEAR.panic||since<SCARE.rest)return false;
  return id[0]!=='!'||!soft&&!seen.some(s=>s[0]==='!');
}
/** true while he is not looking there: strange things move only then */
export function unseen(eye:Vec,dir:Vec,p:Vec,half=.35):boolean{
  const x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z,d=Math.hypot(x,y,z);if(d<.6)return false;
  return (x*dir.x+y*dir.y+z*dir.z)/d<half;
}
