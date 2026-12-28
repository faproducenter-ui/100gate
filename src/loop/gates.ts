/** The course of the shift: what has been done, what comes next, what a thing does when it is used. Pure: what is seen and heard of it is shift.ts. */
import {FEAR,TEA} from './tuning';
import {GOALS,LAST,ORDERS} from './orders';

export type AccuAt='car'|'hand'|'ground'|'shelf';
export type Shift={/** the gate he is working on: 1 is the front door */n:number;/** what is done at this gate; survives being caught */done:string[];
  accu:{at:AccuAt;x:number;z:number};fear:number;strength:number;tea:number;/** what has frightened him already: never twice */scares:string[];caught:number};
export const newShift=():Shift=>({n:1,done:[],accu:{at:'car',x:0,z:0},fear:0,strength:100,tea:TEA,scares:[],caught:0});

const DONE=['bell','note','clamp0','clamp1','radio','wire0','wire1','ring','order','lamps','walk','gate','cabinet','key'];
export function readShift(v:unknown):Shift{
  const s=v as Partial<Shift>|undefined,f=newShift(),num=(x:unknown,d:number,a=0,b=100)=>typeof x==='number'&&Number.isFinite(x)?Math.max(a,Math.min(b,x)):d;
  if(!s||typeof s!=='object')return f;
  const n=s.n===100?100:Math.round(num(s.n,1,1,LAST+1)),done=(Array.isArray(s.done)?s.done:[]).filter((d):d is string=>DONE.includes(d as string)),a=s.accu,at=n>1?'shelf':a&&['car','hand','ground','shelf'].includes(a.at)?a.at:'car';
  // a thing he had in his hands lies where he stood
  return {n,done,accu:{at,x:num(a?.x,0,-120,120),z:num(a?.z,0,-120,120)},fear:num(s.fear,0),strength:num(s.strength,100),tea:Math.round(num(s.tea,TEA,0,TEA)),scares:(Array.isArray(s.scares)?s.scares:[]).filter((d):d is string=>typeof d==='string').slice(0,60),caught:Math.round(num(s.caught,0,0,1e6))};
}
export const has=(s:Shift,d:string)=>s.done.includes(d);
const did=(s:Shift,...d:string[]):Shift=>({...s,done:[...s.done,...d.filter(x=>!s.done.includes(x))]});

/** the step he is at */
export function step(s:Shift):string{
  if(s.n===1){
    if(!has(s,'note'))return has(s,'bell')?'note':'light';
    if(s.accu.at==='car')return 'car';if(s.accu.at!=='shelf')return 'carry';
    if(!has(s,'wire0')||!has(s,'wire1'))return 'wire';
    return has(s,'ring')?'enter':'ring';
  }
  const o=ORDERS[s.n];if(!o)return 'end';if(!has(s,'order'))return 'order';
  return o.lines.find(l=>!has(s,l.id))?.id??'gate';
}
/** the line at the top of the menu: the same words as on the paper */
export const goal=(s:Shift)=>GOALS[step(s)]??ORDERS[s.n]?.lines.find(l=>l.id===step(s))?.text??'';
/** which thing he needs now */
export function wanted(s:Shift):string|undefined{
  const k=step(s);return ({light:'bell',note:'porchNote',car:has(s,'clamp0')?has(s,'clamp1')?'accu':'clamp1':'clamp0',carry:s.accu.at==='hand'?'shelf':'accu',wire:has(s,'wire0')?'wire1':'wire0',ring:'bell',enter:'gateA',order:'order'} as Record<string,string>)[k]??ORDERS[s.n]?.lines.find(l=>l.id===k)?.at;
}

export type SpotDef={label:string;verb:string;reach:number;hold?:number;/** small work: slips in a panic */fine?:boolean;/** may be used through its own body */far?:boolean;when:(s:Shift)=>boolean};
const at=(n:number,f:(s:Shift)=>boolean=()=>true)=>(s:Shift)=>s.n===n&&f(s);
export const SHIFT_SPOTS:Readonly<Record<string,SpotDef>>={
  bell:{label:'Звонок',verb:'нажать',reach:1.7,when:at(1,s=>!has(s,'ring'))},
  porchNote:{label:'Записка',verb:'читать',reach:1.8,when:at(1)},
  clamp0:{label:'Клемма «+»',verb:'снять',reach:1.9,hold:.8,fine:true,when:at(1,s=>has(s,'note')&&!has(s,'clamp0'))},
  clamp1:{label:'Клемма «–»',verb:'снять',reach:1.9,hold:.8,fine:true,when:at(1,s=>has(s,'note')&&!has(s,'clamp1'))},
  accu:{label:'Аккумулятор',verb:'поднять',reach:2.0,hold:.7,when:at(1,s=>s.accu.at==='ground'||s.accu.at==='car'&&has(s,'clamp0')&&has(s,'clamp1'))},
  shelf:{label:'Полка звонка',verb:'поставить',reach:1.9,when:at(1,s=>s.accu.at==='hand')},
  wire0:{label:'Клемма «+»',verb:'надеть',reach:1.8,hold:.8,fine:true,when:at(1,s=>s.accu.at==='shelf'&&!has(s,'wire0'))},
  wire1:{label:'Клемма «–»',verb:'надеть',reach:1.8,hold:.8,fine:true,when:at(1,s=>s.accu.at==='shelf'&&!has(s,'wire1'))},
  gateA:{label:'Дверь института',verb:'дёрнуть',reach:1.9,far:true,when:at(1,s=>!has(s,'ring'))},
  order:{label:'Наряд',verb:'взять',reach:1.8,when:s=>s.n in ORDERS&&!has(s,'order')},
  hallSwitch:{label:'Рычаг света',verb:'поднять',reach:1.8,hold:1.1,when:at(2,s=>has(s,'order')&&!has(s,'lamps'))},
  keyBox:{label:'Ключница',verb:'посмотреть',reach:1.9,when:at(3,s=>has(s,'order'))},
  key3:{label:'Ключ № 3',verb:'взять',reach:1.9,when:at(3,s=>!has(s,'key'))},
  gateB:{label:'Ворота',verb:'открыть',reach:2.0,hold:2,fine:true,far:true,when:s=>s.n in ORDERS&&has(s,'order')&&!has(s,'gate')},
};
export type ShiftEvent='deadBell'|'note'|'radio'|'lift'|'shelve'|'spark'|'ring'|'locked'|'order'|'lamps'|'cabinet'|'key'|'gate'|'clamp'|'wire';
export type Used={s:Shift;ev?:ShiftEvent;notice?:string;doc?:{title:string;text:string;paper:boolean}};
export const PORCH_NOTE={title:'Записка над полкой',paper:true,text:'Семёнову.\n\nЗвонок сел. Новый аккумулятор в машине на площади, под капотом. Переставь.\n\n— Ткач'};

export function use(s:Shift,id:string):Used{
  if(!SHIFT_SPOTS[id]?.when(s))return {s};
  switch(id){
    case 'bell':
      if(has(s,'wire0')&&has(s,'wire1'))return {s:did(s,'ring'),ev:'ring'};
      return {s:did(s,'bell'),ev:'deadBell',notice:has(s,'note')?'Звонок молчит. Ему нужен аккумулятор.':'Тишина. Над полкой записка.'};
    case 'porchNote':return {s:did(s,'note'),ev:has(s,'note')?undefined:'note',doc:PORCH_NOTE};
    case 'clamp0':case 'clamp1':{const n=did(s,id);return has(n,'clamp0')&&has(n,'clamp1')?{s:did(n,'radio'),ev:'radio'}:{s:n,ev:'clamp'};}
    case 'accu':return {s:{...s,accu:{...s.accu,at:'hand'}},ev:'lift'};
    case 'shelf':return {s:{...s,accu:{at:'shelf',x:0,z:0}},ev:'shelve'};
    case 'wire0':case 'wire1':{const n=did(s,id);return {s:n,ev:has(n,'wire0')&&has(n,'wire1')?'spark':'wire'};}
    case 'gateA':return {s,ev:'locked',notice:'Заперто изнутри. Рядом звонок.'};
    case 'order':return {s:did(s,'order'),ev:'order'};
    case 'hallSwitch':return {s:did(s,'lamps'),ev:'lamps'};
    case 'keyBox':return {s:did(s,'cabinet'),ev:'cabinet',notice:'Третий крючок пуст. На бирке: «в столовой».'};
    case 'key3':return {s:did(s,'cabinet','key'),ev:'key',notice:'Ключ № 3. Теперь к воротам.'};
    case 'gateB':
      if(s.n===2)return {s:did(s,'lamps','walk','gate'),ev:'gate'};
      return has(s,'key')?{s:did(s,'gate'),ev:'gate'}:{s,ev:'locked',notice:'Заперто. Нужен ключ № 3.'};
  }
  return {s};
}
/** he puts the accumulator down where he stands */
export const putDown=(s:Shift,x:number,z:number):Shift=>s.accu.at==='hand'?{...s,accu:{at:'ground',x,z}}:s;
/** he has come to the end of the corridor on his own legs */
export const arrived=(s:Shift):Shift=>s.n===2&&has(s,'order')?did(s,'walk'):s;
/** the door has shut behind him: the next gate, a new paper */
export const pass=(s:Shift):Shift=>has(s,s.n===1?'ring':'gate')&&s.n<=LAST?{...s,n:s.n+1,done:[],accu:{at:'shelf',x:0,z:0}}:s;
/** caught: the tape is wound back to the last stamp. What was done stays done. */
export const caught=(s:Shift):Shift=>({...s,fear:FEAR.caughtTo,strength:Math.max(50,s.strength),caught:s.caught+1});
/** to where the tape goes back: the lock he came in by, or the porch */
export const rewindTo=(s:Shift):'porch'|'lock'=>s.n===1?'porch':'lock';
