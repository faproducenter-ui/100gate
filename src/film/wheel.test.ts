import {describe,expect,it} from 'vitest';
import {at,drive,OUT} from './wheel';
const R=Math.PI/180,smooth=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
describe('hands on the wheel',()=>{
  // a long bend: 150 degrees to the left, held, and back
  const turn=(t:number)=>150*R*(smooth(t/2.4)-smooth((t-4)/2.4)),d=drive(turn,0,9);
  it('one of them always holds it',()=>{for(let i=0;i<d.l.length;i++)expect(d.l[i]!.lift<.01||d.r[i]!.lift<.01).toBe(true);});
  it('a hand that holds moves with the rim',()=>{for(let i=1;i<d.l.length;i++)for(const k of ['l','r'] as const){const a=d[k][i-1]!,b=d[k][i]!;if(a.lift||b.lift||a.hold<1||b.hold<1)continue;expect(Math.abs(b.angle-a.angle-(turn(i/60)-turn((i-1)/60)))).toBeLessThan(1e-6);}});
  it('neither goes further than an arm does',()=>{for(const k of ['l','r'] as const)for(const g of d[k])expect(Math.abs(g.angle)).toBeLessThan(OUT+30*R);});
  it('nothing jumps',()=>{for(let t=0;t<9;t+=.005){const a=at(d,t),b=at(d,t+.005);for(const k of ['l','r'] as const)expect(Math.abs(a[k].angle-b[k].angle)).toBeLessThan(.09);}});
  it('small corrections are made without letting go',()=>{const s=drive(t=>.5*Math.sin(t),0,12);expect(s.l.every(g=>g.lift===0)&&s.r.every(g=>g.lift===0)).toBe(true);});
});
