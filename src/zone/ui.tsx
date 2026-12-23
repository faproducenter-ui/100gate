import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent,type ReactNode} from 'react';
import {ArrowUp,ChevronsDown,Flashlight,Footprints,Hand,Maximize,Minimize,X,Zap} from 'lucide-react';
import {HUB,type Panel,type Settings,type UIAction} from './settings';
import {canFullscreen,enterFullscreen,isFullscreen,toggleFullscreen,YANDEX} from '../platform';
import {PRESS_TIME,TAPES,titleMenu,type TapeAction} from './titleMenu';
import {ENDINGS,TAPE_COUNT,TAPES_TEXT,objective,tapesFound,type EndingId,type ZoneSave} from './story';
import {tr} from './lang';
import './ui.css';

type Act=(action:UIAction)=>void;
export type Mark={id:string;label:string;verb:string;x:number;y:number;aimed:boolean;/** the key has to be held */hold?:boolean};
export const isTouch=()=>typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;

const KEY_NAMES:Record<string,string>={Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'Shift',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};
export const keyLabel=(code:string)=>KEY_NAMES[code]?tr(KEY_NAMES[code]):code.replace(/^Key|^Digit/,'');
export const Key=({children}:{children:ReactNode})=><kbd className="ui-key">{children}</kbd>;
/** What a key does: a white cap and a word, all of them in one dark strip. */
export function Hints({list,className=''}:{list:readonly (readonly [string,string])[];className?:string}){
  return <p className={'ui-hints '+className}>{list.map(([k,t])=><span key={k+t}><Key>{k}</Key>{t}</span>)}</p>;
}

/** The camera's own signs: it is recording, for how long, and how much current is left. */
export function CamOverlay({charge}:{charge:number}){
  const [t,setT]=useState(0);
  useEffect(()=>{const id=window.setInterval(()=>setT(x=>x+1),1000);return()=>window.clearInterval(id);},[]);
  const p=(n:number)=>String(n).padStart(2,'0'),c=Math.max(0,Math.min(100,charge));
  return <div className="ui-cam" aria-hidden="true">
    <span className="ui-cam-rec"><i/>{p(Math.floor(t/3600))}:{p(Math.floor(t/60)%60)}:{p(t%60)}</span>
    <span className="ui-cam-bat" data-low={c<=24}><svg viewBox="0 0 28 14"><rect x=".75" y=".75" width="23.5" height="12.5" rx="3"/><path d="M26.5 4.5v5"/><rect className="fill" x="3" y="3" width={19*c/100} height="8" rx="1.2"/></svg>{Math.round(c)}%</span>
  </div>;
}

const TABS:Record<string,string>={pause:'Обзор',inventory:'Сумка',settings:'Настройки',controls:'Управление'};
/** Everything that stops the game is one sheet over the blurred picture: a heading, the tabs, the round buttons on the right, the panels below. */
export function Sheet({title,caption,children,onClose,act,tabs,testId,narrow=false}:{title:string;caption?:string;children:ReactNode;onClose:()=>void;act?:Act;tabs?:Panel;testId:string;narrow?:boolean}){
  const box=useRef<HTMLElement>(null),heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{const before=document.activeElement;heading.current?.focus();return()=>{if(before instanceof HTMLElement&&before.isConnected)before.focus();};},[]);
  // Tab walks inside the sheet; in the game's own menu Q and E go to the neighbouring part of it
  const keys=(e:KeyboardEvent<HTMLElement>)=>{
    if(tabs&&act&&(e.code==='KeyQ'||e.code==='KeyE')&&!(e.target as HTMLElement).closest('[data-capture=true]')){e.preventDefault();e.stopPropagation();const i=HUB.indexOf(tabs)+(e.code==='KeyE'?1:-1),to=HUB[(i+HUB.length)%HUB.length]!;act({type:'panel',panel:to});return;}
    if(!['ArrowDown','ArrowUp'].includes(e.key)||(e.target as HTMLElement).matches('input[type=range]'))return;
    const all=[...box.current!.querySelectorAll<HTMLElement>('button:not([disabled]),input,a[href]')],at=all.indexOf(document.activeElement as HTMLElement);if(!all.length)return;
    e.preventDefault();all[(at+(e.key==='ArrowDown'?1:-1)+all.length)%all.length]?.focus();
  };
  return <div className="ui-sheet" data-narrow={narrow} onPointerDown={e=>e.stopPropagation()}>
    <section ref={box} role="dialog" aria-modal="true" aria-labelledby={testId+'-h'} data-testid={testId} onKeyDown={keys}>
      <header>
        <div className="ui-head">{caption&&<small>{caption}</small>}<h2 id={testId+'-h'} ref={heading} tabIndex={-1}>{title}</h2></div>
        {tabs&&act&&<nav className="ui-tabs" aria-label={tr('Разделы')}>{!isTouch()&&<Key>Q</Key>}{HUB.map(p=><button key={p} type="button" aria-current={p===tabs} data-testid={'ui-tab-'+p} onClick={()=>{if(p!==tabs)act({type:'panel',panel:p});}}>{tr(TABS[p]!)}</button>)}{!isTouch()&&<Key>E</Key>}</nav>}
        <div className="ui-tools"><FullscreenButton/><button type="button" className="ui-round" aria-label={tr('Закрыть')} onClick={onClose}><X/></button></div>
      </header>
      <div className="ui-body">{children}</div>
    </section>
  </div>;
}
export function Button({children,onClick,main=false,testId,autoFocus}:{children:ReactNode;onClick:()=>void;main?:boolean;testId?:string;autoFocus?:boolean}){
  return <button type="button" className={'ui-button'+(main?' main':'')} data-testid={testId} autoFocus={autoFocus} onClick={onClick}>{children}</button>;
}

/** The first page of the menu: what has to be done, how far it is, and the way back into the game. */
export function Overview({save,seen,act}:{save:ZoneSave;seen:readonly EndingId[];act:Act}){
  const boxes=save.feeders.filter(Boolean).length,steps:[string,boolean,string?][]=[['Вернуть ток в институт',save.power],['Войти в компьютер на пульте',save.login],['Замкнуть линейные ящики',boxes===3,`${boxes} / 3`],['Собрать линию к воротам',save.line],['Открыть Ворота 100',save.gate]];
  const now=steps.findIndex(([,done])=>!done);
  return <div className="ui-cols">
    <div className="ui-panel ui-grow"><small className="ui-label">{tr('Сейчас')}</small><p className="ui-lead">{tr(objective(save))}</p>
      <ol className="ui-steps">{steps.map(([t,done,n],i)=><li key={t} data-state={done?'done':i===now?'now':'next'}><i/>{tr(t)}{n&&!done&&<span>{n}</span>}</li>)}</ol></div>
    <div className="ui-panel ui-side"><Button main autoFocus onClick={()=>act({type:'resume'})} testId="iso-resume">{tr('Продолжить')}</Button><Button onClick={()=>act({type:'title'})}>{tr('В главное меню')}</Button>
      <dl className="ui-facts"><div><dt>{tr('Плёнки оператора')}</dt><dd>{tapesFound(save)} / {TAPE_COUNT}</dd></div><div><dt>{tr('Концовки')}</dt><dd>{seen.length} / {Object.keys(ENDINGS).length}</dd></div><div><dt>{tr('Заряд камеры')}</dt><dd>{Math.round(save.charge)}%</dd></div></dl></div>
  </div>;
}

/** The tapes on the operator's console are the menu (titleMenu.ts); these are the buttons that lie over them. */
export function Title({saved,act,covered,motion}:{saved:boolean;act:Act;covered:boolean;motion:boolean}){
  const nav=useRef<HTMLElement>(null),timer=useRef(0),[pressed,setPressed]=useState<TapeAction|null>(null);
  titleMenu.saved=saved;
  useEffect(()=>()=>{window.clearTimeout(timer.current);titleMenu.hover=titleMenu.press=null;},[]);
  // back from the settings or the credits: the tape goes back into the stack
  useEffect(()=>{if(!covered&&(titleMenu.press==='settings'||titleMenu.press==='credits'||titleMenu.press==='start')){titleMenu.press=null;setPressed(null);}},[covered]);
  const run=(id:TapeAction)=>act(id==='settings'||id==='credits'?{type:'panel',panel:id}:{type:id});
  const choose=(id:TapeAction)=>{
    if(titleMenu.press)return;
    if(id==='fullscreen'){run(id);return;}   // the browser allows this only right at the click
    if(isTouch()&&(id==='start'||id==='continue'))void enterFullscreen();
    titleMenu.press=id;setPressed(id);
    timer.current=window.setTimeout(()=>run(id),motion?(id==='start'||id==='continue'?PRESS_TIME*1000:320):0);
  };
  const keys=(e:KeyboardEvent)=>{
    const step=e.key==='ArrowDown'||e.key==='ArrowRight'?1:e.key==='ArrowUp'||e.key==='ArrowLeft'?-1:0;if(!step)return;
    e.preventDefault();const all=[...nav.current!.querySelectorAll('button')],at=all.indexOf(document.activeElement as HTMLButtonElement);
    all[(at+step+all.length)%all.length]?.focus();
  };
  const off=(id:TapeAction)=>{if(titleMenu.hover===id)titleMenu.hover=null;};
  return <section className="ui-title" data-testid="iso-title" data-pressed={pressed??''} inert={covered}>
    <h1 aria-label="100GATE">100<span>GATE</span></h1>
    <nav ref={nav} aria-label={tr('Главное меню')} onKeyDown={keys}>
      {TAPES.filter(t=>(t.id!=='continue'||saved)&&(t.id!=='fullscreen'||canFullscreen())).map(t=>
        <button key={t.id} type="button" className="ui-tape" data-testid={t.id==='settings'?'iso-title-settings':t.id==='credits'?'iso-credits-open':'iso-'+t.id}
          style={{left:`var(--tape-${t.id}-x)`,top:`var(--tape-${t.id}-y)`,width:`var(--tape-${t.id}-w)`,height:`var(--tape-${t.id}-h)`,transform:t.id==='credits'?'rotate(var(--tape-credits-r))':undefined}}
          onPointerEnter={()=>{titleMenu.hover=t.id;}} onPointerLeave={()=>off(t.id)} onFocus={()=>{titleMenu.hover=t.id;}} onBlur={()=>off(t.id)}
          onClick={()=>choose(t.id)}><span>{tr(t.label)}</span></button>)}
    </nav>
  </section>;
}

/** Landscape touch layer: left thumb moves (a stick appears where it lands), right thumb looks, and on the right a big contextual USE button
 * (it shows what is in front of you), light, jump, run and crouch. */
export function TouchControls({act,light,hint,spare}:{act:Act;light:boolean;hint:string;/** a spare battery is worth putting in now */spare:boolean}){
  const stick=useRef<{id:number;ox:number;oy:number}|null>(null),look=useRef<{id:number;x:number;y:number}|null>(null);
  const [knob,setKnob]=useState<{x:number;y:number;dx:number;dy:number}|null>(null);
  const [run,setRun]=useState(false),[crouch,setCrouch]=useState(false);
  const down=(e:React.PointerEvent)=>{
    if((e.target as HTMLElement).closest('button'))return;
    const half=e.currentTarget.getBoundingClientRect().width*.45;
    if(e.clientX<half&&!stick.current){stick.current={id:e.pointerId,ox:e.clientX,oy:e.clientY};setKnob({x:e.clientX,y:e.clientY,dx:0,dy:0});}
    else if(!look.current)look.current={id:e.pointerId,x:e.clientX,y:e.clientY};
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move=(e:React.PointerEvent)=>{
    const s=stick.current,l=look.current;
    if(s&&e.pointerId===s.id){
      const R=52;let dx=e.clientX-s.ox,dy=e.clientY-s.oy;const m=Math.hypot(dx,dy);
      if(m>R){dx*=R/m;dy*=R/m;}
      setKnob({x:s.ox,y:s.oy,dx,dy});act({type:'touch',move:{x:dx/R,z:dy/R}});
    }else if(l&&e.pointerId===l.id){
      act({type:'touch',look:{dx:e.clientX-l.x,dy:e.clientY-l.y}});l.x=e.clientX;l.y=e.clientY;
    }
  };
  const up=(e:React.PointerEvent)=>{
    if(stick.current?.id===e.pointerId){stick.current=null;setKnob(null);act({type:'touch',move:{x:0,z:0}});}
    if(look.current?.id===e.pointerId)look.current=null;
  };
  return <div className="ui-touch" data-testid="iso-touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    {knob?<div className="ui-stick" style={{left:knob.x,top:knob.y}}><i style={{transform:`translate(${knob.dx}px,${knob.dy}px)`}}/></div>:<div className="ui-stick idle"><i/></div>}
    <button type="button" className="ui-touch-use" data-show={!!hint} aria-label={hint||tr('Взаимодействовать')} onClick={()=>act({type:'interact'})}><Hand/><span>{hint||'—'}</span></button>
    <div className="ui-touch-pad">
      {spare&&<button type="button" aria-label={tr('Сменить батарею')} onClick={()=>act({type:'battery'})}><Zap/></button>}
      <button type="button" aria-label={tr('Лампа')} aria-pressed={light} onClick={()=>act({type:'torch'})}><Flashlight/></button>
      <button type="button" aria-label={tr('Бег')} aria-pressed={run} onClick={()=>{setRun(!run);act({type:'touch',sprint:!run});}}><Footprints/></button>
      <button type="button" aria-label={tr('Прыжок')} onPointerDown={()=>act({type:'touch',jump:true})}><ArrowUp/></button>
      <button type="button" aria-label={tr('Присесть')} aria-pressed={crouch} onClick={()=>{setCrouch(!crouch);act({type:'touch',crouch:!crouch});}}><ChevronsDown/></button>
    </div>
  </div>;
}

/** A quiet dot where a thing can be used; what is meant now is named under the middle of the view, as one strip with its key. */
export function Markers({list}:{list:Mark[]}){return <>{list.filter(m=>!m.aimed).map(m=><i key={m.id} className="ui-dot" style={{left:m.x*100+'%',top:m.y*100+'%'}} aria-hidden="true"/>)}</>;}
export function Prompt({k,label,verb,hold=0,holds=false,dead=false}:{k:string;label:string;verb:string;/** 0..1 while the key is held */hold?:number;holds?:boolean;dead?:boolean}){
  return <p className="ui-prompt" data-dead={dead}><kbd className="ui-key" style={{'--k':hold} as CSSProperties} data-hold={hold>0}>{k}</kbd><span>{label||verb.replace(/^./,c=>c.toUpperCase())}</span>{(holds||label&&verb)&&<em>{holds?tr('удерживать'):verb}</em>}</p>;
}
/** Full screen on or off; absent where the browser has none (iPhone). */
export function FullscreenButton(){
  const [on,setOn]=useState(()=>typeof document!=='undefined'&&isFullscreen());
  useEffect(()=>{const f=()=>setOn(isFullscreen());document.addEventListener('fullscreenchange',f);document.addEventListener('webkitfullscreenchange',f);
    return ()=>{document.removeEventListener('fullscreenchange',f);document.removeEventListener('webkitfullscreenchange',f);};},[]);
  if(!canFullscreen())return null;
  const label=tr(on?'Выйти из полного экрана':'На весь экран');
  return <button type="button" className="ui-round" title={label} aria-label={label} data-testid="iso-fullscreen" onClick={()=>toggleFullscreen()}>{on?<Minimize/>:<Maximize/>}</button>;
}

function Range({label,value,min=0,max=1,step=.05,onChange}:{label:string;value:number;min?:number;max?:number;step?:number;onChange:(value:number)=>void}){
  return <label className="ui-row"><span>{tr(label)}</span><input type="range" min={min} max={max} step={step} value={value} style={{'--k':(value-min)/(max-min)} as CSSProperties} onChange={e=>onChange(e.currentTarget.valueAsNumber)}/><output>{Math.round(value*100)}%</output></label>;
}
function Switch({label,on,onChange,note}:{label:string;on:boolean;onChange:(value:boolean)=>void;note?:string}){
  return <label className="ui-row"><span>{tr(label)}{note&&<small>{tr(note)}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={e=>onChange(e.currentTarget.checked)}/></label>;
}
function Choice<V extends string>({label,value,list,onChange,note}:{label:string;value:V;list:readonly (readonly [V,string])[];onChange:(v:V)=>void;note?:string}){
  return <div className="ui-row"><span>{tr(label)}{note&&<small>{tr(note)}</small>}</span><div className="ui-choice" role="radiogroup" aria-label={tr(label)}>{list.map(([v,t])=><button key={v} type="button" role="radio" aria-checked={v===value} onClick={()=>onChange(v)}>{tr(t)}</button>)}</div></div>;
}
const PARTS=[['picture','Изображение'],['sound','Звук'],['comfort','Удобство']] as const;
export function Options({settings,act}:{settings:Settings;act:Act}){
  const [part,setPart]=useState<typeof PARTS[number][0]>('picture'),patch=(value:Partial<Settings>)=>act({type:'settings',patch:value});
  return <div className="ui-cols">
    <nav className="ui-panel ui-list" aria-label={tr('Разделы настроек')}>{PARTS.map(([id,t])=><button key={id} type="button" aria-current={id===part} data-testid={'ui-part-'+id} onClick={()=>setPart(id)}>{tr(t)}</button>)}</nav>
    <div className="ui-panel ui-grow ui-rows" key={part}>
      {part==='picture'&&<>
        <Choice label="Качество" note="Применится, когда закроете настройки" value={settings.quality} list={[['low','Низкое'],['medium','Среднее'],['high','Высокое']]} onChange={quality=>patch({quality})}/>
        <Range label="Чёткость картинки" value={settings.scale} min={.55} max={1} onChange={scale=>patch({scale})}/>
        <Switch label="Тени" on={settings.shadows} onChange={shadows=>patch({shadows})}/>
        <Switch label="Дождь и пыль" on={settings.ambient} onChange={ambient=>patch({ambient})}/></>}
      {part==='sound'&&<>
        <Range label="Общая громкость" value={settings.volume} onChange={volume=>patch({volume})}/><Range label="Окружение" value={settings.ambience} onChange={ambience=>patch({ambience})}/>
        <Range label="Шаги и предметы" value={settings.effects} onChange={effects=>patch({effects})}/><Range label="Меню" value={settings.ui} onChange={ui=>patch({ui})}/></>}
      {part==='comfort'&&<>
        <Choice label="Язык" value={settings.lang} list={[['auto','Как в браузере'],['ru','Русский'],['en','English']]} onChange={lang=>patch({lang})}/>
        <Switch label="Покачивание камеры при ходьбе" on={settings.motion} onChange={motion=>patch({motion})}/><Switch label="Меньше мерцания" on={settings.reducedFlicker} onChange={reducedFlicker=>patch({reducedFlicker})}/>
        <Switch label="Отмечать предметы точками" on={settings.hints} onChange={hints=>patch({hints})}/><Range label="Размер текста" value={settings.textScale} min={.8} max={1.5} onChange={textScale=>patch({textScale})}/></>}
    </div>
  </div>;
}

type Bind=keyof Settings['keys'];
const BINDS:readonly (readonly [Bind,string])[]=[['up','Вперёд'],['down','Назад'],['left','Влево'],['right','Вправо'],['sprint','Бег'],['crouch','Присесть'],['jump','Прыжок'],['interact','Взять, открыть, подойти'],['light','Лампа']];
const FIXED:readonly (readonly [string,string])[]=[['B','Сменить батарею'],['Tab','Сумка'],['Esc','Меню'],['ЛКМ','Бросить предмет в руках']];
/** Every key of the game on one page; the ones that can be changed are buttons. On a phone it tells what the fingers do. */
export function Controls({settings,act}:{settings:Settings;act:Act}){
  const [capture,setCapture]=useState<Bind|null>(null),[error,setError]=useState('');
  const patch=(value:Partial<Settings>)=>act({type:'settings',patch:value});
  if(isTouch())return <div className="ui-panel ui-rows">{[['Левый палец','Двигает героя: коснитесь левой половины экрана и ведите'],['Правый палец','Поворачивает взгляд'],['Кнопка с рукой','Появляется рядом с тем, что можно взять, открыть или включить'],['Кнопки справа','Лампа, бег, прыжок, присесть, смена батареи']].map(([a,b])=><div className="ui-row" key={a}><span>{tr(a!)}<small>{tr(b!)}</small></span></div>)}
    <Range label="Скорость взгляда" value={settings.sensitivity} min={.3} max={2.5} onChange={sensitivity=>patch({sensitivity})}/><Switch label="Перевернуть взгляд по вертикали" on={settings.invert} onChange={invert=>patch({invert})}/></div>;
  const bind=(e:KeyboardEvent<HTMLButtonElement>,key:Bind)=>{
    if(capture!==key)return;e.preventDefault();e.stopPropagation();
    if(e.code==='Escape'||e.code==='Tab'){setCapture(null);setError('');return;}
    if(e.code==='KeyB'||!(/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right))$/).test(e.code)){setError(tr('Эту клавишу назначить нельзя.'));return;}
    const other=BINDS.find(([id])=>id!==key&&settings.keys[id]===e.code);if(other){setError(tr('Клавиша уже занята: ')+tr(other[1])+'.');return;}
    patch({keys:{...settings.keys,[key]:e.code}});setCapture(null);setError('');
  };
  return <div className="ui-cols">
    <div className="ui-panel ui-grow ui-rows"><small className="ui-label">{error||tr('Нажмите на клавишу справа, чтобы назначить другую')}</small><div className="ui-binds">{BINDS.map(([id,t])=><div className="ui-row" key={id}><span>{tr(t)}</span>
      <button type="button" className="ui-key" data-testid={`iso-key-${id}`} data-capture={capture===id} aria-label={tr(t)} onClick={()=>{setCapture(capture===id?null:id);setError('');}} onKeyDown={e=>bind(e,id)} onBlur={()=>{if(capture===id){setCapture(null);setError('');}}}>{capture===id?'…':keyLabel(settings.keys[id])}</button></div>)}
      {FIXED.map(([k,t])=><div className="ui-row" key={k}><span>{tr(t)}</span><Key>{tr(k)}</Key></div>)}</div></div>
    <div className="ui-panel ui-side ui-rows"><small className="ui-label">{tr('Мышь')}</small><Range label="Скорость" value={settings.sensitivity} min={.3} max={2.5} onChange={sensitivity=>patch({sensitivity})}/><Switch label="Перевернуть по вертикали" on={settings.invert} onChange={invert=>patch({invert})}/>
      <p className="ui-note">{tr('За компьютером мышь двигает курсор на экране, щелчок нажимает.')}</p></div>
  </div>;
}

/** Drawings of the things in the bag. */
function Glyph({id}:{id:string}){
  const line={fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'} as const,soft={fill:'currentColor',opacity:.14} as const;
  switch(id){
    case 'camera':return <svg viewBox="0 0 64 64" aria-hidden="true"><path {...soft} d="M8 24h34v24H8z"/><rect {...line} x="8" y="24" width="34" height="24" rx="4"/><path {...line} d="M42 32l12-6v20l-12-6M14 24v-5h14l4 5"/><circle {...line} cx="19" cy="36" r="5"/><path {...line} d="M30 32h6M30 38h6"/></svg>;
    case 'fuse':return <svg viewBox="0 0 64 64" aria-hidden="true"><path {...soft} d="M20 22h24v20H20z"/><rect {...line} x="20" y="22" width="24" height="20" rx="3"/><path {...line} d="M20 27h-6v10h6M44 27h6v10h-6M14 32H6M50 32h8M27 22v20M37 22v20"/></svg>;
    case 'battery':return <svg viewBox="0 0 64 64" aria-hidden="true"><path {...soft} d="M20 16h24v14H20z"/><rect {...line} x="20" y="16" width="24" height="40" rx="3"/><path {...line} d="M20 30h24M26 16v-6h4v6M36 16v-5h4v5M29 43h6M32 40v6"/></svg>;
    case 'switchKey':return <svg viewBox="0 0 64 64" aria-hidden="true"><circle {...line} cx="22" cy="20" r="9"/><path {...line} d="M28 27l22 24M42 42l5-5M48 49l4-4"/><path {...soft} d="M8 32l12-3 3 12-12 4z"/><path {...line} d="M19 28L8 32l3 13 12-4-2-9"/></svg>;
    case 'tape':return <svg viewBox="0 0 64 64" aria-hidden="true"><path {...soft} d="M8 18h48v28H8z"/><rect {...line} x="8" y="18" width="48" height="28" rx="3"/><rect {...line} x="16" y="25" width="32" height="13" rx="2"/><circle {...line} cx="23" cy="31.500" r="3"/><circle {...line} cx="41" cy="31.500" r="3"/></svg>;
    default:return <svg viewBox="0 0 64 64" aria-hidden="true"><path {...line} d="M16 8h22l10 10v38H16z"/></svg>;
  }
}
export type ClothItem={id:string;glyph:string;name:string;description:string;count?:number};
/** The bag, put down on the floor and opened. */
export function Bag({items,save}:{items:ClothItem[];save:ZoneSave}){
  const [selection,select]=useState<string|null>(null),item=items.find(i=>i.id===selection)??items[0];
  const tapes=TAPES_TEXT.map((t,i)=>({n:i+1,t,has:save.taken.includes('tape'+(i+1))}));
  return <div className="ui-cols">
    <div className="ui-panel ui-grow"><div className="ui-grid">{items.map(it=><button type="button" key={it.id} aria-pressed={it.id===item?.id} onClick={()=>select(it.id)}><Glyph id={it.glyph}/><span>{tr(it.name)}</span>{it.count!==undefined&&<b>{it.count}</b>}</button>)}</div></div>
    {item&&<div className="ui-panel ui-side ui-scroll"><p className="ui-lead">{tr(item.name)}</p><p className="ui-text">{tr(item.description)}</p>
      {item.glyph==='camera'&&<dl className="ui-facts"><div><dt>{tr('Заряд')}</dt><dd>{Math.round(save.charge)}%</dd></div></dl>}
      {item.glyph==='tape'&&<ol className="ui-tapes">{tapes.map(t=><li key={t.n} data-has={t.has}><b>{t.n}</b><span>{t.has?tr(t.t):tr('не найдена')}</span></li>)}</ol>}</div>}
  </div>;
}

/** Where a model comes from. Yandex Games allows no links out of the game, so there it is only named. */
function Source({href,name}:{href:string;name?:string}){
  if(!href)return name?<>{name}</>:<> (Sketchfab)</>;
  const link=<a href={href} target="_blank" rel="noreferrer">{name??'Sketchfab'}</a>;return name?link:<> ({link})</>;
}
const S=(id:string)=>YANDEX?'':'https://sketchfab.com/3d-models/'+id;
export function CreditsText(){
  return <div className="ui-panel ui-scroll ui-credits"><p className="ui-lead">100GATE</p>
    <p>{tr('Место действия вымышлено. Любые совпадения случайны.')}</p>
    <dl><dt>{tr('Модели и текстуры города')}</dt><dd>Poly Haven, ambientCG (CC0); {tr('собственные модели 100GATE')}</dd>
      <dt>{tr('Вступление')}</dt><dd lang="en">Car Generic Hatchback GameReady with interior, Kinetic Vehicles<Source href={S('car-generic-hatchback-gameready-with-interior-9d21deaa0174412283965baf323133a1')}/>, Sketchfab Standard licence. Large Camping BackPack, Sebastian Webster<Source href={S('large-camping-backpack-freegameready-a7086b50dae84706b81bb3ce14ad9094')}/>, CC BY 4.0. Rigged T-Pose Human Male w 50 Face Blendshapes, Mike Alger<Source href={S('rigged-t-pose-human-male-w-50-face-blendshapes-cc7e4596bcd145208a6992c757854c07')}/>, CC BY 4.0, changed: the driver's arms.</dd>
      <dt>{tr('Звук')}</dt><dd lang="en">{"Fantozzi's Footsteps, Fantozzi; Door Set, qubodup; 100 CC0 metal and wood SFX, rubberduck; Different steps, TinyWorlds; mechanical sounds, BMacZero; Horror ambience, Joth; wind, Luke.RUSTLTD; rain, Ylmir (CC0). Footsteps on different surfaces, congusbongus, CC BY 3.0, from recordings by swuing, Eelke, ceberation and EminYILDIRIM (CC BY 3.0) and Ali_6868 (CC0); cut and levelled."}</dd>
      <dt>{tr('Шрифты')}</dt><dd lang="en">Inter, The Inter Project Authors, SIL OFL 1.1. DejaVu Sans Mono, Bitstream Vera licence.</dd>
      <dt>{tr('Программы')}</dt><dd lang="en">Three.js, Rapier{YANDEX?'':', N8AO, postprocessing'}, React, Blender</dd></dl></div>;
}

export function Ending({id,save,seen,again,title}:{id:EndingId;save:ZoneSave;seen:readonly EndingId[];again:()=>void;title:()=>void}){
  const e=ENDINGS[id],all=Object.keys(ENDINGS).length;
  return <div className="ui-end" role="dialog" aria-label={tr(e.title)} data-testid="zone-end" data-ending={id}>
    <small>{tr('Концовка')} {seen.length} / {all}</small><h2>{tr(e.title)}</h2><p>{tr(e.text)}</p>
    <p className="ui-end-hint">{id==='loop'?tr('Можно вернуться и уйти иначе. В журнале на пульте об этом написано.'):id==='dark'?`${tr('Плёнки оператора')}: ${tapesFound(save)} / ${TAPE_COUNT}. ${tr('Соберите все шесть, чтобы узнать, чем кончилось.')}`:tr('Спасибо, что дошли до конца.')}</p>
    <div>{id!=='tapes'&&<Button main onClick={again} testId="zone-again">{tr('Вернуться на площадь')}</Button>}<Button main={id==='tapes'} onClick={title}>{tr('В главное меню')}</Button></div></div>;
}
