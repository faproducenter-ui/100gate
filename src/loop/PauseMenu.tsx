import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent,type ReactNode} from 'react';
import {createStill,type StillLook} from './still';
import {DEFAULTS,type Settings} from '../zone/settings';
import {canFullscreen,isFullscreen,toggleFullscreen} from '../platform';
import {tr} from '../zone/lang';
import './menu.css';

/** The menu of the pause: words on the left over the stopped frame, what they open on the right. `look` is one of the three the author chooses from (docs/menu). */
export type MenuLook='tape'|'stencil'|'hand';
export type MenuItem='resume'|'task'|'settings'|'controls'|'title';
const ITEMS:readonly (readonly [MenuItem,string])[]=[['resume','Продолжить'],['task','Задание'],['settings','Настройки'],['controls','Управление'],['title','В главное меню']];
const LOOKS:Record<MenuLook,StillLook>={tape:{reach:.66,deep:.965,gain:1},stencil:{reach:.80,deep:.985,gain:.82},hand:{reach:.60,deep:.93,gain:.92}};

function Backdrop({frame,look,calm,bright}:{frame:HTMLCanvasElement|HTMLImageElement;look:MenuLook;calm:boolean;bright:number}){
  const ref=useRef<HTMLCanvasElement>(null),b=useRef(bright);b.current=bright;
  useEffect(()=>{const c=ref.current!,s=createStill(c,frame,LOOKS[look],{calm,bright:()=>b.current});if(!s)return;let id=0;const t0=performance.now();
    const size=()=>s.resize(Math.min(1920,Math.round(c.clientWidth*Math.min(devicePixelRatio,1.5))),Math.round(c.clientHeight*Math.min(1920/c.clientWidth,Math.min(devicePixelRatio,1.5))));
    let last=-1;const step=(now:number)=>{id=requestAnimationFrame(step);const t=(now-t0)/1000;if(t>.4&&now-last<40)return;last=now;s.draw(Math.max(0,t));};   // film runs at 24, the jerk at full speed
    size();s.draw(0);id=requestAnimationFrame(step);addEventListener('resize',size);return()=>{cancelAnimationFrame(id);removeEventListener('resize',size);s.dispose();};
  },[frame,look,calm]);
  return <canvas ref={ref} className="pm-still" aria-hidden="true"/>;
}

/** ‹ value › */
function Pick<V extends string>({label,value,list,onChange}:{label:string;value:V;list:readonly (readonly [V,string])[];onChange:(v:V)=>void}){
  const i=Math.max(0,list.findIndex(([v])=>v===value)),go=(d:number)=>onChange(list[(i+d+list.length)%list.length]![0]);
  return <div className="pm-row" role="group" aria-label={tr(label)} tabIndex={0} onKeyDown={e=>{const d=e.key==='ArrowRight'||e.key==='Enter'?1:e.key==='ArrowLeft'?-1:0;if(d){e.preventDefault();go(d);}}}>
    <span>{tr(label)}</span><span className="pm-pick"><button type="button" tabIndex={-1} aria-label={tr('Назад')} onClick={()=>go(-1)}>‹</button><b>{tr(list[i]![1])}</b><button type="button" tabIndex={-1} aria-label={tr('Вперёд')} onClick={()=>go(1)}>›</button></span></div>;
}
function Tick({label,on,onChange}:{label:string;on:boolean;onChange:(v:boolean)=>void}){
  return <label className="pm-row"><span>{tr(label)}</span><input type="checkbox" checked={on} onChange={e=>onChange(e.currentTarget.checked)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();onChange(!on);}}}/></label>;
}
/** a thin line with marks and a needle, like the tracking of a recorder */
function Line({label,value,min=0,max=1,step=.05,onChange,children}:{label:string;value:number;min?:number;max?:number;step?:number;onChange:(v:number)=>void;children?:ReactNode}){
  return <label className="pm-row pm-line"><span>{tr(label)}</span>{children}<input type="range" min={min} max={max} step={step} value={value} style={{'--k':(value-min)/(max-min)} as CSSProperties} onChange={e=>onChange(e.currentTarget.valueAsNumber)}/><output>{Math.round(value*100)}</output></label>;
}
export type MenuSettings=Settings&{bright:number};
export function MenuOptions({settings,patch,back,licences}:{settings:MenuSettings;patch:(v:Partial<MenuSettings>)=>void;back:()=>void;licences:()=>void}){
  const [full,setFull]=useState(isFullscreen);useEffect(()=>{const f=()=>setFull(isFullscreen());document.addEventListener('fullscreenchange',f);return()=>document.removeEventListener('fullscreenchange',f);},[]);
  const s=settings;
  return <><div className="pm-scroll">
    <h3>{tr('Изображение')}</h3>
    {canFullscreen()&&<Tick label="На весь экран" on={full} onChange={()=>toggleFullscreen()}/>}
    <Pick label="Качество" value={s.quality} list={[['low','Низкое'],['medium','Среднее'],['high','Высокое']]} onChange={quality=>patch({quality})}/>
    <Line label="Яркость" value={s.bright} min={.7} max={1.4} onChange={bright=>patch({bright})}><i className="pm-shade" style={{'--b':s.bright} as CSSProperties} title={tr('Силуэт должен быть едва виден')}/></Line>
    <Line label="Чёткость картинки" value={s.scale} min={.55} max={1} onChange={scale=>patch({scale})}/>
    <Tick label="Тени" on={s.shadows} onChange={shadows=>patch({shadows})}/><Tick label="Дождь и пыль" on={s.ambient} onChange={ambient=>patch({ambient})}/>
    <h3>{tr('Звук')}</h3>
    <Line label="Общая громкость" value={s.volume} onChange={volume=>patch({volume})}/><Line label="Окружение" value={s.ambience} onChange={ambience=>patch({ambience})}/>
    <Line label="Шаги и предметы" value={s.effects} onChange={effects=>patch({effects})}/><Line label="Меню" value={s.ui} onChange={ui=>patch({ui})}/>
    <h3>{tr('Удобство')}</h3>
    <Pick label="Язык" value={s.lang} list={[['auto','Как в браузере'],['ru','Русский'],['en','English']]} onChange={lang=>patch({lang})}/>
    <Line label="Размер текста" value={s.textScale} min={.8} max={1.5} onChange={textScale=>patch({textScale})}/>
    <Tick label="Покачивание камеры при ходьбе" on={s.motion} onChange={motion=>patch({motion})}/><Tick label="Меньше мерцания" on={s.reducedFlicker} onChange={reducedFlicker=>patch({reducedFlicker})}/>
    <Tick label="Отмечать предметы точками" on={s.hints} onChange={hints=>patch({hints})}/>
    <button type="button" className="pm-row pm-quiet" onClick={licences}>{tr('Лицензии')}</button></div>
    <footer><button type="button" onClick={()=>patch({...DEFAULTS,bright:1,keys:s.keys})}>{tr('Сбросить')}</button><button type="button" onClick={back}>{tr('Назад')}</button></footer></>;
}

export function PauseMenu({frame,look,goal,open,calm,settings,patch,choose,licences}:{frame:HTMLCanvasElement|HTMLImageElement;look:MenuLook;goal:string;open:MenuItem|null;calm:boolean;settings:MenuSettings;patch:(v:Partial<MenuSettings>)=>void;choose:(i:MenuItem|null)=>void;licences:()=>void}){
  const [at,setAt]=useState(open?ITEMS.findIndex(([i])=>i===open):0),nav=useRef<HTMLElement>(null);
  useEffect(()=>{if(!open)nav.current?.querySelectorAll('button')[at]?.focus({preventScroll:true});},[open]);
  const keys=(e:KeyboardEvent)=>{const d=e.key==='ArrowDown'||e.code==='KeyS'?1:e.key==='ArrowUp'||e.code==='KeyW'?-1:0;
    if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();choose(null);return;}
    if(!d)return;e.preventDefault();e.stopPropagation();
    if(open&&(e.target as HTMLElement).closest('.pm-panel')){const all=[...document.querySelectorAll<HTMLElement>('.pm-panel .pm-row[tabindex],.pm-panel input,.pm-panel .pm-quiet,.pm-panel footer button')],i=all.indexOf(document.activeElement as HTMLElement);all[(i+d+all.length)%all.length]?.focus();return;}
    const i=(at+d+ITEMS.length)%ITEMS.length;setAt(i);nav.current?.querySelectorAll('button')[i]?.focus({preventScroll:true});};
  return <div className="pm" data-look={look} data-calm={calm} data-open={open??''} role="dialog" aria-modal="true" aria-label={tr('Пауза')} onKeyDown={keys} style={{'--ts':settings.textScale} as CSSProperties}>
    <Backdrop frame={frame} look={look} calm={calm} bright={settings.bright}/>
    <img className="pm-logo" src="./assets/loop/menu/logo.webp" alt="100GATE" draggable={false}/>
    <nav ref={nav} className="pm-list">{ITEMS.map(([id,t],i)=><button key={id} type="button" data-on={i===at} tabIndex={i===at?0:-1} style={{'--s':`url(./assets/loop/menu/stroke${i%4+1}.webp)`} as CSSProperties} onPointerEnter={()=>{if(!open)setAt(i);}} onFocus={()=>setAt(i)} onClick={()=>{setAt(i);choose(id);}}><span>{tr(t)}</span></button>)}</nav>
    <p className="pm-goal">{tr(goal)}</p>
    {look==='tape'&&!open&&<p className="pm-osd" aria-hidden="true"><b/><b/>{tr('Пауза')}</p>}
    {open==='settings'&&<section className="pm-panel" aria-label={tr('Настройки')}><MenuOptions settings={settings} patch={patch} back={()=>choose(null)} licences={licences}/></section>}
  </div>;
}
