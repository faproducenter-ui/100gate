import {useEffect,useRef,type CSSProperties} from 'react';
import type {Bag,BagItem,BagView as Shown} from './bag';
import {Key,Task,isTouch} from './Menu';
import type {UIAction} from '../zone/settings';
import {DOCS,ITEMS,TAPES_TEXT,type EndingId,type ZoneSave} from '../zone/story';
import {PORCH_NOTE} from './gates';
import {ORDERS} from './orders';
import {album} from './photos';
import {Prints} from './Prints';
import {tr} from '../zone/lang';

/** What is in the bag, told from the save, and what is written over it: paper tags on a thread, by hand. */
export function carried(s:ZoneSave,tea:boolean):BagItem[]{
  const l:BagItem[]=[{id:'notebook',model:'notebook'}],n=s.items.filter(i=>i==='battery').length;
  for(let i=0;i<Math.min(3,n);i++)l.push({id:'battery'+i,model:'battery'});
  if(s.items.includes('fuse'))l.push({id:'fuse',model:'fuse'});if(s.items.includes('switchKey'))l.push({id:'switchKey',model:'key'});
  for(let i=1;i<=6;i++)if(s.taken.includes('tape'+i))l.push({id:'tape'+i,model:'tape',n:i});
  if(s.photos?.length)l.push({id:'photos',model:'photos'});
  if(tea)l.push({id:'thermos',model:'thermos'});
  l.push({id:'scanner',model:'scanner',n:s.items.includes('sensor')?1:0});if(s.items.includes('cross'))l.push({id:'cross',model:'cross'});
  for(const d of s.read)if(DOCS[d]?.paper)l.push({id:'doc:'+d,model:'note'});
  return l;
}
export type BagAct='battery'|'hand'|'tea'|'listen'|'read'|'task'|'photos';
export type Tag={name:string;text:string;act?:{id:BagAct;word:string}};
export function tagOf(id:string,s:ZoneSave,tea:number):Tag{
  if(id==='notebook')return{name:'Тетрадь',text:'Что велено, что сделано, что найдено.',act:{id:'task',word:'читать'}};
  if(id==='photos')return{name:'Снимки',text:'Плёнку перематывают, а они остаются.',act:{id:'photos',word:'смотреть'}};
  if(id==='thermos')return{name:'Термос с чаем',text:tea?'Чай успокаивает. Новый нальют после смены.':'Пусто. Новый нальют после смены.',act:tea?{id:'tea',word:'выпить глоток'}:undefined};
  if(id==='scanner')return{name:s.items.includes('sensor')?'Телефон с датчиками':'Телефон',text:s.items.includes('sensor')?'Радиация, воздух, поле. Часы стоят на 03:12.':'Сети нет, часы стоят на 03:12. К нему подходит блок датчиков.',act:{id:'hand',word:'взять в руку'}};
  if(id==='cross')return{...pick('cross'),act:{id:'hand',word:'взять в руку'}};
  if(id.startsWith('doc:'))return{name:DOCS[id.slice(4)]?.title??'',text:'Уже прочитано. Можно перечитать.',act:{id:'read',word:'читать'}};
  if(id.startsWith('battery'))return{...pick('battery'),act:{id:'battery',word:'вставить в камеру'}};
  if(/^tape\d$/.test(id))return{name:'Плёнка № '+id.slice(4),text:'Записал тот, кто снимал здесь до вас.',act:{id:'listen',word:'слушать'}};
  return pick(id);
  function pick(i:string):Tag{const t=ITEMS[i];return{name:t?.name??i,text:t?.description??''};}
}
/** the words of a paper that was photographed; a print is as old as its circle */
export function onPrint(tag:string){
  const id=tag.slice(4),n=/^order(\d+)$/.exec(id);if(n){const o=ORDERS[+n[1]!];return o&&{title:tr('НАРЯД')+' № '+n[1]!.padStart(3,'0'),text:o.lines.map((l,i)=>`${i+1}. ${tr(l.text)}`).join('\n')};}
  return id==='porchNote'?PORCH_NOTE:DOCS[id];
}
const title=(t:string)=>{const m=/^Плёнка № (\d)$/.exec(t);return m?tr('Плёнка №')+' '+m[1]:tr(t);};

export function BagView({bag,shown,save,seen,tea,open,scale,act}:{bag:Bag;shown:Shown;save:ZoneSave;seen:readonly EndingId[];tea:number;/** what he reads or listens to now */open?:string;scale:number;act:(a:UIAction)=>void}){
  const tag=useRef<HTMLDivElement>(null),drag=useRef<{x:number;y:number;far:number}|undefined>(undefined),touch=isTouch(),id=shown.held??shown.hover,t=id?tagOf(id,save,tea):undefined,held=!!shown.held;
  useEffect(()=>{if(!id)return;let raf=0;const go=()=>{raf=requestAnimationFrame(go);const e=tag.current,p=bag.where(id);if(e&&p){e.style.left=p.x*100+'%';e.style.top=p.y*100+'%';e.dataset.side=p.x>.66?'left':'right';}};go();return()=>cancelAnimationFrame(raf);},[id,bag]);
  const at=(e:React.PointerEvent)=>{const r=e.currentTarget.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height] as const;};
  return <div className="bag" data-testid="bag" data-held={held} data-over={!!shown.hover} role="dialog" aria-modal="true" aria-label={tr('Сумка')} style={{'--ts':scale} as CSSProperties}
    onContextMenu={e=>e.preventDefault()}
    onPointerMove={e=>{const d=drag.current;if(held){if(e.pointerType==='mouse'||d){const x=d?e.clientX-d.x:e.movementX,y=d?e.clientY-d.y:e.movementY;bag.spin(x,y);if(d){d.far+=Math.abs(x)+Math.abs(y);d.x=e.clientX;d.y=e.clientY;}}}else bag.point(...at(e));}}
    onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY,far:0};if(!held)bag.point(...at(e));}}
    onPointerUp={e=>{const d=drag.current;drag.current=undefined;if(open){act({type:'bag',do:'back'});return;}if(e.button===2){act({type:'bag',do:'back'});return;}if(e.button||d&&d.far>14)return;if(held){if(touch)act({type:'bag',do:'back'});}else act({type:'bag',do:'take'});}}>
    {shown.open&&!open&&t&&<div ref={tag} className="bag-tag" data-held={held} key={id+(held?'!':'')}><i/><div><b>{title(t.name)}</b>{held&&<p>{tr(t.text)}</p>}
      {held&&t.act&&<button type="button" data-testid="bag-act" onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onClick={()=>act({type:'bag',do:'use'})}>{!touch&&<Key>E</Key>}{tr(t.act.word)}</button>}</div></div>}
    {open==='photos'&&<Prints photos={save.photos??[]} album={album} gate={save.shift.n} read={onPrint} wipe={n=>act({type:'wipe',n})} back={()=>act({type:'bag',do:'back'})}/>}
    {open==='task'&&<section className="pm-paper bag-paper" aria-label={tr('Задание')}><Task save={save} seen={seen}/></section>}
    {open?.startsWith('doc:')&&<article className="pm-paper bag-paper"><div className="pm-scroll"><h2>{tr(DOCS[open.slice(4)]?.title??'')}</h2><p>{tr(DOCS[open.slice(4)]?.text??'')}</p></div></article>}
    {open?.startsWith('tape')&&<p className="pm-heard">{tr(TAPES_TEXT[+open.slice(4)-1]??'')}</p>}
    {shown.open&&open!=='photos'&&(touch?<button type="button" className="bag-away" data-testid="bag-away" onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onClick={()=>act({type:'bag',do:held||open?'back':'close'})}>{tr(open?'дальше':held?'положить':'Убрать сумку')}</button>
      :<p className="pm-hint">{held||open?<><Key>{tr('ПКМ')}</Key>{tr(open?'дальше':'положить')}</>:<><Key>Tab</Key>{tr('Убрать сумку')}</>}</p>)}
  </div>;
}
