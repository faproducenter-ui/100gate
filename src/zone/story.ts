/** The story of the Zone: what the player has, what a thing does when it is used, what to do next. Pure: no three.js, no DOM. */
import {readPhotos,type Photo} from '../loop/photos';
import {goal,newShift,readShift,SHIFT_SPOTS,type Shift} from '../loop/gates';
export const ZONE_SAVE='100gate-zone-v2';
/** the game before the shifts: it is left as it is, and the player is told that he begins again */
export const OLD_SAVE='100gate-zone-v1';
/** the code of the day: on the blackboard of the lecture hall, asked for by the operator's computer */
export {SHIFT_CODE} from './code';

export type DoorId='switch'|'control';
export type ZoneSave={v:2;/** the gates; n of 100 and more: the old way through the switchroom and the computer */shift:Shift;x:number;y:number;z:number;yaw:number;pitch:number;
  items:string[];/** picked up, so no longer lying in the world */taken:string[];read:string[];doors:Record<DoorId,boolean>;/** how far the wooden doors stand open, radians, by their place; none yet: as the house was left */leaves?:Record<string,number>;
  /** the fuse is in its clip; the current is on; the operator has signed in; the line to the gate is joined; the gate is open */
  fuse:boolean;power:boolean;login:boolean;/** the three line boxes on the square: wheel, kiosk, tram */feeders:boolean[];line:boolean;gate:boolean;/** the current was switched off again before leaving */cut:boolean;
  /** the phone and the cross: which are out, the program on the glass, all the rays he has had (µSv), how often the cross has worked and how long it still rests */hands?:Hands;
  /** how the pieces of the line diagram lie */arms:number[]|null;
  /** the photographs: numbers, times and what is on them; the pictures lie apart (loop/photos.ts) */photos?:Photo[];
  /** charge of the camera, percent, and its lamp */charge:number;light:boolean;/** how long the camera has been recording, seconds */rec:number;/** the way out has been taken */ended:boolean};
export type Hands={phone?:boolean;cross?:boolean;app?:0|1|2;dose?:number;burnt?:number;rest?:number};
export type Doc={title:string;text:string;paper:boolean};
export type Outcome={save:ZoneSave;notice?:string;doc?:Doc;/** what was taken */got?:'fuse'|'switchKey'|'battery'|'tape'|'sensor'|'cross';door?:DoorId;sound?:'locked'|'click'|'power'|'off'|'feeder'|'phone';/** which line box has just been closed */feeder?:number;pc?:boolean};

export const ITEMS:Record<string,{name:string;description:string}>={
  camera:{name:'Камера с лампой',description:'Пишет всё, что видишь. Лампа (F) сажает батарею.'},
  switchKey:{name:'Ключ с биркой «ЩИТ.»',description:'Висел на пульте смотрового колеса. От щитовой в институте.'},
  fuse:{name:'Предохранитель ПН-2',description:'Фарфоровый, целый. Место ему — в щитовой.'},
  tape:{name:'Плёнки оператора',description:'Кассеты того, кто снимал здесь до вас. Всего их шесть.'},
  sensor:{name:'Блок датчиков',description:'Прикручен к телефону скобой. Радиация, воздух, поле. Сам телефон тут без сети, на часах всегда 03:12.'},
  cross:{name:'Деревянный крест',description:'Вырезан ножом, перетянут бечёвкой. Держать перед тем, у кого нет тела.'},
  battery:{name:'Батарея 9 В',description:'Запасная батарея для камеры (B).'},
};
export const DOCS:Record<string,Doc>={
  guardNote:{title:'Записка дежурному',paper:true,text:'Семёнову.\n\nЩит в щитовой мёртвый: ввод сняли. Предохранитель ПН-2 унёс на автодром, лежит на прилавке кассы.\n\nКлюч от щитовой висит на пульте смотрового колеса. Забыл отдать.\n\nБез света на пульт не попадёшь: там электрозамок.\n\n— Ткач'},
  chiefNote:{title:'Докладная',paper:true,text:'Автоматика ворот 100 отвечает не нам. Команда «закрыть» пришла в 03:12, хотя вся смена спала.\n\nЛинию к воротам я разомкнул вручную. Собрать её можно только на схеме, с пульта.\n\nЕсли соберёте — не открывайте ночью.\n\n— Ковальчук'},
  orders:{title:'Доска объявлений',paper:false,text:'Приказ № 100. С 1 декабря въезд и выезд — только через Ворота 100. Открывает дежурный с центрального пульта, второй этаж.\n\nРядом приколото: «Проход к пульту — только при включённом питании замка. Щитовая — в конце коридора».'},
  board:{title:'Доска в учебном классе',paper:false,text:'Мелом: «Инструктаж смены. Пульт: вход по коду дня». Ниже крупно, обведено: 03 . 12 — «без точки! не стирать!»'},
};

/** the cassettes of the one who was filming here before; numbered as he numbered them */
export const TAPES_TEXT:readonly string[]=[
  'Снимаю с южного въезда. Автобус ушёл без меня. Сказали: пройдёшь город насквозь, выйдешь через Ворота 100, там подберут.',
  'Качели качаются в разные стороны. Ветра нет. Снимаю, чтобы потом не спорить.',
  'Колесо остановили второго числа. Стою под ним второй час, и кабины идут по кругу. В каждой темно, кроме одной.',
  'В институте остались трое дежурных. Кормят меня и спрашивают, кто ещё со мной пришёл. Отвечаю: никто. Они переглядываются.',
  'Ковальчук показал запись с камеры. На ней я стою на площади. Я там ещё не стоял.',
  'Открыл ворота, вышел — та же площадь. В институте горел свет. Вернусь, погашу рубильник и попробую ещё раз. Кто найдёт плёнки — делай сразу правильно.',
];
export const TAPE_COUNT=TAPES_TEXT.length;
export const tapesFound=(s:ZoneSave)=>s.taken.filter(t=>/^tape\d$/.test(t)).length;
export type EndingId='loop'|'dark'|'tapes';
export const ENDINGS:Record<EndingId,{title:string;text:string}>={
  loop:{title:'За воротами та же площадь',text:'Те же фонари, то же колесо. Только в институте уже горит свет, и у окна кто-то стоит.'},
  dark:{title:'Позади погасло последнее окно',text:'За воротами темно, но дорога под ногами другая. Кто-то идёт следом и не догоняет. Он тоже ищет выход.'},
  tapes:{title:'Утро',text:'За воротами пусто: дорога, лес, первый свет. В сумке семь плёнок, шесть чужих и одна своя. На всех один и тот же голос.'},
};
export const ending=(s:ZoneSave):EndingId=>!s.cut?'loop':tapesFound(s)>=TAPE_COUNT?'tapes':'dark';
/** The endings already seen: kept apart from the save, so a new game does not forget them. */
export const ENDINGS_KEY='100gate-endings-v1';
export const readEndings=(raw:string|null):EndingId[]=>{try{const a=JSON.parse(raw??'[]') as unknown;return Array.isArray(a)?(Object.keys(ENDINGS) as EndingId[]).filter(e=>a.includes(e)):[];}catch{return[];}};

export type SpotDef={label:string;reach:number;/** seconds the key has to be held */hold?:number;/** on a phone or in the hint: what is done */verb:string;when:(s:ZoneSave)=>boolean;/** may be used through its own solid body */far?:boolean};
const lying=(id:string)=>(s:ZoneSave)=>!s.taken.includes(id);
const THINGS:Record<string,SpotDef>={
  fuse:{label:'Предохранитель ПН-2',verb:'взять',reach:1.9,when:lying('fuse')},
  switchKey:{label:'Ключ с биркой',verb:'взять',reach:1.9,when:lying('switchKey')},
  battery1:{label:'Батарея 9 В',verb:'взять',reach:1.9,when:lying('battery1')},
  battery2:{label:'Батарея 9 В',verb:'взять',reach:1.9,when:lying('battery2')},
  battery3:{label:'Батарея 9 В',verb:'взять',reach:1.9,when:lying('battery3')},
  battery4:{label:'Батарея 9 В',verb:'взять',reach:1.9,when:lying('battery4')},
  sensor:{label:'Блок датчиков',verb:'взять',reach:1.9,when:lying('sensor')},
  cross:{label:'Крест',verb:'взять',reach:1.9,when:lying('cross')},
  guardNote:{label:'Записка дежурному',verb:'читать',reach:1.8,when:()=>true},
  chiefNote:{label:'Докладная',verb:'читать',reach:1.8,when:()=>true},
  orders:{label:'Доска объявлений',verb:'читать',reach:2.2,when:()=>true},
  board:{label:'Доска',verb:'читать',reach:3.4,when:()=>true},
  'door:switch':{label:'Щитовая',verb:'открыть',reach:1.9,when:()=>true},
  'door:control':{label:'Центральный пульт',verb:'открыть',reach:1.9,when:()=>true},
  socket:{label:'Держатель предохранителя',verb:'вставить',reach:1.7,when:s=>!s.fuse},
  lever:{label:'Рубильник',verb:'переключить',reach:1.7,hold:1.1,when:s=>!s.power||s.gate&&!s.cut},
  feeder1:{label:'Линейный ящик «Колесо»',verb:'замкнуть',reach:1.9,hold:1.2,when:s=>!s.feeders[0]},
  feeder2:{label:'Линейный ящик «Киоск»',verb:'замкнуть',reach:1.9,hold:1.2,when:s=>!s.feeders[1]},
  feeder3:{label:'Линейный ящик «Трамвай»',verb:'замкнуть',reach:1.9,hold:1.2,when:s=>!s.feeders[2]},
  phone:{label:'Телефон',verb:'снять трубку',reach:1.9,when:s=>!s.read.includes('phone')},
  ...Object.fromEntries(TAPES_TEXT.map((_,i)=>['tape'+(i+1),{label:'Кассета',verb:'взять',reach:2.1,when:lying('tape'+(i+1))}])),
  pc:{label:'Пульт управления',verb:'подойти',reach:1.95,hold:.9,when:()=>true},
  gate:{label:'Ворота 100',verb:'осмотреть',reach:3.2,when:s=>!s.gate,far:true},
};
/** Everything that can be used. The things of the old way wait for their gates; what lies about to be found is there from the first minute. */
export const SPOTS:typeof THINGS={
  ...Object.fromEntries(Object.entries(THINGS).map(([id,d])=>[id,/^((battery|tape)\d|sensor|cross)$/.test(id)?d:{...d,when:(s:ZoneSave)=>s.shift.n>=100&&d.when(s)}])),
  ...Object.fromEntries(Object.entries(SHIFT_SPOTS).map(([id,d])=>[id,{label:d.label,verb:d.verb,reach:d.reach,hold:d.hold,far:d.far,when:(s:ZoneSave)=>d.when(s.shift)}])),
};

export const newZoneSave=(at:{x:number;y:number;z:number;yaw:number}):ZoneSave=>({v:2,shift:newShift(),...at,pitch:0,items:['camera'],taken:[],read:[],doors:{switch:false,control:false},
  fuse:false,power:false,login:false,feeders:[false,false,false],line:false,gate:false,cut:false,arms:null,charge:100,light:false,rec:0,ended:false});

export function readZone(raw:string|null):ZoneSave|undefined{
  if(!raw)return undefined;
  try{
    const s=JSON.parse(raw) as Partial<ZoneSave>,num=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v),str=(v:unknown)=>Array.isArray(v)?v.filter((i):i is string=>typeof i==='string'):[];
    if(s.v!==2||!num(s.x)||!num(s.y)||!num(s.z))return undefined;
    // later steps need the earlier ones: a damaged save must not leave a door shut for ever
    const gate=s.gate===true,line=gate||s.line===true,login=line||s.login===true,power=login||s.power===true,fuse=power||s.fuse===true,items=str(s.items).filter(i=>i in ITEMS);
    const taken=str(s.taken);if(fuse&&!taken.includes('fuse'))taken.push('fuse');if(!fuse&&taken.includes('fuse')&&!items.includes('fuse'))items.push('fuse');
    const feeders=[0,1,2].map(i=>line||power&&Array.isArray(s.feeders)&&s.feeders[i]===true);if(taken.some(t=>/^tape\d$/.test(t))&&!items.includes('tape'))items.push('tape');
    if(taken.includes('switchKey')&&!items.includes('switchKey'))items.push('switchKey');for(const i of ['sensor','cross'])if(taken.includes(i)&&!items.includes(i))items.push(i);if(!items.includes('camera'))items.unshift('camera');
    const swung=s.leaves&&typeof s.leaves==='object'?Object.entries(s.leaves).filter((e):e is [string,number]=>/^(\d:-?[\d.]+|switch|control)$/.test(e[0])&&num(e[1])).map(([k,a])=>[k,Math.max(0,Math.min(2,a))]):[],leaves=swung.length?Object.fromEntries(swung) as Record<string,number>:undefined;
    return {v:2,shift:readShift(s.shift),x:s.x,y:s.y,z:s.z,yaw:num(s.yaw)?s.yaw:0,pitch:num(s.pitch)?Math.max(-1.4,Math.min(1.4,s.pitch)):0,items:fuse?items.filter(i=>i!=='fuse'):items,taken,read:str(s.read),
      doors:{switch:s.doors?.switch===true,control:power&&s.doors?.control===true},fuse,power,login,feeders,line,gate,cut:gate&&s.cut===true,
      ...(leaves?{leaves}:{}),...(s.hands&&typeof s.hands==='object'?{hands:readHands(s.hands,items)}:{}),...(Array.isArray(s.photos)&&s.photos.length?{photos:readPhotos(s.photos)}:{}),
      arms:Array.isArray(s.arms)&&s.arms.every(a=>Number.isInteger(a)&&a>=0&&a<16)?s.arms:null,charge:num(s.charge)?Math.max(0,Math.min(100,s.charge)):100,light:s.light===true,rec:num(s.rec)?Math.max(0,s.rec):0,ended:s.ended===true};
  }catch{return undefined;}
}

const readHands=(h:Hands,items:string[]):Hands=>{const n=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,v)):0;return{phone:h.phone===true,cross:h.cross===true&&items.includes('cross'),app:h.app===1||h.app===2?h.app:0,dose:n(h.dose,1e6),burnt:Math.floor(n(h.burnt,999)),rest:n(h.rest,40)};};
const has=(s:ZoneSave,id:string)=>s.items.includes(id);
const read=(s:ZoneSave,id:string):ZoneSave=>s.read.includes(id)?s:{...s,read:[...s.read,id]};
const take=(s:ZoneSave,spot:string,item:string):ZoneSave=>({...s,items:[...s.items,item],taken:[...s.taken,spot]});

export function useSpot(s:ZoneSave,id:string):Outcome{
  if(!SPOTS[id]?.when(s))return {save:s};
  const tape=/^tape(\d)$/.exec(id),box=/^feeder(\d)$/.exec(id);
  if(tape){
    const n=+tape[1]!,next:ZoneSave={...s,taken:[...s.taken,id],items:has(s,'tape')?s.items:[...s.items,'tape']};
    return {save:next,got:'tape',doc:{title:'Плёнка '+n,text:TAPES_TEXT[n-1]!,paper:false}};
  }
  if(box){
    const i=+box[1]!-1;if(!s.power)return {save:read(s,'feeder'),sound:'locked',notice:'Ящик обесточен. Сначала нужно вернуть ток в институт.'};
    const feeders=s.feeders.map((f,k)=>f||k===i),left=feeders.filter(f=>!f).length;
    return {save:{...s,feeders},sound:'feeder',feeder:i,notice:left?`Линия замкнута. Осталось ящиков: ${left}.`:'Все три ящика замкнуты. Ток дошёл до схемы.'};
  }
  switch(id){
    case 'fuse':return {save:take(s,id,'fuse'),got:'fuse',notice:'Предохранитель ПН-2. Тяжёлый, целый.'};
    case 'switchKey':return {save:take(s,id,'switchKey'),got:'switchKey',notice:'Ключ от щитовой.'};
    case 'battery1':case 'battery2':case 'battery3':case 'battery4':return {save:take(s,id,'battery'),got:'battery',notice:'Батарея 9 В. Поставить в камеру — B.'};
    case 'sensor':return {save:{...take(s,id,'sensor'),hands:{...s.hands,phone:true}},got:'sensor',notice:'Датчик встал на телефон. Достать и убрать: [phone]. К глазам: держать ПКМ.'};
    case 'cross':return {save:{...take(s,id,'cross'),hands:{...s.hands,cross:true}},got:'cross',notice:'Крест. Достать и убрать: [charm]. Показать: держать ЛКМ.'};
    case 'door:switch':
      if(!s.doors.switch&&!has(s,'switchKey'))return {save:read(s,'switchDoor'),sound:'locked',notice:'Заперто. Ключ должен быть у дежурного.'};
      return {save:{...s,doors:{...s.doors,switch:!s.doors.switch}},door:'switch'};
    case 'door:control':
      if(!s.power)return {save:read(s,'controlDoor'),sound:'locked',notice:'Электрозамок. Без тока не откроется.'};
      return {save:{...s,doors:{...s.doors,control:!s.doors.control}},door:'control'};
    case 'socket':
      if(!has(s,'fuse'))return {save:read(s,'socket'),notice:'Держатель пуст. Нужен предохранитель ПН-2.'};
      return {save:{...s,fuse:true,items:s.items.filter(i=>i!=='fuse')},sound:'click',notice:'Предохранитель встал на место.'};
    case 'lever':
      if(s.power)return {save:{...s,cut:true},sound:'off',notice:'Институт погас. Ворота остались открыты.'};
      if(!s.fuse)return {save:s,sound:'locked',notice:'Рубильник щёлкает вхолостую. В щите нет предохранителя.'};
      return {save:{...s,power:true},sound:'power',notice:'Ток пошёл. Наверху щёлкнул замок.'};
    case 'phone':
      if(!s.feeders[1])return {save:s,sound:'locked',notice:'Тишина. Линия мёртвая.'};
      return {save:read(s,'phone'),sound:'phone',doc:{title:'Трубка',paper:false,text:'Треск. Потом ровный мужской голос, совсем рядом: «Пульт, говорит Ворота 100. Замена пришла. Мы видим, что у вас горит свет. Не гасите».'}};
    case 'pc':return s.power&&!s.cut?{save:s,pc:true}:{save:s,notice:'Экраны мертвы. Нужен ток.'};
    case 'gate':return {save:read(s,'gate'),notice:s.line?'Створки под током. Команду даёт только пульт.':'Ворота заперты приводом. Открыть можно только с центрального пульта.'};
  }
  const doc=DOCS[id];
  return doc?{save:read(s,id),doc}:{save:s};
}

/** One line at the top of the bag and the pause menu, and shown for a moment when it changes. */
export function objective(s:ZoneSave):string{
  if(s.shift.n<100)return goal(s.shift);
  if(s.gate)return s.cut?'Уйти через Ворота 100, пока темно':'Уйти через Ворота 100';
  if(s.line)return 'Открыть Ворота 100 с пульта';
  if(s.login){const n=['у колеса','у киоска','у трамвая'].filter((_,i)=>!s.feeders[i]);return n.length?'Замкнуть линейные ящики на площади: '+n.join(', '):'Собрать линию к воротам на схеме';}
  if(s.power)return s.read.includes('board')?'Войти в компьютер на центральном пульте':'Подняться на пульт. Код входа — где-то в институте';
  if(s.fuse)return 'Поднять рубильник в щитовой';
  const need:string[]=[];
  if(!has(s,'fuse'))need.push(s.read.includes('guardNote')?'предохранитель — касса автодрома':'');
  if(!has(s,'switchKey')&&!s.doors.switch)need.push(s.read.includes('guardNote')?'ключ — пульт смотрового колеса':'');
  const n=need.filter(Boolean);
  if(n.length)return 'Найти: '+n.join('; ');
  if(!need.length)return 'Вернуть ток: щитовая, конец коридора';
  if(s.read.some(r=>['switchDoor','controlDoor','orders','socket'].includes(r)))return 'Найти записи дежурного в институте';
  return 'Найти, откуда открывают Ворота 100. Институт — справа от площади';
}

export type Vec={x:number;y:number;z:number};
/** The spot the player means: within reach, close to the middle of the view. */
export function pickSpot(s:ZoneSave,at:Record<string,Vec>,eye:Vec,dir:Vec,clear:(id:string,p:Vec)=>boolean=()=>true){
  let best='',score=Infinity;
  for(const [id,def] of Object.entries(SPOTS)){
    const p=at[id];if(!p||!def.when(s))continue;
    const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,d=Math.hypot(dx,dy,dz);if(d>def.reach+.25)continue;
    const cos=d<.05?1:(dx*dir.x+dy*dir.y+dz*dir.z)/d,need=d<.8?.80:.90;if(cos<need)continue;
    const k=(1-cos)*6+d*.12;if(k<score&&clear(id,p)){score=k;best=id;}
  }
  return best||undefined;
}
/** charge used per second */
export const DRAIN={idle:.010,light:.065};
export function drain(s:ZoneSave,dt:number):ZoneSave{
  const charge=Math.max(0,s.charge-dt*(s.light?DRAIN.light:DRAIN.idle));
  return {...s,charge,light:s.light&&charge>0};
}
export function swapBattery(s:ZoneSave):Outcome{
  const i=s.items.indexOf('battery');if(i<0)return {save:s,notice:'Запасной батареи нет.'};
  if(s.charge>85)return {save:s,notice:'Батарея в камере ещё хорошая.'};
  return {save:{...s,items:s.items.filter((_,k)=>k!==i),charge:100},sound:'click',notice:'Батарея заменена.'};
}
