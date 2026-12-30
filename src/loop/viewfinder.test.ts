import {describe,expect,it} from 'vitest';import * as T from 'three';import {FOCUS,Viewfinder} from './viewfinder';import {CASES,caseOf} from './evidence';
const eye=new T.PerspectiveCamera(60,16/9,.1,100);eye.updateMatrixWorld(true);
const find=(p:T.Vector3)=>{const v=p.clone().project(eye),x=.5+v.x/1.6,y=.5-v.y/1.6;return v.z<1&&x>.03&&x<.97&&y>.03&&y<.97?{x,y}:null;};
const run=(v:Viewfinder,s:number,aims:{id:string;at:T.Vector3}[])=>{let n=0;for(let t=0;t<s;t+=1/60)if(v.update(1/60,eye,aims))n++;return n;};
describe('the corners on the glass',()=>{
  const at=(x:number,z:number)=>[{id:'a',at:new T.Vector3(x,0,z)}];
  it('sit down after four tenths of a second, once',()=>{const v=new Viewfinder({find},()=>true);expect(run(v,FOCUS.time-.05,at(.1,-2))).toBe(0);expect(v.caught).toBe('');expect(run(v,1,at(.1,-2))).toBe(1);expect(v.caught).toBe('a');expect(v.focus.s).toBeLessThan(.75);});
  it('do not reach far, aside or through a wall',()=>{for(const [x,z,c] of [[0,-3.8,true],[1.5,-2,true],[0,-2,false]] as const){const v=new Viewfinder({find},()=>c);run(v,1,at(x,z));expect(v.caught).toBe('');expect(v.focus.x).toBeCloseTo(.5,3);}});
  it('go after nothing, come nearer and tear off',async()=>{const v=new Viewfinder({find},()=>true);let over=false;void v.chase(new T.Vector3(-1.5,0,-14),new T.Vector3(.2,0,-2.4),6).then(()=>{over=true;});run(v,1.2,[]);const far=v.focus.s;expect(far).toBeLessThan(.7);run(v,4.2,at(0,-2));expect(v.focus.s).toBeGreaterThan(far*1.8);expect(v.caught).toBe('');run(v,1.6,[]);await Promise.resolve();expect(over).toBe(true);expect(v.focus.s).toBeGreaterThan(.9);});
  it('is over when the camera goes down',async()=>{const v=new Viewfinder({find},()=>true);let over=false;void v.chase(new T.Vector3(0,0,-9),new T.Vector3(0,0,-2),9).then(()=>{over=true;});run(v,1,[]);v.rest();await Promise.resolve();expect(over).toBe(true);expect(v.haunted).toBe(false);});
});
describe('the case',()=>{
  const p=(n:number,tag?:string)=>({n,gate:2,t:n,...(tag?{tag}:{})});
  it('has three marks for the eyes and two for the camera',()=>{for(const c of Object.values(CASES)){expect(c.marks).toHaveLength(5);expect(c.marks.filter(m=>m.hidden)).toHaveLength(2);}});
  it('opens with the fifth, in the order they were taken',()=>{const all=CASES[1]!.marks.map((m,i)=>p(9-i,'mark:'+m.id));expect(caseOf(3,all.slice(1))!.whole).toBe(false);const c=caseOf(3,[...all,p(12,'mark:palm'),p(13)])!;expect(c.whole).toBe(true);expect(c.found.map(f=>f.photo.n)).toEqual([5,6,7,8,9]);});
  it('there is no case before it is written',()=>{expect(caseOf(15,[])).toBeUndefined();});
});
