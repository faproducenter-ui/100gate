import {describe,expect,it} from 'vitest';
import {arrived,caught,goal,has,newShift,pass,putDown,readShift,rewindTo,SHIFT_SPOTS,step,use,wanted,type Shift} from './gates';
import {GOALS,LAST,ORDERS} from './orders';
import {mayScare,unseen} from './director';

const go=(s:Shift,...ids:string[])=>ids.reduce((q,i)=>{const n=use(q,i);expect(n.s,i).not.toBe(q);return n.s;},s);
const start=()=>go(newShift(),'bell','porchNote','clamp0','clamp1','accu','shelf','wire0','wire1','bell');
describe('the course of the shift',()=>{
  it('always wants a thing that can be used now, down to the last gate',()=>{
    let s=newShift(),n=0;const steps:string[]=[];
    while(step(s)!=='end'&&n++<60){steps.push(s.n+':'+step(s));expect(goal(s)).not.toBe('');
      if(step(s)==='enter'){s=pass(s);continue;}
      const w=wanted(s)!;expect(SHIFT_SPOTS[w]!.when(s),steps.at(-1)).toBe(true);const was=s;s=use(s,w).s;expect(s,w).not.toBe(was);if(has(s,'gate'))s=pass(s);}
    expect(s.n).toBe(LAST+1);expect(steps[0]).toBe('1:light');expect(steps).toContain('1:carry');expect(steps).toContain('3:key');
  });
  it('the bell is dead until the accumulator stands on its shelf with both clamps on',()=>{
    expect(use(newShift(),'bell').ev).toBe('deadBell');const s=go(newShift(),'bell','porchNote','clamp1','clamp0','accu','shelf','wire1');expect(use(s,'bell').ev).toBe('deadBell');expect(use(go(s,'wire0'),'bell').ev).toBe('ring');expect(pass(s)).toBe(s);
  });
  it('the note may be read before the bell is tried, the accumulator put down and lifted again',()=>{let s=go(newShift(),'porchNote');expect(step(s)).toBe('car');s=go(s,'clamp0','clamp1','accu');s=putDown(s,3,4);expect(s.accu).toEqual({at:'ground',x:3,z:4});expect(wanted(s)).toBe('accu');s=go(s,'accu');expect(wanted(s)).toBe('shelf');});
  it('gate 3 opens only with its key; the key may be fetched without looking into the cabinet',()=>{let s=go(pass(start()),'order');s=pass(go(arrived(s),'hallSwitch','gateB'));expect(s.n).toBe(3);s=go(s,'order');expect(use(s,'gateB').ev).toBe('locked');s=go(s,'key3');expect(step(s)).toBe('gate');expect(pass(go(s,'gateB')).n).toBe(4);});
  it('gate 2 lets him through in the dark too',()=>{const s=go(pass(start()),'order','gateB');expect(pass(s).n).toBe(3);});
  it('caught at any step: every stamp stays and there is a place to go back to',()=>{let s=newShift(),n=0;while(step(s)!=='end'&&n++<60){const c=caught(s);expect(c.done).toEqual(s.done);expect(step(c)).toBe(step(s));expect(c.fear).toBe(40);expect(rewindTo(c)).toBe(s.n===1?'porch':'lock');s=step(s)==='enter'?pass(s):use(s,wanted(s)!).s;if(has(s,'gate'))s=pass(s);}});
  it('every gate has its lines, places, voice and two ways out; at most four lines of five words',()=>{for(let n=2;n<=LAST;n++){const o=ORDERS[n]!;expect(o.lines.length).toBeLessThanOrEqual(4);for(const l of o.lines){expect(l.text.replace(/[.,№]/g,' ').trim().split(/\s+/).length).toBeLessThanOrEqual(5);expect(SHIFT_SPOTS[l.at]).toBeTruthy();}expect(o.say.text).not.toBe('');expect(o.rescue.length).toBeGreaterThanOrEqual(2);}for(const g of Object.values(GOALS))expect(g).not.toBe('');});
  it('a damaged save gives a game that can be played',()=>{for(const v of [null,5,{},{n:99,done:[1,'x'],accu:3},{n:-4,fear:'a',tea:99}]){const s=readShift(v);expect(s.n).toBeGreaterThanOrEqual(1);expect(s.n).toBeLessThanOrEqual(LAST+1);expect(s.tea).toBeLessThanOrEqual(3);expect(goal(s)).not.toBe('');}const s=go(start());expect(readShift(JSON.parse(JSON.stringify(s)))).toEqual(s);});
});
describe('the director',()=>{
  it('nothing twice, nothing in a panic, nothing right after a scare, one loud hit for a shift',()=>{expect(mayScare([],'a',50,10)).toBe(true);expect(mayScare(['a'],'a',50,10)).toBe(false);expect(mayScare([],'a',50,80)).toBe(false);expect(mayScare([],'a',20,10)).toBe(false);expect(mayScare(['!x'],'!y',90,10)).toBe(false);expect(mayScare([],'!y',90,10)).toBe(true);expect(mayScare([],'!y',90,10,true)).toBe(false);});
  it('knows where he looks',()=>{const o={x:0,y:0,z:0},f={x:0,y:0,z:-1};expect(unseen(o,f,{x:0,y:0,z:-5})).toBe(false);expect(unseen(o,f,{x:0,y:0,z:5})).toBe(true);expect(unseen(o,f,{x:6,y:0,z:-1})).toBe(true);});
});
