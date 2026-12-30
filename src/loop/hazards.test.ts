import {describe,expect,it} from 'vitest';
import {badAir,BACKGROUND,CLEAN,clicks,dose,field,follow,LIMIT,mix,suffer,warning,type Air,type Harm,type Reading} from './hazards';
const at=(x:number,y=0,z=0)=>({x,y,z}),src=[{at:at(0),power:40,name:'t'}];
describe('what cannot be seen',()=>{
  it('falls with the square of the distance and is halved by every wall',()=>{
    const a=dose(at(2),src,()=>0)-BACKGROUND,b=dose(at(4),src,()=>0)-BACKGROUND,c=dose(at(4),src,()=>2)-BACKGROUND;
    expect(a/b).toBeCloseTo(4,5);expect(b/c).toBeCloseTo(4,5);expect(dose(at(400),src,()=>0)).toBeLessThan(.16);});
  it('hears a field behind him half as loud',()=>{const f=field(at(3),at(-1),src)-.9,b=field(at(3),at(1),src)-.9;expect(f/b).toBeCloseTo(2,5);});
  it('mixes the air of two rooms in about eight seconds when the door is open',()=>{
    const run=(open:number)=>{let a:Record<string,Air>={bad:{o2:16,co:80,h2s:0,dust:.1},ok:{...CLEAN}};for(let i=0;i<480;i++)a=mix(a,[['bad','ok',open]],1/60,{});return a;};
    expect(run(0).bad!.o2).toBe(16);const m=run(1);expect(m.ok!.co-m.bad!.co).toBeGreaterThan(-80*.2);expect(m.ok!.co+m.bad!.co).toBeCloseTo(80,5);});
  it('fills with bad air again once shut',()=>{let a:Record<string,Air>={bad:{...CLEAN}};for(let i=0;i<60*90;i++)a=mix(a,[],1/60,{bad:{o2:16,co:80}});expect(a.bad!.o2).toBeLessThan(17);});
  it('shows the truth a second and a half late',()=>{let r:Reading={rad:0,o2:0,co:0,h2s:0,dust:0,emf:0};for(let i=0;i<90;i++)r=follow(r,{...r,rad:100},1/60);expect(r.rad).toBeGreaterThan(90);expect(r.rad).toBeLessThan(97);});
  it('spoils the film in twenty seconds and the breath in twenty five, and warns five seconds before',()=>{
    let h:Harm={film:0,lungs:0},t=0,out='';while(!out){const s=suffer(h,60,CLEAN,1/60);h=s.harm;out=s.out;t+=1/60;}expect(out).toBe('film');expect(t).toBeCloseTo(20,1);
    h={film:0,lungs:0};t=0;out='';while(!out){const s=suffer(h,0,{...CLEAN,o2:16},1/60);h=s.harm;out=s.out;t+=1/60;}expect(out).toBe('lungs');expect(t).toBeCloseTo(25,1);
    expect(warning(.75,20)).toBeGreaterThan(.4);expect(warning(1,20)).toBe(1);expect(warning(0,20)).toBe(0);
    let g:Harm={film:.9,lungs:0};for(let i=0;i<60*15;i++)g=suffer(g,.1,CLEAN,1/60).harm;expect(g.film).toBe(0);});
  it('knows bad air and clicks more often where it is worse',()=>{expect(badAir({o2:20.9,co:0,h2s:0})).toBe(false);expect(badAir({o2:19,co:0,h2s:0})).toBe(true);
    let q=0,n=0;for(let i=0;i<6000;i++){const c=(i*.61803)%1;if(clicks(.11,1/60,c))q++;if(clicks(LIMIT.radRed,1/60,c))n++;}expect(q).toBeGreaterThan(20);expect(n).toBeGreaterThan(q*15);});
});
