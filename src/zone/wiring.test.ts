import {describe,expect,it} from 'vitest';
import {live,located,makeBoard,makeBreaks,POINTS,reached,solved,turn,turnPiece,voltage,type Board} from './wiring';

/** Solve by search: a piece at a time, keeping only turns that match the neighbours already placed. */
function solvable(b:Board){
  const arms=[...b.arms];
  const fits=(i:number)=>{const x=i%b.w,y=Math.floor(i/b.w),a=arms[i]!;
    if(x===0&&!!(a&8)!==(i===b.source))return false;
    if(x===b.w-1&&!!(a&2)!==b.outputs.includes(i))return false;
    if(y===0&&a&1||y===b.h-1&&a&4)return false;
    if(x>0&&!!(a&8)!==!!(arms[i-1]!&2))return false;
    return !(y>0&&!!(a&1)!==!!(arms[i-b.w]!&4));};
  const place=(i:number):boolean=>{if(i===arms.length)return solved({...b,arms});
    for(let n=0;n<4;n++){arms[i]=turn(arms[i]!);if(fits(i)&&place(i+1))return true;}return false;};
  return place(0);
}
describe('wiring',()=>{
  it('every board can be solved and none comes solved',()=>{
    for(let seed=1;seed<40;seed++){const b=makeBoard(seed);expect(solved(b)).toBe(false);expect(b.arms.every(a=>a>0)).toBe(true);expect(solvable(b)).toBe(true);}
  });
  it('four quarter turns bring a piece back, and the feed starts at the source',()=>{
    const b=makeBoard(5);let c=b;for(let i=0;i<4;i++)c=turnPiece(c,3);expect(c.arms).toEqual(b.arms);
    expect(live({...b,arms:b.arms.map((a,i)=>i===b.source?2:a)}).size).toBe(0);expect(reached(b)).toHaveLength(3);
  });
  it('a break lies between the last live point and the first dead one',()=>{
    for(let seed=1;seed<30;seed++)for(const k of makeBreaks(seed)){
      expect(voltage(k,0)).toBe(true);expect(voltage(k,POINTS-1)).toBe(false);
      expect(located(k,[k-1])).toBe(false);expect(located(k,[0,k,k-1])).toBe(true);}
  });
});
