import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {CASES,MARKS} from './evidence';
import {isTouch,Key} from './Menu';
import {ROOM,clock,shiftOf,used,type Album,type Photo} from './photos';
import {tr} from '../zone/lang';
import './photos.css';

/** The picture itself comes from the browser's store: a moment later than the print. */
export function usePicture(album:Album|undefined,n:number|undefined){
  const [url,put]=useState<string|undefined>(undefined);
  useEffect(()=>{if(!album||n===undefined)return;let off=false,made:string|undefined;void album.get(n).then(b=>{if(off||!b)return;put(made=URL.createObjectURL(b));});return()=>{off=true;put(undefined);if(made)URL.revokeObjectURL(made);};},[album,n]);
  return url;
}
const lean=(n:number)=>((n*7919%13)-6)*.35;
export function Print({album,photo,big,onOpen}:{album:Album|undefined;photo:Photo;big?:boolean;onOpen?:()=>void}){
  const url=usePicture(album,photo.n),inner=<><span className="print-face">{url&&<img src={url} alt={tr('Снимок')+' '+photo.n} draggable={false}/>}</span><span className="print-edge"><b>№ {photo.n}</b>{clock(photo.t)}</span></>;
  return onOpen?<button type="button" className="print" data-testid="print" data-n={photo.n} style={{'--lean':lean(photo.n)+'deg'} as CSSProperties} onClick={onOpen}>{inner}</button>:<span className="print" data-big={big} style={{'--lean':lean(photo.n)+'deg'} as CSSProperties}>{inner}</span>;
}
/** All that he has taken: small, side by side, and one of them before his eyes. */
export function Prints({photos,album,gate,read,wipe,back}:{photos:readonly Photo[];album:Album|undefined;gate:number;/** the words of a paper that was photographed */read:(tag:string)=>{title:string;text:string}|undefined;wipe:(n:number)=>void;back:()=>void}){
  const [n,setN]=useState<number|undefined>(undefined),[sure,setSure]=useState(false),[view,setView]=useState({k:1,x:0,y:0}),drag=useRef<{x:number;y:number}|undefined>(undefined),touch=isTouch(),list=[...photos].reverse(),i=list.findIndex(p=>p.n===n),p=list[i],url=usePicture(album,p?.n);
  const go=(to:number|undefined)=>{setN(to);setSure(false);setView({k:1,x:0,y:0});};
  const step=(d:number)=>{const q=list[i+d];if(q)go(q.n);},shut=()=>p?go(undefined):back();
  useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==='Escape'||e.key==='Backspace'){e.preventDefault();e.stopImmediatePropagation();shut();}else if(p&&e.key==='ArrowLeft')step(-1);else if(p&&e.key==='ArrowRight')step(1);};window.addEventListener('keydown',f,true);return()=>window.removeEventListener('keydown',f,true);});
  const zoom=(d:number)=>setView(v=>{const k=Math.min(4,Math.max(1,v.k*d)),m=(k-1)/2;return{k,x:Math.max(-m,Math.min(m,v.x)),y:Math.max(-m,Math.min(m,v.y))};}),stop=(e:React.SyntheticEvent)=>e.stopPropagation(),mark=p?.tag?.startsWith('mark:')?MARKS[p.tag.slice(5)]:undefined,doc=p?.tag?.startsWith('doc:')?read(p.tag):undefined;
  return <div className="prints" data-testid="prints" data-one={!!p} onPointerDown={stop} onPointerMove={stop} onPointerUp={e=>{e.stopPropagation();if(e.button===2)shut();}} onClick={e=>{if(e.target===e.currentTarget)shut();}}>
    {!p?<><header><h2>{tr('Снимки')}</h2><small>{used(photos,gate)} / {ROOM}</small></header>
      {list.length?<div className="prints-all" tabIndex={-1}>{list.map(q=><Print key={q.n} photo={q} album={album} onOpen={()=>go(q.n)}/>)}</div>:<p className="prints-none">{tr('Пока ни одного. Поднять камеру и нажать спуск.')}</p>}</>
    :<figure className="print-one" data-testid="print-one" data-n={p.n}>
      <span className="print-face" onWheel={e=>zoom(e.deltaY<0?1.18:1/1.18)} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY};}} onPointerUp={()=>{drag.current=undefined;}} onDoubleClick={()=>zoom(view.k>1.5?.01:2.2)}
        onPointerMove={e=>{const d=drag.current;if(!d||view.k<=1)return;const r=e.currentTarget.getBoundingClientRect(),dx=(e.clientX-d.x)/r.width,dy=(e.clientY-d.y)/r.height;drag.current={x:e.clientX,y:e.clientY};setView(v=>{const m=(v.k-1)/2;return{k:v.k,x:Math.max(-m,Math.min(m,v.x+dx)),y:Math.max(-m,Math.min(m,v.y+dy))};});}}>
        {url?<img src={url} alt="" draggable={false} style={{transform:`translate(${view.x*100}%,${view.y*100}%) scale(${view.k})`}}/>:<i>{tr('Снимок не сохранился')}</i>}</span>
      <figcaption><b>№ {p.n}</b><span>{clock(p.t)}</span><span>{tr('Ворота')} {p.gate}</span>{mark&&<p>{tr(mark.line)}</p>}{doc&&<details open={!touch}><summary>{tr(doc.title)}</summary><p>{tr(doc.text)}</p></details>}</figcaption>
    </figure>}
    <footer>{p&&<>{i>0&&<button type="button" onClick={()=>step(-1)}>{tr('новее')}</button>}{i<list.length-1&&<button type="button" onClick={()=>step(1)}>{tr('раньше')}</button>}<button type="button" data-testid="print-wipe" onClick={()=>{if(!sure){setSure(true);return;}const next=list[i+1]??list[i-1];wipe(p.n);go(next?.n);}}>{tr(sure?'стереть навсегда?':'стереть')}</button></>}
      <button type="button" data-testid="prints-back" onClick={shut}>{!touch&&<Key>{tr('ПКМ')}</Key>}{tr(p?'положить':'назад')}</button></footer>
  </div>;
}
/** The case: what has been proved in this shift, glued in by the pencil line; with the fifth print the whole story. */
export function CasePage({gate,photos,album}:{gate:number;photos:readonly Photo[];album:Album|undefined}){
  const n=shiftOf(gate),c=CASES[n];if(!c)return null;const got=c.marks.flatMap(m=>{const p=photos.find(q=>q.tag==='mark:'+m.id);return p?[{m,p}]:[];}).sort((a,b)=>a.p.n-b.p.n);if(!got.length)return null;
  return <section className="case" data-testid="case" data-whole={got.length===c.marks.length}><h2>{tr('Улики')} {got.length} / {c.marks.length}</h2>{got.map(({m,p})=><div key={m.id} className="case-line"><Print photo={p} album={album}/><p>{tr(m.line)}</p></div>)}
    {got.length===c.marks.length&&<><h2>{tr('Дело')} № {n}. {tr(c.title)}</h2>{c.story.map(s=><p key={s}>{tr(s)}</p>)}</>}</section>;
}
