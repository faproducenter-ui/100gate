import {describe,expect,it} from 'vitest';
import {char,grip,newCharm,restOf,show,type Charm,type CharmEvent,type Kind} from './charm';
const hold=(c:Charm,s:number,sees:Kind|undefined,up=true)=>{const e:[number,CharmEvent][]=[];for(let t=0;t<s-1e-6;t+=.02){const r=show(c,.02,up,sees);c=r.c;if(r.event)e.push([Math.round((t+.02)*100)/100,r.event]);}return{c,e};};
describe('the cross',()=>{
  it('stops a ghost and then drives it away',()=>{const {c,e}=hold(newCharm(),2,'ghost');expect(e.map(q=>q[1])).toEqual(['stop','banish']);expect(e[0]![0]).toBeCloseTo(.4,1);expect(e[1]![0]).toBeCloseTo(1.9,1);expect(c.burnt).toBe(1);});
  it('lets go when he looks away too soon, and nothing is burnt',()=>{const a=hold(newCharm(),1,'ghost'),b=hold(a.c,.1,undefined);expect(b.e.map(q=>q[1])).toEqual(['let go']);expect(b.c.burnt).toBe(0);expect(b.c.rest).toBe(0);});
  it('does nothing while it smoulders, and works again after that',()=>{let {c}=hold(newCharm(),2,'ghost');expect(hold(c,5,'ghost').e).toEqual([]);c=hold(c,21,undefined,false).c;expect(hold(c,2,'ghost').e.map(q=>q[1])).toEqual(['stop','banish']);});
  it('rests longer each time, never for ever, and never burns away',()=>{expect([1,2,3,9].map(restOf)).toEqual([20,24,28,40]);expect(char(0)).toBe(0);expect(char(50)).toBeLessThan(1);});
  it('one with a body only looks at it, once for each showing',()=>{const {c,e}=hold(newCharm(),3,'body');expect(e.map(q=>q[1])).toEqual(['wrong']);expect(c.burnt).toBe(0);const d=hold(c,.1,'body',false).c;expect(hold(d,1,'body').e.length).toBe(1);});
  it('the picture trembles only once he is held',()=>{expect(grip(newCharm())).toBe(0);expect(grip({...newCharm(),on:1.9})).toBe(1);});
});
