import * as T from 'three';
/** The instruments of Ilya's car: two dials with needles, the little screen between them, the lamps. Drawn only when something on it has changed. */
export type Panel={/** km/h */speed:number;/** revolutions, thousands */revs:number;/** minutes since midnight */clock:number;/** 0..1 */light:number;hazard:boolean;/** the engine is dead: warning lamps */dead:boolean;fuel:number;/** km on the counter */odo:number};
const W=1024,H=512,FACE='"PT Sans Narrow","Arial Narrow",sans-serif';
export class Dash{
  readonly texture:T.CanvasTexture;private readonly c=document.createElement('canvas');private readonly back=document.createElement('canvas');private last='';
  constructor(){
    this.c.width=this.back.width=W;this.c.height=this.back.height=H;this.face(this.back.getContext('2d')!);
    this.texture=new T.CanvasTexture(this.c);this.texture.colorSpace=T.SRGBColorSpace;this.texture.anisotropy=8;this.texture.flipY=false;
  }
  /** What never changes. The cluster is 3.36 times as wide as it is high, the picture only twice: everything is drawn narrower. */
  private face(g:CanvasRenderingContext2D){
    g.fillStyle='#07080a';g.fillRect(0,0,W,H);
    for(const [x,top,step,red] of [[218,220,20,999],[806,8,1,6.4]] as const){
      g.save();g.translate(x,268);g.scale(.595,1);
      const r=g.createRadialGradient(0,-60,20,0,0,232);r.addColorStop(0,'#17191c');r.addColorStop(.8,'#0d0e10');r.addColorStop(1,'#050506');g.fillStyle=r;g.beginPath();g.arc(0,0,232,0,7);g.fill();g.lineWidth=5;g.strokeStyle='#3a3d40';g.stroke();g.lineWidth=1.5;g.strokeStyle='#8a8d8e';g.beginPath();g.arc(0,0,226,3.6,5.8);g.stroke();
      const n=top/step;g.textAlign='center';g.textBaseline='middle';
      for(let i=0;i<=n*4;i++){const v=i/4*step,a=angle(v/top),big=i%4===0,hot=v>=red;g.strokeStyle=hot?'#c23a24':big?'#dcdcd2':'#8b8c86';g.lineWidth=big?5:2.4;g.beginPath();g.moveTo(Math.cos(a)*214,Math.sin(a)*214);g.lineTo(Math.cos(a)*(big?184:198),Math.sin(a)*(big?184:198));g.stroke();
        if(big){g.fillStyle=hot?'#c23a24':'#dedfd6';g.font=`700 ${n>9?33:40}px ${FACE}`;g.fillText(String(v),Math.cos(a)*150,Math.sin(a)*150);}}
      g.fillStyle='#8f9089';g.font=`400 24px ${FACE}`;g.fillText(top>100?'km/h':'x1000 r/min',0,86);g.restore();
    }
    g.fillStyle='#040506';g.strokeStyle='#26282a';g.lineWidth=3;g.fillRect(404,96,216,330);g.strokeRect(404,96,216,330);
  }
  draw(p:Panel){
    const key=[Math.round(p.speed*2),Math.round(p.revs*40),Math.floor(p.clock),Math.round(p.light*20),p.hazard,p.dead,Math.floor(p.odo)].join();if(key===this.last)return;this.last=key;
    const g=this.c.getContext('2d')!;g.globalAlpha=1;g.drawImage(this.back,0,0);
    // the screen: hours, kilometres, what is left in the tank
    const on=p.dead?.35:1,amber=(k:number)=>`rgba(226,170,98,${k*on})`;g.save();g.translate(512,0);g.scale(.62,1);g.textAlign='center';g.textBaseline='middle';
    const h=Math.floor(p.clock/60)%24,m=Math.floor(p.clock)%60,two=(n:number)=>String(n).padStart(2,'0');
    g.fillStyle=amber(.95);g.font=`700 104px ${FACE}`;g.fillText(`${two(h)}:${two(m)}`,0,170);g.fillStyle=amber(.55);g.font=`400 40px ${FACE}`;g.fillText('+2 °C',0,248);
    g.fillStyle=amber(.7);g.font=`400 44px ${FACE}`;g.fillText(`${Math.floor(p.odo)} km`,0,384);
    for(let i=0;i<8;i++){g.fillStyle=amber(i<p.fuel*8?.8:.16);g.fillRect(-124+i*32,300,24,26);}g.restore();
    const lamp=(x:number,y:number,color:string,lit:boolean,d:(g:CanvasRenderingContext2D)=>void)=>{g.save();g.translate(x,y);g.scale(.6,1);g.strokeStyle=g.fillStyle=lit?color:'#17181a';g.lineWidth=5;g.lineJoin='round';d(g);g.restore();};
    const arrow=(s:number)=>(q:CanvasRenderingContext2D)=>{q.beginPath();q.moveTo(-26*s,0);q.lineTo(0,-22);q.lineTo(0,-9);q.lineTo(24*s,-9);q.lineTo(24*s,9);q.lineTo(0,9);q.lineTo(0,22);q.closePath();q.fill();};
    lamp(446,56,'#4fbf5a',p.hazard,arrow(1));lamp(578,56,'#4fbf5a',p.hazard,arrow(-1));
    lamp(512,56,'#4a86d8',!p.dead,q=>{q.beginPath();q.arc(-4,0,18,-1.57,1.57,true);q.closePath();q.stroke();for(const y of [-14,0,14]){q.beginPath();q.moveTo(8,y);q.lineTo(28,y+5);q.stroke();}});
    lamp(446,462,'#d03a26',p.dead,q=>{q.strokeRect(-26,-14,52,32);q.fillRect(-18,-22,10,8);q.fillRect(8,-22,10,8);});
    lamp(512,462,'#e0a030',p.dead,q=>{q.beginPath();q.moveTo(-30,4);q.lineTo(-18,4);q.lineTo(-18,-12);q.lineTo(12,-12);q.lineTo(22,0);q.lineTo(22,18);q.lineTo(-18,18);q.lineTo(-18,4);q.stroke();});
    lamp(578,462,'#d03a26',p.dead,q=>{q.beginPath();q.arc(0,-12,9,0,7);q.fill();q.beginPath();q.moveTo(-15,20);q.lineTo(0,0);q.lineTo(15,20);q.stroke();});
    for(const [x,k] of [[218,p.speed/220],[806,p.revs/8]] as const){
      g.save();g.translate(x,268);g.scale(.595,1);const a=angle(k);
      const needle=(dx:number,dy:number,c:string)=>{g.save();g.translate(dx,dy);g.rotate(a);g.fillStyle=c;g.beginPath();g.moveTo(-42,-7);g.lineTo(196,-2.4);g.lineTo(196,2.4);g.lineTo(-42,7);g.closePath();g.fill();g.restore();};
      needle(7,11,'rgba(0,0,0,.6)');needle(0,0,'#e0572c');g.fillStyle='#16181a';g.beginPath();g.arc(0,0,33,0,7);g.fill();g.strokeStyle='#3c3f41';g.lineWidth=3;g.stroke();g.restore();
    }
    g.globalAlpha=1-p.light;g.fillStyle='#000';g.fillRect(0,0,W,H);g.globalAlpha=1;this.texture.needsUpdate=true;
  }
  dispose(){this.texture.dispose();}
}
/** from seven o'clock round to five */
const angle=(k:number)=>(130+280*Math.min(1,Math.max(0,k)))*Math.PI/180;
