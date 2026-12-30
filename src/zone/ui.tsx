import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import type {UIAction} from './settings';
import {canFullscreen,enterFullscreen,isFullscreen,toggleFullscreen} from '../platform';
import {PRESS_TIME,TAPES,titleMenu,type TapeAction} from './titleMenu';
import {isTouch,Key} from '../loop/Menu';
import {tr} from './lang';
import {drawOrder} from '../loop/paper';
import type {Shift} from '../loop/gates';
import './ui.css';

/** What lies over the running game: the signs of the camera, the hints, the buttons for fingers, the tapes of the title. The menu is loop/Menu.tsx. */
type Act=(action:UIAction)=>void;
export type Mark={id:string;label:string;verb:string;x:number;y:number;aimed:boolean;/** the key has to be held */hold?:boolean};
export function Hints({list,className=''}:{list:readonly (readonly [string,string])[];className?:string}){
  return <p className={'ui-hints '+className}>{list.map(([k,t])=><span key={k+t}><Key>{k}</Key>{t}</span>)}</p>;
}

/** The camera's own signs: it is recording, for how long, and how much current is left. */
/** the order of the shift, held before the eyes: no hands are seen, the paper comes up from below */
export function Sheet({up,shift}:{up:boolean;shift:Shift}){
  const c=useRef<HTMLCanvasElement>(null);useEffect(()=>{if(up&&c.current)drawOrder(c.current,shift,Math.min(2,window.devicePixelRatio||1));},[up,shift]);
  return <canvas ref={c} className="ui-sheet" data-up={up} data-testid="order-sheet" aria-label={tr('Наряд')}/>;
}
export function CamOverlay({charge,rec,pulse=0,fear=0}:{charge:number;/** beats a minute from the bracelet on his wrist; 0: not shown */pulse?:number;fear?:number;/** seconds recorded: they live in the save, so no menu can lose them */rec:number}){
  const t=Math.floor(rec);
  const p=(n:number)=>String(n).padStart(2,'0'),c=Math.max(0,Math.min(100,charge));
  return <div className="ui-cam" aria-hidden="true">
    <span className="ui-cam-rec"><i/>REC {p(Math.floor(t/3600))}:{p(Math.floor(t/60)%60)}:{p(t%60)}</span>
    {pulse>0&&<span className="ui-cam-pulse" data-high={fear>=50}>{tr('ПУЛЬС')} {pulse}</span>}
    <span className="ui-cam-bat" data-low={c<=24}><b>{[0,1,2,3].map(i=><i key={i} data-on={c>i*25}/>)}</b>{Math.round(c)}%</span>
  </div>;
}

/** The tapes on the operator's console are the menu (titleMenu.ts); these are the buttons that lie over them. */
export function Title({saved,act,covered,motion}:{saved:boolean;act:Act;covered:boolean;motion:boolean}){
  const nav=useRef<HTMLElement>(null),timer=useRef(0),[pressed,setPressed]=useState<TapeAction|null>(null);
  titleMenu.saved=saved;
  useEffect(()=>()=>{window.clearTimeout(timer.current);titleMenu.hover=titleMenu.press=null;},[]);
  // back from the menu: the tape goes back into the stack
  useEffect(()=>{if(!covered&&(titleMenu.press==='settings'||titleMenu.press==='credits'||titleMenu.press==='start')){titleMenu.press=null;setPressed(null);}},[covered]);
  const run=(id:TapeAction)=>{if(id==='story')window.setTimeout(()=>{titleMenu.press=null;setPressed(null);},400);act(id==='settings'||id==='credits'?{type:'panel',panel:id}:{type:id});};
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
    <h1><img src="./assets/loop/menu/logo.webp" alt="100GATE" draggable={false}/></h1>
    <nav ref={nav} aria-label={tr('Главное меню')} onKeyDown={keys}>
      {TAPES.filter(t=>(t.id!=='continue'||saved)&&(t.id!=='fullscreen'||canFullscreen())).map(t=>
        <button key={t.id} type="button" className="ui-tape" data-testid={t.id==='settings'?'iso-title-settings':t.id==='credits'?'iso-credits-open':'iso-'+t.id}
          style={{left:`var(--tape-${t.id}-x)`,top:`var(--tape-${t.id}-y)`,width:`var(--tape-${t.id}-w)`,height:`var(--tape-${t.id}-h)`,transform:t.id==='credits'?'rotate(var(--tape-credits-r))':undefined}}
          onPointerEnter={()=>{titleMenu.hover=t.id;}} onPointerLeave={()=>off(t.id)} onFocus={()=>{titleMenu.hover=t.id;}} onBlur={()=>off(t.id)}
          onClick={()=>choose(t.id)}><span>{tr(t.label)}</span></button>)}
    </nav>
  </section>;
}

/** Signs cut out of tin, like the letters. */
const SIGNS:Record<string,string>={
  hand:'M9 3h3v8H9zM13 2h3v9h-3zM17 3h3v8h-3zM21 6h3v11l-4 7H11l-6-9 3-2 3 3h13z',
  battery:'M9 3h4v3H9zM16 3h4v3h-4zM6 7h17v7H6zM6 15h17v10H6z',
  lamp:'M2 10h12v8H2zM15 9l5-3v16l-5-3zM22 13h5v2h-5zM21 7l4-3 1 2-4 3zM21 21l4 3 1-2-4-3z',
  run:'M3 5h5l7 9-7 9H3l7-9zM14 5h5l7 9-7 9h-5l7-9z',jump:'M14 3l9 9h-5v2h-8v-2H5zM10 16h8v3h-8zM10 21h8v3h-8z',crouch:'M5 4h5l4 5 4-5h5l-9 10zM5 14h5l4 5 4-5h5l-9 10z',
  sheet:'M6 2h16v24H6zM9 7v2h10V7zM9 12v2h10v-2zM9 17v2h6v-2z',film:'M3 8h15v13H3zM19 12l7-4v13l-7-4zM5 4h7v3H5z',lungs:'M13 2h2v10h-2zM11 8v15l-7 3-1-5 4-10zM17 8v15l7 3 1-5-4-10z',
  phone:'M8 2h12v24H8zM10 6v13h8V6zM12 21v2h4v-2z',charm:'M12 2h4v7h6v4h-6v13h-4V13H6V9h6z',
  pause:'M7 5h5v18H7zM16 5h5v18h-5z',bag:'M9 2h10v4h-3V5h-4v1H9zM5 7h8v8H5zM15 7h8v8h-8zM5 17h18v8H5z',full:'M3 3h8v3H6v5H3zM17 3h8v8h-3V6h-5zM3 17h3v5h5v3H3zM22 17h3v8h-8v-3h5z',
};
const Icon=({id}:{id:string})=><svg viewBox="0 0 28 28" aria-hidden="true"><path d={SIGNS[id]}/></svg>;
/** Landscape touch layer: left thumb moves (a stick appears where it lands), right thumb looks, and on the right a big contextual USE button
 * (it shows what is in front of you), light, jump, run and crouch. */
export function TouchControls({act,light,hint,spare,paper,sheet,lungs,breathing,cross,raised,out}:{act:Act;/** the camera is before his eyes */raised?:boolean;/** he has the cross; what is in his hands */cross:boolean;out?:{phone?:boolean;cross?:boolean};light:boolean;/** there is an order to look at; it is up */paper:boolean;sheet:boolean;/** he is frightened: breathing is offered */lungs:boolean;breathing:boolean;hint:string;/** a spare battery is worth putting in now */spare:boolean}){
  const stick=useRef<{id:number;ox:number;oy:number}|null>(null),look=useRef<{id:number;x:number;y:number;t:number;far:number}|null>(null),press=useRef(0);
  /** a short touch takes the thing or puts it away, a long one holds it before him */
  const held=(what:'phone'|'charm',is:boolean)=>{const on:UIAction=what==='phone'?{type:'film',on:true}:{type:'show',on:true},off:UIAction=what==='phone'?{type:'film',on:false}:{type:'show',on:false};const end=()=>{if(press.current===-1)act(off);else if(press.current){clearTimeout(press.current);act({type:'hand',what});}press.current=0;};
    return{onPointerDown:()=>{press.current=window.setTimeout(()=>{press.current=-1;if(!is)act({type:'hand',what});act(on);},240);},onPointerUp:end,onPointerCancel:end};};
  const [knob,setKnob]=useState<{x:number;y:number;dx:number;dy:number}|null>(null);
  const [run,setRun]=useState(false),[crouch,setCrouch]=useState(false);
  const down=(e:React.PointerEvent)=>{
    if((e.target as HTMLElement).closest('button'))return;
    const half=e.currentTarget.getBoundingClientRect().width*.45;
    if(e.clientX<half&&!stick.current){stick.current={id:e.pointerId,ox:e.clientX,oy:e.clientY};setKnob({x:e.clientX,y:e.clientY,dx:0,dy:0});}
    else if(!look.current)look.current={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,far:0};
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move=(e:React.PointerEvent)=>{
    const s=stick.current,l=look.current;
    if(s&&e.pointerId===s.id){
      const R=52;let dx=e.clientX-s.ox,dy=e.clientY-s.oy;const m=Math.hypot(dx,dy);
      if(m>R){dx*=R/m;dy*=R/m;}
      setKnob({x:s.ox,y:s.oy,dx,dy});act({type:'touch',move:{x:dx/R,z:dy/R}});
    }else if(l&&e.pointerId===l.id){
      act({type:'touch',look:{dx:e.clientX-l.x,dy:e.clientY-l.y}});l.far+=Math.abs(e.clientX-l.x)+Math.abs(e.clientY-l.y);l.x=e.clientX;l.y=e.clientY;
    }
  };
  const up=(e:React.PointerEvent)=>{
    if(stick.current?.id===e.pointerId){stick.current=null;setKnob(null);act({type:'touch',move:{x:0,z:0}});}
    const l=look.current;if(l?.id===e.pointerId){look.current=null;if(l.far<8&&e.timeStamp-l.t<260)act({type:'app'});}
  };
  return <div className="ui-touch" data-testid="iso-touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    {knob?<div className="ui-stick" style={{left:knob.x,top:knob.y}}><b><i style={{transform:`translate(${knob.dx}px,${knob.dy}px)`}}/></b></div>:<div className="ui-stick idle"><b><i/></b></div>}
    {raised&&<button type="button" className="ui-touch-snap" data-testid="touch-snap" aria-label={tr('Снимок')} onPointerDown={()=>act({type:'snap'})}><i/></button>}
    <button type="button" className="ui-touch-use" data-show={!!hint&&!raised} aria-label={hint||tr('Взаимодействовать')} onClick={()=>act({type:'interact'})}><Icon id="hand"/><span>{hint||'—'}</span></button>
    <button type="button" className="ui-touch-film" aria-label={tr('Камера')} onPointerDown={()=>act({type:'film',on:true})} onPointerUp={()=>act({type:'film',on:false})} onPointerCancel={()=>act({type:'film',on:false})}><Icon id="film"/></button>
    <button type="button" className="ui-touch-film ui-touch-phone" data-testid="touch-phone" aria-label={tr('Прибор')} aria-pressed={!!out?.phone} {...held('phone',!!out?.phone)}><Icon id="phone"/></button>
    {cross&&<button type="button" className="ui-touch-film ui-touch-charm" data-testid="touch-charm" aria-label={tr('Крест')} aria-pressed={!!out?.cross} {...held('charm',!!out?.cross)}><Icon id="charm"/></button>}
    <div className="ui-touch-pad">
      {spare&&<button type="button" aria-label={tr('Сменить батарею')} onClick={()=>act({type:'battery'})}><Icon id="battery"/></button>}
      {(lungs||breathing)&&<button type="button" aria-label={tr('Дышать')} aria-pressed={breathing} onPointerDown={()=>act({type:'breathe',on:true})} onPointerUp={()=>act({type:'breathe',on:false})} onPointerCancel={()=>act({type:'breathe',on:false})}><Icon id="lungs"/></button>}
      {paper&&<button type="button" aria-label={tr('Наряд')} aria-pressed={sheet} onClick={()=>act({type:'order'})}><Icon id="sheet"/></button>}
      <button type="button" aria-label={tr('Лампа')} aria-pressed={light} onClick={()=>act({type:'torch'})}><Icon id="lamp"/></button>
      <button type="button" aria-label={tr('Бег')} aria-pressed={run} onClick={()=>{setRun(!run);act({type:'touch',sprint:!run});}}><Icon id="run"/></button>
      <button type="button" aria-label={tr('Прыжок')} onPointerDown={()=>act({type:'touch',jump:true})}><Icon id="jump"/></button>
      <button type="button" aria-label={tr('Присесть')} aria-pressed={crouch} onClick={()=>{setCrouch(!crouch);act({type:'touch',crouch:!crouch});}}><Icon id="crouch"/></button>
    </div>
  </div>;
}

/** The corner of a phone: the bag, the pause, the whole screen. */
export function Corner({act}:{act:Act}){
  return <nav className="ui-corner" aria-label={tr('Меню')}>
    <button type="button" aria-label={tr('Сумка')} onClick={()=>act({type:'panel',panel:'inventory'})}><Icon id="bag"/></button>
    {canFullscreen()&&!isFullscreen()&&<button type="button" aria-label={tr('На весь экран')} data-testid="iso-fullscreen" onClick={()=>toggleFullscreen()}><Icon id="full"/></button>}
    <button type="button" aria-label={tr('Пауза')} onClick={()=>act({type:'panel',panel:'pause'})}><Icon id="pause"/></button></nav>;
}

/** A quiet dot where a thing can be used; what is meant now is named under the middle of the view, beside its key. */
export function Markers({list}:{list:Mark[]}){return <>{list.filter(m=>!m.aimed).map(m=><i key={m.id} className="ui-dot" style={{left:m.x*100+'%',top:m.y*100+'%'}} aria-hidden="true"/>)}</>;}
export function Prompt({k,label,verb,hold=0,holds=false}:{k:string;label:string;verb:string;/** 0..1 while the key is held */hold?:number;holds?:boolean}){
  return <p className="ui-prompt" style={{'--k':hold} as CSSProperties} data-hold={hold>0}><Key>{k}</Key><span>{verb||label}</span>{!!verb&&!!label&&<em>{label}</em>}{holds&&<em>({tr('удерживать')})</em>}</p>;
}
