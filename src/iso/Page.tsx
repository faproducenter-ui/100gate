import {INTRO_DURATION,INTRO_ENABLED} from './intro';
import {useEffect,useRef,useState} from 'react';
import {IsoInterface} from './Interface';
import {IsoWorld} from './world';
import {LoadingController,type TaskSpec} from '../boot/loading';
import {LoadingScreen} from '../boot/screen';
import {IsoSound} from './sound';
import {Governor} from './quality';
import {useNavigate} from 'react-router';
import {enterFullscreen,gameplay as tellPlatform,onPlatformPause,platformPaused,toggleFullscreen,YANDEX} from '../platform';
import {OBJECTS,doorFor,movePlayer,roomAt,withinReach,type ObjectId,type Point} from './map';
import {act,activeQuest,tryKeyBox,canIgnite,dropTorch,repairFeed,cctvDuration,feedPower,getSave,lightTorch,isEvidence,newSave,pressLine,readSettings,recordEvidence,sanitizeSettings,SAVE_KEY,SETTINGS_KEY,write} from './state';
import type {CCTVView,DocumentView,Mode,Panel,Save,UIAction} from './contracts';

const startCCTV=():CCTVView=>({camera:'reception',tape:'shift',time:0,duration:24,playing:false,availableFuture:false,evidence:false,zoom:false});
const YAW=.69;
const ids=Object.keys(OBJECTS) as ObjectId[];
const START_YAW=-2.52; // facing the reception desk from the start position
const LOOK_RAD=.0021;

export default function IsoPage(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const navigate=useNavigate(),go=useRef(navigate);go.current=navigate;
  const dispatch=useRef<(action:UIAction)=>void>(()=>{});
  const click=useRef<(event:{clientX:number;clientY:number})=>void>(()=>{});
  const activateAudio=useRef<()=>void>(()=>{});
  const [view,setView]=useState(()=>({mode:'loading' as Mode,panel:null as Panel|null,state:newSave(),settings:readSettings(),
    saved:!!getSave(),hint:'',notice:'',loading:'Администрация',cctv:startCCTV(),document:undefined as DocumentView|undefined,dead:false,intro:false,introPrompt:'',introCaption:'',introTitle:false,fp:{locked:false,stamina:1},carrying:false,crank:undefined as number|undefined,markers:[] as {id:string;label:string;x:number;y:number;aimed:boolean}[]}));

  useEffect(()=>{
    const surface=canvas.current!;
    let world:IsoWorld|undefined,disposed=false,attempt=0,raf=0,previous=performance.now(),manual=false;
    const lifetime=new AbortController();
    let settings=readSettings(),mode:Mode='loading',panel:Panel|null=null,back:Panel|null=null,active=getSave(),state=active??newSave();
    let clock=0,noticeUntil=0,notice='',loading='Администрация',target:ObjectId|null=null,documentView:DocumentView|undefined;
    const coarse=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
    let dead=false;
    let introT=-1,introGo=false,phoneNoteAt=0,zoomWant=false,zoomK=0,zoomMoving=false;
    // Close looks at the wall: the camera moves up to the breaker, the fuse box or the diagram; the fuse box's knife switch is turned by holding J.
    let shown='';
    let focusK=0,focusId:'breaker'|'fuse'|'diagram'|'inventory'|'terminal'|null=null,crank=0,crankHeld=false,crankSounding=false;
    const lines=['lights','locks','cctv'] as const;
    const crankReady=()=>withinReach('fuseBox',state,.85)&&state.wired&&state.breaker.length===3&&!state.fed&&mode==='play'&&!panel;
    const swapBattery=()=>{
      if(mode!=='play'||panel)return;
      if(!state.items.includes('battery')){inform('Запасной батареи нет.');emit();return;}
      if(state.charge>85){inform('Батарея в камере ещё хорошая.');emit();return;}
      state={...state,items:state.items.filter(i=>i!=='battery'),charge:100};sound.batterySwap(settings);inform('Батарея заменена. Заряд 100%.');persist();emit();
    };
    const throwLever=(i:number)=>{
      if(state.power||!state.doors.technical)return;
      const line=lines[i]!,before=state.breaker.length,out=pressLine(state,line);
      const ok=out.state.breaker.length>before;
      const go=()=>{sound.lever(settings,ok);apply(out);emit();};
      if(!world?.pressLever(i,go)&&!world?.gesturing)go();
    };
    const endIntro=()=>{if(introT<0)return;introT=-1;sound.stopIntro();world?.endIntro();sound.camOn(settings);yaw=START_YAW;pitch=-.06;emit();};
    let loose:ReturnType<IsoWorld['aimLoose']>;
    let markers:{id:ObjectId;x:number;y:number}[]=[],markClock=0;const governor=new Governor(coarse?1:0);
    let cctv=startCCTV(),saveClock=0,uiClock=0,walked=0,drawer=false;
    let direction:Point={x:0,z:1},speed=0;
    // First person: look angles, smoothed velocity, stance and stamina.
    let yaw=START_YAW,pitch=-.06,crouch=0,stamina=1,tired=false,vx=0,vz=0,locked=false,kick=1,press=1,sprinting=false,ignoreUnlock=false;
    const fpOn=()=>settings.view==='fps';
    // Touch controls: joystick vector, look drag accumulated between frames, run/crouch toggles.
    let tmx=0,tmz=0,tlx=0,tly=0,tsprint=false,tcrouch=false;
    const portraitBlocked=()=>coarse&&innerHeight>innerWidth;
    const unlockPointer=()=>{try{if(document.pointerLockElement===surface){ignoreUnlock=true;document.exitPointerLock();}}catch{/* not locked */}};
    const keys=new Set<string>(),sound=new IsoSound();
    const emit=()=>setView({mode,panel,state,settings,saved:!!active,hint:target?OBJECTS[target].label:world?.loose?.held?'Положить':loose?.thing.spec.label??'',carrying:!!world?.loose?.held,notice,loading,crank:mode==='play'&&!panel&&crankReady()?crank:undefined,
      cctv:{...cctv,availableFuture:state.items.includes('file'),evidence:isEvidence(cctv.camera,cctv.tape,cctv.time)},document:documentView,dead,intro:introT>=0,introPrompt:introT>=0?(world?.introPrompt(introT)??''):'',introCaption:introT>=0?(world?.introCaption(introT)??''):'',introTitle:introT>=26.9,fp:{locked:locked||coarse,stamina},
      markers:[...markers.map(m=>({id:m.id as string,label:OBJECTS[m.id].label,x:m.x,y:m.y,aimed:m.id===target})),...(loose?[{id:'loose',label:loose.thing.spec.label,x:loose.x,y:loose.y,aimed:true}]:[])]});
    const inform=(s:string)=>{notice=s;noticeUntil=clock+5.6;};
    const persist=()=>{
      if(mode!=='play'&&mode!=='complete')return;
      if(write(SAVE_KEY,state))active=state;
      else if(notice!=='Сохранение на устройстве недоступно.')inform('Сохранение на устройстве недоступно.');
    };
    const setPanel=(p:Panel|null)=>{
      panel=p;keys.clear();speed=0;vx=vz=0;
      if(p!==null)unlockPointer();
      if(p!=='document')drawer=false;
      if(p!=='cctv')cctv={...cctv,playing:false};
    };
    const apply=(result:ReturnType<typeof act>)=>{
      const changed=result.state!==state;
      state=result.state;
      if(result.message)inform(result.message);
      if(result.document)documentView=result.document;
      if(result.panel){
        if(result.panel==='cctv')cctv=startCCTV();
        setPanel(result.panel);
      }
      if(result.leave)leave();
      if(changed)persist();
    };
    const use=(id:ObjectId|null)=>{
      if(!id||mode!=='play'||panel||!withinReach(id,state,fpOn()?.7:0))return;
      // Hand-held props are taken by the hand: reach, close the fingers, and only then does it count as picked up.
      if(id==='torch'&&world&&!state.items.includes('torch')){
        if(world.handPhase==='idle'&&!world.busy)world.beginPickup(()=>{commit('torch');sound.cue('ui',settings);});
        return;
      }
      // The lighter is taken out of the desk drawer by hand: the drawer slides open and the fingers close on it before it counts as found.
      if(id==='drawer'&&world&&!state.items.includes('lighter')){
        // The torch may already be in the right hand: the drawer is opened and the lighter taken with the other one.
        if((world.handPhase==='idle'||world.handPhase==='holding')&&!world.busy&&!world.beginLighter(()=>{commit('drawer');sound.cue('ui',settings);}))commit('drawer');
        return;
      }
      // The telephone: the dial is pulled round and runs back with its rattle, then the exchange answers with the error tones; only then the message.
      if(id==='phone'&&world){
        if(world.phoneBusy||phoneNoteAt>0)return;
        if(world.beginPhone()){sound.phoneCall(settings);phoneNoteAt=clock+5.3;return;}
      }
      // everything else is done by hand too: the result comes when the fingers touch the thing
      if(world?.gesturing)return;
      const door=doorFor[id],after=act(state,id),gained=after.state.items.length>state.items.length;
      const reads=!!after.document&&!gained||after.panel==='breaker'||after.panel==='repair';
      if(!reads&&world?.gesture(id,gained&&!after.document?'take':door||id==='exitDoor'?'push':'press',()=>{if(mode==='play'&&!panel){commit(id);if(door&&act(state,id).state===state&&!state.doors[door])sound.lever(settings,false);}}))return;
      commit(id);
    };
    const useLoose=()=>{
      if(!world||mode!=='play'||panel)return false;
      if(world.loose?.held){world.dropLoose();return true;}
      if(target||world.gesturing||world.busy)return false;
      const l=world.aimLoose();return !!l&&world.takeLoose(l.thing);
    };
    /** Out through the exit door: the door sound, the picture fades, and the street outside (the gas station) opens in its place. */
    let leaving=false;
    const leave=()=>{
      if(leaving)return;leaving=true;
      sound.cue('door',settings);setPanel(null);mode='complete';persist();
      window.setTimeout(()=>{if(disposed)return;LoadingScreen.again();void go.current('?loc=station&from=admin');},1600);   // the same page: full screen and sound permission stay
    };
    const drop=()=>{
      if(mode!=='play'||panel||!world||!state.items.includes('torch')||world.busy)return;
      world.beginDrop(pose=>{apply(dropTorch(state,pose));persist();emit();});
    };
    const commit=(id:ObjectId)=>{
      const before=state,after=act(state,id);
      kick=0;
      const door=doorFor[id];
      const kind=door&&after.state.doors[door]&&!before.doors[door]?'door':
        after.state.items.length>before.items.length?'pick-up':after.document?'examine':'interact';
      world?.actorAction(kind,OBJECTS[id]);
      sound.cue(kind==='door'?'door':id==='phone'?'ui':'ui',settings);
      const gotKey=(['technicalKey','archiveKey','exitKey'] as const).some(k=>after.state.items.includes(k)&&!before.items.includes(k));
      if(gotKey)sound.jingle(1,settings);
      apply(after);drawer=id==='drawer'&&after.panel==='document';emit();
    };
    const flash=()=>{
      if(mode!=='play'||panel)return;
      if(!world)return;
      // F lights the torch with the lighter: the hands do it, and the torch counts as burning from the moment the flame catches.
      if(canIgnite(state)){
        if(!world.busy&&world.handPhase==='holding')world.beginIgnite(()=>{sound.cue('switch',settings);apply(lightTorch(state));persist();emit();});
        return;
      }
      apply(lightTorch(state));emit();
    };
    const start=(restore:boolean)=>{
      if(!world)return;
      dead=false;
      state=restore&&active?active:newSave();
      if(coarse)void enterFullscreen();
      yaw=START_YAW;pitch=-.06;vx=vz=0;stamina=1;tired=false;
      world.syncPickups(state);if(!restore)world.loose?.reset();
      world.onPropSettled=(id,pose)=>{if(!state.items.includes(id)){state={...state,props:{...state.props,[id]:pose}};persist();}};
      mode='play';target=null;notice='';setPanel(null);persist();
      // A new game opens with the drive and the crash (30 s); a loaded one goes straight in.
      introT=INTRO_ENABLED&&!restore&&fpOn()&&mode==='play'&&!state.lit&&state.items.length===0?0:-1;
      if(introT===0){
        // pictures and sound are both loaded first; the clock of the opening starts only when the sound is scheduled, so they stay together
        introGo=false;
        void Promise.all([world.prepareIntro(YANDEX||settings.quality==='low'),sound.unlock().then(()=>sound.prepareIntroAudio())]).then(()=>{if(introT>=0){sound.intro(settings,0,world?.introCrashTime??12.1);introGo=true;}}).catch(()=>endIntro());
      }
      emit();
    };
    // The start of the game, step by step. Weights are the rough share of the wait each step takes on a first visit.
    const BOOT:TaskSpec[]=[
      {id:'actor',label:'Загрузка персонажа',weight:3},
      {id:'models',label:'Загрузка моделей',weight:4},
      {id:'physics',label:'Подготовка физики',weight:1,optional:true},
      {id:'world',label:'Сборка уровня',weight:1.5},
      {id:'textures',label:'Загрузка текстур',weight:2},
      {id:'shaders',label:'Компиляция шейдеров',weight:1},
      {id:'frame',label:'Первый кадр',weight:.3},
    ];
    const bootScreen=LoadingScreen.attach();
    let firstFrame=false,boot=new LoadingController();
    async function load(){
      const id=++attempt;
      mode='loading';loading='Подготовка локации';emit();
      boot=new LoadingController();boot.plan(BOOT);bootScreen?.bind(boot);const ctl=boot;
      let next:IsoWorld|undefined;
      try{
        next=await IsoWorld.create(surface,ctl,lifetime.signal);
        if(disposed||id!==attempt){next.dispose();return;}
        await next.warmup(ctl);
        if(disposed||id!==attempt){next.dispose();return;}
        world?.dispose();world=next;world.onKeyClink=l=>sound.jingle(l,settings);if(world.loose)world.loose.onKnock=l=>sound.cue('step',settings,.4+l);
        // the menu becomes the mode now, but the loading screen stays over it until its first frame is on the canvas
        ctl.start('frame');firstFrame=true;mode='title';loading='';emit();
      }catch(error){
        if(disposed||id!==attempt)return;
        if(next&&next!==world)next.dispose();
        mode='error';loading=error instanceof Error?error.message:'Не удалось загрузить локацию';emit();
        const offline=typeof navigator!=='undefined'&&navigator.onLine===false;
        bootScreen?.error(offline?'Нет соединения с интернетом. Проверьте сеть и попробуйте ещё раз.':'Не удалось загрузить игру. Попробуйте ещё раз.',()=>{void load();});
      }
    }
    const canMenu=()=>mode==='title'||mode==='play'||mode==='complete';
    dispatch.current=a=>{
      if(canMenu())void sound.unlock().catch(()=>{});
      if(!['interact','breaker','touch','tick','crank'].includes(a.type))sound.cue('ui',settings);
      switch(a.type){
        case 'retry':if(mode==='error')void load();break;
        case 'start':
          if(mode==='title'){
            if(active&&panel!=='new-confirm')setPanel('new-confirm');else start(false);
          }
          break;
        case 'continue':if(mode==='title'&&active)start(true);break;
        case 'title':
          persist();mode='title';setPanel(null);notice='';target=null;break;
        case 'panel':
          if(a.panel==='cctv'){if(panel==='desk'){cctv=startCCTV();setPanel('cctv');}}
          else if(a.panel==='pause'||a.panel==='inventory'||a.panel==='journal'){
            if(mode==='play'&&(panel===null||panel===a.panel))setPanel(panel===a.panel?null:a.panel);
          }else if(a.panel==='settings'||a.panel==='credits'){
            if(mode==='title'||panel==='pause'){back=panel;setPanel(a.panel);}
          }
          break;
        case 'resume':if(mode==='play')setPanel(null);break;
        case 'close':{const p=panel==='settings'||panel==='credits'?back:panel==='cctv'?'desk':null;back=null;setPanel(p);break;}
        case 'settings':
          settings=sanitizeSettings({...settings,...a.patch});
          write(SETTINGS_KEY,settings);keys.clear();
          if(settings.view!=='fps')unlockPointer();
          break;
        case 'interact':if(!useLoose())use(target);return;
        case 'torch':flash();return;
        case 'drop':if(!world?.dropLoose())drop();return;
        case 'throw':world?.dropLoose(6);return;
        case 'repair-done':if(panel==='repair'){sound.lever(settings,true);apply(repairFeed(state));}break;
        case 'tick':sound.deckKey(settings);return;
        case 'crank':if(a.on&&crankReady())keys.add('KeyJ');else keys.delete('KeyJ');return;
        case 'skip-intro':endIntro();return;
        case 'touch':
          if(a.move){tmx=a.move.x;tmz=a.move.z;}
          if(a.look){tlx+=a.look.dx;tly+=a.look.dy;}
          if(a.sprint!==undefined)tsprint=a.sprint;
          if(a.crouch!==undefined)tcrouch=a.crouch;
          return;
        case 'keypad':if(panel==='keypad'){const r=tryKeyBox(state,a.code);sound.cue(r.state.items.includes('exitKey')?'switch':'ui',settings);if(r.state.items.includes('exitKey')){sound.jingle(1,settings);setPanel(null);}apply(r);}break;
        case 'breaker':if(panel==='breaker'){sound.cue('switch',settings);apply(pressLine(state,a.line));}break;
        case 'reset-breaker':if(panel==='breaker'&&!state.power){state={...state,breaker:[]};persist();}break;
        case 'cctv-camera':if(panel==='cctv'){if(a.camera!==cctv.camera)sound.cctvSwitch(settings);else sound.deckKey(settings);cctv={...cctv,camera:a.camera};}break;
        case 'cctv-tape':
          if(panel==='cctv'&&(a.tape==='shift'||state.items.includes('file'))){
            sound.cue('tape',settings);
            cctv={...cctv,tape:a.tape,time:0,duration:cctvDuration(a.tape),playing:false,
              camera:a.tape==='future'?'archive':'reception'};
          }
          break;
        case 'cctv-seek':if(panel==='cctv'&&Number.isFinite(a.time))cctv={...cctv,time:Math.min(cctv.duration,Math.max(0,a.time)),playing:false};break;
        case 'cctv-step':if(panel==='cctv'){sound.deckKey(settings);}if(panel==='cctv')cctv={...cctv,time:Math.min(cctv.duration,Math.max(0,cctv.time+a.delta)),playing:false};break;
        case 'cctv-play':if(panel==='cctv'){sound.deckKey(settings);}if(panel==='cctv')cctv={...cctv,time:cctv.time===cctv.duration?0:cctv.time,playing:!cctv.playing};break;
        case 'cctv-zoom':if(panel==='cctv'){sound.deckKey(settings);}if(panel==='cctv')cctv={...cctv,zoom:!cctv.zoom};break;
        case 'archive-evidence':
          if(panel==='cctv'){
            sound.cue('tape',settings);cctv={...cctv,playing:false};
            apply(recordEvidence(state,cctv.camera,cctv.tape,cctv.time));
          }
          break;
        case 'fullscreen':toggleFullscreen();break;
      }
      emit();
    };
    const unlock=()=>void sound.unlock().catch(()=>{});
    activateAudio.current=unlock;
    click.current=event=>{
      if(panel==='breaker'&&fpOn()){const i=world?.pickLever(event)??-1;if(i>=0)throwLever(i);return;}
      if(!canMenu())return;
      unlock();
      if(mode!=='play'||panel)return;
      if(fpOn()){
        if(coarse)return;
        if(document.pointerLockElement!==surface){try{void Promise.resolve(surface.requestPointerLock?.()).catch(()=>{});}catch{/* unsupported */}}
        else if(!world?.dropLoose(6))use(target);   // a click throws what is carried
        return;
      }
      use(world?.select(event,state)??null);
    };
    const keydown=(e:KeyboardEvent)=>{
      if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
      if(introT>=0&&mode==='play'&&(e.code==='Space'||e.code==='Enter'||e.code==='Escape')){e.preventDefault();if(!e.repeat)endIntro();return;}
      if(e.code==='Escape'){
        if(e.repeat)return;
        if(panel){e.preventDefault();dispatch.current({type:'close'});}
        else if(mode==='play'){e.preventDefault();dispatch.current({type:'panel',panel:'pause'});}
        return;
      }
      if(e.code==='Tab'&&panel==='inventory'){e.preventDefault();if(!e.repeat)dispatch.current({type:'close'});return;}
      if((panel==='breaker'||panel==='document'&&documentView?.wall)&&fpOn()&&e.code===settings.keys.interact){e.preventDefault();if(!e.repeat)dispatch.current({type:'close'});return;}
      if(panel==='document'&&fpOn()&&e.code===settings.keys.interact){e.preventDefault();if(!e.repeat)dispatch.current({type:'close'});return;}
      if(e.code==='KeyR'&&mode==='play'&&!panel&&!(e.target instanceof HTMLInputElement)){e.preventDefault();zoomWant=true;return;}
      if(panel||mode!=='play'||(e.target instanceof HTMLInputElement))return;
      if(e.code===settings.keys.light){e.preventDefault();if(!e.repeat)flash();return;}
      if(e.code==='KeyG'){e.preventDefault();if(!e.repeat&&!world?.dropLoose())drop();return;}
      if(e.code==='KeyB'&&!dead){e.preventDefault();if(!e.repeat)swapBattery();return;}
      if(fpOn()&&e.code.startsWith('Arrow')){e.preventDefault();keys.add(e.code);return;}
      if(e.code==='KeyJ'&&crankReady()){e.preventDefault();keys.add('KeyJ');return;}
      if(e.code==='Tab'||e.code==='KeyJ'||e.code===settings.keys.interact){
        e.preventDefault();if(e.repeat)return;
        if(e.code===settings.keys.interact){if(!useLoose())use(target);}
        else dispatch.current({type:'panel',panel:e.code==='Tab'?'inventory':'journal'});
        return;
      }
      if(Object.values(settings.keys).includes(e.code)){e.preventDefault();keys.add(e.code);}
    };
    const keyup=(e:KeyboardEvent)=>{keys.delete(e.code);if(e.code==='KeyR')zoomWant=false;};
    const blur=()=>{keys.clear();zoomWant=false;speed=0;vx=vz=0;persist();};
    const mouse=(e:MouseEvent)=>{
      if(document.pointerLockElement!==surface||mode!=='play'||panel||!fpOn())return;
      const k=LOOK_RAD*settings.sensitivity;
      yaw-=e.movementX*k;
      pitch=Math.min(1.45,Math.max(-1.45,pitch-e.movementY*k));
    };
    const lockChange=()=>{
      locked=document.pointerLockElement===surface;
      if(!locked&&!ignoreUnlock&&mode==='play'&&!panel&&fpOn())dispatch.current({type:'panel',panel:'pause'});
      if(!locked)ignoreUnlock=false;
      emit();
    };
    const visibility=()=>{sound.hush(document.hidden||platformPaused());if(document.hidden)blur();};
    const available=(id:ObjectId)=>{
      if(id==='underDesk'&&state.items.includes('technicalKey'))return false;
      if(id==='vhs'&&state.items.includes('vhs'))return false;
      return !(id==='torch'&&state.items.includes('torch'));
    };
    const pick=()=>{
      let best=Infinity;let next:ObjectId|null=null;
      for(const id of ids){
        if(!withinReach(id,state)||!available(id))continue;
        const o=OBJECTS[id],dx=o.x-state.x,dz=o.z-state.z,len=Math.hypot(dx,dz);
        const facing=len<.025?1:(dx*direction.x+dz*direction.z)/len;
        const score=len-.31*facing-(id==='underDesk'?.23:0);
        if(score<best){best=score;next=id;}
      }
      return next;
    };
    const step=(dt:number,draw=true)=>{
      const gameplay=mode==='play'&&!panel&&!portraitBlocked()&&introT<0&&!dead&&!platformPaused();
      tellPlatform(gameplay);
      clock+=dt;
      // The camera's battery: a bit under 17 minutes for a full one; B swaps in a fresh battery. At zero the picture dies and the game is lost.
      if(gameplay&&introT<0&&!dead&&state.charge>0){
        state={...state,charge:Math.max(0,state.charge-dt*(100/1000))};
        if(Math.floor(state.charge/10)!==Math.floor((state.charge+dt*.1)/10)||state.charge===0){emit();}
        if(state.charge<=0){dead=true;sound.batteryDead(settings);emit();}
      }
      {
        crankHeld=gameplay&&fpOn()&&keys.has('KeyJ')&&crankReady();
        if(crankHeld)crank=Math.min(1,crank+dt/4.4);else if(!state.fed)crank=Math.max(0,crank-dt*.4);
        if(crankHeld!==crankSounding){crankSounding=crankHeld;if(crankHeld)sound.crankStart(settings);else sound.crankStop(crank);}
        // the handle itself (not the key) drives the sound: the scrape follows its real speed, the stops knock when it reaches them
        const knife=world?.fuseKnife;
        if(knife&&!knife.onStop)knife.onStop=(at,hit)=>sound.leverStop(settings,at,hit);
        if(crankHeld)sound.crankProgress(crank,knife?Math.abs(knife.speed)/.48:1);
        if(crank>=1&&!state.fed&&crankReady()){crankHeld=false;crankSounding=false;sound.crankStop(0);sound.powerOn(settings);apply(feedPower(state));}
        const fid:typeof focusId=panel==='breaker'?'breaker':panel==='repair'?'fuse':panel==='desk'?'terminal':panel==='inventory'&&fpOn()?'inventory':panel==='document'&&documentView?.wall?'diagram':crankHeld?'fuse':null;
        if(fid)focusId=fid;
        focusK+=((fid?1:0)-focusK)*Math.min(1,dt*(fid?4.5:5.5));if(Math.abs((fid?1:0)-focusK)<.004)focusK=fid?1:0;
        if(focusK===0)focusId=null;
      }
      {const want=zoomWant&&gameplay&&fpOn()?1:0,prev=zoomK;zoomK+=(want-zoomK)*Math.min(1,dt*(want?5.5:7));if(Math.abs(want-zoomK)<.004)zoomK=want;
        const moving=Math.abs(zoomK-prev)>.0004;if(moving&&!zoomMoving)sound.zoom(settings,want>zoomK?1:-1);zoomMoving=moving;}
      if(phoneNoteAt>0&&clock>=phoneNoteAt){phoneNoteAt=0;if(mode==='play'&&!panel)commit('phone');}
      if(introT>=0&&world?.introReady&&introGo){const ac=manual?-1:sound.introClock();if(ac>=0)introT=Math.max(introT,ac);else if(!document.hidden)introT+=dt;if(introT>=INTRO_DURATION)endIntro();}
      // the page is drawn again only when something on it changes: here the words over the film and the knife switch's progress
      {const now=introT>=0?`${world?.introCaption(introT)}|${world?.introPrompt(introT)}|${introT>=26.9}`:crank>0?String(Math.round(crank*40)):'';if(now!==shown){shown=now;emit();}}
      if(gameplay&&world){
        const k=settings.keys,ax=Number(keys.has(k.right))-Number(keys.has(k.left)),az=Number(keys.has(k.down))-Number(keys.has(k.up));
        const mx=Math.max(-1,Math.min(1,ax+tmx)),mz=Math.max(-1,Math.min(1,az+tmz));
        press=Math.min(1,press+dt/.34);kick=Math.min(1,kick+dt/.6);
        if(fpOn()){
          // --- first person: look, stance, stamina, smoothed velocity and sliding collision ---
          yaw-=tlx*.0042*settings.sensitivity;pitch=Math.min(1.45,Math.max(-1.45,pitch-tly*.0042*settings.sensitivity));tlx=tly=0;
          yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*1.9*dt*settings.sensitivity;
          pitch=Math.min(1.45,Math.max(-1.45,pitch+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*1.4*dt*settings.sensitivity));
          crouch+=((keys.has(k.crouch)||tcrouch?1:0)-crouch)*(1-Math.exp(-dt*9));
          const sin=Math.sin(yaw),cos=Math.cos(yaw);
          let wx=-mz*sin-mx*cos,wz=-mz*cos+mx*sin;
          const m=Math.hypot(wx,wz),moving=m>.08;
          if(moving){const mag=Math.min(1,m);wx=wx/m*mag;wz=wz/m*mag;}else{wx=wz=0;}
          const wantsRun=(keys.has(k.sprint)||tsprint)&&moving&&mz<0&&crouch<.3&&!tired&&stamina>0;
          if(wantsRun){stamina=Math.max(0,stamina-dt*.2);if(stamina<=0)tired=true;}
          else{stamina=Math.min(1,stamina+dt*(moving?.1:.18));if(tired&&stamina>.3)tired=false;}
          const top=(wantsRun?2.7:crouch>.5?.85:1.4)*(mz>0?.7:1)*(mx&&!mz?.88:1);
          // A body has mass: a walk builds up over ~.4 s, a run over ~.6 s, and a stop takes a step or so.
          const speeding=Math.hypot(wx*top,wz*top)>Math.hypot(vx,vz);
          const rate=!moving?6.5:speeding?(wantsRun?3.2:5):7;
          const blend=1-Math.exp(-dt*rate);
          vx+=(wx*top-vx)*blend;vz+=(wz*top-vz)*blend;
          const p=movePlayer(state,vx*dt,vz*dt,world.walkableDoors);
          const moved=Math.hypot(p.x-state.x,p.z-state.z);
          speed=moved/Math.max(dt,1e-6);
          // A wall stops the matching velocity component so you do not keep "pushing" into it.
          if(dt>0&&moved<Math.hypot(vx,vz)*dt*.98){vx=(p.x-state.x)/dt;vz=(p.z-state.z)/dt;}
          if(moved>1e-8){state={...state,...p};walked+=moved;}
          direction={x:sin,z:cos};
          sprinting=wantsRun&&speed>1.8;
          const half=sprinting?1.05:crouch>.5?.6:.74;
          if(walked>half){
            walked-=half;
            sound.cue('step',settings,sprinting?1.45:crouch>.5?.45:1);
          }
        }else if(ax||az){
          const m=Math.hypot(ax,az);
          direction={x:(ax*Math.cos(YAW)+az*Math.sin(YAW))/m,z:(-ax*Math.sin(YAW)+az*Math.cos(YAW))/m};
          const max=keys.has(k.sprint)?2.9:1.3;
          const p=movePlayer(state,direction.x*max*dt,direction.z*max*dt,world.walkableDoors);
          const distance=Math.hypot(p.x-state.x,p.z-state.z);
          speed=distance/Math.max(dt,1e-6);
          if(distance>1e-8){state={...state,...p};walked+=distance;}
          const half=speed>2.15?1.1:.625;
          if(walked>half){walked-=half;sound.cue('step',settings);}
        }else speed=0;
        const near=fpOn()?(world.aimTarget(state,available)??null):pick();if(near!==target){target=near;emit();}
        if(fpOn()){
          markClock+=dt;
          if(markClock>.07){markClock=0;markers=world.markers(state,available).map(({id,x,y})=>({id,x,y}));loose=target?undefined:world.aimLoose();emit();}
        }else if(markers.length){markers=[];emit();}
        saveClock+=dt;
        if(saveClock>1.25&&active!==state){saveClock=0;persist();}
      }else speed=0;
      if(panel==='cctv'&&cctv.playing){
        const t=Math.min(cctv.duration,cctv.time+dt);
        cctv={...cctv,time:t,playing:t<cctv.duration};uiClock+=dt;
        if(uiClock>=.075){uiClock=0;emit();}
      }
      if(notice&&clock>noticeUntil){notice='';emit();}
      const menu=mode==='title',paused=document.hidden||platformPaused()||!!panel||mode==='complete';
      world?.animateDoors(state,paused?0:dt);
      if(!draw)return;
      sound.mix(settings,{paused,power:state.power,menu});
      if(!document.hidden&&introT>=0&&mode==='play')world?.renderIntro(introT,settings,clock,governor.perf);
      else if(!document.hidden&&(mode==='title'||mode==='play'||mode==='complete')){
        world?.render({charge:state.charge,zoom:zoomK,focusK,focusId,crank,state,settings,menu,paused,cctv:panel==='cctv'?cctv:null,time:clock,dt,perf:governor.perf,reading:panel==='document'&&fpOn()&&!documentView?.wall,readingDoc:documentView,
          direction,speed,target:panel?null:target,drawer,look:{yaw,pitch},crouch,sprint:sprinting,press,kick});
        if(firstFrame&&world){
          // the frame just drawn reaches the screen with the next one; only then does the loading screen go
          firstFrame=false;
          requestAnimationFrame(()=>{if(disposed)return;boot.done('frame');bootScreen?.finish();});
        }
      }
    };
    // Heat: a phone or a laptop must not run flat out. Frames are paced (60 at most, 30 on phones and on the low setting), and a governor trades the
    // size of the low-resolution picture for speed when the frame time stays high, and gives it back when there is room.
    const loop=(now:number)=>{
      const target=mode==='title'?30:(coarse||settings.quality==='low')?30:60;
      const minFrame=1000/target-2.5;
      if(!manual&&now-previous>=minFrame){
        const ms=now-previous;
        const dt=Math.min(.06,ms/1000);previous=now;
        if((mode==='play'||mode==='title')&&!document.hidden)governor.frame(ms,target);
        step(dt);
      }
      raf=requestAnimationFrame(loop);
    };
    // The page is a game, not a document: no text selection or copy menu on a long press, no pinch or double-tap zoom, no context menu.
    const block=(e:Event)=>{e.preventDefault();};
    const multi=(e:TouchEvent)=>{if(e.touches.length>1)e.preventDefault();};
    for(const type of ['contextmenu','selectstart','gesturestart','gesturechange','gestureend','dblclick','dragstart'])document.addEventListener(type,block,{passive:false});
    document.addEventListener('touchmove',multi,{passive:false});
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
    window.addEventListener('blur',blur);window.addEventListener('pagehide',blur);
    document.addEventListener('mousemove',mouse);document.addEventListener('pointerlockchange',lockChange);
    document.addEventListener('visibilitychange',visibility);
    if(import.meta.env.DEV){
      const debug=window as unknown as Record<string,unknown>;
      debug.render_game_to_text=()=>JSON.stringify({mode,panel,room:roomAt(state.x,state.z),state,target,
        objective:activeQuest(state).id,cctv,render:world?.diagnostics()});
      debug.isoProjectTarget=(id:ObjectId)=>world?.projectTarget(id);
      debug.isoWorld=()=>world;
      debug.isoLook=(y:number,p:number)=>{yaw=y;pitch=p;};
      debug.isoCommit=(id:ObjectId)=>commit(id);
      debug.isoIntro=(t:number)=>{introT=t;emit();};
      debug.isoSetState=(patch:Partial<Save>)=>{state={...state,...patch};emit();};
      debug.advanceTime=(ms:number)=>{
        if(!Number.isFinite(ms)||ms<0||ms>3000)throw RangeError('Expected 0..3000ms');
        manual=true;
        const frame=Math.min(ms/1000,1/60);
        for(let remain=ms/1000-frame;remain>1e-9;remain-=1/60)step(Math.min(remain,1/60),false);
        step(frame);
        emit();
      };
    }
    const offPause=onPlatformPause(on=>{keys.clear();sound.hush(on);if(!on)previous=performance.now();});
    void load();raf=requestAnimationFrame(loop);
    return ()=>{
      offPause();tellPlatform(false);
      disposed=true;lifetime.abort();cancelAnimationFrame(raf);world?.dispose();sound.dispose();
      for(const type of ['contextmenu','selectstart','gesturestart','gesturechange','gestureend','dblclick','dragstart'])document.removeEventListener(type,block);
      document.removeEventListener('touchmove',multi);
      window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);
      window.removeEventListener('blur',blur);window.removeEventListener('pagehide',blur);
      document.removeEventListener('mousemove',mouse);document.removeEventListener('pointerlockchange',lockChange);unlockPointer();
      document.removeEventListener('visibilitychange',visibility);
      if(import.meta.env.DEV){
        const debug=window as unknown as Record<string,unknown>;
        delete debug.render_game_to_text;delete debug.advanceTime;delete debug.isoProjectTarget;delete debug.isoSetState;delete debug.isoWorld;delete debug.isoLook;delete debug.isoIntro;
      }
    };
  },[]);

  return <main className="iso-app" data-testid="iso-app" onPointerDownCapture={()=>activateAudio.current()}>
    <canvas ref={canvas} className="iso-world-canvas" aria-label="Изометрическая сцена 100GATE" onPointerDown={event=>click.current(event)}/>
    <IsoInterface {...view} onAction={action=>dispatch.current(action)}/>
  </main>;
}
