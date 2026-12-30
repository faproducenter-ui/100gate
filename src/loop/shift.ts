import * as T from 'three';
import type {ZoneWorld} from '../zone/world.js';
import {arrived,caught,has,newShift,pass,putDown,rewindTo,SHIFT_SPOTS,step,use,wanted,type Shift,type ShiftEvent} from './gates';
import {ORDERS} from './orders';
import {breathHeard,canRun,canWalk,drinkTea,eyesShut,frighten,holdFactor,level,newNerves,pulse,slips,tick,type NerveEvent,type Nerves} from './nerves';
import {mayScare,unseen} from './director';
import {FEAR,IDLE,LAUGH,SCARE,SPEED,STRENGTH} from './tuning';
import {drawOrder} from './paper';
import {inLock,LOCK,LOCKS,lockOf,lockPoint,YAW_AB} from './place.js';
import type {Clips} from './clips';
import type {Doc} from '../zone/story';
import type {Beasts} from './monsters/beasts';
import {THIN,thinComes,type ThinEvent} from './monsters/thin';

/** What the page lends to the shift. */
export type Host={w:ZoneWorld;clips:()=>Clips|undefined;/** loudness of the effects */loud:()=>number;/** setting "softer" */soft:()=>boolean;
  shift:()=>Shift;put:(s:Shift)=>void;/** a line under the picture */inform:(s:string)=>void;/** words that are heard */caption:(s:string,time:number)=>void;doc:(d:Doc)=>void;persist:()=>void;
  /** the end of what is ready: the shift stops at this gate */stop:()=>void;/** the lamp of his camera goes out: both hands are taken */dark:()=>void;/** the clock of the recording goes back */rewind:(seconds:number)=>void;/** the number of the gate, large */number:(n:number)=>void};
export type Move={moving:boolean;running:boolean;breathe:boolean;torch:number;play:boolean};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),house=(x:number,y:number,z:number)=>V(54-z,y+.12,4+x),hx=(p:{z:number})=>p.z-4,hz=(p:{x:number})=>54-p.x;
/** the darkness of the corridor comes from its far end, seconds between two lamps */
const OUT=.62,FOLLOW=1.6;

/** The start and the first gates as they are seen, heard and felt. What is done and what comes next is in gates.ts; here the lamps go out. */
export class ShiftRun{
  n:Nerves=newNerves();
  /** the paper is before his eyes */sheet=false;/** 0..1 */lid=0;/** 0..1, seconds of the tape being wound back */back=0;
  private t=0;private since=99;private safe=0;private idle=0;private hinted=0;private beat=0;private at='';private todo:{t:number;f:()=>void}[]=[];private path:{t:number;p:T.Vector3;yaw:number;pitch:number}[]=[];
  /** what follows him in the dark corridor of gate 3, metres along the house */private walker?:{x:number;next:number;t:number;/** seconds at a shut door; how long it has been held against him */door?:number;held?:number;gone?:boolean;/** seconds in the open doorway */in?:number};
  /** the door that is being pushed: E holds it */pushed='';/** he leans on it */brace=false;private changed=false;
  private outside:'no'|'going'|'dark'='no';private stepsBehind=0;private prints=0;private wheel=false;private lastSteps:T.Vector3[]=[];private moved=0;private taught=new Set<string>();private motion={moving:false,running:false};private opened=0;private pressed=0;
  private get beasts():Beasts|undefined{return this.h.w.beasts;}private asked=0;private lastThin=0;/** gate 6: he stands at the end of the corridor, seconds he has been looked at */private stare=0;
  constructor(private readonly h:Host){this.meet();}
  /** the thin one and the ghost have come: they are loaded after the menu */
  meet(){
    const b=this.beasts;if(!b||b.host)return;b.reset(this.s.n,this.s.caught>=3);
    b.host={
      sound:(s,p)=>{const at=p.clone();switch(s){
        case 'step':this.cue('bare',b.b.state==='chase'?1.15:.7,{},at);break;case 'scream':this.cue('shriek',1.15,{loose:.3},at);break;case 'breath':this.cue('wheeze',.9,{},at);break;case 'fall':this.cue('bones',1.1,{},at);break;
        case 'rustle':this.cue('cloth',.55,{lp:3200},at);break;case 'click':this.cue('tick',.5);break;case 'laugh':this.laugh(at);break;
        case 'rattle':this.cue('rattle',.8,{rate:.8},at);break;case 'blow':this.cue('rattle',.9,{rate:.8},at);this.cue('blow',.7,{lp:900},at);break;}},
      seen:laugh=>{this.frighten(laugh||!this.s.scares.includes('ghost')?FEAR.seen:FEAR.event);this.saw('ghost');},
      thin:e=>this.thin(e),pushed:id=>{if(id&&this.pushed!==id)this.h.inform('Дверь толкают. Прижаться и держать: E.');if(this.pushed!==id){this.pushed=id;if(!id)this.brace=false;}},
    };
  }
  /** what the thin one has just done, for the fear and the words */
  private thin(e:ThinEvent){
    if(e==='notice'){this.frighten(FEAR.seen);if(!this.s.scares.includes('lamp')){this.saw('lamp');this.later(2.2,()=>this.h.inform('Свет в лицо его остановит. Дверь тоже.'));}}
    else if(e==='alert')this.since=0;else if(e==='lost'&&this.beasts?.b.state==='leave')this.h.inform('Отстал. Шаги уходят.');
    else if(e==='caught')this.catch();
  }
  private laughs?:AudioBufferSourceNode;
  private laugh(at:T.Vector3){this.h.clips()?.playing('laugh',{v:this.h.loud()*.8,loose:0,at:1,take:LAUGH},at).then(s=>{this.laughs=s;});}
  /** something loud: a door thrown shut, a thing that falls */
  loud(){this.beasts?.noise();}
  get s(){return this.h.shift();}
  get p(){return this.h.w.place;}
  get carrying(){return this.s.accu.at==='hand';}
  get old(){return this.s.n>=100;}
  private cue(name:Parameters<Clips['play']>[0],v=1,o:Parameters<Clips['play']>[1]={},p?:T.Vector3){this.h.clips()?.play(name,{...o,v:v*this.h.loud()},p);}
  private say(id:string,text:string,time=4,p?:T.Vector3){void this.h.clips()?.say(id,this.h.loud()*(p?1.2:.85),p);this.h.caption(text,time);}
  private later(t:number,f:()=>void){this.todo.push({t:this.t+t,f});}
  private lamp(id:string,on:boolean,now=false){const {inn}=this.h.w;for(const l of [...inn.lights,...this.p.lights])if(l.id===id)this.h.w.lampTo(l,on,now);}
  private halls(on:boolean,now=false){for(const l of this.h.w.inn.lights)if(l.room==='hall')this.h.w.lampTo(l,on,now);}
  private frighten(by:number){this.n=frighten(this.n,by,this.h.soft());this.since=0;}
  private saw(id:string){if(!this.s.scares.includes(id))this.h.put({...this.s,scares:[...this.s.scares,id]});}
  private may(id:string){return this.t>SCARE.caught&&mayScare(this.s.scares,id,this.since,this.n.fear,this.h.soft());}

  /** The world as the save says, at once. */
  enter(){
    const {w}=this.h,s=this.s,p=this.p,D=p.doors;this.n=newNerves(s.fear,s.strength,s.tea);this.todo=[];this.path=[];this.walker=undefined;this.pushed='';this.brace=this.changed=false;this.outside='no';this.sheet=false;this.lid=this.back=0;this.idle=0;this.at=step(s);this.stepsBehind=0;this.safe=SCARE.caught;this.t=0;this.since=30;w.dimTo=0;this.beasts?.reset(s.n,s.caught>=3);this.stare=0;
    for(const d of [D.gateA,D.lockA,D.gateB,D.lockB])d.set(0);w.pl.pace=Infinity;w.pl.mayRun=true;
    // a thing he carried lies before him again
    if(s.accu.at==='hand')this.h.put({...s,accu:{at:'ground',x:w.pl.pos.x-Math.sin(w.pl.yaw)*.7,z:w.pl.pos.z-Math.cos(w.pl.yaw)*.7}});
    if(this.old){this.halls(false,true);this.lamp('porch',false,true);p.setNumber(100,true);D.gateA.set(1.6);D.lockA.set(1.6);this.show();return;}
    p.setNumber(Math.min(s.n,999),true);if(s.n>1&&!ORDERS[s.n])this.later(1.2,()=>this.h.stop());
    const first=s.n===1,note=has(s,'note');this.halls(s.n>2||s.n===2&&has(s,'lamps'),true);
    this.lamp('t-8.5:2.4',!first||!note,true);this.lamp('lockA',true,true);this.lamp('lockB',true,true);this.lamp('porch',first&&has(s,'ring'),true);
    if(first&&has(s,'ring'))D.gateA.set(1.2);
    // he left through the lock: its inner door stands open
    if(!first&&has(s,'order'))D.lockA.set(1.7);
    if(s.n===3&&has(s,'key')&&!has(s,'gate')&&s.scares.includes('!dark')&&!s.scares.includes('lit')){this.halls(false,true);this.outside='dark';}
    this.show();
  }
  /** everything small that stands as the shift says */
  private show(){
    const s=this.s,p=this.p,{w}=this.h,first=s.n===1,open=!first||has(s,'note')&&s.scares.includes('hood'),lit=first&&open&&!has(s,'radio'),w2=(i:number)=>s.accu.at==='shelf'&&(!first||has(s,'wire'+i));
    const L=ORDERS[s.n],there=!!L&&!has(s,'order');p.papers.forEach((q,i)=>{q.visible=i===1||there;});drawOrder(p.sheet.canvas,{...s,done:has(s,'order')?s.done:[]});p.sheet.tex.needsUpdate=true;
    w.items.take.key3!.visible=!(s.n===3&&has(s,'key'))&&s.n<=3;
    if(!this.old&&w.inn.guardNote)w.inn.guardNote.visible=false;
    p.leavesOn.visible=!open;p.leavesOff.visible=open;p.car.lid(open?1:0);this.lamp('hood',lit,true);p.bulbGlow.material.opacity=lit?.5:0;
    for(const i of [0,1] as const){p[`on${i}`].visible=w2(i);p[`off${i}`].visible=!w2(i);const c=p.car.part['clamp'+i]!;c.userData.y??=c.position.y;c.userData.x??=c.position.x;const off=!first||has(s,'clamp'+i);c.position.y=c.userData.y+(off?.05:0);c.position.x=c.userData.x+(off?(i?-.07:.07):0);}
    p.accuPart.visible=s.accu.at==='car';p.accu.visible=s.accu.at!=='car';
    if(s.accu.at==='shelf'){p.accu.position.copy(p.shelfAt);p.accu.rotation.set(0,-Math.PI/2,0);}
    else if(s.accu.at==='ground'){const y=w.ground0(s.accu.x,s.accu.z);p.accu.position.set(s.accu.x,y,s.accu.z);p.accu.rotation.set(0,.4,0);w.items.spots.accu!.copy(p.accu.position).y+=.12;}
    else if(s.accu.at==='car')w.items.spots.accu!.copy(p.accuHome);
    const glow=first&&!has(s,'note')?1:0;this.glow(glow,true);
    p.lever.k=s.n>2||has(s,'lamps')?1:0;
  }
  private glowTo=0;private glowNow=0;
  private glow(v:number,now=false){this.glowTo=v;if(now)this.glowNow=v;}

  /** how long the key is held on a thing, seconds; 0: a press */
  holdFor(id:string){const d=SHIFT_SPOTS[id]?.hold;return d?d*(id==='bell'?1:holdFactor(this.n)):id==='bell'&&has(this.s,'wire0')&&has(this.s,'wire1')?1.6:0;}
  /** while the key is held on the gate somebody takes one step more than he did */
  holding(id:string,k:number){if(id==='gateB'&&k>.45&&this.s.n===2&&this.may('step2')){this.saw('step2');const p=this.h.w.cam.position;this.cue('boot',1.1,{},V(p.x,.3,p.z-3.2));this.frighten(FEAR.oddity);}}
  /** the key has been held or pressed on a thing of the shift */
  use(id:string){
    const def=SHIFT_SPOTS[id];if(!def||!def.when(this.s))return;this.idle=0;
    if(id==='accu'&&this.n.strength<STRENGTH.lift){this.h.inform('Руки не держат. Передохнуть.');return;}
    if(def.fine&&slips(this.n,Math.random())){this.cue('rattle',.5,{rate:1.2});this.h.inform(id==='gateB'&&this.s.n===3?'Ключ не попадает в скважину. Отдышаться: V.':'Пальцы соскальзывают. Отдышаться: V.');return;}
    const was=this.s,u=use(was,id);if(u.s!==was){this.h.put(u.s);if(u.s.done.length>was.done.length&&was.n>1&&id!=='order')this.stamp();}
    if(u.notice)this.h.inform(u.notice);if(u.doc)this.h.doc(u.doc);if(u.ev)this.happen(u.ev,id);this.show();if(u.s!==was)this.h.persist();
  }
  private stamp(){this.later(.35,()=>this.cue('stamp',.55));}
  private happen(e:ShiftEvent,id:string){
    const {w}=this.h,p=this.p,at=w.items.spots[id];
    switch(e){
      case 'deadBell':this.cue('clamp',.25,{rate:1.5});break;
      case 'note':this.cue('paper',.6);
        // while he reads, the window goes dark and somebody inside puts the receiver down
        this.later(1.6,()=>{this.glow(0);this.lamp('t-8.5:2.4',false);});this.later(2.3,()=>{this.cue('hang',.8,{},house(-9,1.2,4));this.since=0;});break;
      case 'clamp':this.cue('clamp',.8,{},at);break;
      case 'radio':this.cue('clamp',.8,{},at);this.lamp('hood',false);p.bulbGlow.material.opacity=0;this.later(1.3,()=>{this.say('v_tr_04_radio','Сверни.',2.5,p.radioAt);this.frighten(FEAR.oddity);});break;
      case 'lift':this.cue('lift',.8);this.h.dark();if(!this.taught.has('carry')){this.taught.add('carry');this.later(1.2,()=>{this.say('v_pro_03','Тяжёлый… Только не останавливаться.',3.5);});}break;
      case 'shelve':this.cue('putdown',.9,{},p.shelfAt);break;
      case 'wire':this.cue('clamp',.9,{},at);break;
      case 'spark':this.cue('clamp',.9,{},at);this.cue('spark',.9,{at:.12},at);p.spark=.16;break;
      case 'ring':this.cue('buzz',.9,{loose:0},w.items.spots.bell);this.lamp('porch',true);
        // out of the fog somebody comes, foot for foot with him
        for(let i=0;i<9;i++)this.later(.7+i*.62,()=>this.cue('boot',.5+i*.07,{lp:1400+i*200},V(p.shelfAt.x-14+i*1.05,.3,p.shelfAt.z+3)));this.frighten(FEAR.oddity);
        this.later(2.0,()=>this.say('v_pa_01','Внимание. Смена принята. Проходите.',4.5));this.later(3.2,()=>{this.cue('lock',1,{},w.items.spots.gateA);});this.later(3.9,()=>p.doors.gateA.open());break;
      case 'locked':this.cue('rattle',.7,{rate:.9},at);break;
      case 'order':this.cue('paper',.8);this.sheet=true;this.later(2.6,()=>{if(!this.pressed)this.sheet=false;});this.later(1.1,()=>{this.cue('lock',.9,{},lockPoint('a',.3,1,LOCK.len));p.doors.lockA.open();});if(!this.taught.has('order')){this.taught.add('order');this.later(3,()=>this.h.inform('Наряд: R. Обведено то, что делать сейчас.'));}break;
      case 'lamps':this.cue('blow',.22,{rate:1.3},at);this.run2();break;
      case 'cabinet':this.cue('rattle',.35,{rate:1.4},at);break;
      case 'key':this.cue('clamp',.5,{rate:1.3},at);this.took();break;
      case 'gate':this.cue('lock',1,{},w.items.spots.gateB);this.walker=undefined;w.dimTo=0;p.doors.lockA.set(0);this.later(.35,()=>p.doors.gateB.open());break;
    }
  }
  /** gate 2: the lamps come one after another, to the far door and back; the last one blinks */
  private run2(){const L=this.h.w.inn.lights.filter(l=>l.room==='hall').sort((a,b)=>Math.abs(a.x+5.6)-Math.abs(b.x+5.6));L.forEach((l,i)=>this.later(.25+i*.42,()=>{this.h.w.lampTo(l,true);this.cue('clamp',.5,{rate:.7,lp:2600},l.at);}));}
  /** gate 3: he has the key; the door he left open shuts, then the lamps go out from the gate towards him */
  private took(){this.outside='going';this.opened=this.t+1.4;this.later(1.4,()=>{const d=this.h.w.leafOf.canteen;if(d&&d.angle>.1)d.shut();else this.cue('blow',.5,{lp:900},house(-18.9,1,-.7));this.frighten(FEAR.oddity);});}

  /** E with full hands and nothing before him: down it goes */
  down(){
    if(!this.carrying)return false;const w=this.h.w,f=w.pl.yaw;let x=w.pl.pos.x-Math.sin(f)*.62,z=w.pl.pos.z-Math.cos(f)*.62;if(!w.free(x,z))({x,z}=w.pl.pos);
    this.h.put(putDown(this.s,x,z));this.cue('putdown',.9);this.show();this.h.persist();return true;
  }
  get tea(){return this.n.tea;}
  drink(){if(this.n.tea<=0){this.h.inform('Термос пуст. Новый чай будет после смены.');return;}this.n=drinkTea(this.n);this.cue('clamp',.35,{rate:1.6});this.h.inform(`Глоток чая. Осталось: ${this.n.tea}.`);this.keep();}
  private keep(){this.h.put({...this.s,fear:Math.round(this.n.fear*10)/10,strength:Math.round(this.n.strength),tea:this.n.tea});}

  /** his own step was heard: outside another foot falls after it */
  stepped(){
    if(!this.carrying||this.s.n!==1)return;this.moved++;const c=this.h.w.pl,b=V(c.pos.x+Math.sin(c.yaw)*5.5,.2,c.pos.z+Math.cos(c.yaw)*5.5);
    this.lastSteps.push(V(c.pos.x,0,c.pos.z));if(this.lastSteps.length>26)this.lastSteps.shift();if(this.moved>7){this.stepsBehind=1;this.later(.42,()=>this.cue('boot',.55,{lp:2200},b));}
  }

  /** One frame. Returns nothing; what it changes is in the world, the save and the fields above. */
  tick(dt:number,m:Move){
    const {w}=this.h,p=this.p,c=w.cam.position;if(p.turnFlaps(dt))this.cue('clamp',.3,{rate:1.8},lockPoint(w.here==='lockb'?'b':'a',-1,1.7,1.45));
    // what glows, whatever happens
    this.glowNow+=(this.glowTo-this.glowNow)*Math.min(1,dt*(this.glowTo?3:9));const far=T.MathUtils.clamp((c.distanceTo(p.glow[0]!.position)-4)/16,0,1);p.panes.opacity=.92*this.glowNow;p.halo.opacity=.55*this.glowNow*far;
    p.lever.arm.rotation.x+=(2.5*(1-p.lever.k)-p.lever.arm.rotation.x)*Math.min(1,dt*9);p.lever.leds[0]!.setRGB(p.lever.k?.05:2.2,.04,.02);p.lever.leds[1]!.setRGB(.03,p.lever.k?2:.05,.06);
    // a sprite of light: the bulb under the lid, or the spark at the clamp
    p.bulbGlow.quaternion.copy(w.cam.quaternion);if(p.spark>0){p.spark-=dt;p.bulbGlow.position.copy(w.items.spots.wire1!);p.bulbGlow.scale.setScalar(.16+Math.random()*.2);p.bulbGlow.material.opacity=p.spark>0?.95:0;}
    this.lid+=((eyesShut(this.n)?1:0)-this.lid)*Math.min(1,dt*(this.n.breath.phase==='no'?14:5));
    if(!m.play)return;
    this.t+=dt;this.since+=dt;this.motion=m;for(const q of this.todo.filter(q=>q.t<=this.t)){this.todo.splice(this.todo.indexOf(q),1);q.f();}
    if(this.old)return;
    const s=this.s,here=w.here;this.path.push({t:this.t,p:w.pl.pos.clone(),yaw:w.pl.yaw,pitch:w.pl.pitch});while(this.path[0]!.t<this.t-2)this.path.shift();
    // --- caught: the tape chews and runs back along his own way
    if(this.back>0){this.wind(dt);return;}
    this.safe=Math.max(0,this.safe-dt);
    // --- fear, pulse, strength, breath
    const lit=w.lit(c)+m.torch*.6,dark=here==='hall'&&Math.abs(hz(c)+1.8)<1.1&&lit<.22||here==='switch'&&lit<.2,wk=this.walker,dist=wk?Math.abs(wk.x-hx(c)):null,near=dist!==null&&dist<FEAR.nearAt?dist:null;
    const covered=w.pl.cr&&w.under(),bt=this.beasts,hunted=!!bt?.hunts,hidden=(!!wk||hunted)&&(covered||here!=='hall'),thinAt=bt&&bt.b.state!=='away'&&bt.seenNow()?bt.thin.root.position.distanceTo(c):null;
    if(bt)this.creatures(dt,here,bt,lit,covered,m);
    const {n,events}=tick(this.n,dt,{dark,quiet:this.since>8&&!wk&&!hunted,room:here==='locka'||here==='lockb'?'lock':here==='guard'&&lit>.3?'duty':'',running:m.running,moving:m.moving,heavy:this.carrying,door:this.brace&&!!this.pushed,chase:!!wk&&near!==null||bt?.b.state==='chase',monster:near??(thinAt!==null&&thinAt<FEAR.nearAt?thinAt:null),breathe:m.breathe,hidden,soft:this.h.soft()});
    this.n=n;for(const e of events)this.nerve(e);
    w.pl.mayRun=canRun(n,this.carrying);w.pl.pace=!canWalk(n)?0:this.carrying?SPEED.heavy:n.spent>0?SPEED.spent:Infinity;
    // what is left of the day in the corridor: little where lamps burn, nothing where they have gone out
    w.dimTo=here!=='hall'?0:this.outside==='dark'?1:s.n===2&&!has(s,'lamps')?.78:.42;
    if(!this.taught.has('calm')&&this.carrying&&this.pulse>108){this.taught.add('calm');this.h.inform('Сердце колотится. Поставьте аккумулятор и отдышитесь: держите V.');}
    if(this.carrying&&n.strength<=0){this.down();this.h.inform('Руки разжались. Передохнуть и поднять снова.');}
    this.beat-=dt;if(level(n.fear)>=1||m.running||n.spent>0){if(this.beat<=0){const b=pulse(n,m.running?1:0);this.beat=60/b;this.cue('beat',Math.min(.9,.12+n.fear*.008),{rate:Math.min(1.5,b/88),loose:.3});}}
    this.pant(dt,m);
    // --- where he is and what that means
    if(s.n===1)this.square();else this.gates(dt,here,dark);
    this.doors(here);
    // --- he stands about and does not know
    const k=step(this.s)+this.s.done.length+this.s.accu.at;if(k!==this.at){this.at=k;this.idle=0;this.hinted=0;}else this.idle+=dt;this.help();
    if(Math.abs(this.s.fear-n.fear)>4||Math.abs(this.s.strength-n.strength)>12)this.keep();
  }
  /** the ghost and the thin one: what they are told about him, and when they may come */
  private creatures(dt:number,here:string,b:Beasts,lit:number,covered:boolean,m:Move){
    const s=this.s,{w}=this.h,c=w.cam.position,leaf=w.leafOf[here],shut=!!leaf&&leaf.angle<.05,busy=s.n===1||!!ORDERS[s.n]?.star||!!this.walker||this.outside!=='no'||this.sheet||this.lid>.3;
    const heard=Math.max(breathHeard(this.n),m.running?9:m.moving?(w.pl.cr?1.2:3.6):0);
    b.tick(dt,{head:c,lit:lit>.25,screen:(w.hand?.k??0)>.6,heard,safe:this.safe>0||here.startsWith('lock'),torch:m.torch,brace:this.brace&&this.n.strength>0,quiet:heard<4&&w.pl.cr&&(covered||shut)},{since:this.since,fear:this.n.fear,taboo:busy||this.safe>0});
    if(this.laughs&&!b.laughing){try{this.laughs.stop();}catch{/* has ended */}this.laughs=undefined;}
    if(here.startsWith('lock')&&b.b.state!=='away'&&!b.seenNow()){b.banish(false);return;}
    if(busy||b.b.state!=='away'&&b.b.state!=='stand')return;
    if(s.n===6)this.far(dt,here,b);
    else if((this.asked-=dt)<0){this.asked=1;if(here!=='up'&&!here.startsWith('lock')&&has(s,'order')&&thinComes(s.n,this.t,b.noises.length,this.lastThin)&&b.come())this.lastThin=s.n;}
  }
  /** gate 6: at the far end of the corridor somebody stands. Two seconds, the lamp over him goes out, and nobody stands there. */
  private far(dt:number,here:string,b:Beasts){
    const {w}=this.h,c=w.cam.position,x=hx(c);
    if(b.b.state==='away'){if(this.s.scares.includes('thin')||here!=='hall'||Math.abs(hz(c)+1.8)>1||this.t<15||this.since<SCARE.rest/2)return;const d=w.cam.getWorldDirection(V()),to=d.z>.8?Math.min(21,x+24):d.z<-.8?Math.max(-21,x-24):null;if(to===null||Math.abs(to-x)<13)return;const p=house(to,0,-1.8);b.put({x:p.x,z:p.z},Math.atan2(c.x-p.x,c.z-p.z),'stand');this.stare=0;return;}
    if(b.seenNow()){if(!this.stare){this.frighten(FEAR.seen);this.cue('vibr',.4,{lp:900});}this.stare+=dt;}
    const p=b.thin.root.position;if(this.stare>2||p.distanceTo(c)<8){this.saw('thin');const l=w.inn.lights.filter(l=>l.room==='hall').sort((a,q)=>a.at.distanceTo(p)-q.at.distanceTo(p))[0];if(l){w.lampTo(l,false);this.cue('blow',.6,{rate:.8,lp:1500},l.at);}b.banish(false);}
  }
  private puff=0;
  private pant(dt:number,m:Move){
    this.puff-=dt;if(this.puff>0||eyesShut(this.n)||this.n.breath.phase==='hold')return;const l=level(this.n.fear),tired=this.n.strength<35||this.n.spent>0;
    if(l===3){this.puff=.85;this.cue('pant',.8);}else if(tired&&!m.running){this.puff=1.1;this.cue('pant',.6);}else if(l===2){this.puff=1.7;this.cue(Math.random()<.5?'in':'out',.4,{rate:1.2});}else if(l===1){this.puff=3.4;this.cue('out',.16,{rate:1.1});}else this.puff=1;
  }
  private nerve(e:NerveEvent){
    if(e==='in')this.cue('in',.8,{loose:.4});else if(e==='out'){this.cue('out',.8,{loose:.4});if(!this.taught.has('breath')){this.taught.add('breath');}}
    else if(e==='broke'){this.cue('gasp',.6);this.h.inform('Вдох срывается. Ещё раз.');}
    else if(e==='gasp'){this.cue('gasp',.9);this.beasts?.noise();if(this.walker)this.walker.x+=Math.sign(hx(this.h.w.cam.position)-this.walker.x)*2;}
    else if(e==='breathed'){
      this.change();
      if(this.taught.size&&!this.taught.has('heard')&&this.n.fear>30){this.taught.add('heard');this.say('v_breath_1','Тихо. Тихо… Дыши.',3);}
      if(this.n.breath.n>=3&&this.outside==='dark'&&this.s.n===3&&!has(this.s,'gate')&&!this.walker)this.bringLight();}
    else if(e==='stupor')this.cue('gasp',1);else if(e==='spent')this.cue('gasp',.7,{rate:.9});
  }

  // ---- gate 1: the square
  private square(){
    const s=this.s,{w}=this.h,p=this.p,c=w.cam.position,k=step(s),dir=w.cam.getWorldDirection(V()),toDoor=c.distanceTo(p.shelfAt);
    if(k==='light'){
      if(!s.scares.includes('light')&&this.t>2.5){this.saw('light');this.say('v_pro_01','Свет. Там кто-то есть.',3.2);}
      // the wheel, which has no current, goes on by a quarter
      if(!this.wheel&&toDoor<48){this.wheel=true;w.A.kick(.10);this.cue('groan',.9,{},V(p.wheel.x,8,p.wheel.z));}
    }
    // the lid opens only while he looks elsewhere
    if(has(s,'note')&&!s.scares.includes('hood')&&(c.distanceTo(p.carAt)>16||unseen(c,dir,p.carAt,.5))){this.saw('hood');this.cue('hood',.9,{lp:1600},p.carAt);this.show();}
    if(k==='car'&&s.scares.includes('hood')&&!this.taught.has('hood')&&c.distanceTo(p.carAt)<5.5&&!unseen(c,dir,p.carAt,.8)){this.taught.add('hood');this.say('v_pro_02','Он был закрыт.',2.6);this.frighten(FEAR.oddity);}
    if(this.carrying&&this.stepsBehind){
      const still=!this.motion.moving;
      // he stops, and hears one step too many
      if(still&&this.stepsBehind===1){this.stepsBehind=2;this.later(.75,()=>{this.cue('boot',.75,{lp:2600},V(c.x+Math.sin(w.pl.yaw)*4.2,.2,c.z+Math.cos(w.pl.yaw)*4.2));this.frighten(FEAR.oddity);});}
      if(!still&&this.stepsBehind===2)this.stepsBehind=1;
    }
    // he looks back: over his prints there are others
    if((this.carrying||s.accu.at==='ground')&&this.lastSteps.length>12&&!s.scares.includes('prints')){const b=this.lastSteps[this.lastSteps.length-9]!;if(unseen(c,dir,b,-.2)&&!p.prints.count)this.stamps();else if(p.prints.count&&!unseen(c,dir,b,.72)){this.saw('prints');this.frighten(FEAR.event);this.later(.3,()=>this.cue('gasp',.5));}}
  }
  /** wet prints: his own, and over them those of one who comes after him */
  private stamps(){const I=this.p.prints,q=new T.Object3D(),L=this.lastSteps.slice(0,-3);let n=0;L.forEach((a,i)=>{const b=this.lastSteps[i+1]!,f=Math.atan2(a.x-b.x,a.z-b.z),side=i%2?.11:-.11;for(const k of [0,1]){q.position.set(a.x+Math.cos(f)*(side+k*.025)-Math.sin(f)*k*.13,this.h.w.ground0(a.x,a.z)+.006+k*.003,a.z-Math.sin(f)*(side+k*.025)-Math.cos(f)*k*.13);q.rotation.set(0,f+k*.20,0);q.scale.setScalar(k?1.22:.9);q.updateMatrix();I.setMatrixAt(n++,q.matrix);}});I.count=n;I.instanceMatrix.needsUpdate=true;I.computeBoundingSphere();}

  // ---- the gates in the corridor
  private gates(dt:number,here:string,dark:boolean){
    const s=this.s,{w}=this.h,p=this.p,c=w.cam.position,x=hx(c);
    if(s.n===2&&has(s,'order')&&here==='hall'&&x>17.5&&!has(s,'walk')){this.h.put(arrived(s));this.stamp();this.show();this.h.persist();}
    if(has(s,'order')&&!this.taught.has('g'+s.n)&&here==='hall'){this.taught.add('g'+s.n);this.h.inform(s.n===2?'Жёлтая линия ведёт к воротам.':'Остановитесь и послушайте.');}
    // the last lamp before the gate cannot make up its mind
    {const l=w.inn.lights.find(l=>l.id==='t19:-1.8');if(l)l.fade=s.n===2&&!w.calm&&Math.sin(this.t*7.3)*Math.sin(this.t*2.9)>.55?.12:1;}
    if(s.n!==3)return;
    if(this.outside==='going'){
      // he hears it from the canteen, and sees it if he looks out: from the gate, lamp after lamp, towards him
      if(!s.scares.includes('!dark')&&(here==='hall'||this.t-this.opened>5)){this.saw('!dark');const L=w.inn.lights.filter(l=>l.room==='hall').sort((a,b)=>b.x-a.x);L.forEach((l,i)=>this.later(.5+i*OUT,()=>{w.lampTo(l,false);this.cue('blow',.35+.07*i,{rate:.8,lp:1500},l.at);}));
        this.later(.5+L.length*OUT,()=>{this.outside='dark';this.frighten(FEAR.seen);this.later(1.2,()=>{this.h.inform('Держите V: вдох. Отпустите: выдох. Три раза.');});this.h.persist();});}
      return;
    }
    if(this.outside!=='dark')return;
    // he goes into the dark without waiting: somebody gets up behind him
    if(!this.walker&&here==='hall'&&x>-9&&!has(s,'gate')&&this.safe<=0&&!s.scares.includes('lit')){this.walker={x:Math.max(-23.4,x-15),next:0,t:0};this.chairTo(Math.min(16,x+11));this.cue('vibr',.5,{lp:700},house(-22,1.4,-1.8));}
    const wk=this.walker;if(!wk)return;wk.t+=dt;const quiet=here!=='hall'&&breathHeard(this.n)<4&&w.pl.cr;
    // it goes past a room where nobody is heard, to the far end, and is gone
    const leaf=here==='hall'?undefined:w.leafOf[here],to=leaf?hx(leaf.o.position):x,room=!!leaf&&Math.abs(wk.x-to)<.35;
    if(quiet||wk.gone){if(wk.door===undefined||wk.gone)wk.x+=FOLLOW*dt;}else if(!room)wk.x+=Math.sign(to-wk.x)*Math.min(Math.abs(to-wk.x),FOLLOW*(leaf?.8:1)*dt);
    // the door stands open: it comes in
    wk.in=room&&!quiet&&!wk.gone&&leaf!.angle>.3?(wk.in??0)+dt:0;
    wk.next-=dt;if(wk.next<=0&&(wk.gone||!room)){wk.next=.62;this.cue('boot',1.25,{rate:.86},house(wk.x,.2,-1.8));}
    if(this.atDoor(dt,here,quiet))return;
    if((quiet||wk.gone)&&Math.abs(wk.x-x)>7){this.walker=undefined;this.since=0;this.h.inform('Шаги ушли к воротам и стихли.');return;}
    if(this.safe<=0&&!quiet&&!wk.gone&&(leaf?wk.in>1.2:Math.abs(wk.x-x)<1.15))this.catch();
  }
  /** He has shut the door of the room behind him: it comes to it, listens, tries the handle and pushes. Three seconds of his weight, or silence, and it goes on. */
  private atDoor(dt:number,here:string,quiet:boolean){
    const wk=this.walker!,d=here==='hall'?undefined:this.h.w.leafOf[here];
    if(wk.gone)return false;if(!d||d.angle>.02&&!d.moving){this.pushed='';wk.door=undefined;return false;}
    const at=hx(d.o.position);if(Math.abs(wk.x-at)>.35){if(!quiet)return false;}
    if(Math.abs(wk.x-at)>.35)return false;
    if(wk.door===undefined){wk.door=0;wk.held=0;this.frighten(FEAR.oddity);}
    const t0=wk.door;wk.door+=dt;const beat=Math.floor(wk.door/.9)!==Math.floor(t0/.9),leave=(s:string)=>{wk.gone=true;this.pushed='';this.brace=false;d.jerk(0);this.since=0;this.h.inform(s);return true;};
    if(wk.door<1.6)return true;
    if(quiet)return wk.door>3.4?leave('За дверью послушали и ушли.'):true;
    if(!this.pushed){this.pushed=d.id;this.h.inform('Дверь толкают. Прижаться и держать: E.');}
    const hold=this.brace&&this.n.strength>0&&this.h.w.cam.position.distanceTo(d.place(V()))<1.7;d.jerk(Math.max(0,Math.sin(wk.door*21))*(hold?.6:1));if(beat){this.cue('rattle',.9,{rate:.8},d.place(V()));this.cue('blow',.7,{lp:900},d.place(V()));}
    if(hold){wk.held!+=dt;if(wk.held!>3)return leave('Отпустили. Шаги уходят.');}else if(wk.door-wk.held!>4.2){this.pushed='';wk.door=undefined;d.open();this.frighten(FEAR.seen);}
    return true;
  }
  /** While his eyes are shut something in the room has moved: one time of four, once in a loop, never outside and never while something real is going on. */
  private change(){
    const {w}=this.h,s=this.s,c=w.cam.position;if(this.changed||s.n<2||this.outside!=='no'||w.here.startsWith('lock')||Math.random()>.25)return;
    const near=w.P.dyn.filter(e=>e.mass<9&&e.mass>2&&w.roomOf(e.o.position)===w.here&&Math.hypot(e.o.position.x-c.x,e.o.position.z-c.z)>1.5&&Math.hypot(e.o.position.x-c.x,e.o.position.z-c.z)<7).sort((a,b)=>a.o.position.distanceTo(c)-b.o.position.distanceTo(c))[0];if(!near)return;
    this.changed=true;const o=near.o.position,f=Math.atan2(c.x-o.x,c.z-o.z);near.b.setRotation(new T.Quaternion().setFromAxisAngle(V(0,1,0),f),true);near.b.setLinvel({x:0,y:0,z:0},true);near.b.setAngvel({x:0,y:0,z:0},true);
  }
  /** three quiet breaths: he opens his eyes, the lamps burn, and a chair from the canteen stands in the corridor and faces him */
  private bringLight(){const {w}=this.h;this.outside='no';this.saw('lit');this.halls(true,true);w.dimTo=0;const x=hx(w.cam.position);this.chairTo(w.here==='canteen'?-14.2:Math.min(15,x+5.5));this.later(.2,()=>this.cue('clamp',.4,{rate:.7,lp:1500}));this.h.persist();}
  private chairTo(x:number){const e=this.p.chair;if(!e)return;const at=house(x,.02,-1.8),q=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI);e.b.setTranslation(at,true);e.b.setRotation(q,true);e.b.setLinvel({x:0,y:0,z:0},true);e.b.setAngvel({x:0,y:0,z:0},true);}

  // ---- the lock: in by one, out of the other
  private doors(here:string){
    const s=this.s,{w}=this.h,D=this.p.doors,pl=w.pl;
    if(s.n===1&&has(s,'ring')&&here==='locka'&&lockOf('a',pl.pos).v>.62){if(D.gateA.isOpen)D.gateA.shut();else if(D.gateA.angle<=0){this.next();}}
    if(s.n>1&&has(s,'gate')&&here==='lockb'&&lockOf('b',pl.pos).v>.62){if(D.gateB.isOpen)D.gateB.shut();else if(D.gateB.angle<=0&&D.lockA.angle<=0)this.through();}
  }
  /** both doors are shut: he is moved to the other lock with his step, his look and his speed */
  private through(){
    const {w}=this.h,pl=w.pl,l=lockOf('b',pl.pos),q=inLock('a',l.u,l.v),x=54-q.z,z=4+q.x,c=Math.cos(YAW_AB),s=Math.sin(YAW_AB),dx=x-pl.pos.x,dz=z-pl.pos.z,v=pl.v.clone();
    if(w.held)w.release(false);pl.prev.x+=dx;pl.prev.z+=dz;pl.pos.x=x;pl.pos.z=z;pl.prev.copy(pl.pos);pl.yaw+=YAW_AB;pl.v.set(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);pl.b.setTranslation(pl.pos,true);w.jump();this.next();
  }
  /** a new gate: the number turns, the voice says where to go, everything behind the inner door is put right */
  private next(){
    this.keep();const s=pass(this.s),{w}=this.h,p=this.p;this.h.put(s);p.setNumber(s.n);this.path=[];this.walker=undefined;this.pushed='';this.changed=false;this.outside='no';w.dimTo=0;this.t=0;this.todo=[];this.stare=0;this.beasts?.reset(s.n);if(ORDERS[s.n])this.later(.5,()=>this.h.number(s.n));p.doors.lockA.set(0);p.doors.gateB.set(0);this.lamp('porch',false,true);this.halls(s.n>2,true);if(s.n>1)this.lamp('t-8.5:2.4',true,true);this.idle=0;this.safe=SCARE.caught;this.show();this.h.persist();
    const o=ORDERS[s.n];this.later(1.5,()=>{if(o)this.say(o.say.voice,o.say.text,4);else this.h.stop();});
  }

  // ---- caught
  /** the tape is spoilt by what cannot be seen: the same winding back */
  spoilt(){if(!this.old&&!this.back)this.catch();}
  private catch(){this.cue('gasp',1);this.cue('blow',1,{at:.05});this.back=.001;this.walker=undefined;this.beasts?.banish(false);this.pushed='';this.brace=false;this.sheet=false;}
  /** how the tape looks: 0..1 */get chew(){return this.back>0?Math.min(1,this.back/.35):0;}
  private wind(dt:number){
    const {w}=this.h,was=this.back;this.back+=dt;const k=(this.back-.6)/1.1;
    if(was<.6&&this.back>=.6){this.h.clips()?.play('rattle',{v:.6*this.h.loud(),rate:1.9});this.h.rewind(4);}
    if(k>0&&k<1){const L=this.path,e=L[Math.max(0,Math.floor((1-k)*(L.length-1)))];if(e){w.pl.pos.copy(e.p);w.pl.prev.copy(e.p);w.pl.yaw=e.yaw;w.pl.b.setTranslation(e.p,true);}}
    if(k>=1){
      this.keep();const s=caught(this.s);this.h.put(s);const at=rewindTo(s)==='lock'?lockPoint('a',0,0,1.3):V(this.p.shelfAt.x-1.6,0,this.p.shelfAt.z-1.2);
      w.pl.place(at.x,at.y,at.z,rewindTo(s)==='lock'?w.lockYaw:w.pl.yaw);w.pl.pitch=0;this.n=newNerves(s.fear,s.strength,s.tea);this.back=0;this.enter();w.jump();
      this.say('v_pa_05','Запись прервана. Вернитесь к воротам.',4);this.h.persist();
    }
  }

  // ---- help for him who stands about
  private help(){
    const s=this.s,id=wanted(s),p=id&&this.h.w.items.spots[id];if(!p||this.sheet&&this.hinted>1)return;
    if(this.hinted<1&&this.idle>IDLE.sign){this.hinted=1;this.cue('clamp',1,{rate:.8},p);}
    else if(this.hinted<2&&this.idle>IDLE.order){this.hinted=2;if(has(s,'order')){this.sheet=true;this.cue('paper',.6);this.later(4,()=>{if(!this.pressed)this.sheet=false;});}}
    else if(this.hinted<3&&this.idle>IDLE.phone){this.hinted=3;const o=ORDERS[s.n];if(o)this.say(o.call.voice,o.call.text,6);}
  }
  /** the key of the order */
  raise(on:boolean){if(!has(this.s,'order')){if(on)this.h.inform(this.s.n===1?'Наряд дадут внутри.':'Наряд висит на крючке в шлюзе.');this.sheet=false;return;}this.pressed=on?1:0;if(on!==this.sheet){this.sheet=on;this.cue('paper',.5);if(on)this.idle=0;}}
  get pulse(){return pulse(this.n,this.motion.running?1:0);}
  /** after the camera has its place: what he carries is before it */
  hold(cam:T.PerspectiveCamera){
    const a=this.p.accu;if(!this.carrying)return;const f=cam.rotation.y,pitch=Math.max(-.9,Math.min(.5,cam.rotation.x)),d=.46;
    a.position.set(cam.position.x-Math.sin(f)*d,cam.position.y-.50+pitch*.10,cam.position.z-Math.cos(f)*d);a.rotation.set(0,f+Math.PI/2,0);a.updateMatrixWorld(true);
  }
}
export {newShift,LOCKS};
