import {describe,expect,it} from 'vitest';
import {breathHeard,canRun,drinkTea,eyesShut,frighten,holdFactor,level,newNerves,pulse,slips,tick,type NerveEvent,type Nerves,type Surroundings} from './nerves';

const calm:Surroundings={dark:false,quiet:true,room:'',running:false,moving:false,heavy:false,door:false,chase:false,monster:null,breathe:false,hidden:false,soft:false};
const run=(n:Nerves,sec:number,s:Partial<Surroundings>,dt=1/50)=>{const events:NerveEvent[]=[];for(let t=0;t<sec-1e-9;t+=dt){const r=tick(n,dt,{...calm,...s});n=r.n;events.push(...r.events);}return {n,events};};
/** one breath with the key: in for as long as it takes, let go, out */
const breath=(n:Nerves,s:Partial<Surroundings>={})=>{const a=run(n,2.1,{...s,breathe:true}),b=run(a.n,2.55,s);return {n:b.n,events:[...a.events,...b.events]};};

describe('fear',()=>{
  it('stays between 0 and 100 whatever happens',()=>{
    let n=newNerves(-50);expect(n.fear).toBe(0);n=frighten(n,1e6);expect(n.fear).toBe(100);n=frighten(n,-1e6);expect(n.fear).toBe(0);expect(newNerves(NaN,NaN).fear).toBe(0);
    let x=newNerves(60);for(let i=0;i<4000;i++){x=tick(x,.05,{...calm,dark:i%3===0,chase:i%2===0,monster:i%5?null:3,running:i%7<4,breathe:i%90<50,moving:i%7<5}).n;expect(x.fear).toBeGreaterThanOrEqual(0);expect(x.fear).toBeLessThanOrEqual(100);expect(x.strength).toBeGreaterThanOrEqual(0);expect(x.strength).toBeLessThanOrEqual(100);}
  });
  it('darkness alone never brings more than 50',()=>{expect(run(newNerves(0),200,{dark:true}).n.fear).toBeCloseTo(50,0);expect(run(newNerves(80),20,{dark:true}).n.fear).toBe(80);});
  it('falls in the light, faster in the duty room, fastest in the lock',()=>{const f=(s:Partial<Surroundings>)=>run(newNerves(70),4,s).n.fear;expect(f({})).toBeCloseTo(66,0);expect(f({room:'duty'})).toBeCloseTo(50,0);expect(f({room:'lock'})).toBeCloseTo(22,0);expect(f({room:'duty',dark:true})).toBeGreaterThan(69);});
  it('at 100 he stands for two and a half seconds, then it is 70',()=>{const a=run(newNerves(99.9),1,{chase:true});expect(a.events).toContain('stupor');expect(a.n.stupor).toBeGreaterThan(0);expect(canRun(a.n)).toBe(false);const b=run(a.n,2.2,{});expect(b.n.stupor).toBe(0);expect(b.n.fear).toBeLessThanOrEqual(70);});
  it('the softer setting halves what frightens, not what calms',()=>{expect(frighten(newNerves(0),20,true).fear).toBe(10);expect(frighten(newNerves(50),-20,true).fear).toBe(30);});
  it('the bracelet: 72 at rest, up to 25 more when running',()=>{expect(pulse(newNerves(0))).toBe(72);expect(pulse(newNerves(50))).toBe(117);expect(pulse(newNerves(0),1)).toBe(97);});
  it('levels, the reach of his breath, the hands',()=>{expect([0,25,50,75].map(f=>level(f))).toEqual([0,1,2,3]);expect([0,30,60,80].map(f=>breathHeard(newNerves(f)))).toEqual([0,0,6,12]);expect(holdFactor(newNerves(60))).toBe(1.3);expect(slips(newNerves(80),.1)).toBe(true);expect(slips(newNerves(60),.1)).toBe(false);});
  it('three sips of tea a shift',()=>{let n=newNerves(90);n=drinkTea(n);expect(n.fear).toBe(55);n=drinkTea(drinkTea(n));expect(n.tea).toBe(0);const f=frighten(n,40);expect(drinkTea(f)).toBe(f);});
});
describe('breath',()=>{
  it('three breaths take him from fright to below 50',()=>{for(const from of [50,60,74]){let n=newNerves(from);for(let i=0;i<3;i++)n=breath(n,{quiet:false}).n;expect(n.fear).toBeLessThan(50);}});
  it('in a panic the first one fails and a fourth is needed',()=>{const a=breath(newNerves(90),{quiet:false});expect(a.events).toContain('broke');expect(a.events).not.toContain('breathed');expect(a.n.fear).toBe(90);let n=a.n;n=breath(n,{quiet:false}).n;expect(n.fear).toBe(75);n=breath(n,{quiet:false}).n;n=breath(n,{quiet:false}).n;expect(n.fear).toBe(45);});
  it('the eyes are shut while he breathes and open at the first step',()=>{const a=run(newNerves(60),1,{breathe:true});expect(eyesShut(a.n)).toBe(true);const b=tick(a.n,.02,{...calm,breathe:true,moving:true});expect(eyesShut(b.n)).toBe(false);const c=breath(newNerves(60)),d=tick(c.n,.02,{...calm,moving:true});expect(d.events).toContain('opened');});
  it('they open by themselves after the last breath',()=>{const a=breath(newNerves(40)),b=run(a.n,.6,{});expect([...a.events,...b.events]).toEqual(['in','full','out','breathed','opened']);});
  it('in hiding the key holds the breath: six seconds, three when the heart races',()=>{const t=(f:number)=>{let n=newNerves(f),i=0;for(;i<900;i++){const r=tick(n,.01,{...calm,quiet:false,hidden:true,breathe:true});n=r.n;if(r.events.includes('gasp'))break;}return i/100;};expect(t(20)).toBeCloseTo(6,1);expect(t(80)).toBeCloseTo(3,1);expect(breathHeard(run(newNerves(80),1,{hidden:true,breathe:true}).n)).toBe(0);});
});
describe('strength',()=>{
  it('about seven seconds of running, then three without',()=>{let n=newNerves(),t=0;while(n.strength>0&&t<20){n=tick(n,.02,{...calm,running:true,moving:true}).n;t+=.02;}expect(t).toBeGreaterThan(6.8);expect(t).toBeLessThan(7.4);expect(canRun(n)).toBe(false);n=run(n,3.05,{moving:true}).n;expect(canRun(n)).toBe(true);});
  it('comes back standing faster than walking, and slower when he is scared',()=>{const g=(s:Partial<Surroundings>,fear=0)=>run({...newNerves(fear,0),idle:0},3.2,{quiet:false,...s}).n.strength;expect(g({})).toBeCloseTo(50,-1);expect(g({moving:true})).toBeCloseTo(32,-1);expect(g({},60)).toBeLessThan(g({})*.65);});
  it('the accumulator is carried over 45 metres with one stop, from anywhere with two at most',()=>{for(const from of [100,60,30]){let n=newNerves(0,from),way=0,stops=0,rest=false;for(let i=0;i<30000&&way<45;i++){n=tick(n,.02,{...calm,heavy:!rest,moving:!rest}).n;if(!rest)way+=1.2*.02;if(!rest&&n.strength<=0){rest=true;stops++;}if(rest&&n.strength>=90)rest=false;}expect(way).toBeGreaterThanOrEqual(45);expect(stops).toBeLessThanOrEqual(from===100?1:2);}});
});
