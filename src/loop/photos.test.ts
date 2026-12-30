import {describe,expect,it} from 'vitest';
import {Album,clock,marksOf,nextNumber,readPhotos,shiftOf,used} from './photos';
const p=(n:number,gate=2,tag?:string)=>({n,gate,t:n*10,...(tag?{tag}:{})});
describe('photographs',()=>{
  it('counts the frames of one shift only',()=>{expect(used([p(1,1),p(2,10),p(3,11)],5)).toBe(2);expect(used([p(1,1)],11)).toBe(0);expect([1,10,11,100].map(shiftOf)).toEqual([1,1,2,10]);});
  it('gives a frame back when a print is wiped, and never the number of one that is kept',()=>{const l=[p(1),p(2),p(3)].filter(x=>x.n!==2);expect(used(l,2)).toBe(2);expect(nextNumber(l)).toBe(4);});
  it('reads old and damaged saves',()=>{expect(readPhotos(undefined)).toEqual([]);expect(readPhotos({})).toEqual([]);expect(readPhotos([p(1),p(1),null,{n:-1,gate:1,t:0},{n:2,gate:NaN,t:0},{n:3,gate:3,t:5,tag:7},p(4,3,'mark:print')])).toEqual([p(1),{n:3,gate:3,t:5},p(4,3,'mark:print')]);});
  it('knows the pieces of the case',()=>{expect([...marksOf([p(1,2,'mark:a'),p(2,2,'doc:x'),p(3,2,'mark:a')])]).toEqual(['a']);});
  it('writes the time as the camera does',()=>{expect(clock(737)).toBe('00:12:17');});
  it('lives without the store of the browser',async()=>{const a=new Album(),b=new Blob(['x']);expect(await a.put(1,b)).toBe(false);expect(await a.get(1)).toBe(b);await a.drop(1);expect(await a.get(1)).toBeUndefined();await a.clear();});
});
