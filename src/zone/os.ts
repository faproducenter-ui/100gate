import {live,makeBoard,reached,solved,turnPiece,type Board,E,N,S,W} from './wiring';
import {SHIFT_CODE} from './story';
import {tr} from './lang';

/**
 * The operator's computer: a small windowed desktop drawn on a canvas, worked with a mouse. One function describes every window, and the same
 * description both paints it and tells where a click lands, so what is seen and what can be pressed never disagree.
 */
const touchFirst=()=>typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
export const OW=1120,OH=700;
export type AppId='log'|'cams'|'map'|'gate'|'help';
export type OsState={login:boolean;arms:number[]|null;/** the three switch boxes out on the square */feeders:readonly boolean[];line:boolean;gate:boolean};
export type OsEvent='click'|'key'|'error'|'login'|'open'|'turn'|'line'|'gate'|'exit';
type Win={id:AppId;x:number;y:number;w:number;h:number;min?:boolean};
type Hit={id:string;x:number;y:number;w:number;h:number;act:()=>void;drag?:Win};
type Ctx=CanvasRenderingContext2D;

const C={bg:'#0a1015',bar:'#0c1318',win:'#10181e',pane:'#0c1318',row:'#17222a',rowOn:'#22556099',line:'#26343d',on:'#5fb3bf',fill:'#2f7f8b',fillOver:'#3a94a1',ink:'#e8eef0',dim:'#93a4ac',faint:'#5d6d75',amber:'#e2b45a',red:'#e8735c',green:'#78c99b',hot:'#e2b45a',wire:'#41525c'};
/** interface letters and typewriter letters; both files are the game's own, so every computer shows the same desktop */
const FU=(px:number,w=500)=>`${w} ${px}px "Gate Sans",system-ui,sans-serif`,FM=(px:number)=>`${px}px "Gate Mono",ui-monospace,monospace`;
export const APPS:{id:AppId;name:string;title:string;w:number;h:number;x:number;y:number}[]=[
  {id:'log',name:'Журнал',title:'Журнал смены',x:150,y:62,w:880,h:560},{id:'cams',name:'Камеры',title:'Наблюдение',x:126,y:46,w:926,h:620},
  {id:'map',name:'Линия',title:'Линия к воротам 100',x:138,y:52,w:902,h:606},{id:'gate',name:'Ворота',title:'Привод ворот 100',x:320,y:140,w:560,h:420},
  {id:'help',name:'Справка',title:'Справка оператора',x:260,y:100,w:640,h:480}];
export const LOG:{t:string;from:string;head:string;body:string}[]=[
  {t:'01.12 21:10',from:'Ткач',head:'Приём смены',body:'Принял. На периметре тихо. Ворота 100 закрыты на ночь, линия в норме. На площади ремонтируют колесо, к Новому году обещают пустить.\n\nПоставили новые экраны. Кто привёз — в журнале не записано. Семёнов таких в жизни не видел, и я не видел.'},
  {t:'02.12 01:26',from:'Ткач',head:'Лампы',body:'Лампы мигнули по всему зданию. Два раза. Свет вернулся. Позвонил на проходную — трубку сняли и молчали. Слышно было, как дышат.'},
  {t:'02.12 03:12',from:'АВТОМАТ',head:'Команда «ЗАКРЫТЬ»',body:'Источник: ВНЕШНИЙ ПУЛЬТ.\nОператор: не указан.\n\nПримечание Ковальчука: внешнего пульта у нас нет. Никогда не было.'},
  {t:'02.12 14:00',from:'Ковальчук',head:'Город закрывают',body:'Людей вывезли за три часа. Нам велено остаться до замены. Замена должна прийти через Ворота 100. Открываем по звонку.'},
  {t:'02.12 23:40',from:'Семёнов',head:'Человек на площади',body:'На камере «Площадь» стоит человек. Лица не видно. Вышли вдвоём — никого, следов нет. Вернулись — он на той же камере, но ближе к институту.\n\nТкач говорит: не смотреть долго. Когда смотришь, он не двигается. Когда отворачиваешься — ближе.'},
  {t:'03.12 03:12',from:'АВТОМАТ',head:'Команда «ОТКРЫТЬ»',body:'Источник: ВНЕШНИЙ ПУЛЬТ.\n\nКовальчук разомкнул линию к воротам вручную: снял три ящика на площади и перекрутил схему. Ворота остались закрыты. Кто-то стучал в них до рассвета. Изнутри.'},
  {t:'03.12 --:--',from:'Семёнов',head:'Последняя запись',body:'Уходим поодиночке. Свет гасим, предохранитель уносим, чтобы пульт никто не поднял.\n\nКто придёт после нас: замкни три ящика на площади, собери линию, потом «Ворота». Камеры открывай, только если без них никак.\n\nИ когда будешь уходить — погаси за собой свет. Они идут на свет.'},
];
export const CAMS=[{id:'kpp',name:'КПП'},{id:'square',name:'Площадь'},{id:'wheel',name:'Колесо'},{id:'gate',name:'Ворота'}];
export const FEEDERS=['Колесо','Киоск','Трамвай'] as const;
const HELP=['Как открыть Ворота 100','1.  Замкните три линейных ящика на площади: у колеса, у киоска и у трамвая. Без них на схему не приходит ток.','2.  «Линия»: щелчком поворачивайте участки провода, пока ток не дойдёт до всех трёх выходов справа.','3.  «Ворота»: нажмите «Открыть».','4.  Пройдите через ворота пешком. Они на северном краю площади.','Окна двигаются за заголовок. Отойти от пульта — клавиша E или кнопка внизу слева.'];

const VIEW={x:14,y:50,w:640,h:480},BAR=36,DOCK=92;
const wrap=(g:Ctx,text:string,w:number)=>text.split('\n').flatMap(p=>{const out:string[]=[];let l='';for(const word of p.split(' ')){const n=l?l+' '+word:word;if(l&&g.measureText(n).width>w){out.push(l);l=word;}else l=n;}out.push(l);return out;});
const round=(g:Ctx,x:number,y:number,w:number,h:number,r:number)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();};
const panel=(g:Ctx,x:number,y:number,w:number,h:number,fill:string,line='',r=6)=>{round(g,x+.5,y+.5,w-1,h-1,r);g.fillStyle=fill;g.fill();if(line){g.strokeStyle=line;g.lineWidth=1;g.stroke();}};

/** The programs' signs: thin drawings, one hand for all of them. */
function sign(g:Ctx,id:AppId|'mark'|'dot',x:number,y:number,s:number,color:string){
  g.save();g.translate(x,y);g.scale(s/24,s/24);g.strokeStyle=color;g.fillStyle=color;g.lineWidth=1.8;g.lineCap=g.lineJoin='round';g.beginPath();
  if(id==='log'){g.rect(-7,-9,14,18);g.moveTo(-3.5,-4);g.lineTo(3.5,-4);g.moveTo(-3.5,0);g.lineTo(3.5,0);g.moveTo(-3.5,4);g.lineTo(1,4);}
  else if(id==='cams'){g.rect(-10,-5,13,10);g.moveTo(3,-1.5);g.lineTo(10,-5);g.lineTo(10,5);g.lineTo(3,1.5);}
  else if(id==='map'){g.moveTo(-10,0);g.lineTo(-3,0);g.moveTo(-3,-7);g.lineTo(-3,7);g.moveTo(-3,-7);g.lineTo(6,-7);g.moveTo(-3,7);g.lineTo(6,7);g.moveTo(9,-7);g.arc(8,-7,1.8,0,7);g.moveTo(9.8,7);g.arc(8,7,1.8,0,7);}
  else if(id==='gate'){g.moveTo(-10,9);g.lineTo(-10,-8);g.moveTo(10,9);g.lineTo(10,-8);g.rect(-7,-5,6,13);g.rect(1,-5,6,13);}
  else if(id==='help'){g.arc(0,0,9.5,0,7);g.moveTo(-2.8,-2.6);g.bezierCurveTo(-2.6,-6.4,3.4,-6,3,-2.4);g.bezierCurveTo(2.8,-.6,0,-.2,0,2);g.moveTo(0,5.2);g.lineTo(0,5.3);}
  else if(id==='mark'){g.arc(0,3,7,Math.PI,0);g.moveTo(-11,3);g.lineTo(11,3);g.moveTo(-7,7);g.lineTo(7,7);for(let i=1;i<6;i++){const a=Math.PI+i*Math.PI/6;g.moveTo(Math.cos(a)*9.5,3+Math.sin(a)*9.5);g.lineTo(Math.cos(a)*12,3+Math.sin(a)*12);}}
  else{g.arc(0,0,5,0,7);g.fill();}
  g.stroke();g.restore();
}

export class Desktop{
  x=OW/2;y=OH/2;dirty=true;
  code='';wrong=0;cam='square';entry=LOG.length-1;
  readonly open:Win[]=[];
  board:Board;
  private hits:Hit[]=[];private held?:{win:Win;dx:number;dy:number};private over='';private pressed='';private blink=false;private bootT=0;private gateT=0;
  constructor(public s:OsState,private readonly emit:(e:OsEvent)=>void){
    const b=makeBoard(100);this.board=s.arms&&s.arms.length===b.arms.length?{...b,arms:[...s.arms]}:b;
    this.paint(null);
  }
  /** the machine has just been given current: it looks around before it asks for the code */
  boot(){this.bootT=2.6;this.dirty=true;}
  get booting(){return this.bootT>0;}
  /** current comes to the diagram only through all three boxes on the square */
  get fed(){return this.s.feeders.every(Boolean);}
  tick(dt:number){
    if(this.bootT>0){this.bootT=Math.max(0,this.bootT-dt);this.dirty=true;}
    if(this.wrong>0){this.wrong=Math.max(0,this.wrong-dt);if(!this.wrong)this.dirty=true;}
    this.gateT+=dt;const b=Math.floor(this.gateT*1.6)%2===0;if(b!==this.blink){this.blink=b;this.dirty=true;}
  }
  /** the camera window's picture, in parts of the screen (from the bottom left), while it is open */
  get view():{id:string;rect:[number,number,number,number]}|null{
    const w=this.open.find(q=>q.id==='cams');if(!w||w.min||!this.s.login||this.booting)return null;
    return {id:this.cam,rect:[(w.x+VIEW.x)/OW,1-(w.y+VIEW.y+VIEW.h)/OH,VIEW.w/OW,VIEW.h/OH]};
  }
  move(dx:number,dy:number){this.to(this.x+dx,this.y+dy);}
  to(x:number,y:number){
    this.x=Math.max(2,Math.min(OW-4,x));this.y=Math.max(2,Math.min(OH-4,y));
    if(this.held){const w=this.held.win;w.x=Math.round(Math.max(-w.w+160,Math.min(OW-120,this.x-this.held.dx)));w.y=Math.round(Math.max(BAR,Math.min(OH-60,this.y-this.held.dy)));this.dirty=true;return;}
    const o=this.at()?.id??'';if(o!==this.over){this.over=o;this.dirty=true;}
  }
  private at(){for(let i=this.hits.length-1;i>=0;i--){const h=this.hits[i]!;if(this.x>=h.x&&this.x<h.x+h.w&&this.y>=h.y&&this.y<h.y+h.h)return h;}return undefined;}
  /** for tests and for the page's own buttons */
  find(id:string){return this.hits.find(h=>h.id===id);}
  press(){
    if(this.booting)return;
    const h=this.at();if(!h)return;
    if(h.drag){this.raise(h.drag);this.held={win:h.drag,dx:this.x-h.drag.x,dy:this.y-h.drag.y};}
    this.pressed=h.id;this.dirty=true;if(!h.id.startsWith('body'))this.emit('click');
  }
  release(){
    this.held=undefined;const id=this.pressed;this.pressed='';this.dirty=true;
    const h=this.at();if(id&&h?.id===id)h.act();
    this.paint(null);
  }
  key(code:string){
    if(this.booting||this.s.login)return false;
    const d=/^(?:Digit|Numpad)(\d)$/.exec(code);
    if(d)this.digit(d[1]!);else if(code==='Backspace')this.digit('←');else if(code==='Enter'||code==='NumpadEnter')this.enter();else return false;
    this.paint(null);return true;
  }
  private digit(d:string){
    this.dirty=true;this.emit('key');this.wrong=0;
    if(d==='←')this.code=this.code.slice(0,-1);else if(this.code.length<4){this.code+=d;if(this.code.length===4)this.enter();}
  }
  private enter(){
    if(this.code===SHIFT_CODE){this.s={...this.s,login:true};this.code='';this.emit('login');}
    else if(this.code){this.code='';this.wrong=2.2;this.emit('error');}
    this.dirty=true;
  }
  start(id:AppId){
    const w=this.open.find(q=>q.id===id);if(w){w.min=false;this.raise(w);}else{const a=APPS.find(q=>q.id===id)!;this.open.push({id,x:a.x,y:a.y,w:a.w,h:a.h});}
    this.emit('open');this.dirty=true;
  }
  private raise(w:Win){const i=this.open.indexOf(w);if(i>=0&&i<this.open.length-1){this.open.splice(i,1);this.open.push(w);this.dirty=true;}}
  private close(id:AppId){const i=this.open.findIndex(q=>q.id===id);if(i>=0)this.open.splice(i,1);this.dirty=true;}
  private turn(i:number){
    if(this.s.line)return;
    if(!this.fed){this.emit('error');return;}
    this.board=turnPiece(this.board,i);this.s={...this.s,arms:this.board.arms};this.emit('turn');
    if(solved(this.board)){this.s={...this.s,line:true};this.emit('line');}
  }
  private openGate(){
    if(!this.s.line){this.emit('error');return;}
    if(this.s.gate)return;
    this.s={...this.s,gate:true};this.gateT=0;this.emit('gate');
    // the operator is shown what he has done
    this.cam='gate';this.start('cams');
  }

  draw(g:Ctx){this.dirty=false;this.paint(g);}
  /** Lays out everything; with a context it paints, without one it only notes where things are. */
  private paint(g:Ctx|null){
    this.hits=[];
    if(g){const k=g.canvas.width/OW;g.setTransform(k,0,0,k,0,0);g.globalAlpha=1;g.textBaseline='middle';g.textAlign='left';}
    if(this.booting){if(g)this.bios(g);return;}
    if(g)this.wall(g);
    if(!this.s.login){this.login(g);return;}
    this.dock(g);
    const top=this.open.filter(w=>!w.min).at(-1);
    this.open.forEach(w=>{if(!w.min)this.window(g,w,w===top);});
    this.bar(g,top);
  }
  private hit(id:string,x:number,y:number,w:number,h:number,act:()=>void,drag?:Win){this.hits.push({id,x,y,w,h,act,drag});}
  private text(g:Ctx,s:string,x:number,y:number,font:string,color:string,max?:number,align:CanvasTextAlign='left'){g.font=font;g.fillStyle=color;g.textAlign=align;g.fillText(tr(s),x,y,max);g.textAlign='left';}
  private button(g:Ctx|null,id:string,x:number,y:number,w:number,h:number,label:string,act:()=>void,o:{main?:boolean;px?:number;off?:boolean;on?:boolean}={}){
    this.hit(id,x,y,w,h,act);if(!g)return;
    const over=this.over===id&&!o.off,down=this.pressed===id;
    panel(g,x,y,w,h,o.off?'#141d23':o.main?(over?C.fillOver:C.fill):o.on?'#1d3a43':over?'#22303a':C.row,o.off?C.line:o.main?C.on:o.on?C.on:C.line,5);
    this.text(g,label,x+w/2,y+h/2+1+(down?1:0),FU(o.px??18,600),o.off?C.faint:C.ink,w-14,'center');
  }
  private wall(g:Ctx){
    const f=g.createRadialGradient(OW*.6,OH*.42,40,OW*.6,OH*.42,OW*.75);f.addColorStop(0,'#15232b');f.addColorStop(1,C.bg);g.fillStyle=f;g.fillRect(0,0,OW,OH);
    // the roofs of the town and the wheel, one thin line each
    g.save();g.strokeStyle='rgba(120,170,182,.16)';g.lineWidth=2;const y0=OH-120;g.beginPath();g.moveTo(0,y0);
    for(const [x,h] of [[70,0],[70,96],[210,96],[210,30],[300,30],[300,150],[352,150],[352,60],[520,60],[520,0],[690,0],[690,44],[860,44],[860,120],[1010,120],[1010,18],[1120,18]] as const)g.lineTo(x,y0-h);g.stroke();
    g.beginPath();g.arc(606,y0-150,116,0,7);g.stroke();g.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5;g.moveTo(606,y0-150);g.lineTo(606+Math.cos(a)*116,y0-150+Math.sin(a)*116);}g.moveTo(606,y0-150);g.lineTo(556,y0);g.moveTo(606,y0-150);g.lineTo(656,y0);g.stroke();g.restore();
  }
  private bios(g:Ctx){
    g.fillStyle='#04070a';g.fillRect(0,0,OW,OH);const t=2.6-this.bootT;
    const l=['ГОРИЗОНТ  загрузка','',tr('память')+' '+Math.min(8192,Math.floor(t*4800))+' МБ',t>.9?'накопитель 0          готов':'',t>1.2?'накопитель 1          нет ответа':'',t>1.5?'линия периметра       разомкнута':'',t>1.9?'часы                  03.12  03:12':'',t>2.2?'запуск рабочего места':''];
    l.forEach((s,i)=>this.text(g,s,70,90+i*36,FM(20),i?C.dim:C.ink));
  }
  private login(g:Ctx|null){
    const w=360,x=(OW-w)/2,y=92;
    if(g){
      sign(g,'mark',OW/2,y+8,44,C.on);this.text(g,'НИИ «Горизонт»',OW/2,y+52,FU(22,600),C.ink,undefined,'center');
      this.text(g,this.wrong?'Код не принят':'Введите код дня',OW/2,y+86,FU(18),this.wrong?C.red:C.dim,undefined,'center');
      for(let i=0;i<4;i++){const q=x+36+i*76;panel(g,q,y+112,60,68,C.pane,this.wrong?C.red:i===this.code.length?C.on:C.line,6);const c=this.code[i];if(c)this.text(g,c,q+30,y+148,FU(34,600),C.ink,undefined,'center');else if(i===this.code.length&&this.blink&&!this.wrong){g.fillStyle=C.on;g.fillRect(q+29,y+130,2,32);}}
    }
    ['1','2','3','4','5','6','7','8','9','←','0','Ввод'].forEach((k,i)=>this.button(g,'key:'+(k==='Ввод'?'ВВОД':k),x+36+i%3*98,y+206+Math.floor(i/3)*66,90,58,k,()=>k==='Ввод'?this.enter():this.digit(k),{px:k.length>1?18:24,main:k==='Ввод'}));
    if(g)this.text(g,touchFirst()?'Нажимайте прямо на экран':'Мышь или цифры на клавиатуре · E — отойти',OW/2,OH-52,FU(17),C.faint,undefined,'center');
  }
  private dock(g:Ctx|null){
    if(g){g.fillStyle='rgba(12,19,24,.88)';g.fillRect(0,BAR,DOCK,OH-BAR);g.fillStyle=C.line;g.fillRect(DOCK,BAR,1,OH-BAR);}
    APPS.forEach((a,i)=>{const y=BAR+10+i*88,id='icon:'+a.id;this.hit(id,6,y,DOCK-12,80,()=>this.start(a.id));if(!g)return;const w=this.open.some(q=>q.id===a.id),over=this.over===id;
      if(over||w)panel(g,6,y,DOCK-12,80,over?'#1b2830':'#131d24','',6);if(w){g.fillStyle=C.on;g.fillRect(2,y+22,3,36);}
      sign(g,a.id,DOCK/2,y+30,30,over||w?C.ink:C.dim);this.text(g,a.name,DOCK/2,y+63,FU(16),over||w?C.ink:C.dim,DOCK-14,'center');
      if(a.id==='map'&&!this.s.line||a.id==='gate'&&this.s.line&&!this.s.gate)sign(g,'dot',DOCK-20,y+15,14,C.amber);});
    this.button(g,'exit',8,OH-46,DOCK-16,36,'Отойти',()=>this.emit('exit'),{px:16});
  }
  private bar(g:Ctx|null,top?:Win){
    if(g){g.fillStyle=C.bar;g.fillRect(0,0,OW,BAR);g.fillStyle=C.line;g.fillRect(0,BAR-1,OW,1);sign(g,'mark',24,16,22,C.on);}
    this.open.forEach((w,i)=>{const a=APPS.find(q=>q.id===w.id)!,x=48+i*118,id='task:'+w.id,on=w===top;this.hit(id,x,3,112,BAR-7,()=>{if(on)w.min=true;else{w.min=false;this.raise(w);}this.dirty=true;});if(!g)return;
      if(on||this.over===id)panel(g,x,4,112,BAR-9,on?'#1d2a32':'#152027','',5);sign(g,w.id,x+17,BAR/2,16,on?C.ink:C.dim);this.text(g,a.name,x+32,BAR/2+1,FU(16),on?C.ink:C.dim,76);});
    if(!g)return;
    this.text(g,'03:12',OW/2+130,BAR/2+1,FU(17,600),C.ink,undefined,'center');
    this.text(g,this.s.gate?'ворота открыты':this.s.line?'линия собрана':'линия разомкнута',OW-88,BAR/2+1,FU(16),this.s.gate?C.green:this.s.line?C.amber:C.red,220,'right');this.text(g,'03.12',OW-16,BAR/2+1,FU(16),C.dim,undefined,'right');
  }
  private window(g:Ctx|null,w:Win,top:boolean){
    const a=APPS.find(q=>q.id===w.id)!,{x,y}=w;
    this.hit('body:'+w.id,x,y,w.w,w.h,()=>this.raise(w));
    if(g){g.save();g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=26;g.shadowOffsetY=8;panel(g,x,y,w.w,w.h,C.win,'',7);g.restore();panel(g,x,y,w.w,w.h,C.win,top?C.on:'#33454f',7);
      sign(g,w.id,x+22,y+20,18,top?C.on:C.dim);this.text(g,a.title,x+42,y+21,FU(18,600),top?C.ink:C.dim);g.fillStyle=C.line;g.fillRect(x+1,y+38,w.w-2,1);}
    this.hit('title:'+w.id,x,y,w.w,38,()=>{},w);
    for(const [i,id] of (['close','min'] as const).entries()){const bx=x+w.w-38-i*36,h=id+':'+w.id;this.hit(h,bx,y+4,32,30,()=>{if(id==='close')this.close(w.id);else{w.min=true;this.dirty=true;}});if(!g)continue;
      if(this.over===h)panel(g,bx,y+4,32,30,id==='close'?'#7a3227':'#22303a','',5);g.strokeStyle=C.ink;g.lineWidth=1.7;g.beginPath();if(id==='min'){g.moveTo(bx+10,y+20);g.lineTo(bx+22,y+20);}else{g.moveTo(bx+11,y+14);g.lineTo(bx+21,y+24);g.moveTo(bx+21,y+14);g.lineTo(bx+11,y+24);}g.stroke();}
    this[w.id](g,w);
  }
  private log(g:Ctx|null,w:Win){
    const x=w.x+12,y=w.y+50,lw=290,rh=68;
    LOG.forEach((e,i)=>{const yy=y+i*(rh+3);this.hit('entry:'+i,x,yy,lw,rh,()=>{this.entry=i;this.raise(w);});if(!g)return;
      const on=i===this.entry;if(on||this.over==='entry:'+i)panel(g,x,yy,lw,rh,on?'#1d3a43':C.row,on?C.on:'',5);
      this.text(g,e.head,x+14,yy+25,FU(18,600),on?C.ink:'#c9d4d8',lw-28);this.text(g,`${e.t}  ·  ${tr(e.from)}`,x+14,yy+48,FU(15),e.from==='АВТОМАТ'?C.amber:C.dim,lw-28);});
    if(!g)return;
    const e=LOG[this.entry]!,tx=x+lw+12,tw=w.w-lw-36;panel(g,tx,y,tw,w.h-62,C.pane,C.line,5);
    this.text(g,e.head,tx+22,y+34,FU(26,600),C.ink,tw-44);this.text(g,`${e.t}  ·  ${tr(e.from)}`,tx+22,y+66,FU(16),C.dim);
    g.font=FU(19,450);g.fillStyle='#cfd9dd';wrap(g,tr(e.body),tw-46).forEach((l,i)=>g.fillText(l,tx+22,y+110+i*28));
  }
  private cams(g:Ctx|null,w:Win){
    const x=w.x+VIEW.x,y=w.y+VIEW.y,rx=x+VIEW.w+12,rw=w.w-VIEW.w-VIEW.x-26;
    if(g){g.fillStyle='#000';g.fillRect(x-1,y-1,VIEW.w+2,VIEW.h+2);g.clearRect(x,y,VIEW.w,VIEW.h);
      const c=CAMS.find(q=>q.id===this.cam)!;this.text(g,c.name,x+16,y+24,FU(19,600),'rgba(238,245,245,.95)');this.text(g,'03.12  03:12',x+VIEW.w-16,y+24,FM(17),'rgba(238,245,245,.9)',undefined,'right');if(this.blink){g.fillStyle='rgba(232,96,76,.95)';g.beginPath();g.arc(x+23,y+VIEW.h-24,6,0,7);g.fill();}this.text(g,'запись',x+38,y+VIEW.h-23,FU(16),'rgba(238,245,245,.9)');
      const text=this.s.gate&&this.cam==='gate'?'Створки открыты. Идите к северному краю площади.':{kpp:'Южный въезд. Последнее движение: сегодня, 1 человек.',square:'Датчик движения: 1 человек. На площади никого не должно быть.',wheel:'Привод обесточен со 2.12. Колесо вращается.',gate:'Створки закрыты. За створками — движение.'}[this.cam]!;
      this.text(g,text,x+2,y+VIEW.h+28,FU(19),C.ink,w.w-34);}
    CAMS.forEach((c,i)=>{const yy=y+i*76,id='cam:'+c.id,on=this.cam===c.id;this.hit(id,rx,yy,rw,68,()=>{this.cam=c.id;this.raise(w);});if(!g)return;
      panel(g,rx,yy,rw,68,on?'#1d3a43':this.over===id?'#22303a':C.row,on?C.on:C.line,5);sign(g,'cams',rx+28,yy+34,24,on?C.ink:C.dim);this.text(g,c.name,rx+54,yy+26,FU(18,600),C.ink,rw-64);this.text(g,c.id==='kpp'?'нет движения':'движение',rx+54,yy+47,FU(15),c.id==='kpp'?C.dim:C.amber,rw-64);});
  }
  private map(g:Ctx|null,w:Win){
    const b=this.board,S0=88,x=w.x+94,y=w.y+118,fed=this.fed,on=fed?live(b):new Set<number>(),got=fed?reached(b):b.outputs.map(()=>false),sx=w.x+w.w-218;
    if(g){
      panel(g,w.x+12,w.y+50,w.w-242,w.h-62,C.pane,C.line,5);
      this.text(g,this.s.line?'Линия собрана. Ток дошёл до привода.':fed?'Поверните участки: ток должен дойти до трёх выходов.':'На схему не приходит ток. Замкните три ящика на площади.',w.x+30,w.y+80,FU(18),this.s.line?C.green:fed?C.ink:C.amber,w.w-280);
      const sy=y+(Math.floor(b.source/b.w)+.5)*S0;g.strokeStyle=fed?C.hot:C.wire;g.lineWidth=7;g.beginPath();g.moveTo(w.x+30,sy);g.lineTo(x,sy);g.stroke();this.text(g,'Ввод',w.x+30,sy-20,FU(16),C.dim);
      b.outputs.forEach((o,i)=>{const oy=y+(Math.floor(o/b.w)+.5)*S0;g.strokeStyle=got[i]?C.hot:C.wire;g.lineWidth=7;g.beginPath();g.moveTo(x+b.w*S0,oy);g.lineTo(x+b.w*S0+12,oy);g.stroke();g.fillStyle=got[i]?C.green:'#5a3029';g.beginPath();g.arc(x+b.w*S0+22,oy,9,0,7);g.fill();});
      // the boxes out on the square
      this.text(g,'Ящики на площади',sx,w.y+68,FU(16),C.dim);FEEDERS.forEach((f,i)=>{const yy=w.y+86+i*62,ok=!!this.s.feeders[i];panel(g,sx,yy,204,54,C.row,C.line,5);g.fillStyle=ok?C.green:C.red;g.beginPath();g.arc(sx+20,yy+27,5.5,0,7);g.fill();this.text(g,f,sx+38,yy+19,FU(17,600),C.ink,150);this.text(g,ok?'замкнут':'разомкнут',sx+38,yy+38,FU(15),ok?C.green:C.red,150);});
      this.text(g,'Выходы',sx,w.y+304,FU(16),C.dim);['Замок','Привод','Сигнал'].forEach((q,i)=>{const yy=w.y+330+i*32;g.fillStyle=got[i]?C.green:'#5a3029';g.beginPath();g.arc(sx+20,yy,5.5,0,7);g.fill();this.text(g,q,sx+38,yy+1,FU(17),got[i]?C.ink:C.dim);});
    }
    b.arms.forEach((arms,i)=>{
      const cx=x+(i%b.w)*S0,cy=y+Math.floor(i/b.w)*S0,id='piece:'+i;this.hit(id,cx,cy,S0,S0,()=>this.turn(i));if(!g)return;
      panel(g,cx+2,cy+2,S0-4,S0-4,this.over===id&&!this.s.line&&fed?'#23343d':'#152027',C.line,5);
      const m=S0/2,hot=on.has(i);g.strokeStyle=hot?C.hot:C.wire;g.lineWidth=8;g.lineCap='butt';
      for(const [d,dx,dy] of [[N,0,-1],[E,1,0],[S,0,1],[W,-1,0]] as const)if(arms&d){g.beginPath();g.moveTo(cx+m,cy+m);g.lineTo(cx+m+dx*(m-2),cy+m+dy*(m-2));g.stroke();}
      g.fillStyle=hot?'#f2cd82':'#6a7d87';g.beginPath();g.arc(cx+m,cy+m,7.5,0,7);g.fill();
    });
    this.button(g,'to-gate',sx,w.y+w.h-62,204,48,'К воротам',()=>this.start('gate'),{main:this.s.line&&!this.s.gate,px:18});
  }
  private gate(g:Ctx|null,w:Win){
    const x=w.x,y=w.y,ok=this.s.line,open=this.s.gate;
    if(g){
      const rows:[string,string,string][]=[['Линия',ok?'под током':'разомкнута',ok?C.green:C.red],['Привод',ok?'готов':'нет связи',ok?C.green:C.red],['Створки',open?'открыты':'закрыты',open?C.green:C.amber],['Последняя команда',open?'оператор':'внешний пульт',open?C.green:C.amber]];
      rows.forEach(([k,v,c],i)=>{const yy=y+72+i*42;this.text(g,k,x+28,yy,FU(19),C.dim);this.text(g,v,x+w.w-28,yy,FU(19,600),c,undefined,'right');g.fillStyle=C.line;g.fillRect(x+28,yy+20,w.w-56,1);});
      this.text(g,open?'Идите к северному краю площади.':ok?'Команда выполняется сразу.':'Сначала соберите линию.',x+28,y+252,FU(18),C.ink,w.w-56);
    }
    this.button(g,'open-gate',x+28,y+278,w.w-56,68,open?'Открыто':'Открыть',()=>this.openGate(),{px:26,off:!ok||open,main:true});
    this.button(g,'to-map',x+28,y+358,w.w-56,42,'Схема линии',()=>this.start('map'),{px:18});
  }
  private help(g:Ctx|null,w:Win){if(!g)return;let y=w.y+78;HELP.forEach((l,i)=>{g.font=i?FU(19,450):FU(24,600);g.fillStyle=i?'#cfd9dd':C.ink;for(const s of wrap(g,tr(l),w.w-56)){g.fillText(s,w.x+28,y);y+=27;}y+=i?12:16;});}
}

/** The three smaller monitors and what their panels measure in points. t: seconds of the game. */
export const SIDE={log:[640,448],state:[480,640],term:[640,400]} as const;
export function drawSide(id:'log'|'state'|'term',g:Ctx,t:number,s:OsState){
  const [Wd,H]=SIDE[id],put=(q:string,x:number,y:number,f:string,c:string,max?:number,al:CanvasTextAlign='left')=>{g.font=f;g.fillStyle=c;g.textAlign=al;g.fillText(tr(q),x,y,max);g.textAlign='left';};
  g.setTransform(1,0,0,1,0,0);g.textBaseline='middle';g.fillStyle=id==='term'?'#070b0e':C.win;g.fillRect(0,0,Wd,H);
  if(id!=='term'){g.fillStyle=C.bar;g.fillRect(0,0,Wd,44);g.fillStyle=C.line;g.fillRect(0,43,Wd,1);sign(g,id==='log'?'log':'help',26,22,22,C.on);put(id==='log'?'События':'Радиационный фон',48,23,FU(21,600),C.ink);}
  if(id==='log'){
    const rows:[string,string,string][]=[['03:12:04','Ввод 1: напряжение',C.green],['03:12:09','Замок пульта снят',C.green],['03:12:11',s.login?'Оператор вошёл':'Оператора нет',s.login?C.green:C.amber],['03:12:11',s.line?'Линия 100 замкнута':'Линия 100: обрыв',s.line?C.green:C.red],['03:12:12',s.gate?'Ворота открыты':'Ворота закрыты',s.gate?C.green:C.amber],['03:12:12','Площадь: движение',C.red],['03:12:12','Внешний пульт на связи',Math.floor(t)%2?C.red:'#7a4238']];
    rows.forEach((r,i)=>{const y=78+i*52;if(i%2){g.fillStyle='#131d24';g.fillRect(0,y-26,Wd,52);}g.fillStyle=r[2];g.beginPath();g.arc(26,y,6,0,7);g.fill();put(r[0],48,y,FM(20),C.dim);put(r[1],176,y,FU(23),C.ink,446);});
  }else if(id==='state'){
    const n=['Площадь','Колесо','Трамвай','Двор','Пульт','Ворота'],v=[.32,.86,.70,.41,.12,.55];
    n.forEach((l,i)=>{const y=86+i*92,k=Math.max(.03,Math.min(1,v[i]!+.05*Math.sin(t*(.7+i*.31)+i*2)));put(l,26,y,FU(25),C.ink);put((k*42).toFixed(1),Wd-26,y,FU(27,600),k>.72?C.red:k>.48?C.amber:C.ink,undefined,'right');g.fillStyle='#1b2830';g.fillRect(26,y+26,Wd-52,8);g.fillStyle=k>.72?C.red:k>.48?C.amber:C.on;g.fillRect(26,y+26,(Wd-52)*k,8);});
    put('мкР/ч',Wd-26,23,FU(18),C.dim,undefined,'right');
  }else{
    const rnd=(i:number)=>{const q=Math.sin(i*127.1)*43758.5;return q-Math.floor(q);},base=Math.floor(t*1.3);
    for(let i=0;i<13;i++){const k=base+i,a=Math.floor(rnd(k)*65536).toString(16).padStart(4,'0'),last=k%17===5,bad=rnd(k+.5)<=.2;put(last?'> '+tr('кто за пультом'):`${a}  ${[1,2,3,4,5,6].map(q=>Math.floor(rnd(k*7+q)*256).toString(16).padStart(2,'0')).join(' ')}  ${tr(bad?'обрыв':'норма')}`,22,28+i*29,FM(20),last?C.ink:bad?C.red:'#6fa7b0');}
  }
}
