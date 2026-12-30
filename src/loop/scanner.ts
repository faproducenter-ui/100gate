import {CLEAN,FIELD,LIMIT,type Reading} from './hazards';
/** The screen of the instrument: a service program of the two thousands on the phone of Ilya. Black, large, one colour for each program; no net, and the clock has stood at 03:12 since he came. */
export type App=0|1|2;
export const APPS=['Дозиметр','Газоанализатор','ЭМП-детектор'] as const;
export const W=512,H=1024;
const INK=['#e8b93a','#74b9d4','#d8553f'] as const,DIM='#6f6b5f',PALE='#d8d0b8',RED='#e0402c';
export type Show={app:App;/** the block of sensors is on it */sensor:boolean;/** 0 held out, 1 before the eyes */near:number;now:Reading;/** milli-roentgen of his whole life here, µSv */dose:number;t:number;/** one value a second for the last minute, of this program */past:readonly number[];tr:(s:string)=>string;/** how fast the last seconds went, for the live line */wave:readonly number[]};
export const main=(a:App,r:Reading)=>a===0?r.rad:a===2?r.emf:Math.max((CLEAN.o2-r.o2)/(CLEAN.o2-LIMIT.o2),r.co/LIMIT.co,r.h2s/LIMIT.h2s,r.dust/LIMIT.dust);
/** 0 nothing, 1 warns, 2 screams */
export const alarm=(a:App,r:Reading):0|1|2=>a===0?r.rad>=LIMIT.radRed?2:r.rad>=LIMIT.rad?1:0:a===2?r.emf>=LIMIT.emf*2.5?2:r.emf>=LIMIT.emf?1:0:main(1,r)>=1?2:main(1,r)>.55?1:0;
/** where the needle stands, 0..1: a scale by tens, as on the real thing */
export const needle=(rad:number)=>Math.min(1,Math.max(0,(Math.log10(Math.max(.05,rad))+1.3)/3.6));
export const lamps=(emf:number)=>emf<2.2?1:emf<5?2:emf<10?3:emf<25?4:5;
const num=(v:number)=>v<10?v.toFixed(2):v<100?v.toFixed(1):Math.round(v).toString();
export function paint(g:CanvasRenderingContext2D,s:Show){
  const c=INK[s.app],lvl=alarm(s.app,s.now),blink=Math.floor(s.t*3)%2===0,tr=s.tr,big=s.near<.5;
  g.fillStyle='#050605';g.fillRect(0,0,W,H);g.textBaseline='alphabetic';g.textAlign='left';
  const mono=(px:number,w=400)=>{g.font=`${w} ${px}px "Gate Mono",monospace`;},sans=(px:number,w=700)=>{g.font=`${w} ${px}px "Gate Sans",sans-serif`;};
  mono(34);g.fillStyle=PALE;g.fillText('03:12',30,56);g.textAlign='right';g.fillStyle=DIM;g.fillText(tr('нет сети'),W-30,56);g.textAlign='left';
  if(!s.sensor){g.fillStyle=PALE;sans(58);const t=tr('Датчик не подключён').split(' '),a=t.slice(0,-1).join(' '),b=t[t.length-1]!;g.textAlign='center';g.fillText(a,W/2,470);g.fillText(b,W/2,540);if(blink){g.fillStyle=DIM;g.fillRect(W/2-90,600,180,8);}g.textAlign='left';return;}
  if(!big){sans(44);g.fillStyle=c;g.fillText(tr(APPS[s.app]),30,140);g.fillStyle=c;g.fillRect(30,160,W-60,3);}
  const top=big?90:190;
  if(s.app===0){
    const cx=W/2,cy=top+(big?430:300),R=big?230:212,a0=Math.PI*1.16,a1=Math.PI*1.84,at=(k:number)=>a0+(a1-a0)*k;
    const arc=(k0:number,k1:number,col:string,w:number)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(cx,cy,R,at(k0),at(k1));g.stroke();},w=big?54:26,k=needle(s.now.rad),n1=needle(LIMIT.rad),n2=needle(LIMIT.radRed);
    arc(0,n1,'#59502c',w);arc(n1+.006,n2,c,w);arc(n2+.006,1,RED,w);
    g.fillStyle=PALE;mono(24);g.textAlign='center';if(!big)for(const v of [.1,1,10,100]){const q=at(needle(v));g.fillText(String(v),cx+Math.cos(q)*(R-46),cy+Math.sin(q)*(R-46)+8);}
    g.strokeStyle=PALE;g.lineWidth=big?16:7;g.beginPath();const q=at(k);g.moveTo(cx,cy);g.lineTo(cx+Math.cos(q)*(R-(big?10:-8)),cy+Math.sin(q)*(R-(big?10:-8)));g.stroke();g.fillStyle=PALE;g.fillRect(cx-14,cy-14,28,28);
    g.fillStyle=lvl===2?RED:lvl?c:PALE;sans(big?170:150);g.fillText(num(s.now.rad),cx,cy+(big?230:180));
    if(!big){g.fillStyle=DIM;mono(32);g.fillText(tr('мкЗв/ч'),cx,cy+226);g.fillStyle=PALE;g.fillText(`${tr('доза')} ${s.dose<100?s.dose.toFixed(2):Math.round(s.dose)} ${tr('мкЗв')}`,cx,cy+276);}
  }else if(s.app===1){
    const rows:[string,string,number,string,boolean][]=[['O₂',s.now.o2.toFixed(1)+' %',Math.min(1,Math.max(0,(s.now.o2-15)/6)),'',s.now.o2<LIMIT.o2],['CO',Math.round(s.now.co)+' ppm',Math.min(1,s.now.co/90),'',s.now.co>LIMIT.co],['H₂S',Math.round(s.now.h2s)+' ppm',Math.min(1,s.now.h2s/30),'',s.now.h2s>LIMIT.h2s],[tr('Пыль'),s.now.dust.toFixed(1)+' '+tr('мг/м³'),Math.min(1,s.now.dust/2),'',s.now.dust>LIMIT.dust]];
    const h=big?640:360,w=(W-60)/4,y0=top+(big?40:50);
    rows.forEach(([n,v,k,,bad],i)=>{const x=30+i*w;g.strokeStyle='#33434b';g.lineWidth=3;g.strokeRect(x+10,y0,w-26,h);g.fillStyle=bad&&(blink||lvl<2)?RED:c;const f=Math.max(6,(h-12)*k);for(let y=0;y<f;y+=big?40:24)g.fillRect(x+16,y0+h-6-Math.min(f,y+(big?33:18)),w-38,Math.min(f-y,big?33:18));
      g.textAlign='center';g.fillStyle=bad?RED:PALE;sans(big?46:36);g.fillText(n,x+w/2-3,y0+h+(big?64:48));if(!big){mono(22);g.fillStyle=bad?RED:DIM;const [a,...b]=v.split(' ');g.fillText(a!,x+w/2-3,y0+h+82);g.fillText(b.join(' '),x+w/2-3,y0+h+108);}});
  }else{
    const n=lamps(s.now.emf),r=big?84:66,g0=(W-60-5*r)/4;for(let i=0;i<5;i++){const x=30+i*(r+g0),on=i<n;g.fillStyle=on?(i>2?RED:c):'#241210';g.fillRect(x,top+(big?60:40),r,big?250:120);}
    g.textAlign='center';g.fillStyle=lvl?RED:PALE;sans(big?170:150);g.fillText(num(s.now.emf),W/2,top+(big?540:350));if(!big){g.fillStyle=DIM;mono(32);g.fillText(tr('мГс'),W/2,top+396);}
    const y=top+(big?700:480);g.strokeStyle=c;g.lineWidth=big?9:4;g.beginPath();s.wave.forEach((v,i)=>{const X=30+i/(s.wave.length-1)*(W-60),Y=y-v*(big?90:44);if(i)g.lineTo(X,Y);else g.moveTo(X,Y);});g.stroke();
  }
  g.textAlign='left';
  if(!big){
    // the last minute
    const y0=752,h=140,p=s.past,top_=Math.max(...p,s.app===0?.4:s.app===1?1:12);g.strokeStyle='#2b2a24';g.lineWidth=2;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(30,y0+i*h/4);g.lineTo(W-30,y0+i*h/4);g.stroke();}
    const lim=s.app===0?LIMIT.rad:s.app===1?1:LIMIT.emf;if(lim<top_){g.strokeStyle=RED;g.setLineDash([8,8]);g.beginPath();g.moveTo(30,y0+h-h*lim/top_);g.lineTo(W-30,y0+h-h*lim/top_);g.stroke();g.setLineDash([]);}
    g.strokeStyle=c;g.lineWidth=4;g.beginPath();p.forEach((v,i)=>{const X=W-30-(p.length-1-i)*(W-60)/59,Y=y0+h-Math.min(1,v/top_)*h;if(i)g.lineTo(X,Y);else g.moveTo(X,Y);});g.stroke();
    mono(24);g.fillStyle=DIM;g.fillText(tr('последняя минута'),30,932);g.textAlign='right';g.fillStyle=lvl===2?RED:lvl?c:DIM;if(lvl<2||blink)g.fillText(tr(lvl===2?'ОПАСНО':lvl?'выше нормы':'норма'),W-30,932);g.textAlign='left';
  }else if(lvl===2&&blink){g.strokeStyle=RED;g.lineWidth=26;g.strokeRect(13,83,W-26,H-96);}
}
export const EMPTY:Reading={rad:0,o2:CLEAN.o2,co:0,h2s:0,dust:0,emf:FIELD};
