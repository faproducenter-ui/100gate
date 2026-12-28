import {describe,expect,it} from 'vitest';
import {DOOR_OPEN,DoorMotion,type Body,type DoorSound} from './door';

const leaf={x0:.003,x1:.917,z0:-.046,z1:-.006},DT=1/60;
/** a person who gives way as the game lets him: he walks where he wants, the door may move him, the leaf and the walls stop him */
function live(m:DoorMotion,p:{x:number;z:number;vx?:number;vz?:number},sec:number,wall=(x:number,z:number)=>({x,z})){
  const b:Body={x:p.x,z:p.z,r:.283,vx:p.vx??0,vz:p.vz??0};let push:{x:number;z:number}|undefined,least=9,fastest=0,last=m.a;
  for(let i=0;i<sec*60;i++){
    let vx=b.vx,vz=b.vz;if(push){const l=Math.hypot(push.x,push.z),nx=push.x/l,nz=push.z/l,c=vx*nx+vz*nz;if(c<l){vx+=(l-c)*nx;vz+=(l-c)*nz;}fastest=Math.max(fastest,l);}
    let q=wall(b.x+vx*DT,b.z+vz*DT);if(m.near(m.a,q.x,q.z).d<b.r+.001)q=push&&m.near(m.a,q.x,q.z).d>=m.near(m.a,b.x,b.z).d?q:{x:b.x,z:b.z};
    b.x=q.x;b.z=q.z;push=m.step(DT,b);least=Math.min(least,m.near(m.a,b.x,b.z).d-b.r);last=m.a;
  }
  return{b,least,fastest,last};
}

describe('a door',()=>{
  it('opens wide in about three quarters of a second and shuts again',()=>{
    const said:DoorSound[]=[],m=new DoorMotion(leaf,DOOR_OPEN,s=>said.push(s));expect(m.isOpen).toBe(false);m.press();let t=0;while(m.goal&&t<3){m.step(DT);t+=DT;}
    expect(m.a).toBeCloseTo(DOOR_OPEN,3);expect(t).toBeGreaterThan(.7);expect(t).toBeLessThan(1);expect(m.isOpen).toBe(true);
    m.press();for(let i=0;i<90;i++)m.step(DT);expect(m.a).toBe(0);expect(said).toEqual(['handle','latch','move','stop','move','shut']);
  });
  it('is slammed three times as fast, with one bang, and still not on the one in the opening',()=>{
    const said:DoorSound[]=[],m=new DoorMotion(leaf,DOOR_OPEN,s=>said.push(s));m.set(DOOR_OPEN);m.slam();let t=0;while(m.goal&&t<3){m.step(DT);t+=DT;}expect(t).toBeLessThan(.42);expect(said).toEqual(['slam']);
    const n=new DoorMotion(leaf);n.set(DOOR_OPEN);n.slam();const r=live(n,{x:.5,z:0},1);expect(n.a).toBeGreaterThan(.2);expect(r.least).toBeGreaterThan(-.004);
  });
  it('gently moves back the one who pulls it, from every distance, and never touches him',()=>{
    for(const d of [.33,.4,.6,.9,1.6])for(const x of [.2,.45,.75,.95]){
      const m=new DoorMotion(leaf);m.press();const r=live(m,{x,z:d},2);
      expect(m.a,`${x} ${d}`).toBeCloseTo(DOOR_OPEN,2);expect(r.least).toBeGreaterThan(-.004);expect(r.fastest).toBeLessThanOrEqual(1.0001);
    }
  });
  it('opens even when he walks against it',()=>{const m=new DoorMotion(leaf);m.press();live(m,{x:.45,z:.4,vz:-1.75},3);expect(m.a).toBeGreaterThan(1.2);});
  it('waits for the one who has nowhere to go, and finishes by itself when he leaves',()=>{
    const m=new DoorMotion(leaf);m.press();const r=live(m,{x:.6,z:.4},2,(x,z)=>({x:Math.max(.55,Math.min(.65,x)),z:Math.min(.5,z)}));
    expect(m.a).toBeLessThan(.7);expect(m.goal).toBe('open');expect(r.least).toBeGreaterThan(-.004);for(let i=0;i<90;i++)m.step(DT);expect(m.a).toBeCloseTo(DOOR_OPEN,3);
  });
  it('does not shut on the one who stands in the opening',()=>{
    const m=new DoorMotion(leaf);m.set(DOOR_OPEN);m.press();const r=live(m,{x:.5,z:0},2);expect(m.a).toBeGreaterThan(.2);expect(r.fastest).toBe(0);expect(r.least).toBeGreaterThan(-.004);
    for(let i=0;i<90;i++)m.step(DT);expect(m.a).toBe(0);
  });
  it('gives way to a shoulder only to its own side, and not at all when it is shut',()=>{
    const m=new DoorMotion(leaf);m.set(.4);live(m,{x:.7,z:-.5,vz:1.5},1.5);expect(m.a).toBeGreaterThan(.9);
    const n=new DoorMotion(leaf);n.set(.6);live(n,{x:.5,z:1.2,vz:-1.5},1.5);expect(n.a).toBeCloseTo(.6,5);
    const s=new DoorMotion(leaf);live(s,{x:.5,z:-.6,vz:1.5},1);expect(s.a).toBe(0);
  });
  it('a press on a door that stands ajar opens it',()=>{const m=new DoorMotion(leaf);m.set(.44);expect(m.press()).toBe(true);for(let i=0;i<90;i++)m.step(DT);expect(m.a).toBeCloseTo(DOOR_OPEN,3);});
});
