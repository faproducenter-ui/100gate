import {useEffect,useRef,useState} from 'react';
import type {Door,DoorSound} from '../loop/door';
import * as T from 'three';
import {GATE,guessQuality,SCREEN,START,ZoneWorld} from './world.js';
import {Sound} from './engine/audio.js';
import {U} from './engine/mats.js';
import {travel} from '../film/gesture';
import {LoadingController,type TaskSpec} from '../boot/loading';
import {LoadingScreen} from '../boot/screen';
import {nextStart,runStart,type StartPlan} from '../loop/start';
import {bent,FISH} from '../loop/glass';
import {DUSK,EVENING} from '../loop/tuning';
import {breakAd,gameplay as tellPlatform,onPlatformPause,platformLang,platformPaused,toggleFullscreen,YANDEX} from '../platform';
import {Desktop,drawSide,OH,OW,type OsEvent} from './os';
import {SHIFT_SPOTS} from '../loop/gates';
import {ShiftRun} from '../loop/shift';
import {Clips} from '../loop/clips';
import {Bag,type BagView as BagShown} from '../loop/bag';
import {BagView,carried,tagOf} from '../loop/BagView';
import {tex as floorPicture} from './engine/mats.js';
import {drain,ending,ENDINGS_KEY,newZoneSave,objective,readEndings,type EndingId,pickSpot,readZone,OLD_SAVE,SPOTS,swapBattery,useSpot,ZONE_SAVE,type Doc,type DoorId,type Outcome,type Hands,type ZoneSave} from './story';
import {above,qualityChosen,readSettings,sanitizeSettings,SETTINGS_KEY,write,type Panel,type Settings,type UIAction} from './settings';
import {FrameQueue,Governor} from './quality';
import {titleMenu} from './titleMenu';
import {IsoSound} from './sound';
import {Film,INTRO_DURATION} from './film';
import {loadWake,WAKE,Wake} from './wake';
import {Dangers} from '../loop/dangers';
import {spoken} from '../film/said';
import {badAir,FILM_SECONDS,LIMIT,LUNG_SECONDS,warning} from '../loop/hazards';
import {alarm} from '../loop/scanner';
import {CHARMS,grip,newCharm,show,type Kind} from '../loop/charm';
import {album,blobOf,nextNumber,ROOM,used,type Photo} from '../loop/photos';
import {Viewfinder,type Aim} from '../loop/viewfinder';
import {Unseen} from '../loop/unseen';
import {Glimpses,mayHaunt} from '../loop/glimpses';
import {MARK_AT} from '../loop/marks';
import {lockPoint} from '../loop/place';
import {Later,Ending,isTouch,Key,keyLabel,Menu,Note,prepareMenu,type Frame} from '../loop/Menu';
import {Sheet,CamOverlay,Corner,Hints,Markers,Prompt,Title,TouchControls,type Mark} from './ui';
import {getLang,pickLang,setLang,tr} from './lang';

/** seconds: the way over the square into the player's eyes, the walk up to the monitor, the way back from it */
const LEAN=.95,BACK=.6;
const LOOK=.0021,LOOK_TOUCH=.0042;
/** how much smaller the 3D picture gets when the computer cannot keep up (Governor.perf) */
const SHRINK=[1,.86,.74,.62];
type Mode='loading'|'title'|'film'|'play'|'error';
type View={/** the things on the cloth: what is pointed at, held, read */bag?:BagShown;reading?:string;mode:Mode;panel:Panel|null;/** the stopped frame under the menu */still?:Frame;settings:Settings;save:ZoneSave;saved:boolean;hint:string;verb:string;notice:string;goal:string;doc?:Doc;locked:boolean;marks:Mark[];hold:number;carrying:boolean;/** at the operator's computer */pc:boolean;end:EndingId|null;seen:EndingId[];caption:string;prompt:string;/** the end of the film: his own camera runs already */filmRec:boolean;/** the story in one breath, for those who skipped the film */card:string;
  /** what the bracelet counts; 0: not shown */pulse:number;fear:number;/** the order is before the eyes */sheet:boolean;breathing:boolean;/** the gate he has just come to, large for two seconds */number:number;tea:number;/** the gates that are ready are behind him */over:boolean;/** the camera is before his eyes */up:boolean;/** a game from before the shifts lies on this device */oldSave:boolean;/** both hands are full */loaded:boolean};

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const fresh=()=>newZoneSave(START);

export default function ZonePage(){
  // a new quality needs a new scene: the page is mounted again, and goes back to where the player was
  const [turn,setTurn]=useState<{n:number;resume:boolean}>({n:0,resume:false});
  return <Zone key={turn.n} resume={turn.resume} rebuild={resume=>{LoadingScreen.again();setTurn(t=>({n:t.n+1,resume}));}}/>;
}

const speak=(s:Settings)=>setLang(s.lang==='auto'?pickLang(platformLang()):s.lang);

/** the warning and the story are shown once for a page, not again after a change of quality */
let greeted=false;
function Zone({resume,rebuild}:{resume:boolean;rebuild:(resume:boolean)=>void}){
  const canvas=useRef<HTMLCanvasElement>(null),face=useRef<HTMLDivElement>(null);
  const dispatch=useRef<(a:UIAction)=>void>(()=>{}),closeDoc=useRef<()=>void>(()=>{}),leavePc=useRef<()=>void>(()=>{}),stay=useRef<()=>void>(()=>{}),bagRef=useRef<Bag|undefined>(undefined);
  const [view,setView]=useState<View>(()=>({mode:'loading',panel:null,settings:(s=>{speak(s);return s;})(readSettings()),save:fresh(),saved:false,hint:'',verb:'',notice:'',goal:'',locked:false,marks:[],hold:0,carrying:false,pc:false,end:null,seen:readEndings(localStorage.getItem(ENDINGS_KEY)),caption:'',prompt:'',filmRec:false,card:'',pulse:0,fear:0,sheet:false,breathing:false,number:0,tea:0,over:false,up:false,oldSave:false,loaded:false}));

  useEffect(()=>{
    const surface=canvas.current!,coarse=isTouch();
    const hadOld=!!localStorage.getItem(OLD_SAVE);let settings=readSettings(),picked=qualityChosen(),kept=readZone(localStorage.getItem(ZONE_SAVE)),save:ZoneSave=kept??fresh();
    let world:ZoneWorld|undefined,snd:Sound|undefined,film:Film|undefined,disposed=false,attempt=0,raf=0,prev=performance.now(),clock=0;
    let mode:Mode='loading',panel:Panel|null=null,still:Frame|undefined,stillAt=0,doc:Doc|undefined,ended=false,seen=readEndings(localStorage.getItem(ENDINGS_KEY));
    const builtLang=getLang();let lampTold=false,notice='',noticeTill=0,goal='',goalTill=0,goalNow='',saveClock=0,markClock=0,frames=0;
    let locked=false,ownUnlock=false,saveWarned=false,ring=0;
    let aimed='',thing:{label:string;verb:string}|undefined,marks:Mark[]=[];
    let holding=false,holdT=0;
    // the computer: want = the player goes to it or sits at it; pcK = how far he has come, 0..1
    let pcWant=false,pcOn=false,pcAuto=false,pcK=0;const from={p:V(),q:new T.Quaternion(),fov:70};
    let filmT=0,filmGo=false,shown='',morning:Wake|undefined,card='',cardTill=0,titleOut=0,outK=0,torch=0,fadeIn=1;
    // what stands before the menu covers the page: the world waits, only its sound goes on
    let covered=false,uncover:(()=>void)|undefined;
    const ui=new IsoSound(),keys=new Set<string>(),governor=new Governor(coarse?1:0),queue=new FrameQueue();
    const touch={x:0,z:0,run:false,crouch:false};
    const desk=new Desktop({login:save.login,arms:save.arms,feeders:save.feeders,line:save.line,gate:save.gate},e=>deskEvent(e));
    void Promise.all(['500 16px "Gate Sans"','700 16px "Gate Sans"','16px "Gate Mono"'].map(f=>document.fonts.load(f,'Aя1'))).then(()=>{desk.dirty=true;}).catch(()=>{});
    let sideClock=0;
    // the shifts (loop/shift.ts): pulse, order, breath, the first gates
    let run:ShiftRun|undefined,clips:Clips|undefined,said='',saidTill=0,big=0,bigTill=0,over=false,breathing=false,filming=false,shownPulse=0,pulseClock=0;
    // the instrument and the cross (loop/handheld.ts, dangers.ts, charm.ts)
    let danger:Dangers|undefined,charm=newCharm(),showing=false,echo:{at:T.Vector3;k:number}|undefined,wallFar=9,pumpT=0,alarmT=0,coughT=0,harmed='';
    const setHands=(p:Partial<Hands>)=>{save={...save,hands:{...save.hands,...p}};};
    const toggle=(what:'phone'|'charm')=>{
      if(paused()||pcWant||run?.back||!world?.hands)return;if(what==='charm'&&!save.items.includes('cross'))return;
      const k=what==='phone'?'phone':'cross',on=!save.hands?.[k];setHands({[k]:on});if(!on){if(k==='phone')filming=false;else showing=false;}ui.cue(on?'take':'put',settings);emit();
    };
    const nextApp=(by=1)=>{if(!world?.hands||world.hands.near<.4||!save.items.includes('sensor'))return;setHands({app:((save.hands?.app??0)+by+3)%3 as 0|1|2});ui.vcr('step',settings);};
    const holdOf=(id:string)=>!id||id==='pc'?SPOTS[id]?.hold??0:id in SHIFT_SPOTS?run?.holdFor(id)??0:SPOTS[id]!.hold??0;

    // the bag (loop/bag.ts): made once, in a quiet moment of the first shift, and kept
    let bagIn=0,bag:Bag|undefined,bagShown:BagShown|undefined,reading:string|undefined,unpacked=false,/** the bag has been told to open: until then it is only being made ready */bagUp=false,warmed:Promise<unknown>=Promise.resolve();
    const packBag=()=>{
      const w=world;if(!w||bag)return;const b=bag=new Bag(w.r,floorPicture,settings.quality==='low'?2:4);bagRef.current=b;
      b.onChange=v=>{bagShown=v;emit();};{const l=save.photos?.at(-1);if(l)void album.get(l.n).then(p=>b.photograph(p));}b.onSound=(what,id)=>{const k=id.replace(/\d|:.*/g,'');if(what==='over')ui.one('paper',settings.effects,{v:.05,rate:1.5});else if(k==='switchKey')ui.jingle(settings);else ui.cue(k==='tape'?'cassette':k==='notebook'||k==='doc'?'paper':what==='take'?'take':'put',settings);};
      warmed=b.warm().catch(e=>console.warn('[100GATE] bag',e));
    };
    const teaNow=()=>run&&!run.old?run.tea:undefined;
    const unpack=()=>{
      const w=world;if(!w||!still)return;packBag();reading=undefined;const s=w.surface(),in_=s==='inside'||s==='metal',l=Math.min(1,w.lit(w.cam.position)*.5);
      const go=()=>{if(disposed||panel!=='inventory'||!still)return;bag!.open(carried(save,teaNow()!==undefined),{floor:in_?s==='metal'?'concrete':'tile':s,wet:in_?0:w.W.wet,sky:new T.Color(.11,.125,.12).multiplyScalar(in_?.35+l*1.2:1.15-.75*w.dusk+l),lamp:save.light&&save.charge>0,motion:settings.motion,first:!unpacked,still:still.image});unpacked=bagUp=true;};
      bagUp=false;ui.cue('bag',settings);void warmed.then(go);
    };
    const inBag=(what:'take'|'use'|'back'|'close')=>{
      const b=bag;if(!b||panel!=='inventory')return;const id=bagShown?.held;
      if(what==='close'){reading=undefined;ui.cue('bag',settings);b.close();}
      else if(reading){reading=undefined;ui.cue('paper',settings);}
      else if(what==='back'){if(!b.put()){ui.cue('bag',settings);b.close();}}
      else if(what==='take'&&!id)b.take();
      else if(id){
        const a=tagOf(id,save,teaNow()??0).act?.id;
        if(a==='read'||a==='listen'||a==='task'||a==='photos'){reading=a==='task'?a:id;ui.cue(a==='listen'?'cassette':'paper',settings);}
        else if(a==='battery'){const o=swapBattery(save);if(o.save!==save)ui.batterySwap(settings);save=o.save;b.put();b.lay(carried(save,teaNow()!==undefined));persist();}
        else if(a==='hand'){setHands(id==='cross'?{cross:true}:{phone:true});ui.cue('bag',settings);b.close();}
        else if(a==='tea'){run!.drink();b.put();b.lay(carried(save,true));persist();}
        else b.put();
      }
      emit();
    };
    // ---- the photographs: the tape is wound back, they stay
    let finder:Viewfinder|undefined,unseen:Unseen|undefined,glimpses:Glimpses|undefined,camWant=false,camUp=false,busy=false,snapTold=false,tape=0;const hidden:{o:T.Object3D;id:string}[]=[];
    /** papers that can be read on a print: what they are called in the save, where they hang, from how far they can be read */
    const papers=():[string,T.Vector3|undefined,number][]=>{const s=world!.items.spots,n=save.shift.n;return[['guardNote',s.guardNote,2.2],['chiefNote',s.chiefNote,2.2],['orders',s.orders,3.2],['board',s.board,6],...(n<100?[['porchNote',s.porchNote,2.2],['order'+n,s.order,2],['order'+n,lockPoint('b',1,1.42,1.45),2]] as [string,T.Vector3,number][]:[])];};
    const shoot=()=>{
      const w=world,h=w?.hand;if(!w||!h||busy||!h.steady||paused())return;
      const list=save.photos??[],mark=finder?.caught,eye=w.cam.position,paper=mark?undefined:papers().filter(([,p,far])=>p&&p.distanceTo(eye)<far&&w.clear(p)).map(([id,p])=>({id,g:h.find(p!,w.cam)})).filter(p=>p.g&&Math.abs(p.g.x-.5)<.32&&Math.abs(p.g.y-.5)<.34).sort((a,b)=>Math.hypot(a.g!.x-.5,a.g!.y-.5)-Math.hypot(b.g!.x-.5,b.g!.y-.5))[0]?.id;
      const photo:Photo={n:nextNumber(list),gate:Math.min(100,save.shift.n),t:Math.floor(save.rec),...(mark?{tag:'mark:'+mark}:paper?{tag:'doc:'+paper}:{})},now=tape;
      if(used(list,save.shift.n)<ROOM&&glimpses&&!glimpses.now&&mayHaunt(photo.gate,photo.tag,glimpses.since,Math.random()))glimpses.print();
      busy=true;void h.snap().then(async c=>{
        const b=c&&await blobOf(c);if(!b||disposed||now!==tape)return;await album.put(photo.n,b);if(disposed||now!==tape)return;
        save={...save,photos:[...(save.photos??[]),photo]};if(mark)ui.cue('paper',settings);void bag?.photograph(b);persist();emit();
      }).catch(e=>console.warn('[100GATE] photograph',e)).finally(()=>{busy=false;});
    };
    const wipe=(n:number)=>{save={...save,photos:(save.photos??[]).filter(p=>p.n!==n)};void album.drop(n);const l=save.photos!.at(-1);if(l)void album.get(l.n).then(b=>bag?.photograph(b));bag?.lay(carried(save,teaNow()!==undefined));ui.cue('paper',settings);persist();emit();};
    /** what the camera adds to the picture, every frame */
    const lens=(dt:number,play:boolean)=>{
      const w=world!,h=w.hand;if(!h)return;const list=save.photos??[],n=save.shift.n,loud=settings.volume*settings.effects*1.5,first=n<=10;
      if(h.want!==camWant){camWant=h.want;if(h.want||h.k>.3)clips?.play(h.want?'lift':'lower',{v:.7*loud});}
      const up=h.k>.9;if(up!==camUp){camUp=up;emit();}
      if(up&&!snapTold&&!notice&&mode==='play'){snapTold=true;if(!list.length&&settings.hints)inform(coarse?'Снимок: кнопка справа':'Снимок: ЛКМ');}
      if(!finder)return;
      const cam=w.cam.position;for(const m of w.place.marks.first)m.visible=first;
      if(unseen){for(const q of hidden)q.o.visible=first&&h.k>.2&&q.o.position.distanceTo(cam)<16&&(q.id!=='palm'||w.place.doors.gateB.angle<.02);unseen.update(dt);}
      const was=glimpses?.now==='closer'&&!h.steady,torn=glimpses?.update(dt)??0;
      if(h.k>=1&&play){
        const have=new Set(list.map(p=>p.tag)),aims:Aim[]=[];if(first){for(const id in w.place.marks.at)if(!have.has('mark:'+id))aims.push({id,at:w.place.marks.at[id]!});const q=hidden.find(o=>o.id==='palm');if(q?.o.visible&&!have.has('mark:palm'))aims.push({id:'palm',at:q.o.position});}
        if(finder.update(dt,w.cam,aims))clips?.play('focus',{v:.5*loud});
      }else if(h.k<1)finder.rest();
      if(frozen&&h.steady)glimpses?.taken();frozen=h.k>=1&&!h.steady&&save.charge>0;void was;
      const t=w.beasts?.thin.root,far=t?.visible?Math.hypot(t.position.x-cam.x,t.position.z-cam.z):99;
      h.bad=settings.reducedFlicker?0:Math.max(torn,far<8?.5*(1-far/8):0);
      clips?.bed('motor',play&&h.k>.5&&save.charge>0?.10*loud:0);clips?.bed('rustle',play?Math.min(1,h.bad*1.6)*h.k*.35*loud:0);
    };
    let frozen=false;
    const persist=()=>{
      if(!world||mode!=='play')return;
      const p=world.pl.pos;save={...save,x:p.x,y:world.pl.feet,z:p.z,yaw:world.pl.yaw,pitch:world.pl.pitch};
      save={...save,leaves:Object.fromEntries(world.inn.leaves.map(d=>[d.id,Math.round(d.angle*1000)/1000]))};
      if(danger)setHands({dose:Math.round(danger.dose*1000)/1000,burnt:charm.burnt,rest:Math.round(charm.rest)});
      kept=save;if(!write(ZONE_SAVE,save)&&!saveWarned){saveWarned=true;inform('Сохранение на устройстве недоступно.');}
    };
    const emit=()=>{const film_=mode==='film';if(!panel)still=undefined;setView({bag:bagShown,reading,mode,panel,still,settings,save,saved:!!kept,hint:tr(aimed?SPOTS[aimed]!.label:thing?.label??''),verb:tr(aimed?SPOTS[aimed]!.verb:thing?.verb??''),notice,goal,doc,locked:locked||coarse,marks,
      hold:holding&&aimed&&aimed!=='pc'?holdT/(holdOf(aimed)||1):0,carrying:!!world?.held,loaded:!!run?.carrying,pc:pcOn,end:ended?ending(save):null,seen,
      number:big,caption:film_?tr(film?.caption(filmT)??''):said,pulse:run&&mode==='play'&&!run.old?run.pulse:0,fear:run?.n.fear??0,sheet:!!run?.sheet&&mode==='play',breathing,tea:run&&!run.old?run.n.tea:0,over,up:camUp,oldSave:mode==='title'&&!kept&&hadOld,prompt:!film_?'':film&&!film.ready?tr('Плёнка мотается к началу'):tr(spoken(filmT)),filmRec:film_&&filmT>=WAKE.rec,card:card?tr(card):''});};
    const inform=(s:string)=>{notice=tr(s).replace('[phone]',coarse?tr('кнопка слева'):keyLabel(settings.keys.phone)).replace('[charm]',coarse?tr('кнопка слева'):keyLabel(settings.keys.charm)).replace(/[^.]*(ПКМ|ЛКМ|RMB|LMB)\.$/,m=>coarse?tr(' Держать кнопку: поднести ближе.'):m);noticeTill=clock+4.6;};
    const showGoal=()=>{const g=objective(save);if(g!==goalNow){goalNow=g;goal=tr(g);goalTill=clock+7;}};
    const paused=()=>mode!=='play'||!!panel||!!doc||ended||over||platformPaused()||coarse&&innerHeight>innerWidth;
    const lock=()=>{if(coarse)return;try{void Promise.resolve(surface.requestPointerLock?.()).catch(()=>{});}catch{/* unsupported */}};
    const unlock=()=>{try{if(document.pointerLockElement===surface){ownUnlock=true;document.exitPointerLock();}}catch{/* not locked */}};
    const wake=()=>{
      void ui.unlock().catch(()=>{});
      if(!snd){try{snd=new Sound();const s=snd;clips=new Clips({ctx:s.a,to:s.m},p=>s.pan(p));}catch{/* no audio */}}
      if(snd?.a.state==='suspended'&&!document.hidden)void snd.a.resume().catch(()=>{});
    };
    const hush=(on:boolean)=>{ui.hush(on);if(snd){if(on)void snd.a.suspend().catch(()=>{});else void snd.a.resume().catch(()=>{});}};

    /** The world shows what the save says. */
    const sync=(now:boolean)=>{
      const w=world;if(!w)return;
      for(const [id,o] of Object.entries(w.items.take))o.visible=!save.taken.includes(id);
      w.inn.fuse.visible=save.fuse;
      if(now){
        w.setPower(save.power&&!save.cut,true);w.setFeeders(save.feeders,true);w.setGate(save.gate,true);w.inn.lever.rotation.x=save.power&&!save.cut?LEVER_ON:LEVER_OFF;
        for(const id of ['switch','control'] as const)w.inn.doors[id].start=save.doors[id]?9:0;
        for(const d of w.inn.leaves)d.set(save.leaves?.[d.id]??d.start);
      }
      desk.s={login:save.login,arms:save.arms,feeders:save.feeders,line:save.line,gate:save.gate};desk.dirty=true;
      if(now&&run)run.enter();
    };
    const apply=(o:Outcome)=>{
      const w=world!,was=save;save=o.save;
      if(o.got)o.got==='switchKey'?ui.jingle(settings):ui.cue(o.got==='tape'?'cassette':'take',settings);
      if(o.sound==='locked')ui.cue('locked',settings);else if(o.sound==='click')ui.cue('switch',settings);else if(o.sound==='power'){ui.cue('key',settings);ui.lever(settings,true);ui.powerOn(settings);}
      else if(o.sound==='off'){ui.lever(settings,true);snd?.creak(w.inn.lever.getWorldPosition(V()),1,90,2);}
      else if(o.sound==='feeder'){ui.lever(settings,true);w.setFeeders(save.feeders);w.feederEvent(o.feeder!);if(o.feeder===0)snd?.creak(w.feederPlace(0),1,95,4);else if(o.feeder===2)snd?.at(w.feederPlace(2),'clack',.8,{at:.5,rate:.8});}
      else if(o.sound==='phone')ui.cue('switch',settings);
      if(o.door){const d=w.inn.doors[o.door];if(save.doors[o.door]){if(d.pulls(w.pl.pos))w.pl.tug();d.open('player');}else d.shut('player');}
      if(save.power&&!was.power)w.setPower(true);if(save.cut&&!was.cut)w.setPower(false);
      if(o.notice)inform(o.notice);
      if(o.doc){doc=o.doc;keys.clear();unlock();ui.cue(o.doc.paper?'paper':'ui',settings);}
      if(o.pc)startPc();
      if(save!==was){sync(false);persist();}
      emit();
    };
    /** a door is heard from where it hangs, whoever moves it */
    const doorSound=(d:Door,s:DoorSound)=>{
      if(s==='slam')run?.loud();const p=d.place(V()),m=d.metal;if(!snd)return;const say=(n:string,v:number,o={})=>snd!.at(p,n,v*settings.effects,o);
      // measured a metre away (scripts/loop/verify-door-sound.mjs): each at least 8 dB over the hum of the place
      if(s==='handle')say('latch',m?.85:1.15,{rate:m?.72:1.25,lp:m?3000:6000,loose:.6});
      else if(s==='latch')say('open',m?1.1:1.1,{rate:m?.8:1,loose:.6});
      else if(s==='move'){if(m)snd.creak(p,1.9*settings.effects,120,1.2);else for(const [at,v] of [[0,1],[.26,.8],[.55,.55]] as const)say('creak',2.4*v,{rate:.8,at,loose:.5});}
      else if(s==='slam'){say('shut',3,{rate:m?.66:.9,loose:.3});say('slam',m?1.4:.8,{rate:m?.85:1.15,lp:4200,loose:.4});}
      else if(s==='shut'){say('shut',m?2:2.1,{rate:m?.72:1,loose:.5});if(m)say('slam',1,{rate:.9,lp:2600,loose:.5});}
      else say(m?'mhit':'whit',s==='bump'?.9:.4,{rate:.7,lp:1800});
    };
    const deskEvent=(e:OsEvent)=>{
      if(e==='click')ui.mouse(settings);
      else if(e==='key'||e==='open')ui.deckKey(settings);
      else if(e==='error')ui.lever(settings,false);
      else if(e==='turn')ui.relay(settings);
      else if(e==='exit'){pcWant=pcOn=false;}
      if(e==='login'||e==='turn'||e==='line'||e==='gate'){
        save={...save,login:desk.s.login,arms:desk.s.arms,line:desk.s.line,gate:desk.s.gate};
        if(e==='login')ui.cue('switch',settings);
        if(e==='line'){ui.lever(settings,true);inform('Линия собрана. Где-то на севере ответил привод.');}
        if(e==='gate'){world?.setGate(true);snd?.creak({x:GATE.x,y:2,z:GATE.z},1,90,6);inform('Ворота 100 открываются.');}
        persist();emit();
      }
    };

    // ---- the computer
    const startPc=()=>{
      const w=world!;if(pcWant)return;
      if(pcK<=0){from.p.copy(w.cam.position);from.q.copy(w.cam.quaternion);from.fov=w.cam.fov;if(!save.login&&!desk.booting)desk.boot();}
      pcWant=true;keys.clear();
    };
    const quitPc=()=>{if(!pcWant&&!pcOn)return;pcWant=pcOn=pcAuto=false;desk.release();ui.cue('ui',settings);emit();};
    leavePc.current=quitPc;
    const seat={p:V(SCREEN.x,SCREEN.y+.004,SCREEN.z+.612),q:new T.Quaternion()};
    const ray=new T.Raycaster();
    /** where on the glass a point of the page is */
    const onGlass=(x:number,y:number)=>{
      const w=world!,r=surface.getBoundingClientRect(),m=w.con.screens.find(s=>s.id==='main')?.screen;if(!m)return false;
      ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),w.cam);
      const hit=ray.intersectObject(m,false)[0];if(!hit?.uv)return false;desk.to(hit.uv.x*OW,(1-hit.uv.y)*OH);return true;
    };

    // ---- what the player does
    const use=()=>{
      const w=world;if(!w||paused()||pcWant)return;
      if(w.held){w.release(false);emit();return;}
      if(aimed&&aimed in SHIFT_SPOTS){if(holdOf(aimed)){if(!holding){holding=true;holdT=0;}}else run?.use(aimed);emit();return;}
      if(!aimed&&run?.carrying){run.down();emit();return;}
      if(aimed){if(!SPOTS[aimed]!.hold){apply(useSpot(save,aimed));return;}if(!holding){holding=true;holdT=0;if(aimed==='pc'){const o=useSpot(save,'pc');if(o.pc){pcAuto=coarse;startPc();}else{holding=false;apply(o);}}}return;}
      const s=w.swing();
      if(s?.sw){const k=Math.cos(w.pl.yaw-s.sw.o.rotation.y);s.sw.v+=(k>0?1:-1)*1.9;snd?.creak(s.sw.o.position,.6,430,1.1);return;}
      if(s?.mg){w.A.mgr.push(1.3);snd?.creak(w.A.mgr.o.position,.8,300,1.8);return;}
      const l=w.look();
      if(run?.pushed){run.brace=true;emit();return;}
      if(l?.door&&!steel(l.door)&&l.door.isOpen&&(keys.has(settings.keys.sprint)||touch.run)){l.door.slam();emit();return;}
      if(l?.door&&steel(l.door)){if(!l.door.isOpen){ui.cue('locked',settings);inform(l.door.id==='lockA'?'Заперто. Сначала наряд: он на крючке справа.':'Заперто.');}emit();return;}
      if(l?.door){if(l.door.toggle()&&l.door.pulls(w.pl.pos))w.pl.tug();emit();return;}
      if(!l?.e)return;
      if(l.e.mass<30){w.grab(l.e);ui.cue('take',settings);}
      else{w.push(l,1.1);snd?.creak(l.e.o.position,.5,300,1.1);}
      emit();
    };
    const lamp=()=>{
      if(paused()||pcWant)return;
      if(!save.light&&save.charge<=0){inform('Батарея села. Нужна новая (B).');ui.lever(settings,false);}
      else{save={...save,light:!save.light};ui.cue('switch',settings);}
      emit();
    };
    const battery=()=>{if(paused())return;const o=swapBattery(save);if(o.save!==save)ui.batterySwap(settings);save=o.save;inform(o.notice??'');persist();emit();};
    const heavy=()=>!!world&&(getLang()!==builtLang||settings.quality!==world.quality||settings.shadows!==(world.shadows!==false));
    const setPanel=(p:Panel|null)=>{panel=p;keys.clear();holding=false;touch.x=touch.z=0;if(world)world.held&&world.release(false);if(p)unlock();else if(mode==='play'&&!doc)lock();};
    closeDoc.current=()=>{doc=undefined;lock();emit();};
    stay.current=()=>{void breakAd();ended=false;outK=0;save={...save,cut:false,ended:false};sync(true);world!.pl.place(GATE.x,0,GATE.z+6,0);lock();persist();emit();};

    /** the doors of the locks and of the switchroom are not pushed by hand */
    const steel=(d:Door)=>!!d.metal;
    const enter=(s:ZoneSave,now=true,seamless=false)=>{
      const w=world!;save=s;mode='play';ended=over=false;said='';breathing=showing=false;outK=0;doc=undefined;pcWant=pcOn=false;pcK=0;panel=null;danger=undefined;charm=newCharm(s.hands?.burnt,s.hands?.rest);echo=undefined;
      w.pl.place(s.x,s.y,s.z,s.yaw);w.pl.pitch=s.pitch;w.menu.update(0,0,w.cam,false,false);sync(now);
      goalNow='';showGoal();fadeIn=seamless?1:0;if(!goal)goal=goalNow;ui.cue('switch',settings);persist();emit();
    };
    const begin=()=>{
      // a new game: the drive, the dream, the morning at the tree, and on in his own eyes. The morning is the game's own world, with its weather and light from the first moment.
      const w=world!;save=fresh();kept=undefined;tape++;void album.clear();void bag?.photograph();mode='film';panel=null;filmT=0;filmGo=false;shown=card='';sync(true);w.menu.update(0,0,w.cam,false,false);w.pl.place(START.x,0,START.z,START.yaw);w.pl.pitch=0;w.wi=3;w.auto=200;w.weather(0);
      lock();emit();
      const f=film=new Film(w.r),gone=()=>film!==f||disposed,wide=()=>surface.clientWidth/Math.max(1,surface.clientHeight);
      void loadWake().then(async a=>{if(gone())return;morning=new Wake(w,a);w.size();await morning.warm(gone);if(gone())return;
        await Promise.all([f.prepare(YANDEX||coarse||settings.quality==='low',wide()),ui.unlock().then(()=>ui.prepareIntroAudio())]);
        if(!gone()&&f.ready){ui.intro(settings);filmGo=true;}})
        .catch(e=>{console.warn('[100GATE] the opening is not available',e);if(!gone())endFilm();});
    };
    const dropFilm=()=>{film?.dispose();film=undefined;world?.size();};
    const dropWake=()=>{morning?.dispose();morning=undefined;};
    /** skipped at any second: the same place, and three seconds of what he would have seen */
    const endFilm=()=>{if(mode!=='film')return;ui.stopIntro();ui.forgetIntro();if(film)dropFilm();dropWake();card='Авария тебе приснилась. Машина и правда разбита, но о дерево. От неё в город ведут следы твоего размера.';cardTill=clock+3.4;world!.A.wreck.steam=1;enter(fresh());};
    /** the light of the shift must not darken the menu */
    const w0=()=>{const w=world!;w.dimTo=0;w.pl.pace=Infinity;w.pl.mayRun=true;};
    const toTitle=()=>{persist();unlock();mode='title';panel=null;over=false;said='';doc=undefined;w0();ended=false;outK=0;pcWant=pcOn=false;pcK=0;notice=goal='';aimed='';thing=undefined;marks=[];holding=false;world!.held&&world!.release(false);
      desk.s={login:true,arms:null,feeders:[true,false,true],line:false,gate:false};desk.dirty=true;world!.setPower(true,true);emit();};

    const greet=(plan:StartPlan)=>{covered=true;uncover=runStart(plan,{wake,audio:()=>ui.output,patch:p=>dispatch.current({type:'settings',patch:p}),done:()=>{covered=false;uncover=undefined;fadeIn=0;prev=performance.now();}});};
    dispatch.current=a=>{
      if(mode==='loading'||mode==='error')return;
      wake();
      switch(a.type){
        case 'step':ui.vcr('step',settings);return;
        case 'start':if(over&&mode==='play'){ui.vcr('play',settings);over=false;begin();break;}if(mode==='title'){if(kept&&panel!=='new-confirm'){panel='new-confirm';ui.vcr('stop',settings);}else{ui.vcr('play',settings);begin();}}break;
        case 'story':if(mode==='title'&&!panel){ui.vcr('play',settings);greet({warn:null,story:true});}return;
        case 'continue':if(mode==='title'&&kept){ui.vcr('play',settings);enter(kept);lock();}break;
        case 'title':{const go=()=>{if(disposed)return;if(heavy()){persist();rebuild(false);return;}toTitle();};ui.vcr('pick',settings);persist();if(YANDEX)void breakAd().then(go);else go();break;}
        case 'resume':ui.vcr('play',settings);if(heavy()){persist();rebuild(true);return;}setPanel(null);break;
        case 'close':
          if(panel&&above(panel,mode==='play')){panel=above(panel,true);ui.vcr('pick',settings);break;}
          ui.vcr('play',settings);
          if(mode==='title'){panel=null;if(heavy()){rebuild(false);return;}break;}
          if(heavy()){persist();rebuild(true);return;}
          setPanel(null);break;
        case 'panel':
          if(panel===a.panel)break;
          if(mode==='title'||mode==='play'&&!doc&&!ended){ui.vcr(panel?'pick':'stop',settings);if(panel||mode==='title')panel=a.panel;else{quitPc();setPanel(a.panel);}}
          break;
        case 'settings':
          if(a.patch.quality)picked=true;
          ui.vcr('step',settings);settings=sanitizeSettings({...settings,...a.patch});speak(settings);desk.dirty=true;write(SETTINGS_KEY,{...settings,picked});keys.clear();options();break;
        case 'interact':use();return;
        case 'torch':lamp();return;
        case 'order':if(!paused()&&run&&!run.old){run.raise(a.on??!run.sheet);emit();}return;
        case 'breathe':breathing=a.on;emit();return;
        case 'film':filming=a.on;emit();return;
        case 'hand':toggle(a.what);return;
        case 'show':showing=a.on;return;
        case 'app':nextApp();return;
        case 'snap':shoot();return;
        case 'wipe':wipe(a.n);return;
        case 'tea':if(run&&!run.old&&mode==='play'){run.drink();persist();emit();}return;
        case 'battery':battery();return;
        case 'bag':inBag(a.do);return;
        case 'throw':world?.release(true);return;
        case 'skip-intro':endFilm();return;
        case 'touch':{
          const w=world!;
          if(a.move){touch.x=a.move.x;touch.z=a.move.z;}
          if(a.look&&!pcWant&&!paused()){w.pl.yaw-=a.look.dx*LOOK_TOUCH*settings.sensitivity;w.pl.pitch=tilt(w.pl.pitch-a.look.dy*LOOK_TOUCH*settings.sensitivity*(settings.invert?-1:1));}
          if(a.sprint!==undefined)touch.run=a.sprint;if(a.crouch!==undefined)touch.crouch=a.crouch;
          if(a.jump&&!paused())w.pl.input.jump=true;return;}
        case 'fullscreen':toggleFullscreen();break;
      }
      emit();
    };
    const options=()=>{const w=world;if(!w)return;w.calm=settings.reducedFlicker;w.wx.rain.visible=settings.ambient;w.wx.dust.visible=settings.ambient;};

    // ---- keys and mouse
    const keydown=(e:KeyboardEvent)=>{
      if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLInputElement&&e.code!=='Escape')return;
      const k=settings.keys;
      if(mode==='film'){if(['Space','Enter','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat)endFilm();}return;}
      if(mode==='title'){if(e.code==='Escape'&&panel){e.preventDefault();dispatch.current({type:'close'});}return;}
      if(mode!=='play'||ended)return;
      if(doc){if(e.code==='Escape'||e.code===k.interact){e.preventDefault();if(!e.repeat)closeDoc.current();}return;}
      if(panel==='inventory'){
        const go=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]} as Record<string,[number,number]>)[e.code];
        if(e.code==='Tab'||e.code==='Escape'||e.code==='Enter'||e.code===k.interact||go){e.preventDefault();if(go){if(bagShown?.held&&!reading)bag?.spin(go[0]*14,go[1]*14);else bag?.move(...go);}else if(!e.repeat)inBag(e.code==='Tab'?'close':e.code==='Escape'?'back':bagShown?.held?'use':'take');}
        return;}
      if(e.code==='Tab'&&!panel){e.preventDefault();if(!e.repeat)dispatch.current({type:'panel',panel:'inventory'});return;}
      if(e.code==='Escape'){e.preventDefault();if(e.repeat)return;if(pcWant)quitPc();else dispatch.current(panel?{type:'close'}:{type:'panel',panel:'pause'});return;}
      if(panel)return;
      if(pcOn){if(e.code===k.interact){e.preventDefault();if(!e.repeat)quitPc();}else if(desk.key(e.code))e.preventDefault();return;}
      if(paused())return;
      if(e.code===k.interact){e.preventDefault();if(!e.repeat)use();return;}
      if(e.code===k.light){e.preventDefault();if(!e.repeat)lamp();return;}
      if(e.code===k.order){e.preventDefault();if(!e.repeat){run?.raise(true);emit();}return;}
      if(e.code===k.breathe){e.preventDefault();if(!pcWant)breathing=true;return;}
      if(e.code===k.film){e.preventDefault();filming=true;return;}
      if(e.code===k.phone||e.code===k.charm){e.preventDefault();if(!e.repeat)toggle(e.code===k.phone?'phone':'charm');return;}
      if(e.code==='KeyB'){e.preventDefault();if(!e.repeat)battery();return;}
      if(e.code===k.jump){e.preventDefault();if(!e.repeat&&!pcWant)world!.pl.input.jump=true;return;}
      if(Object.values(k).includes(e.code)||e.code.startsWith('Arrow')){e.preventDefault();keys.add(e.code);}
    };
    const keyup=(e:KeyboardEvent)=>{keys.delete(e.code);if(e.code===settings.keys.order&&run?.sheet){run.raise(false);emit();}if(e.code===settings.keys.breathe)breathing=false;if(e.code===settings.keys.film)filming=false;if(e.code===settings.keys.interact){holding=false;if(run)run.brace=false;if(pcWant&&!pcOn&&pcK<.6&&!pcAuto){pcWant=false;}}};
    const mouse=(e:MouseEvent)=>{
      const w=world;if(!w||mode!=='play'||panel||doc)return;
      if(pcOn){if(locked){const s=OH/(surface.clientHeight*.86)*settings.sensitivity;desk.move(e.movementX*s,e.movementY*s);}else if(!coarse)onGlass(e.clientX,e.clientY);return;}
      if(!locked||pcWant||ended)return;
      const k=LOOK*settings.sensitivity*(1-.4*(w.hand?.k??0))*(1-.6*(w.hands?.near??0));w.pl.yaw-=e.movementX*k;w.pl.pitch=tilt(w.pl.pitch-e.movementY*k*(settings.invert?-1:1));
    };
    const down=(e:PointerEvent)=>{
      wake();
      if(mode==='film'&&!coarse){if(!locked)lock();return;}
      if(mode!=='play'||panel||doc||ended)return;
      if(pcOn){if(e.button)return;if(!locked&&!onGlass(e.clientX,e.clientY)){if(!coarse)lock();return;}desk.press();if(coarse)surface.setPointerCapture(e.pointerId);return;}
      if(coarse)return;
      if(!locked){lock();return;}
      if(e.button===2)return;
      if(filming&&!save.hands?.phone)return;   // the camera is up: the left button is its own, see `second`
      if(e.button===0){if(world?.held){world.release(true);emit();}else if(world?.hands&&world.hands.near>.4){/* the second button of the mouse is told only by mousedown */}else if(save.hands?.cross&&world?.hands)showing=true;else if(!aimed||!holdOf(aimed))use();}
    };
    const drag=(e:PointerEvent)=>{if(coarse&&pcOn)onGlass(e.clientX,e.clientY);};
    const up=()=>{if(pcOn)desk.release();};
    // the pointer events do not tell of a second button while the first is down, these do
    const second=(e:MouseEvent)=>{if(e.button===2)filming=e.type==='mousedown'&&locked;else if(e.button===0&&e.type==='mouseup')showing=false;else if(e.button===0&&locked&&mode==='play'&&!panel){if(filming&&!save.hands?.phone)shoot();else nextApp();}};
    const wheel=(e:WheelEvent)=>{if(mode==='play'&&!panel&&locked)nextApp(e.deltaY>0?1:-1);};
    const lockChange=()=>{
      locked=document.pointerLockElement===surface;
      if(!locked&&!ownUnlock){if(mode==='film')endFilm();else if(mode==='play'){if(pcWant)quitPc();else if(!panel&&!doc&&!ended)dispatch.current({type:'panel',panel:'pause'});}}
      if(!locked)ownUnlock=filming=showing=false;emit();
    };
    const blur=()=>{keys.clear();holding=breathing=filming=showing=false;if(run)run.sheet=run.brace=false;persist();};
    const visibility=()=>{hush(document.hidden||platformPaused());if(document.hidden)blur();prev=performance.now();};
    const offPause=onPlatformPause(on=>{keys.clear();hush(on);prev=performance.now();});

    // ---- sounds of the body and of things
    const cb={
      step:(fast:boolean)=>{const s=world!.surface() as string;if(s==='puddle')snd?.splash();snd?.step(s==='puddle'?'hard':s,fast,U.uWet.value);run?.stepped();},
      land:(v:number)=>{snd?.land(v);cb.step(true);},jump:()=>snd?.jump(),
      hit:(a:{o:T.Object3D;last:number;metal?:number},f:number)=>{const n=performance.now();if(n-a.last>140&&clock>1){a.last=n;if(f>60)run?.loud();snd?.hit(a.o.position,Math.min(1.6,Math.max(.12,f/90)),a.metal);}},
    };
    const dir=V(),upv=V(),pt=V(),eyeQ=new T.Quaternion(),eyeP=V();
    const aim=()=>{
      const w=world!;w.cam.getWorldDirection(dir);
      for(const id of ['switch','control'] as const)w.inn.doors[id].place(w.items.spots['door:'+id]);
      const was=aimed+'|'+(thing?.label??'')+(thing?.verb??'');
      aimed=w.held||pcWant||run?.back?'':pickSpot(save,w.items.spots,w.cam.position,dir,(id,p)=>!!SPOTS[id]!.far||w.clear(pt.set(p.x,p.y,p.z))&&(!(id in SHIFT_SPOTS)||w.roomOf(pt.set(p.x,p.y,p.z))===w.here))??'';
      const seen=w.held||pcWant?null:w.look(),leaf=seen?.door;
      // the whole leaf answers, not the handle alone
      if(leaf&&steel(leaf)&&!aimed){const id=leaf.id in SPOTS?leaf.id:'door:'+leaf.id;if(SPOTS[id]?.when(save))aimed=id;}
      thing=undefined;
      if(w.held)thing={label:'Положить',verb:''};
      else if(!aimed&&!pcWant){
        const s=w.swing(),l=s?null:seen;
        if(s)thing={label:s.mg?'Карусель':'Качели',verb:'толкнуть'};else if(leaf&&run?.pushed===leaf.id)thing={label:'Дверь',verb:'держать'};else if(leaf)thing=steel(leaf)?leaf.isOpen?undefined:{label:'Дверь',verb:'дёрнуть'}:{label:'Дверь',verb:leaf.isOpen?'закрыть':'открыть'};else if(l?.e)thing=l.e.mass<30?{label:'',verb:'взять'}:{label:'',verb:'толкнуть'};
      }
      if(was!==aimed+'|'+(thing?.label??'')+(thing?.verb??'')||frames%30===0)emit();
    };
    const markers=()=>{
      const w=world!,list:Mark[]=[],c=w.cam;
      if(!pcWant&&!coarse)for(const [id,def] of Object.entries(SPOTS)){
        const p=w.items.spots[id];if(!p||!def.when(save))continue;const d=p.distanceTo(c.position);if(d>def.reach+1.3)continue;
        pt.copy(p).project(c);if(pt.z>1||Math.abs(pt.x)>1||Math.abs(pt.y)>1)continue;const [bx,by]=bent(pt.x,pt.y,c.aspect);if(Math.abs(bx)>1||Math.abs(by)>1)continue;const x=(bx+1)/2,y=(1-by)/2;
        if(id!==aimed&&!def.far&&!w.clear(pt.copy(p)))continue;list.push({id,label:def.label,verb:/^door:(switch|control)$/.test(id)&&w.inn.doors[id.slice(5) as DoorId].isOpen?'закрыть':def.verb,x,y,aimed:id===aimed,hold:!!holdOf(id)});
      }
      if(list.length||marks.length){marks=list;emit();}
    };

    const hear=(dt:number,play:boolean)=>{const w=world!;
      ui.mix(settings,{paused:!play&&mode!=='title',power:save.power&&!save.cut&&w.inside,menu:mode==='title',inside:w.inside});
      if(snd){const A=snd.a.currentTime;snd.m.gain.setTargetAtTime(settings.volume*(mode==='title'?.45:1)*(ended?0:.35+.65*settings.ambience/.55)*(mode==='film'?Math.min(1,Math.max(0,(filmT-44)/17)):1)*.8,A,.2);
        w.cam.getWorldDirection(dir);upv.set(0,1,0).applyQuaternion(w.cam.quaternion);snd.listen(w.cam,dir,upv);if(run)snd.muffle=mode!=='play'?0:run.old?(echo?.k??0)*.8:Math.max((echo?.k??0)*.8,run.n.fear>=75?.75:0,run.lid*-.3);snd.update(dt,{t:w.t,wind:U.uWind.value,rain:U.uRain.value,inside:w.inside?1:0,p:w.cam.position,near:w.near});}
    };
    /** what is in his hands, what the bad places do to him, whom the cross holds */
    const device=(dt:number,play:boolean,free:boolean)=>{
      const w=world!,hs=w.hands;if(!hs)return;const h=save.hands,on=mode==='play',app=h?.app??0,sensor=save.items.includes('sensor'),busy=!!w.held||pcWant||pcK>0||!!run?.sheet||!!run?.carrying||!!run?.back||!free;
      if(on&&!danger){danger=new Dangers(w);danger.dose=h?.dose??0;}
      if(frames%4===0&&hs.on)wallFar=w.look(1.2)?.h.timeOfImpact??9;
      hs.motion=settings.motion;hs.cheap=governor.perf>0||w.quality==='low';hs.rest=charm.rest;hs.burnt=charm.burnt;hs.shake=grip(charm);
      hs.wish={phone:on&&!!h?.phone,near:filming&&!!h?.phone&&play&&!busy,cross:on&&!!h?.cross&&!w.hand?.want,show:showing&&!!h?.cross&&play&&!busy,away:on&&busy,low:w.pl.run&&w.pl.speed>2.4||w.pl.cr,wall:wallFar};
      const d=danger;if(d)hs.screen=()=>({app,sensor,near:hs.near,now:d.now,dose:d.dose,t:clock,past:d.past[app],wave:d.wave,tr});
      if(!on||!d){if(!on){danger=undefined;echo=undefined;for(const b of ['field','embers','rays'] as const)clips?.bed(b,0);}return;}if(!play)return;
      const loud=settings.volume*settings.effects*1.5,held=hs.phone>.5&&sensor,out=d.tick(dt,{power:save.power&&!save.cut,sensor:held,near:hs.near,app,safe:over||!!run?.back||!!outK||!!card,soft:settings.soft}),now=d.now;
      // --- what is heard of it
      if(held&&app===0&&d.click(dt))clips?.play('tick1',{v:.55*loud,loose:.8});
      if(held&&app===1){pumpT-=dt;if(pumpT<=0){pumpT=2;clips?.play('pump',{v:.8*loud});}alarmT-=dt;if(alarm(1,now)===2&&alarmT<=0){alarmT=3;clips?.play('alarm',{v:.5*loud,loose:0});}}
      clips?.bed('field',held&&app===2?Math.min(.55,Math.max(0,now.emf-2)/34)*loud:0);clips?.bed('embers',charm.rest>0&&hs.cross>.3?.35*loud*Math.min(1,charm.rest/5):0);clips?.bed('rays',warning(d.harm.film,FILM_SECONDS)*.5*loud);
      if(d.harm.lungs>.12||d.air.dust>LIMIT.dust){coughT-=dt;if(coughT<=0){coughT=3.4+Math.random()*3;clips?.play(Math.random()<.6?'cough':'pant',{v:.6*loud});}}else coughT=1.2;
      // --- too long: this tape is over
      if(out){harmed=out;filming=showing=false;save={...save,rec:Math.max(0,save.rec-20)};inform(out==='film'?'Плёнка засвечена. Запись прервана.':'Воздуха не хватило. Запись прервана.');clips?.play('rattle',{v:.6*loud,rate:1.9});if(run&&!run.old)run.spoilt();else{d.back();fadeIn=-.5;}persist();emit();}
      // --- the cross
      const b=w.beasts;let sees:Kind|undefined;echo=undefined;
      if(b&&hs.show>.9){
        const q=b.before(CHARMS.cross.reach,CHARMS.cross.cone);sees=q?.kind;const r=show(charm,dt,true,sees);charm=r.c;
        if(q?.kind==='ghost'&&charm.on>0)b.keep();if(q&&charm.on>0)echo={at:q.at,k:grip(charm)*(settings.reducedFlicker?.5:1)};
        if(r.event==='stop')clips?.play('tremble',{v:.7*loud});else if(r.event==='wrong')b.puzzle();
        else if(r.event==='banish'){clips?.play('away',{v:.9*loud},q?.at);b.cross();persist();}
      }else charm=show(charm,dt,false,undefined).c;
    };
    const step=(dt:number)=>{
      clock+=dt;frames++;const w=world;if(!w)return;
      if(notice&&clock>noticeTill){notice='';emit();}
      if(goal&&clock>goalTill){goal='';emit();}
      if(said&&clock>saidTill){said='';emit();}
      if(big&&clock>bigTill){big=0;emit();}
      const play=!paused();tellPlatform(play);
      // the menu lies on one kept frame: the world is neither moved nor drawn under it
      if(panel&&still||covered){if(panel==='inventory'&&still&&bag){bag.frame(dt,surface.width,surface.height,settings.bright);if(bagUp&&bag.gone){reading=undefined;setPanel(null);emit();}}hear(dt,play);return;}
      titleMenu.away=mode==='title'&&!!panel;
      const W=surface.clientWidth,H=surface.clientHeight;
      if(mode==='film')w.dusk=EVENING.wake+(EVENING.up-EVENING.wake)*Math.min(1,Math.max(0,(filmT-WAKE.from)/(WAKE.to-WAKE.from)));
      else if(mode==='title')w.dusk=DUSK;else if(play&&w.dusk<DUSK)w.dusk=Math.min(DUSK,w.dusk+dt/EVENING.seconds);
      // the first time it is really dark about him: which key the lamp is
      if(play&&mode==='play'&&!bag&&!pcWant&&(bagIn+=dt)>6)packBag();
      if(play&&mode==='play'&&!lampTold){if(save.light)lampTold=true;else if(w.dusk>.6&&!notice&&clock-goalTill>1&&w.lit(w.cam.position)<.25){lampTold=true;inform(coarse?'Темно. Лампа — кнопка справа':'Темно. Лампа — F');notice=notice.replace(/F$/,keyLabel(settings.keys.light));emit();}}
      if(mode==='film'){
        if(filmGo){const a=ui.introClock();filmT=a>=0&&a<WAKE.to+1?Math.max(filmT,a):filmT+dt;}
        // nobody else opens the sound when «New game» was the player's first touch; the place itself comes up under the morning
        ui.mix(settings,{paused:true,power:false,menu:false,inside:false});if(filmT<INTRO_DURATION)snd?.m.gain.setTargetAtTime(0,snd.a.currentTime,.2);
        if(filmT<INTRO_DURATION||!filmGo){film?.render(filmT,W,H,settings,clock,governor.perf,coarse);const s=(film?.caption(filmT)??'')+'|'+(film?.ready??false)+spoken(filmT);if(s!==shown){shown=s;emit();}return;}
        // the road is thrown away in the dark between the dream and the morning
        if(film){dropFilm();emit();}
        {const s=(filmT>=WAKE.rec?'rec':'')+spoken(filmT);if(shown!==s){shown=s;emit();}}
        if(filmT>=WAKE.to){dropWake();ui.forgetIntro();enter(fresh(),false,true);}
      }
      w.resize(W,H);w.setScale(pcOn?1:Math.min(1,settings.scale)*SHRINK[governor.perf]!);   // small letters on the glass need every pixel
      const pl=w.pl,k=settings.keys,on=(c:string)=>keys.has(c)?1:0;
      // --- the body
      const free=play&&!pcWant&&pcK<=0&&!outK;
      pl.input.f=free?Math.max(-1,Math.min(1,on(k.up)+on('ArrowUp')-on(k.down)-on('ArrowDown')-touch.z)):0;pl.input.s=free?Math.max(-1,Math.min(1,on(k.right)+on('ArrowRight')-on(k.left)-on('ArrowLeft')+touch.x)):0;
      if(run&&mode==='play')run.tick(dt,{moving:Math.hypot(pl.input.f,pl.input.s)>.1&&pl.pace>0,running:pl.run&&pl.speed>2.4,breathe:breathing&&free&&!w.held,torch,play});
      if(run?.back)pl.input.f=pl.input.s=0;
      {const hs=w.hands,slow=hs?.wish.near?.95:hs?.wish.show?1.05:danger&&danger.harm.lungs>0&&badAir(danger.air)?1.2:0;if(!run||run.old)pl.pace=Infinity;if(slow)pl.pace=Math.min(pl.pace,slow);}
      pl.input.run=(!!on(k.sprint)||touch.run)&&!w.hand?.want&&!w.hands?.wish.near&&!w.hands?.wish.show;pl.input.crouch=free&&(!!on(k.crouch)||touch.crouch);if(!free)pl.input.jump=false;
      const a=w.physics(mode==='title'||mode==='play'&&!play?0:dt,cb);pl.view(a,dt,settings.motion?clock:0);
      // --- holding a key on a thing
      if(holding&&play&&aimed&&aimed!=='pc'){holdT+=dt;if(aimed==='lever')w.inn.lever.rotation.x=LEVER_OFF+(LEVER_ON-LEVER_OFF)*.35*Math.min(1,holdT/SPOTS.lever!.hold!);if(aimed in SHIFT_SPOTS)run?.holding(aimed,holdT/holdOf(aimed));if(holdT>=holdOf(aimed)){const id=aimed;holding=false;if(id in SHIFT_SPOTS){run?.use(id);emit();}else apply(useSpot(save,id));}else emit();}
      else if(aimed!=='pc'&&holding){holding=false;emit();}
      {const l=w.inn.lever,to=save.power&&!save.cut?LEVER_ON:holding&&aimed==='lever'?l.rotation.x:LEVER_OFF;l.rotation.x+=(to-l.rotation.x)*Math.min(1,dt*13);}
      // --- to the monitor and back
      if(pcWant){if(play)pcK=Math.min(1,pcK+dt/LEAN);if(pcK>=1&&!pcOn){pcOn=true;holding=false;emit();}}
      else if(pcK>0){pcK=Math.max(0,pcK-dt/BACK);if(pcK<=0)emit();}
      // --- out through the gate
      if(play&&save.gate&&!save.ended&&pl.pos.z<GATE.z-3.4&&Math.abs(pl.pos.x-GATE.x)<9){save={...save,ended:true};outK=.001;keys.clear();}
      if(outK){outK=Math.min(1,outK+dt/2.2);if(outK>=1&&!ended){ended=true;const e=ending(save);if(!seen.includes(e)){seen=[...seen,e];write(ENDINGS_KEY,seen);}unlock();persist();emit();}}
      else if(save.ended&&pl.pos.z>GATE.z+4&&play)save={...save,ended:false};   // he came back: the way out counts again
      if(card){fadeIn=0;if(clock>cardTill){card='';emit();}}
      fadeIn=Math.min(1,fadeIn+dt/.7);
      // the camera goes on recording at the computer and while a note is read; a menu, the bag and a hidden tab stop it
      if(play||mode==='play'&&!!doc&&!panel&&!ended){const was=Math.floor(save.rec);save={...save,rec:save.rec+dt};if(Math.floor(save.rec)!==was)emit();}
      if(play){
        save=drain(save,dt);const lit=save.light?1:0;torch+=(lit*(save.charge<12?.55+.45*Math.sin(clock*31)*Math.sin(clock*7.7):run&&run.n.fear>=50&&!settings.reducedFlicker?.86+.14*Math.sin(clock*23)*Math.sin(clock*9.1):1)-torch)*Math.min(1,dt*18);
        if(frames%3===0)aim();
        if(run){pulseClock-=dt;const b=run.pulse;if(pulseClock<0&&b!==shownPulse){pulseClock=.4;shownPulse=b;emit();}const f=face.current;if(f){f.style.setProperty('--lid',run.lid.toFixed(3));f.style.setProperty('--edge',Math.max(0,(run.n.fear-60)/40).toFixed(2));}}
        markClock+=dt;if(markClock>.09){markClock=0;markers();}
        saveClock+=dt;if(saveClock>2.5){saveClock=0;persist();}showGoal();
        // the telephone in the street rings until somebody answers
        if(save.feeders[1]&&!save.read.includes('phone')){ring-=dt;if(ring<=0){ring=4.2;snd?.ring(w.items.spots.phone);}}
      }
      // --- the screens: painted only while somebody can see them
      if(w.near){
        if(mode==='title'&&!desk.open.length)desk.start('map');
        desk.tick(dt);const m=w.screens.main;
        if(desk.dirty&&(save.power&&!save.cut||mode==='title')){desk.draw(m.canvas.getContext('2d')!);m.tex.needsUpdate=true;}
        const u=m.mat.uniforms;u.cur.value.set(desk.x/OW,1-desk.y/OH,mode==='title'||desk.booting?0:1);const v=desk.view;if(v)u.rect.value.set(...v.rect);else u.rect.value.set(0,0,0,0);
        sideClock-=dt;if(sideClock<=0){sideClock=.4;for(const id of ['log','state','term'] as const){const s=w.screens[id];drawSide(id,s.canvas.getContext('2d')!,clock,desk.s);s.tex.needsUpdate=true;}}
        const ms=w.con.mouse,h=ms.userData.home as T.Vector3;ms.position.set(h.x+(desk.x/OW-.5)*.09,h.y,h.z+(desk.y/OH-.5)*.07);
      }
      if(w.hand){const h=w.hand;h.want=filming&&free&&play&&mode==='play'&&!w.held&&!run?.sheet&&!save.hands?.phone;h.motion=settings.motion;h.cheap=governor.perf>0||w.quality==='low';h.signs={charge:save.charge,rec:save.rec,pulse:shownPulse,word:tr('ПУЛЬС'),shots:used(save.photos??[],save.shift.n),room:ROOM,frame:tr('КАДР'),next:nextNumber(save.photos??[]),focus:finder?.focus};const was=face.current?.parentElement;if(was)was.style.setProperty('--cam',mode==='play'?Math.max(h.k,w.hands?.near??0).toFixed(2):'0');}
      lens(dt,play);device(dt,play,free);
      const e=travel(pcK),fov=pcK>0?from.fov+((coarse?35.5:40)-from.fov)*e:undefined;
      const pose=(cam:T.PerspectiveCamera,t:number)=>{
        if(mode==='title'){titleOut=w.menu.update(dt,t,cam,settings.motion,true);return;}
        if(mode==='film'){morning?.pose(filmT,cam,settings.motion);return;}
        if(pcK>0){
          // two short steps, the body leans in, the eyes find the glass a little before the head arrives
          const d=Math.min(1,from.p.distanceTo(seat.p)/1.4),r=1-pcK;eyeP.copy(cam.position);eyeQ.copy(cam.quaternion);
          const a0=pcWant?from.p:eyeP,q0=pcWant?from.q:eyeQ;
          cam.position.lerpVectors(a0,seat.p,e);cam.position.y-=.035*Math.sin(Math.PI*e)+.014*d*Math.abs(Math.sin(pcK*Math.PI*2))*r;cam.position.x+=.010*d*Math.sin(pcK*Math.PI*2)*r;
          if(settings.motion){cam.position.y+=.0016*Math.sin(t*1.25)*e;cam.position.x+=.0012*Math.sin(t*.8)*e;}
          cam.quaternion.slerpQuaternions(q0,seat.q,travel(Math.min(1,pcK*1.18)));
        }
        if(mode==='play')run?.hold(cam);
      };
      const fade=mode==='title'?(1-titleOut*.9)*fadeIn:mode==='film'?morning?.fade??0:card?0:outK?1-outK:fadeIn;
      const v=desk.view;
      w.render(dt,{torch:mode==='play'?torch:0,pose,fov:mode==='title'?37:mode==='film'?morning?.fov??60:fov,fish:mode==='play'?FISH*(1-e):0,feed:v&&w.near&&(pcK>.4)?{id:v.id,man:!save.gate||v.id!=='gate'}:undefined,fade:Math.max(0,fade)*settings.bright*(mode==='play'&&run?1-.985*run.lid:1),vhs:mode==='play'?run?.chew??0:0,...(mode==='play'&&danger?{spoil:warning(danger.harm.film,FILM_SECONDS)*(settings.reducedFlicker?.6:1),air:warning(danger.harm.lungs,LUNG_SECONDS),echo}:{}),cut:mode==='film'&&!!morning?.cut});
      if(panel&&frames>=stillAt){
        // read in the same turn it was drawn, before the browser takes the picture away
        const k=Math.min(1,1920/Math.max(1,surface.width)),c=document.createElement('canvas');c.width=Math.round(surface.width*k);c.height=Math.round(surface.height*k);c.getContext('2d')!.drawImage(surface,0,0,c.width,c.height);
        still={image:c,bright:settings.bright};if(panel==='inventory')unpack();emit();
      }
      hear(dt,play);
      if(first){first=false;requestAnimationFrame(()=>{if(disposed)return;boot.done('frame');bootScreen?.finish(()=>{
        // the dark after the last lamp goes on under the warning
        if(disposed||greeted||resume||mode!=='title')return false;greeted=true;const plan=nextStart(!!kept);if(!plan.warn&&!plan.story)return false;greet(plan);return true;});});}
    };

    const loop=(now:number)=>{
      raf=requestAnimationFrame(loop);if(document.hidden)return;
      const fps=mode==='title'||coarse||settings.quality==='low'&&governor.perf>1?30:60,ms=now-prev;if(ms<1000/fps-2.5)return;
      const gl=world?.r.getContext() as WebGL2RenderingContext|undefined;if(gl&&queue.busy(gl))return;
      prev=now;if(world&&!first&&!panel&&(mode==='play'||mode==='title'))governor.frame(ms,fps);
      step(Math.min(.06,ms/1000));if(gl&&world&&!still)queue.drawn(gl);
    };

    // ---- the start
    const BOOT:TaskSpec[]=[{id:'engine',label:'Проверка света в коридоре',weight:1},{id:'models',label:'Вещи на своих местах',weight:5},{id:'build',label:'Двери закрыты. Все, кроме одной',weight:2},{id:'textures',label:'На стенах проступила сырость',weight:3},{id:'light',label:'Лампы гаснут по одной',weight:2},{id:'shaders',label:'Кто-то идёт с той стороны',weight:2.5},{id:'frame',label:'Не оборачивайтесь',weight:.3}];
    const bootScreen=LoadingScreen.attach();let boot=new LoadingController(),first=false;
    async function load(){
      const id=++attempt;mode='loading';const ctl=boot=new LoadingController();ctl.plan(BOOT);bootScreen?.bind(ctl);let next:ZoneWorld|undefined;
      await Promise.resolve();if(disposed)return;   // React's development double mount must not touch the canvas twice
      try{
        next=new ZoneWorld(surface);if(!picked)settings={...settings,quality:guessQuality(next.r.getContext(),coarse)};
        next.shadows=settings.shadows;await next.load(settings.quality,ctl);
        if(disposed||id!==attempt){next.dispose();return;}
        world=next;prepareMenu();void document.fonts.load('60px "Gate Stencil"','ВОРТАСЛЯМЕКЩИ').then(()=>next!.place.words()).catch(()=>{});
        run=new ShiftRun({w:next,clips:()=>clips,loud:()=>settings.volume*settings.effects*1.5,soft:()=>settings.soft,shift:()=>save.shift,put:s=>{save={...save,shift:s};},inform:s=>{inform(s);notice=notice.replace(/\bV\b/g,coarse?tr('Дышать'):keyLabel(settings.keys.breathe)).replace(/\bR\b/g,coarse?tr('Наряд'):keyLabel(settings.keys.order));emit();},caption:(s,time)=>{said=tr(s);saidTill=clock+time;emit();},
          doc:d=>{doc=d;keys.clear();unlock();ui.cue('paper',settings);emit();},persist:()=>persist(),number:n=>{big=n;bigTill=clock+2;emit();},stop:()=>{over=true;unlock();persist();emit();},dark:()=>{if(save.light)save={...save,light:false};},rewind:s=>{save={...save,rec:Math.max(0,save.rec-s)};}});
        void album.keep((kept?.photos??[]).map(p=>p.n));next.inn.onDoor=doorSound;options();ctl.start('frame');first=true;
        if(resume&&kept){enter(kept);panel='pause';fadeIn=1;stillAt=frames+20;}else toTitle();emit();
        void next.late.then(()=>{if(disposed||id!==attempt)return;run?.meet();
          const w=world!,h=w.hand;if(h){h.heard=what=>{const v=settings.volume*settings.effects*1.5;clips?.play(what,{v:what==='shot'?.9*v:.7*v});if(what==='shot')run?.loud();};finder=new Viewfinder(h,p=>w.clear(p));
            const u=unseen=new Unseen(h,w.beasts?.ghost),s=u.warm('man',1.80),q=u.warm('palm',.23),sh=w.place.marks.shapeAt,d=w.place.doors.gateB,[a,y,z]=MARK_AT.palm,o=d.o.position;s.position.copy(sh.p);s.rotation.y=sh.yaw;q.position.set(o.x+Math.cos(d.yaw)*a+Math.sin(d.yaw)*z,o.y+y,o.z-Math.sin(d.yaw)*a+Math.cos(d.yaw)*z);q.rotation.y=d.yaw;hidden.push({o:s,id:'shape'},{o:q,id:'palm'});glimpses=new Glimpses(w,finder,u,()=>clips?.play('focus',{v:.5*settings.volume*settings.effects*1.5}));}
        if(import.meta.env.DEV)Object.assign(window,{zone:{w:world,desk,bag:()=>bag,get save(){return save;},set save(s:ZoneSave){save=s;sync(true);},get state(){return{mode,panel,aimed,thing,pcK,pcOn,ended,notice,goal,locked,filmT,perf:governor.perf};},film:(t:number)=>{ui.stopIntro();filmT=t;},step,enter,desk2:onGlass,get run(){return run;},get danger(){return danger;},get charm(){return charm;},get harmed(){return harmed;},get lens(){return{finder,unseen,glimpses,album};},shoot}});});
      }catch(error){
        console.error('[100GATE] start failed',error);if(disposed||id!==attempt)return;next?.dispose();mode='error';emit();
        const offline=typeof navigator!=='undefined'&&navigator.onLine===false;
        // the lost context cannot be used again: the next try is a new page part
        bootScreen?.error(offline?'Нет соединения с интернетом. Проверьте сеть и попробуйте ещё раз.':'Игра не загрузилась до конца. Попробуйте ещё раз.',()=>rebuild(resume));
      }
    }
    // the page is a game, not a document: no selection, no pinch or double-tap zoom, no context menu
    const block=(e:Event)=>e.preventDefault(),multi=(e:TouchEvent)=>{if(e.touches.length>1)e.preventDefault();},BLOCK=['contextmenu','selectstart','gesturestart','gesturechange','gestureend','dblclick','dragstart'];
    for(const t of BLOCK)document.addEventListener(t,block,{passive:false});document.addEventListener('touchmove',multi,{passive:false});
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('mousedown',second);window.addEventListener('mouseup',second);window.addEventListener('wheel',wheel,{passive:true});window.addEventListener('blur',blur);window.addEventListener('pagehide',blur);window.addEventListener('pointerup',up);
    document.addEventListener('mousemove',mouse);document.addEventListener('pointerlockchange',lockChange);document.addEventListener('visibilitychange',visibility);
    surface.addEventListener('pointerdown',down);surface.addEventListener('pointermove',drag);
    // a phone may take the graphics memory away while the game is in the background: build the scene again and go on from the save
    const lost=(e:Event)=>{e.preventDefault();if(!disposed&&(mode==='title'||mode==='film'||mode==='play')){persist();rebuild(mode==='play');}};surface.addEventListener('webglcontextlost',lost);
    void load();raf=requestAnimationFrame(loop);
    return ()=>{
      persist();disposed=true;uncover?.();cancelAnimationFrame(raf);surface.removeEventListener('webglcontextlost',lost);film?.dispose();unseen?.dispose();bag?.dispose();bagRef.current=undefined;world?.dispose();ui.dispose();void snd?.a.close().catch(()=>{});unlock();offPause();tellPlatform(false);
      for(const t of BLOCK)document.removeEventListener(t,block);document.removeEventListener('touchmove',multi);
      window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('mousedown',second);window.removeEventListener('mouseup',second);window.removeEventListener('wheel',wheel);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',blur);window.removeEventListener('pointerup',up);
      document.removeEventListener('mousemove',mouse);document.removeEventListener('pointerlockchange',lockChange);document.removeEventListener('visibilitychange',visibility);
      surface.removeEventListener('pointerdown',down);surface.removeEventListener('pointermove',drag);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  const act=(a:UIAction)=>dispatch.current(a),{mode,panel,settings,save}=view,touch=isTouch(),hud=mode==='play'&&!panel&&!view.doc&&!view.end&&!view.over,K=settings.keys;
  const spare=save.items.filter(i=>i==='battery').length;
  const aimedMark=view.marks.find(m=>m.aimed);
  return <main className="zone-app" data-frame={YANDEX&&!touch?'2:1':undefined}>
    <canvas ref={canvas} className="zone-canvas" aria-label={tr('Площадь и институт у Ворот 100')}/>
    <div className="ui" lang={getLang()} style={{['--ui-text' as string]:settings.textScale}} data-motion={settings.motion?'on':'off'} data-flicker={settings.reducedFlicker?'reduced':'normal'}>
      <div className="ui-rotate" role="alert"><p>{tr('Поверните телефон горизонтально')}</p></div>
      {view.oldSave&&!panel&&<p className="ui-old" role="status">{tr('Игра переделана: теперь это смены и ворота. Прежнее прохождение не подходит, начните заново. Настройки и концовки остались.')}</p>}
      {mode==='play'&&<div ref={face} className="ui-face" aria-hidden="true"><b/><i/><i/></div>}
      {mode==='play'&&!view.end&&<Sheet up={view.sheet&&!panel} shift={save.shift}/>}
      {mode==='title'&&<Title saved={view.saved} act={act} covered={!!panel} motion={settings.motion}/>}
      {mode==='film'&&<>
        <div className="ui-film" data-wide={!view.filmRec} aria-hidden="true"><i/><i/></div>
        {!!view.caption&&<p className="ui-caption" key={view.caption}>{view.caption}</p>}
        {view.filmRec&&<CamOverlay charge={save.charge} rec={0}/>}
        {!!view.prompt&&<p className="ui-film-prompt" role="status">{view.prompt}</p>}
        <button type="button" className="ui-skip" onClick={()=>act({type:'skip-intro'})}>{!touch&&<Key>{tr('Пробел')}</Key>}{tr('Пропустить')}</button></>}
      {mode==='play'&&!!view.card&&<p className="ui-card" role="status">{view.card}</p>}
      {mode==='play'&&!view.end&&!panel&&!view.card&&<div data-testid="iso-hud">
        {!view.pc&&<CamOverlay charge={save.charge} rec={save.rec} pulse={view.pulse} fear={view.fear}/>}
        {hud&&!view.pc&&<>
          <div className="ui-cross" data-active={!!(view.hint||view.verb)} aria-hidden="true"/>
          {settings.hints&&!touch&&<Markers list={view.marks}/>}
          {!touch&&(view.carrying?<Hints className="ui-prompt ui-held" list={[[keyLabel(K.interact),tr('положить')],[tr('ЛКМ'),tr('бросить')]]}/>
            :view.loaded&&!view.verb?<Hints className="ui-prompt ui-held" list={[[keyLabel(K.interact),tr('поставить')]]}/>:(view.hint||view.verb)&&<Prompt k={keyLabel(K.interact)} label={view.hint} verb={view.verb} hold={view.hold} holds={aimedMark?.hold}/>)}
          {touch&&<TouchControls act={act} light={save.light} paper={view.pulse>0} sheet={view.sheet} lungs={view.fear>=50} breathing={view.breathing} cross={save.items.includes('cross')} raised={view.up} out={save.hands} hint={view.verb||view.hint||(view.loaded?tr('поставить'):'')} spare={save.charge<60&&spare>0}/>}
          {touch&&<Corner act={act}/>}
          {!view.locked&&<Hints className="ui-lock" list={[[tr('ЛКМ'),tr('управлять взглядом')]]}/>}</>}
        {hud&&view.pc&&(touch?<button type="button" className="ui-pc-leave" onClick={()=>leavePc.current()}>{tr('Отойти')}</button>:!view.notice&&<Hints className="ui-pc" list={[[tr('ЛКМ'),tr('нажать')],[keyLabel(K.interact),tr('отойти')]]}/>)}
        {hud&&!!view.number&&<p className="ui-number" aria-live="polite"><small>{tr('Ворота')}</small>{String(view.number).padStart(3,'0')}</p>}
        {hud&&!view.sheet&&<div className="ui-low">{!!view.caption&&<p className="ui-said" key={view.caption}>{view.caption}</p>}{!!view.notice&&<p className="ui-notice" role="status" key={view.notice}>{view.notice}</p>}{!view.pc&&!!view.goal&&!view.notice&&!view.caption&&<p className="ui-goal" key={view.goal} data-testid="zone-goal">{view.goal}</p>}</div>}
      </div>}
      {view.doc&&<Note doc={view.doc} k={keyLabel(K.interact)} close={()=>closeDoc.current()} scale={settings.textScale}/>}
      {panel==='inventory'&&view.bag&&bagRef.current&&<BagView bag={bagRef.current} shown={view.bag} open={view.reading} save={save} seen={view.seen} tea={view.tea} scale={settings.textScale} act={act}/>}
      {panel&&panel!=='inventory'&&view.still&&<Menu frame={view.still} panel={panel} playing={mode==='play'} settings={settings} save={save} seen={view.seen} act={act}/>}
      {view.over&&<Later shift={save.shift} again={()=>act({type:'start'})} title={()=>act({type:'title'})} step={()=>act({type:'step'})} scale={settings.textScale}/>}
      {view.end&&<Ending id={view.end} save={save} seen={view.seen} again={()=>stay.current()} title={()=>act({type:'title'})} step={()=>act({type:'step'})} scale={settings.textScale}/>}
    </div>
  </main>;
}
/** the switchroom's knife switch: down and up */
const LEVER_OFF=2.4,LEVER_ON=.55;
const tilt=(p:number)=>Math.min(1.45,Math.max(-1.45,p));
