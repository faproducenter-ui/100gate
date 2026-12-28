import {has,step,type Shift} from './gates';
import {ORDERS} from './orders';
import {tr} from '../zone/lang';
/** The order of the shift as it is printed and written on: the same picture hangs on the hook in the lock and is raised to the eyes. */
export const PAPER={w:512,h:720};
const rnd=(s:number)=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
export function drawOrder(c:HTMLCanvasElement,s:Shift,k=1){
  const W=PAPER.w,H=PAPER.h,g=c.getContext('2d')!,o=ORDERS[s.n],r=rnd(s.n*977);if(c.width!==W*k){c.width=W*k;c.height=H*k;}
  g.setTransform(k,0,0,k,0,0);g.globalAlpha=1;g.fillStyle='#c8bfa2';g.fillRect(0,0,W,H);
  for(let i=0;i<26;i++){g.fillStyle=`rgba(104,76,40,${r()*.09})`;g.beginPath();g.ellipse(r()*W,r()*H,20+r()*130,20+r()*110,r()*3,0,7);g.fill();}
  for(let i=0;i<500;i++){g.fillStyle=`rgba(60,50,34,${r()*.12})`;g.fillRect(r()*W,r()*H,1+r()*2,1);}
  // the fold, the hole of the hook
  g.fillStyle='rgba(70,54,30,.14)';g.fillRect(0,H*.5,W,2);g.fillStyle='rgba(255,250,230,.16)';g.fillRect(0,H*.5+2,W,2);g.fillStyle='#1c1a15';g.beginPath();g.arc(W/2,24,7,0,7);g.fill();
  const ink='#23262b',type='"Gate Type","Courier New",monospace',hand='"Gate Hand","Segoe Script",cursive';g.fillStyle=ink;g.textBaseline='alphabetic';g.textAlign='left';
  g.font=`22px ${type}`;g.fillText(tr('НИИ «ГОРИЗОНТ»'),38,76);g.textAlign='right';g.fillText('03.12.87',W-38,76);g.fillRect(38,90,W-76,2);
  g.textAlign='center';g.font=`700 38px ${type}`;g.fillText(tr('НАРЯД')+' № '+String(s.n).padStart(3,'0'),W/2,146);g.textAlign='left';g.font=`20px ${type}`;g.fillText(tr('Дежурный')+':',38,196);g.font=`34px ${hand}`;g.fillText(tr('Семёнов'),174,198);g.fillRect(168,206,W-206,1);
  if(!o){g.font=`26px ${type}`;g.fillText('—',38,280);return;}
  const now=step(s);
  o.lines.forEach((l,i)=>{const y=276+i*82,done=has(s,l.id),text=tr(l.text);let size=27;g.font=`${size}px ${type}`;while(g.measureText(text).width>W-126&&size>15){size--;g.font=`${size}px ${type}`;}
    g.fillStyle=ink;g.fillText(`${i+1}.`,38,y);g.fillText(text,78,y);const w=g.measureText(text).width;
    if(now===l.id){g.strokeStyle='#7a2117';g.lineWidth=3.2;g.beginPath();for(let a=0;a<=44;a++){const f=a/44*6.9-2.7,x=78+w/2+Math.cos(f)*(w/2+26+a*.12),yy=y-9+Math.sin(f)*(25+a*.10);if(a)g.lineTo(x,yy);else g.moveTo(x,yy);}g.stroke();}
    if(done){g.save();g.translate(W-128,y-4);g.rotate(-.09+r()*.10);g.globalAlpha=.80;g.strokeStyle=g.fillStyle='#3a3f86';g.lineWidth=3;g.strokeRect(-76,-24,152,38);let q=22;g.font=`700 ${q}px ${type}`;while(g.measureText(tr('Выполнено')).width>136&&q>12){q--;g.font=`700 ${q}px ${type}`;}g.textAlign='center';g.fillText(tr('Выполнено'),0,3);g.restore();g.textAlign='left';g.globalAlpha=1;}});
  g.fillStyle=ink;g.font=`18px ${type}`;g.fillText(tr('Нач. смены'),38,H-66);g.font=`32px ${hand}`;g.fillText(tr('Ткач'),190,H-64);g.fillRect(180,H-56,170,1);
}
