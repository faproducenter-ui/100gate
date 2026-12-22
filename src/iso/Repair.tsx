import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import type {Save,UIAction} from './contracts';
import {E,live,located,makeBoard,makeBreaks,N,POINTS,reached,S,solved,turnPiece,voltage,W} from './wiring';
import './panels.css';

const LINES=['Освещение','Замки','Камеры'] as const;
const STAGES=['Диагностика','Ремонт','Запуск'] as const;
/** The feed burnt out in the fuse box: find the burnt sections with the probe, lay the wire past them, then throw the knife switch. */
export function Repair({state,act,close}:{state:Save;act:(a:UIAction)=>void;close:()=>void}){
  const breaks=useMemo(()=>makeBreaks(1948),[]);
  const [measured,setMeasured]=useState<number[][]>([[],[],[]]),[last,setLast]=useState<{line:number;point:number}|null>(null);
  const [board,setBoard]=useState(()=>makeBoard(716)),[turns,setTurns]=useState<number[]>(()=>board.arms.map(()=>0));
  const start=useState(board.arms)[0];
  const found=breaks.map((b,i)=>located(b,measured[i]!)),stage=state.wired?2:found.every(Boolean)?1:0,done=solved(board);
  const lit=useMemo(()=>live(board),[board]),out=reached(board);
  useEffect(()=>{if(!done||state.wired)return;const t=window.setTimeout(()=>act({type:'repair-done'}),900);return ()=>window.clearTimeout(t);},[done]);
  const probe=(line:number,point:number)=>{
    act({type:'tick'});setLast({line,point});
    setMeasured(m=>m.map((p,i)=>i===line&&!p.includes(point)?[...p,point]:p));
  };
  const rotate=(i:number)=>{if(done)return;act({type:'tick'});setBoard(b=>turnPiece(b,i));setTurns(t=>t.map((n,k)=>k===i?n+1:n));};
  const volts=last?voltage(breaks[last.line]!,last.point)?220:0:null;
  return <div className="rp" role="dialog" aria-label="Ремонт ввода" data-testid="iso-repair">
    <div className="rp-board">
      <header><b>ВВОД 220 В</b><ol>{STAGES.map((s,i)=><li key={s} data-at={i===stage} data-done={i<stage}>{i+1}. {s}</li>)}</ol>
        <button type="button" className="rp-close" aria-label="Закрыть" onClick={close}>✕</button></header>
      {stage===0&&<div className="rp-diag">
        <div className="rp-lines">{LINES.map((name,l)=><div className="rp-line" key={name}>
          <span>{name}</span>
          <div className="rp-wire">{Array.from({length:POINTS},(_,p)=>{
            const seen=measured[l]!.includes(p),on=voltage(breaks[l]!,p);
            return <span key={p} className="rp-seg" data-burnt={found[l]&&p===breaks[l]} data-first={p===0}>
              <button type="button" className="rp-point" data-read={seen?on?'on':'off':''} data-now={last?.line===l&&last.point===p}
                aria-label={`${name}, точка ${p+1}${seen?on?': есть напряжение':': напряжения нет':''}`} onClick={()=>probe(l,p)}/></span>;})}</div>
          <em>{found[l]?'обрыв найден':'…'}</em></div>)}</div>
        <div className="rp-meter" aria-live="polite"><small>~ V</small><strong>{volts===null?'---':String(volts).padStart(3,'0')}</strong><i style={{'--v':volts?1:0} as CSSProperties}/></div>
        <p>Касайтесь щупом клемм. Обрыв там, где слева напряжение есть, а справа его уже нет.</p>
      </div>}
      {stage===1&&<div className="rp-fix">
        <div className="rp-grid" style={{'--w':board.w,'--h':board.h} as CSSProperties}>
          <span className="rp-in" style={{gridRow:Math.floor(board.source/board.w)+1}}>~220</span>
          {board.arms.map((_,i)=>{const a=start[i]!,on=lit.has(i);
            return <button type="button" key={i} className="rp-tile" data-on={on} aria-label={`Провод ${i%board.w+1}, ряд ${Math.floor(i/board.w)+1}${on?', под напряжением':''}`}
              style={{gridColumn:i%board.w+2,gridRow:Math.floor(i/board.w)+1}} onClick={()=>rotate(i)}>
              <svg viewBox="0 0 40 40" aria-hidden="true" style={{transform:`rotate(${turns[i]!*90}deg)`}}>
                {([[N,'M20 20V0'],[E,'M20 20H40'],[S,'M20 20V40'],[W,'M20 20H0']] as const).filter(([d])=>a&d).map(([d,path])=><g key={d}><path d={path} className="rp-sheath"/><path d={path} className="rp-core"/></g>)}
                <circle cx="20" cy="20" r={[N,E,S,W].filter(d=>a&d).length===2?4.4:6.4} className="rp-joint"/></svg></button>;})}
          {board.outputs.map((o,i)=><span key={o} className="rp-out" data-on={out[i]} style={{gridColumn:board.w+2,gridRow:Math.floor(o/board.w)+1}}><i/>{LINES[i]}</span>)}
        </div>
        <p>{done?'Цепь собрана.':'Поворачивайте провода, чтобы ток дошёл до всех трёх линий.'}</p>
      </div>}
      {stage===2&&<div className="rp-run">
        <ul>{LINES.map((n,i)=><li key={n} data-on={state.breaker.length>i}><i/>{n}<em>{state.breaker.length>i?'включена':'выключена'}</em></li>)}</ul>
        <p>{state.fed?'Питание подано.':state.breaker.length===3?'Все линии включены. Отойдите и удерживайте рукоять рубильника, пока ток не пойдёт.'
          :'Ввод цел. Включите три линии на электрощите по схеме, затем вернитесь к рубильнику.'}</p>
        <button type="button" className="rp-go" onClick={close}>{state.breaker.length===3?'К рукояти':'Отойти'}</button>
      </div>}
    </div>
  </div>;
}
