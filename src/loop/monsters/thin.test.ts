import {describe,expect,it} from 'vitest';
import {Nav} from './nav';
import {ghostMay,knock,newThin,THIN,thinComes,thinSpeed,thinTick,type Sense,type Thin} from './thin';
const calm:Sense={sees:false,hears:false,dist:12,lamp:false,safe:false,seen:true};
const live=(b:Thin,sec:number,s:Partial<Sense>={})=>{const said:string[]=[];for(let i=0;i<sec*60;i++){const r=thinTick(b,1/60,{...calm,...s});b=r.b;said.push(...r.events);}return{b,said};};
describe('the thin one',()=>{
  it('gives an honest warning of more than two seconds before he runs',()=>{
    const r=live(newThin('roam'),4.3,{sees:true});expect(r.said).toEqual(['alert','notice']);expect(thinSpeed(r.b)).toBe(0);
    const c=live(r.b,.3,{sees:true});expect(c.b.state).toBe('chase');expect(thinSpeed(c.b)).toBe(THIN.run);
  });
  it('catches only the one he sees, near, and not while the player is safe',()=>{
    expect(live(newThin('chase'),1,{sees:true,dist:.9,safe:true}).b.state).toBe('chase');expect(live(newThin('chase'),1,{hears:true,dist:.9}).b.state).toBe('chase');
    expect(live(newThin('chase'),1,{sees:true,dist:.9}).said).toEqual(['grab','caught']);
  });
  it('loses the one who hides, looks for him, goes away and is gone when nobody looks',()=>{
    const r=live(newThin('chase'),8.5);expect(r.said).toEqual(['lost']);expect(r.b.state).toBe('leave');expect(live(r.b,1,{seen:false}).said).toEqual(['gone']);
  });
  it('covers his face after a whole second of light, and not again for twenty',()=>{
    expect(live(newThin('chase'),.9,{sees:true,dist:4,lamp:true}).b.state).toBe('chase');const r=live(newThin('chase'),1.1,{sees:true,dist:4,lamp:true});expect(r.said).toEqual(['weak']);expect(thinSpeed(r.b)).toBe(0);
    expect(live(newThin('chase'),2,{sees:true,dist:7,lamp:true}).said).toEqual([]);
    expect(live({...newThin('chase'),tired:19},5,{sees:true,dist:4,lamp:true}).said).toEqual([]);
  });
  it('lies for a while when he is knocked down and then begins with a warning again',()=>{const r=live(knock(newThin('chase')),4,{sees:true});expect(r.said).toEqual(['up']);expect(r.b.state).toBe('alert');expect(knock(newThin('away')).state).toBe('away');});
  it('comes to the one who dawdles or makes a noise, never early and never at the last gate',()=>{
    expect(thinComes(6,999,9,0)).toBe(false);expect(thinComes(7,100,0,0)).toBe(false);expect(thinComes(7,241,0,0)).toBe(true);expect(thinComes(8,10,3,0)).toBe(true);expect(thinComes(10,999,9,0)).toBe(false);expect(thinComes(13,999,0,12)).toBe(false);expect(thinComes(15,999,0,12)).toBe(true);
  });
});
describe('the ghost',()=>{
  const a={n:4,since:60,times:0,quota:2,fear:20,last:0,taboo:false};
  it('is not there at the first two gates, in a lock, soon after a scare or too often',()=>{
    expect(ghostMay(a)).toBe('yes');for(const p of [{n:2},{taboo:true},{since:30},{times:2}])expect(ghostMay({...a,...p})).toBe('no');
  });
  it('may flash by in a panic, and comes more seldom later on',()=>{expect(ghostMay({...a,fear:80})).toBe('flash');expect(ghostMay({...a,n:12,last:11})).toBe('no');expect(ghostMay({...a,n:13,last:11})).toBe('yes');});
});
describe('ways over the floor',()=>{
  // two rooms, a wall between them with one gap
  const free=(x:number,z:number)=>x>.2&&x<7.8&&z>.2&&z<7.8&&!(Math.abs(z-4)<.3&&!(x>5&&x<6.2)),n=new Nav(0,0,32,32,.25,free);while(!n.fill(200));
  it('goes round the wall through the gap and not through a shut door',()=>{
    const w=n.way([1,1],[1,7])!;expect(w.length).toBeGreaterThan(2);expect(w.some(([x])=>x>4.9)).toBe(true);for(const [x,z] of w)expect(free(x,z)).toBe(true);
    expect(n.way([1,1],[1,7],(_x,z)=>Math.abs(z-4)<.3)).toBeNull();expect(n.way([1,1],[20,20])).toBeNull();
  });
});
