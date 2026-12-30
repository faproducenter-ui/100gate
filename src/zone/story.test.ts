import {describe,expect,it} from 'vitest';
import {drain,ending,newZoneSave,readEndings,TAPE_COUNT,TAPES_TEXT,tapesFound,objective,pickSpot,readZone,SHIFT_CODE,SPOTS,swapBattery,useSpot,type ZoneSave} from './story';
import {newShift} from '../loop/gates';
/** the way through the switchroom and the computer, which waits behind the first gates */
const oldWay=(at:Parameters<typeof newZoneSave>[0]):ZoneSave=>({...newZoneSave(at),shift:{...newShift(),n:100,accu:{at:'shelf',x:0,z:0}}});
import {Desktop,OH,OW,type OsEvent} from './os';
import {turn} from './wiring';

const at={x:6,y:0,z:57,yaw:0};
const run=(s:ZoneSave,...ids:string[])=>ids.reduce((q,id)=>useSpot(q,id).save,s);

describe('the story of the zone',()=>{
  it('can be played from the first step to the open control room, with a goal at every step',()=>{
    let s=oldWay(at);const goals=new Set<string>();
    for(const id of ['door:control','guardNote','fuse','switchKey','door:switch','socket','lever','door:control','board']){expect(SPOTS[id]!.when(s),id).toBe(true);goals.add(objective(s));s=run(s,id);}
    expect(s).toMatchObject({fuse:true,power:true,doors:{switch:true,control:true}});
    expect(s.items).not.toContain('fuse');expect(goals.size).toBeGreaterThan(5);
    expect(objective(s)).toMatch(/компьютер/);
  });
  it('keeps the doors shut without the key and the current',()=>{
    const s=run(oldWay(at),'door:switch','door:control');
    expect(s.doors).toEqual({switch:false,control:false});
    expect(useSpot(s,'lever').save.power).toBe(false);expect(useSpot(s,'socket').save.fuse).toBe(false);
    expect(useSpot(s,'pc').pc).toBeFalsy();
  });
  it('starts again from a broken or a foreign save instead of failing',()=>{
    for(const raw of [null,'','{','[]','{"v":9}','{"v":2,"x":"a"}'])expect(readZone(raw)).toBeUndefined();
    const s=run(oldWay(at),'guardNote','fuse');expect(readZone(JSON.stringify(s))).toEqual(s);
  });
  it('remembers how the doors stand, and reads a save made before it did',()=>{
    const s=oldWay(at);expect(readZone(JSON.stringify(s))).toEqual(s);expect(readZone(JSON.stringify(s))!.leaves).toBeUndefined();
    const t={...s,leaves:{'0:-19.4':1.8,'1:6.1':0}};expect(readZone(JSON.stringify(t))).toEqual(t);
    expect(readZone(JSON.stringify({...s,leaves:{'0:6.1':99,evil:1,'1:6.1':'x'}}))!.leaves).toEqual({'0:6.1':2});
  });
  it('keeps the time of the recording, and starts it from nought where a save has none',()=>{
    const s={...oldWay(at),rec:754.5};expect(oldWay(at).rec).toBe(0);expect(readZone(JSON.stringify(s))!.rec).toBe(754.5);
    const {rec:_,...old}=s;expect(readZone(JSON.stringify(old))!.rec).toBe(0);for(const rec of [-5,'9',null])expect(readZone(JSON.stringify({...s,rec}))!.rec).toBe(0);
  });
  it('asks for the three boxes on the square before the line, and they need current',()=>{
    const dead=oldWay(at);expect(useSpot(dead,'feeder2').save.feeders).toEqual([false,false,false]);
    let s:ZoneSave={...dead,fuse:true,power:true,login:true,taken:['fuse']};expect(objective(s)).toMatch(/ящики/);
    s=run(s,'feeder2','feeder1','feeder3');expect(s.feeders).toEqual([true,true,true]);expect(SPOTS.feeder1!.when(s)).toBe(false);expect(objective(s)).toMatch(/линию/);
    expect(readZone(JSON.stringify(s))).toEqual(s);
  });
  it('ends in three ways, by what was found and whether the current was cut',()=>{
    let s:ZoneSave={...oldWay(at),fuse:true,power:true,login:true,feeders:[true,true,true],line:true,gate:true};expect(ending(s)).toBe('loop');
    s=run(s,'lever');expect(s.cut).toBe(true);expect(ending(s)).toBe('dark');
    s=run(s,...TAPES_TEXT.map((_,i)=>'tape'+(i+1)));expect(tapesFound(s)).toBe(TAPE_COUNT);expect(ending(s)).toBe('tapes');expect(s.items.filter(i=>i==='tape')).toHaveLength(1);
    expect(readEndings('["dark","x",3,"dark"]')).toEqual(['dark']);expect(readEndings('{')).toEqual([]);
  });
  it('drains the lamp only while it shines, and a spare battery fills it',()=>{
    let s={...oldWay(at),light:true,charge:1};for(let i=0;i<6000;i++)s=drain(s,.1);
    expect(s.charge).toBe(0);expect(s.light).toBe(false);expect(swapBattery(s).save.charge).toBe(0);
    const full=swapBattery({...s,items:[...s.items,'battery']}).save;expect(full.charge).toBe(100);expect(full.items).not.toContain('battery');
    expect(drain({...full,light:false},60).charge).toBeGreaterThan(drain({...full,light:true},60).charge);
  });
  it('takes the thing looked at, not one behind a wall or behind the back',()=>{
    const s=oldWay(at),spots={fuse:{x:0,y:1,z:-1}},eye={x:0,y:1,z:0},on=()=>true;
    expect(pickSpot(s,spots,eye,{x:0,y:0,z:-1},on)).toBe('fuse');
    expect(pickSpot(s,spots,eye,{x:0,y:0,z:1},on)).toBeUndefined();
    expect(pickSpot(s,spots,eye,{x:0,y:0,z:-1},()=>false)).toBeUndefined();
  });
});

describe('the operator’s computer',()=>{
  const make=(login=false,feeders=[true,true,true])=>{const ev:OsEvent[]=[];const d=new Desktop({login,arms:null,feeders,line:false,gate:false},e=>ev.push(e));return {d,ev};};
  const click=(d:Desktop,id:string)=>{const h=d.find(id)!;expect(h,id).toBeTruthy();d.to(h.x+h.w/2,h.y+h.h/2);d.press();d.release();};
  it('lets in with the code of the day only',()=>{
    const {d,ev}=make();for(const c of '1111')d.key('Digit'+c);expect(d.s.login).toBe(false);expect(ev).toContain('error');
    for(let i=0;i<60;i++)d.tick(.1);
    for(const c of SHIFT_CODE)d.key('Numpad'+c);expect(d.s.login).toBe(true);
  });
  it('keeps the cursor on the glass',()=>{const {d}=make();d.move(-9999,-9999);expect(d.x).toBeGreaterThanOrEqual(0);d.move(99999,99999);expect(d.x).toBeLessThan(OW);expect(d.y).toBeLessThan(OH);});
  it('turns a piece of the line with a click and does not open the gate before the line is whole',()=>{
    const {d,ev}=make(true);d.start('map');d.release();const h=d.find('piece:7');expect(h).toBeTruthy();
    const was=d.s.arms;click(d,'piece:7');expect(was).toBeNull();expect(d.s.arms).toHaveLength(24);expect(turn(5)).toBe(10);
    d.start('gate');d.release();click(d,'open-gate');expect(d.s.gate).toBe(false);expect(ev).toContain('error');
    d.s={...d.s,line:true};click(d,'open-gate');expect(d.s.gate).toBe(true);expect(ev).toContain('gate');
  });
  it('gives no current to the diagram until the three boxes on the square are closed',()=>{
    const {d,ev}=make(true,[true,false,true]);d.start('map');d.release();click(d,'piece:7');expect(d.s.arms).toBeNull();expect(ev).toContain('error');
  });
  it('drags a window by its title',()=>{
    const {d}=make(true);d.start('help');d.release();const w=d.open.at(-1)!,x=w.x,y=w.y;d.to(w.x+60,w.y+14);d.press();d.move(-40,25);d.release();
    expect([w.x,w.y]).toEqual([x-40,y+25]);
  });
});

describe('the instrument and the cross in the save',()=>{
  const old=()=>JSON.parse(JSON.stringify({...newZoneSave({x:1,y:0,z:2,yaw:0}),shift:{n:2,done:[],fear:0,tea:3,scares:[]}}));
  it('opens a game saved before they were in it',()=>{const s=readZone(JSON.stringify(old()))!;expect(s).toBeTruthy();expect(s.items).toContain('camera');expect(s.hands).toBeUndefined();});
  it('keeps what is in his hands, and gives back a taken thing',()=>{const s=readZone(JSON.stringify({...old(),taken:['sensor','cross'],hands:{phone:true,cross:true,app:2,dose:1.5,burnt:3,rest:12}}))!;expect(s.items).toEqual(expect.arrayContaining(['sensor','cross']));expect(s.hands).toEqual({phone:true,cross:true,app:2,dose:1.5,burnt:3,rest:12});});
  it('is not harmed by a spoilt record',()=>{const s=readZone(JSON.stringify({...old(),hands:{phone:'yes',cross:true,app:9,dose:null,burnt:-4,rest:1e9}}))!;expect(s.hands).toEqual({phone:false,cross:false,app:0,dose:0,burnt:0,rest:40});});
});
