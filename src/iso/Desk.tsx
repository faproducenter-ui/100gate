import {useState,type ReactNode} from 'react';
import type {Save,UIAction} from './contracts';
import {DOORS,ROOMS,type DoorId,type RoomId} from './map';
import {activeQuest} from './state';
import './panels.css';

type App='log'|'plan'|'help';
const ROOM_NAME:Record<RoomId,string>={reception:'ПРИЁМНАЯ',technical:'ЩИТОВАЯ',corridor:'КОРИДОР',surveillance:'ОПЕРАТОРСКАЯ',archive:'АРХИВ'};
/** What the building's own recorder wrote down: the night of the accident first, then what the player has done, in its dry words. */
export function eventLog(s:Save):{time:string;text:string;alarm?:boolean}[]{
  const night:{time:string;text:string;alarm?:boolean}[]=[
    {time:'21:48',text:'Просадка сети. Переход на аварийное освещение.'},
    {time:'22:16',text:'Пост «Архив»: отметка дежурного не получена.',alarm:true},
    {time:'22:17',text:'Ключница: код изменён. Новый код — время последней неявки.'},
    {time:'23:04',text:'Дверь выхода: заперта изнутри. Кто запер — не определено.',alarm:true},
    {time:'03:47',text:'Ввод 220 В: обрыв. Запись остановлена.',alarm:true},
  ];
  const now:{time:string;text:string;alarm?:boolean}[]=[];
  if(s.power)now.push({time:'--:--',text:'Питание восстановлено. Часы не синхронизированы.'});
  if(s.doors.surveillance)now.push({time:'--:--',text:'Операторская: дверь открыта. Пропуск не предъявлен.'});
  if(s.archiveClue)now.push({time:'--:--',text:'Камера 01: кадр отмечен. Картотека приёмной, верхняя секция.'});
  if(s.anomaly)now.push({time:'--:--',text:'Камера 02: в коридоре двое.',alarm:true});
  if(s.doors.archive)now.push({time:'--:--',text:'Архив: дверь открыта.'});
  if(s.items.includes('file'))now.push({time:'--:--',text:'Архив: из ячейки Б-4 изъято дело. Получена новая запись.',alarm:true});
  if(s.finished)now.push({time:'ЗАВТРА',text:'Камера 03: дежурный на посту.',alarm:true});
  return [...night,...now];
}
function Plan({state}:{state:Save}){
  const k=60,ox=5.4,oz=5.2,r=(v:number)=>Math.round(v*k);
  return <svg className="dk-plan" viewBox={`0 0 ${r(13)} ${r(10.4)}`} role="img" aria-label="План здания">
    {(Object.entries(ROOMS) as [RoomId,typeof ROOMS[RoomId]][]).map(([id,b])=><g key={id}><rect x={r(b.minX+ox)} y={r(b.minZ+oz)} width={r(b.maxX-b.minX)} height={r(b.maxZ-b.minZ)}/>
      <text x={r((b.minX+b.maxX)/2+ox)} y={r((b.minZ+b.maxZ)/2+oz)} transform={id==='corridor'?`rotate(-90 ${r((b.minX+b.maxX)/2+ox)} ${r((b.minZ+b.maxZ)/2+oz)})`:undefined}>{ROOM_NAME[id]}</text></g>)}
    {(Object.entries(DOORS) as [DoorId,typeof DOORS[DoorId]][]).map(([id,d])=><line key={id} data-open={state.doors[id]} x1={r(d.x+ox)} x2={r(d.x+ox)} y1={r(d.z-d.half+oz)} y2={r(d.z+d.half+oz)}/>)}
    <g className="dk-you" transform={`translate(${r(state.x+ox)} ${r(state.z+oz)})`}><circle r="9"/><circle r="9" className="dk-ping"/></g>
    {state.anomaly&&<g className="dk-other" transform={`translate(${r(1.2+ox)} ${r(-4.1+oz)})`}><circle r="8"/></g>}
  </svg>;
}
/** The duty operator's machine: green phosphor, three keys' worth of system, and the cameras. */
export function Desk({state,act,close}:{state:Save;act:(a:UIAction)=>void;close:()=>void}){
  const [app,setApp]=useState<App|null>(null);
  const open=(a:App|null)=>{act({type:'tick'});setApp(a);};
  const icons:[string,string,()=>void,ReactNode][]=[
    ['cctv','Камеры',()=>act({type:'panel',panel:'cctv'}),<path key="a" d="M4 9h17v12H4zM21 13l7-4v12l-7-4M9 27h8"/>],
    ['log','Журнал событий',()=>open('log'),<path key="b" d="M7 4h18v24H7zM11 10h10M11 15h10M11 20h6"/>],
    ['plan','План здания',()=>open('plan'),<path key="c" d="M4 5h24v22H4zM14 5v9M14 19v8M20 5v22M4 15h7M20 14h8"/>],
    ['help','Справка',()=>open('help'),<path key="d" d="M16 28a12 12 0 1 0 0-24 12 12 0 0 0 0 24zM12.5 12.5c0-5 7.5-4.500 7.500 0 0 3-4 3-4 6M16 22.500v.5"/>]];
  const title={log:'Журнал событий',plan:'План здания',help:'Справка'};
  return <div className="dk" role="dialog" aria-label="Компьютер дежурного" data-testid="iso-desk">
    <div className="dk-screen">
      <header><b>ДОЗОР-04</b><span>ПОСТ №3 · ОПЕРАТОР НЕ ОПРЕДЕЛЁН</span><button type="button" onClick={close}>Отойти</button></header>
      <div className="dk-main">
        <nav aria-label="Программы">{icons.map(([id,label,run,icon])=><button type="button" key={id} data-testid={`iso-desk-${id}`} aria-pressed={app===id} onClick={run}>
          <svg viewBox="0 0 32 32" aria-hidden="true">{icon}</svg><span>{label}</span></button>)}</nav>
        <section aria-live="polite">{app?<><h2>{title[app]}<button type="button" aria-label="Закрыть окно" onClick={()=>open(null)}>✕</button></h2>
          {app==='log'&&<ol className="dk-log">{eventLog(state).map((e,i)=><li key={i} data-alarm={!!e.alarm}><time>{e.time}</time>{e.text}</li>)}</ol>}
          {app==='plan'&&<Plan state={state}/>}
          {app==='help'&&<div className="dk-help"><p>{activeQuest(state).title}.</p><p>{activeQuest(state).description}</p><p>Кадр с нарушением остановите паузой и отметьте красной клавишей «Метка».</p></div>}</>
          :<p className="dk-idle">ГОТОВ<i/></p>}</section>
      </div>
    </div>
  </div>;
}
