import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent as Press,type ReactNode} from 'react';
import {createStill} from './still';
import {DEFAULTS,type Panel,type Settings,type UIAction} from '../zone/settings';
import {canFullscreen,isFullscreen,toggleFullscreen,YANDEX} from '../platform';
import {ENDINGS,TAPE_COUNT,TAPES_TEXT,objective,type Doc,type EndingId,type ZoneSave} from '../zone/story';
import {tr} from '../zone/lang';
import './menu.css';
import {step,type Shift} from './gates';
import {GOALS,ORDERS} from './orders';

/** The menu: the pause of a tape. Words painted through a stencil on the left of the stopped frame, what they open on the right. */
type Act=(a:UIAction)=>void;
export type Frame={image:HTMLCanvasElement|HTMLImageElement;/** the brightness it was taken with */bright:number};
export const isTouch=()=>typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
const KEY_NAMES:Record<string,string>={Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',ControlRight:'Ctrl',ArrowUp:'Вверх',ArrowDown:'Вниз',ArrowLeft:'Влево',ArrowRight:'Вправо'};
export const keyLabel=(code:string)=>KEY_NAMES[code]?tr(KEY_NAMES[code]):code.replace(/^Key|^Digit/,'');
/** The letter of a key in a thin frame. */
export const Key=({children}:{children:ReactNode})=><kbd className="pm-key">{children}</kbd>;
/** Letters and pictures of the menu are fetched while nobody waits for them. */
export function prepareMenu(){
  for(const n of ['menu/logo','menu/paper','menu/tick','menu/under','menu/stroke1','menu/stroke2','menu/stroke3','menu/stroke4'])new Image().src=`./assets/loop/${n}.webp`;
  for(const f of ['Type','Hand','Stencil'])void document.fonts.load(`20px "Gate ${f}"`,'АбвAbc').catch(()=>{});
}

function Backdrop({frame,calm,bright}:{frame:Frame;calm:boolean;bright:number}){
  const ref=useRef<HTMLDivElement>(null),b=useRef(1);b.current=bright/frame.bright;
  useEffect(()=>{const c=ref.current!.appendChild(document.createElement('canvas')),s=createStill(c,frame.image,{calm,bright:()=>b.current});if(!s)return()=>c.remove();let id=0,last=-1;const t0=performance.now();
    const size=()=>{const k=Math.min(devicePixelRatio,1.5,1920/Math.max(1,c.clientWidth));s.resize(Math.round(c.clientWidth*k),Math.round(c.clientHeight*k));};
    const step=(now:number)=>{id=requestAnimationFrame(step);const t=(now-t0)/1000;if(t>.4&&now-last<40)return;last=now;s.draw(Math.max(0,t));};   // film runs at 24, the jerk at full speed
    size();s.draw(0);id=requestAnimationFrame(step);addEventListener('resize',size);return()=>{cancelAnimationFrame(id);removeEventListener('resize',size);s.dispose();c.remove();};
  },[frame,calm]);
  return <div ref={ref} className="pm-still" aria-hidden="true"/>;
}

/** Arrows, W and S walk over the words and, once something is open, over its rows; the right arrow goes in, the left one comes back. */
function useKeys(root:{current:HTMLElement|null},step:()=>void){
  const heard=useRef(step);heard.current=step;
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{
      const box=root.current,at=document.activeElement as HTMLElement|null;if(!box||e.ctrlKey||e.metaKey||e.altKey||at?.closest('[data-capture=true]'))return;
      const words=[...box.querySelectorAll<HTMLElement>('.pm-list button')],rows=[...box.querySelectorAll<HTMLElement>('.pm-open [data-row]')],inside=!!at?.closest('.pm-open');
      const go=(el?:HTMLElement|null)=>{if(!el||el===at)return;e.preventDefault();el.focus({preventScroll:!el.closest('.pm-scroll')});el.scrollIntoView?.({block:'nearest'});heard.current();};
      const d=e.code==='ArrowDown'||e.code==='KeyS'?1:e.code==='ArrowUp'||e.code==='KeyW'?-1:0;
      if(d){e.preventDefault();const all=inside&&rows.length?rows:words,i=all.indexOf(at!);
        if(inside&&!rows.length){box.querySelector('.pm-scroll')?.scrollBy({top:d*60});return;}
        go(i<0?box.querySelector<HTMLElement>('.pm-list button[data-on=true]')??all[0]:all[(i+d+all.length)%all.length]);}
      else if(e.code==='ArrowRight'&&!inside&&rows.length)go(rows[0]);
      else if(e.code==='ArrowLeft'&&inside&&!at?.matches('input[type=range],.pm-pickrow'))go(box.querySelector<HTMLElement>('.pm-list button[data-on=true]'));
      else if(e.code==='Enter'&&(!at||at===document.body)){e.preventDefault();box.querySelector<HTMLElement>('.pm-list button[data-on=true]')?.focus();}
    };
    addEventListener('keydown',down);return()=>removeEventListener('keydown',down);
  },[root]);
}
export type Word={id:string;text:string;run:()=>void;testId?:string};
/** Painted words, one under another; under the one that is meant goes a stroke of a brush. */
export function Words({list,open,first=0,step,label}:{list:readonly Word[];/** the word whose sheet lies on the right */open?:string;first?:number;step:()=>void;label:string}){
  const kept=list.findIndex(w=>w.id===open),[at,setAt]=useState(kept<0?first:kept),nav=useRef<HTMLElement>(null);
  useEffect(()=>{if(kept>=0)setAt(kept);else nav.current?.querySelectorAll('button')[at]?.focus({preventScroll:true});},[kept]);
  return <nav ref={nav} className="pm-list" aria-label={label} onPointerLeave={()=>{if(kept>=0)setAt(kept);}}>{list.map((w,i)=>
    <button key={w.id} type="button" data-on={i===at} data-testid={w.testId} tabIndex={i===at?0:-1} aria-current={w.id===open||undefined}
      onPointerEnter={e=>{if(e.pointerType==='mouse'&&!e.buttons&&i!==at){setAt(i);step();}}} onFocus={()=>setAt(i)}
      onClick={e=>{setAt(i);w.run();
        // chosen with a key: the next press belongs to what has opened
        if(!e.detail)requestAnimationFrame(()=>nav.current?.closest('.pm')?.querySelector<HTMLElement>('.pm-open [data-row]')?.focus({preventScroll:true}));}}><span>{tr(w.text)}</span></button>)}</nav>;
}

/** ‹ value › */
function Pick<V extends string>({label,value,list,onChange,note}:{label:string;value:V;list:readonly (readonly [V,string])[];onChange:(v:V)=>void;note?:string}){
  const i=Math.max(0,list.findIndex(([v])=>v===value)),go=(d:number)=>onChange(list[(i+d+list.length)%list.length]![0]);
  return <div className="pm-row pm-pickrow" data-row role="group" aria-label={tr(label)+': '+tr(list[i]![1])} tabIndex={0} onKeyDown={e=>{const d=e.key==='ArrowRight'||e.key==='Enter'?1:e.key==='ArrowLeft'?-1:0;if(d){e.preventDefault();go(d);}}}>
    <span>{tr(label)}{note&&<small>{tr(note)}</small>}</span><span className="pm-pick"><button type="button" tabIndex={-1} aria-label={tr('Предыдущее')} onClick={()=>go(-1)}>‹</button><b>{tr(list[i]![1])}</b><button type="button" tabIndex={-1} aria-label={tr('Следующее')} onClick={()=>go(1)}>›</button></span></div>;
}
function Tick({label,on,onChange}:{label:string;on:boolean;onChange:(v:boolean)=>void}){
  return <label className="pm-row"><span>{tr(label)}</span><span className="pm-tick"><input data-row type="checkbox" checked={on} onChange={e=>onChange(e.currentTarget.checked)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();onChange(!on);}}}/></span></label>;
}
/** a thin line with marks and a needle, like the tracking of a recorder */
function Line({label,value,min=0,max=1,step=.05,onChange}:{label:string;value:number;min?:number;max?:number;step?:number;onChange:(v:number)=>void}){
  return <label className="pm-row"><span>{tr(label)}</span><span className="pm-line"><input data-row type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(e.currentTarget.valueAsNumber)}/><output>{Math.round(value*100)}</output></span></label>;
}
const Foot=({reset,back}:{reset?:()=>void;back:()=>void})=><footer>{reset?<button type="button" data-row onClick={reset}>{tr('Сбросить')}</button>:<i/>}<button type="button" data-row data-testid="pm-back" onClick={back}>{tr('Назад')}</button></footer>;

function Options({settings:s,act}:{settings:Settings;act:Act}){
  const [full,setFull]=useState(isFullscreen),patch=(value:Partial<Settings>)=>act({type:'settings',patch:value});
  useEffect(()=>{const f=()=>setFull(isFullscreen()),n=['fullscreenchange','webkitfullscreenchange'];for(const e of n)document.addEventListener(e,f);return()=>{for(const e of n)document.removeEventListener(e,f);};},[]);
  return <><div className="pm-scroll">
    <h3>{tr('Изображение')}</h3>
    {canFullscreen()&&<Tick label="На весь экран" on={full} onChange={()=>toggleFullscreen()}/>}
    <Pick label="Качество" note="Применится, когда вернётесь в игру" value={s.quality} list={[['low','Низкое'],['medium','Среднее'],['high','Высокое']]} onChange={quality=>patch({quality})}/>
    <Line label="Яркость" value={s.bright} min={.7} max={1.4} onChange={bright=>patch({bright})}/>
    <div className="pm-shade"><i style={{'--b':s.bright} as CSSProperties} aria-hidden="true"/><small>{tr('Фигура должна быть едва видна')}</small></div>
    <Line label="Чёткость картинки" value={s.scale} min={.55} max={1} onChange={scale=>patch({scale})}/>
    <Tick label="Тени" on={s.shadows} onChange={shadows=>patch({shadows})}/><Tick label="Дождь и пыль" on={s.ambient} onChange={ambient=>patch({ambient})}/>
    <h3>{tr('Звук')}</h3>
    <Line label="Общая громкость" value={s.volume} onChange={volume=>patch({volume})}/><Line label="Окружение" value={s.ambience} onChange={ambience=>patch({ambience})}/>
    <Line label="Шаги и предметы" value={s.effects} onChange={effects=>patch({effects})}/><Line label="Меню" value={s.ui} onChange={ui=>patch({ui})}/>
    <h3>{tr('Удобство')}</h3>
    <Pick label="Язык" value={s.lang} list={[['auto','Как в браузере'],['ru','Русский'],['en','English']]} onChange={lang=>patch({lang})}/>
    <Line label="Размер текста" value={s.textScale} min={.8} max={1.5} onChange={textScale=>patch({textScale})}/>
    <Tick label="Покачивание камеры при ходьбе" on={s.motion} onChange={motion=>patch({motion})}/><Tick label="Меньше мерцания" on={s.reducedFlicker} onChange={reducedFlicker=>patch({reducedFlicker})}/>
    <Tick label="Мягче: без резких испугов" on={s.soft} onChange={soft=>patch({soft})}/>
    <Tick label="Отмечать предметы точками" on={s.hints} onChange={hints=>patch({hints})}/>
    <button type="button" className="pm-row pm-quiet" data-row data-testid="pm-licences" onClick={()=>act({type:'panel',panel:'credits'})}>{tr('Лицензии')}</button></div>
    <Foot reset={()=>patch({...DEFAULTS,keys:s.keys,sensitivity:s.sensitivity,invert:s.invert,lang:s.lang})} back={()=>act({type:'close'})}/></>;
}

type Bind=keyof Settings['keys'];
const BINDS:readonly (readonly [Bind,string])[]=[['up','Вперёд'],['down','Назад'],['left','Влево'],['right','Вправо'],['sprint','Бег'],['crouch','Присесть'],['jump','Прыжок'],['interact','Взять, открыть, подойти'],['light','Лампа'],['order','Наряд к глазам (держать)'],['breathe','Закрыть глаза и дышать (держать)'],['film','Камеру к глазам (держать)']];
const FIXED:readonly (readonly [string,string])[]=[['B','Сменить батарею'],['Tab','Сумка'],['Esc','Пауза'],['ПКМ','Камеру к глазам (держать)'],['ЛКМ','Бросить предмет в руках']];
const FINGERS:readonly (readonly [string,string])[]=[['Левый палец','Двигает героя: коснитесь левой половины экрана и ведите'],['Правый палец','Поворачивает взгляд'],['Кнопка с рукой','Появляется рядом с тем, что можно взять, открыть или включить'],['Кнопки справа','Лампа, бег, прыжок, присесть, смена батареи']];
/** Every key of the game; the ones in a frame can be changed. A key that is taken says at once by what. */
function Controls({settings:s,act}:{settings:Settings;act:Act}){
  const [capture,setCapture]=useState<Bind|null>(null),[clash,setClash]=useState<{id?:Bind;text:string}|null>(null),patch=(value:Partial<Settings>)=>act({type:'settings',patch:value});
  const stop=()=>{setCapture(null);setClash(null);};
  const press=(e:Press<HTMLButtonElement>,id:Bind)=>{
    if(capture!==id)return;e.preventDefault();e.stopPropagation();e.nativeEvent.stopImmediatePropagation();
    if(e.code==='Escape'){stop();return;}
    if(e.code==='KeyB'||e.code==='Tab'){setClash({text:tr('Занято')+': '+tr(e.code==='Tab'?'Сумка':'Сменить батарею')});return;}
    if(!/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|(Shift|Control)(Left|Right))$/.test(e.code)){setClash({text:tr('Эту клавишу назначить нельзя')});return;}
    const other=BINDS.find(([k])=>k!==id&&s.keys[k]===e.code);if(other){setClash({id:other[0],text:tr('Занято')+': '+tr(other[1])});return;}
    patch({keys:{...s.keys,[id]:e.code}});stop();
  };
  const look=<><Line label="Скорость взгляда" value={s.sensitivity} min={.3} max={2.5} onChange={sensitivity=>patch({sensitivity})}/><Tick label="Перевернуть взгляд по вертикали" on={s.invert} onChange={invert=>patch({invert})}/></>;
  const back=()=>act({type:'close'});
  if(isTouch())return <><div className="pm-scroll">{FINGERS.map(([a,b])=><div className="pm-row pm-say" key={a}><span>{tr(a)}</span><small>{tr(b)}</small></div>)}{look}</div><Foot back={back}/></>;
  return <><div className="pm-scroll">
    <h3>{tr('Клавиши')}</h3>
    {BINDS.map(([id,t])=><div className="pm-row" key={id} data-clash={clash?.id===id}><span>{tr(t)}</span>{capture===id&&<em role="status">{clash?.text??tr('нажмите клавишу')}</em>}
      <button type="button" className="pm-key" data-row data-testid={'iso-key-'+id} data-capture={capture===id} aria-label={tr(t)+': '+keyLabel(s.keys[id])} onClick={()=>{setClash(null);setCapture(capture===id?null:id);}} onKeyDown={e=>press(e,id)} onBlur={()=>{if(capture===id)stop();}}>{capture===id?'_':keyLabel(s.keys[id])}</button></div>)}
    {FIXED.map(([k,t])=><div className="pm-row pm-fixed" key={k}><span>{tr(t)}</span><b>{tr(k)}</b></div>)}
    <h3>{tr('Мышь')}</h3>{look}
    <p className="pm-text">{tr('За компьютером мышь двигает курсор на экране, щелчок нажимает.')}</p></div>
    <Foot reset={()=>{stop();patch({keys:DEFAULTS.keys,sensitivity:DEFAULTS.sensitivity,invert:DEFAULTS.invert});}} back={back}/></>;
}

/** The operator's pad: what is done is struck out, the tapes and the endings are kept below. */
function Task({save,seen}:{save:ZoneSave;seen:readonly EndingId[]}){
  const g=save.shift;if(g.n<100){
    const o=ORDERS[g.n],now=step(g),first=['light','note','car','carry','wire','ring','enter'],list:[string,string][]=o?[['order',GOALS.order!],...o.lines.map(l=>[l.id,l.text] as [string,string])]:g.n===1?first.map(id=>[id,GOALS[id]!]):[['end',GOALS.end!]],at=list.findIndex(([id])=>id===now);
    return <div className="pm-scroll" tabIndex={-1}><h2>{g.n===1?tr('До начала смены'):tr('НАРЯД')+' № '+String(g.n).padStart(3,'0')}</h2><ol>{list.map(([id,t],i)=><li key={id} data-state={i<at?'done':i===at?'now':'next'}>{i<at?<s>{tr(t)}</s>:tr(t)}</li>)}</ol>
      <h2>{tr('Плёнки оператора')}</h2><p className="pm-reels">{TAPES_TEXT.map((_,i)=><span key={i} data-has={save.taken.includes('tape'+(i+1))}>{i+1}</span>)}<small>{save.taken.filter(t=>/^tape\d$/.test(t)).length} / {TAPE_COUNT}</small></p></div>;}
  const boxes=save.feeders.filter(Boolean).length,steps:[string,boolean,string?][]=[['Вернуть ток в институт',save.power],['Войти в компьютер на пульте',save.login],['Замкнуть линейные ящики',boxes===3||save.line,`${boxes} / 3`],['Собрать линию к воротам',save.line],['Открыть Ворота 100',save.gate],['Уйти',save.ended]];
  const now=steps.findIndex(([,done])=>!done);
  return <div className="pm-scroll" tabIndex={-1}><h2>{tr('Задание')}</h2>
    <ol>{steps.map(([t,done,n],i)=><li key={t} data-state={done?'done':i===now?'now':'next'}>{done?<s>{tr(t)}</s>:tr(t)}{n&&!done&&boxes>0&&` (${n})`}</li>)}</ol>
    <h2>{tr('Плёнки оператора')}</h2>
    <p className="pm-reels">{TAPES_TEXT.map((_,i)=><span key={i} data-has={save.taken.includes('tape'+(i+1))}>{i+1}</span>)}<small>{save.taken.filter(t=>/^tape\d$/.test(t)).length} / {TAPE_COUNT}</small></p>
    <h2>{tr('Концовки')}</h2>
    <ul>{(Object.keys(ENDINGS) as EndingId[]).map(e=><li key={e} data-state={seen.includes(e)?'now':'next'}>{seen.includes(e)?tr(ENDINGS[e].title):tr('ещё не видел')}</li>)}</ul></div>;
}

/** Where a model comes from. Yandex Games allows no links out of the game, so there it is only named. */
const S=(id:string)=>'https://sketchfab.com/3d-models/'+id;
const Source=({href}:{href:string})=>YANDEX?<> (Sketchfab)</>:<> (<a href={href} target="_blank" rel="noreferrer">Sketchfab</a>)</>;
function Licences({act}:{act:Act}){
  return <><div className="pm-scroll pm-licences" tabIndex={-1}><h3>{tr('Лицензии')}</h3>
    <p>{tr('Место действия вымышлено. Любые совпадения случайны.')}</p>
    <h4>{tr('Модели и текстуры города')}</h4><p>Poly Haven, ambientCG (CC0); {tr('собственные модели 100GATE')}</p>
    <h4>{tr('Вступление')}</h4><p lang="en">Car Generic Hatchback GameReady with interior, Kinetic Vehicles<Source href={S('car-generic-hatchback-gameready-with-interior-9d21deaa0174412283965baf323133a1')}/>, Sketchfab Standard licence. Large Camping BackPack, Sebastian Webster<Source href={S('large-camping-backpack-freegameready-a7086b50dae84706b81bb3ce14ad9094')}/>, CC BY 4.0. Rigged T-Pose Human Male w 50 Face Blendshapes, Mike Alger<Source href={S('rigged-t-pose-human-male-w-50-face-blendshapes-cc7e4596bcd145208a6992c757854c07')}/>, CC BY 4.0, changed: the driver's arms.</p>
    <h4>{tr('Звук')}</h4><p lang="en">{"Fantozzi's Footsteps, Fantozzi; Door Set, qubodup; 100 CC0 metal and wood SFX, rubberduck; Different steps, TinyWorlds; mechanical sounds, BMacZero; Horror ambience, Joth; wind, Luke.RUSTLTD; rain, Ylmir (CC0). Footsteps on different surfaces, congusbongus, CC BY 3.0, from recordings by swuing, Eelke, ceberation and EminYILDIRIM (CC BY 3.0) and Ali_6868 (CC0); cut and levelled. Cassette deck and tapes: Sonniss GDC Game Audio Bundle."}</p>
    <h4>{tr('Шрифты')}</h4><p lang="en">PT Mono, ParaType Ltd.; Marck Script, Denis Masharov and Marck Fogel; Inter, The Inter Project Authors (SIL OFL 1.1). DejaVu Sans Mono, Bitstream Vera licence. Gate Stencil, 100GATE.</p>
    <h4>{tr('Программы')}</h4><p lang="en">Three.js, Rapier{YANDEX?'':', N8AO, postprocessing'}, React, Blender</p></div>
    <Foot back={()=>act({type:'close'})}/></>;
}

export type Thing={id:string;name:string;description:string;count?:number};
/** The things that are carried, by name. The bag itself takes this place (docs/specs/GATE-100-HANDS-UI.md, section 4). */
function Things({things,save,tea,pulse,act}:{things:Thing[];save:ZoneSave;tea:number;pulse:number;act:Act}){
  const [at,setAt]=useState(things[0]?.id),it=things.find(t=>t.id===at)??things[0];
  return <><div className="pm-scroll"><h3>{tr('Сумка')}</h3>{things.map(t=><button type="button" data-row className="pm-row" key={t.id} aria-pressed={t.id===it?.id} onFocus={()=>setAt(t.id)} onClick={()=>setAt(t.id)}><span>{tr(t.name)}</span>{t.count!==undefined&&<b>{t.count}</b>}</button>)}
    {pulse>0&&<button type="button" data-row className="pm-row" data-testid="pm-tea" disabled={!tea} onClick={()=>act({type:'tea'})}><span>{tr('Термос: выпить глоток чая')}</span><b>{tea}</b></button>}{pulse>0&&<p className="pm-text">{tr('Пульс')}: {pulse}. {tr('Чай успокаивает. Новый нальют после смены.')}</p>}
    {it&&<p className="pm-text">{tr(it.description)}</p>}{it?.id==='camera'&&<p className="pm-text">{tr('Заряд')}: {Math.round(save.charge)}%</p>}
    {it?.id==='tape'&&TAPES_TEXT.map((t,i)=>save.taken.includes('tape'+(i+1))&&<p className="pm-text" key={i}>{i+1}. {tr(t)}</p>)}</div><Foot back={()=>act({type:'resume'})}/></>;
}

const PAUSE:readonly (readonly [string,string,string?])[]=[['resume','Продолжить','iso-resume'],['task','Задание'],['settings','Настройки'],['controls','Управление'],['title','В главное меню']];
const TITLE:readonly (readonly [string,string,string?])[]=[['settings','Настройки'],['controls','Управление'],['credits','Лицензии'],['close','Назад']];
export function Menu({frame,panel,playing,settings,save,seen,things,tea,pulse,act}:{tea:number;pulse:number;frame:Frame;panel:Panel;/** over the game, not over the title */playing:boolean;settings:Settings;save:ZoneSave;seen:readonly EndingId[];things:Thing[];act:Act}){
  const root=useRef<HTMLDivElement>(null),step=()=>act({type:'step'});useKeys(root,step);
  useEffect(()=>{const before=document.activeElement;return()=>{if(before instanceof HTMLElement&&before.isConnected)before.focus();};},[]);
  const run=(id:string)=>()=>{if(id===panel)return;act(id==='resume'||id==='title'||id==='close'?{type:id}:{type:'panel',panel:id as Panel});};
  const ask=panel==='new-confirm',open=panel==='pause'||ask?undefined:panel;
  const list:Word[]=ask?[{id:'start',text:'Новая игра',run:()=>act({type:'start'}),testId:'pm-new'},{id:'close',text:'Назад',run:()=>act({type:'close'})}]:(playing?PAUSE:TITLE).map(([id,text,testId])=>({id,text,run:run(id),testId:testId??'pm-'+id}));
  return <div ref={root} className="pm" data-testid={'iso-'+panel} data-open={open??''} data-calm={settings.reducedFlicker} role="dialog" aria-modal="true" aria-label={tr(playing?'Пауза':'Меню')} style={{'--ts':settings.textScale} as CSSProperties}>
    <Backdrop frame={frame} calm={settings.reducedFlicker} bright={settings.bright}/>
    <div className="pm-left">
      <img className="pm-logo" src="./assets/loop/menu/logo.webp" alt="100GATE" draggable={false}/>
      {ask&&<div className="pm-ask"><p>{tr('Начать новую игру?')}</p><small>{tr('Прежнее прохождение будет стёрто. Найденные концовки останутся.')}</small></div>}
      <Words key={ask?'ask':'list'} list={list} open={open==='credits'&&playing?'settings':open} first={ask?1:0} step={step} label={tr('Меню')}/>
      {playing&&<p className="pm-goal">{tr(objective(save))}</p>}
    </div>
    {playing&&!open&&<p className="pm-osd" aria-hidden="true"><b/><b/>{tr('Пауза')}</p>}
    {open&&<section key={open} className={open==='task'?'pm-open pm-paper':'pm-open pm-panel'} aria-label={tr(open==='task'?'Задание':open==='settings'?'Настройки':open==='controls'?'Управление':open==='credits'?'Лицензии':'Сумка')}>
      {open==='settings'?<Options settings={settings} act={act}/>:open==='controls'?<Controls settings={settings} act={act}/>:open==='task'?<Task save={save} seen={seen}/>:open==='credits'?<Licences act={act}/>:<Things things={things} save={save} tea={tea} pulse={pulse} act={act}/>}</section>}
  </div>;
}

/** A note is a leaf in the hand, as high as the view, with nothing round it; what is heard or read off a wall is only its words. */
export function Note({doc,k,close,scale}:{doc:Doc;k:string;close:()=>void;scale:number}){
  const hint=<p className="pm-hint">{!isTouch()&&<Key>{k}</Key>}{tr(isTouch()?'Коснитесь, чтобы убрать':doc.paper?'убрать':'дальше')}</p>;
  return <div className="pm pm-note" data-paper={doc.paper} role="dialog" aria-label={tr(doc.title)} onClick={close} style={{'--ts':scale} as CSSProperties}>
    {doc.paper?<article className="pm-paper"><div className="pm-scroll"><h2>{tr(doc.title)}</h2><p>{tr(doc.text)}</p></div></article>:<p className="pm-heard">{tr(doc.text)}</p>}{hint}</div>;
}

/** the gates that are ready end here, and it is said plainly */
export function Later({shift,again,title,step,scale}:{shift:Shift;again:()=>void;title:()=>void;step:()=>void;scale:number}){
  const root=useRef<HTMLDivElement>(null);useKeys(root,step);
  return <div ref={root} className="pm pm-end" role="dialog" aria-label={tr('Продолжение следует')} data-testid="zone-later" style={{'--ts':scale} as CSSProperties}>
    <small>{tr('Ворота')} {String(shift.n).padStart(3,'0')}</small><h2>{tr('Продолжение следует')}</h2><p>{tr('Первые ворота пройдены. Ворота 4 и дальше ещё строятся. Прохождение сохранено: когда они откроются, вы начнёте отсюда.')}</p>
    <Words list={[{id:'title',text:'В главное меню',run:title},{id:'again',text:'Новая игра',run:again,testId:'later-again'}]} step={step} label={tr('Меню')}/></div>;
}
export function Ending({id,save,seen,again,title,step,scale}:{id:EndingId;save:ZoneSave;seen:readonly EndingId[];again:()=>void;title:()=>void;step:()=>void;scale:number}){
  const root=useRef<HTMLDivElement>(null),e=ENDINGS[id],found=save.taken.filter(t=>/^tape\d$/.test(t)).length;useKeys(root,step);
  const list:Word[]=[...(id==='tapes'?[]:[{id:'again',text:'Вернуться на площадь',run:again,testId:'zone-again'}]),{id:'title',text:'В главное меню',run:title}];
  return <div ref={root} className="pm pm-end" role="dialog" aria-label={tr(e.title)} data-testid="zone-end" data-ending={id} style={{'--ts':scale} as CSSProperties}>
    <small>{tr('Концовка')} {seen.length} / {Object.keys(ENDINGS).length}</small><h2>{tr(e.title)}</h2><p>{tr(e.text)}</p>
    <p className="pm-dull">{id==='loop'?tr('Можно вернуться и уйти иначе. В журнале на пульте об этом написано.'):id==='dark'?`${tr('Плёнки оператора')}: ${found} / ${TAPE_COUNT}. ${tr('Соберите все шесть, чтобы узнать, чем кончилось.')}`:tr('Спасибо, что дошли до конца.')}</p>
    <Words list={list} step={step} label={tr('Меню')}/></div>;
}
