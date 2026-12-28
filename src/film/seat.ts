import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {shade,type Shared} from './car';
/** What lies on the seat beside Ilya: the opened parcel and the cassette recorder that came in it. Origin: the cushion, +z forward. */
const random=(seed:number)=>{let s=seed;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};};
function canvas(w:number,h:number,d:(g:CanvasRenderingContext2D,r:()=>number)=>void,seed=3){const c=document.createElement('canvas');c.width=w;c.height=h;d(c.getContext('2d')!,random(seed));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
const board=(tone:string,label:boolean)=>canvas(512,384,(g,r)=>{
  g.fillStyle=tone;g.fillRect(0,0,512,384);for(let i=0;i<5200;i++){const k=r();g.strokeStyle=k<.5?`rgba(60,38,18,${r()*.10})`:`rgba(230,200,150,${r()*.09})`;const x=r()*512,y=r()*384;g.beginPath();g.moveTo(x,y);g.lineTo(x+4+r()*16,y+(r()-.5)*2);g.stroke();}
  for(let x=0;x<512;x+=9){g.fillStyle='rgba(50,30,12,.045)';g.fillRect(x,0,3,384);}
  for(let i=0;i<9;i++){g.strokeStyle=`rgba(58,36,18,${.12+r()*.2})`;g.lineWidth=1+r()*2;g.beginPath();const x=r()*512,y=r()*384;g.moveTo(x,y);g.quadraticCurveTo(x+r()*120-60,y+r()*80-40,x+r()*220-110,y+r()*140-70);g.stroke();}
  if(label){g.save();g.translate(262,196);g.rotate(-.035);g.fillStyle='#d9d0b8';g.fillRect(-150,-86,300,172);g.fillStyle='#29313f';g.font='34px "Gate Hand","Segoe Script",cursive';g.fillText('Илье',-126,-34);g.font='26px "Gate Hand","Segoe Script",cursive';g.fillText('без обратного адреса',-126,8);g.strokeStyle='#7d745f';g.lineWidth=1.5;for(const y of [-22,20,58]){g.beginPath();g.moveTo(-130,y);g.lineTo(130,y);g.stroke();}
    g.strokeStyle='rgba(122,33,23,.75)';g.lineWidth=5;g.beginPath();g.arc(86,40,40,0,7);g.stroke();g.fillStyle='rgba(122,33,23,.8)';g.font='700 19px "PT Sans Narrow",Arial';g.textAlign='center';g.fillText('ЗАРНИЦА',86,38);g.fillText('02 12',86,60);g.restore();}
},label?5:9);

export class SeatThings{
  readonly root=new T.Group();private readonly reels:T.Object3D[]=[];private readonly led:T.MeshStandardMaterial;
  constructor(shared:Shared){
    const mat=(p:T.MeshStandardMaterialParameters)=>{const m=new T.MeshStandardMaterial({roughness:.7,envMapIntensity:.4,...p});shade(m,shared);return m;};
    const add=(g:T.BufferGeometry,m:T.Material,to:T.Object3D,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);to.add(o);return o;};
    // --- the parcel: thick board, four flaps that stand as they were torn open
    const box=new T.Group(),W=.27,D=.20,H=.115,k=.005,out=mat({map:board('#8d6a42',true),roughness:.92}),inn=mat({map:board('#9d7a50',false),roughness:.95});box.position.set(-.075,.002,.03);box.rotation.y=.10;this.root.add(box);
    add(new T.BoxGeometry(W,k,D),inn,box,0,k/2,0);for(const s of [1,-1]){add(new T.BoxGeometry(W,H,k),out,box,0,H/2,s*D/2);add(new T.BoxGeometry(k,H,D),inn,box,s*W/2,H/2,0);}
    const flap=(w:number,d:number,x:number,z:number,ry:number,a:number,m:T.Material)=>{const p=new T.Group();p.position.set(x,H,z);p.rotation.set(0,ry,0);const q=new T.Group();q.rotation.x=a;p.add(q);add(new T.BoxGeometry(w,.0035,d),m,q,0,0,d/2);box.add(p);};
    flap(W-.01,D*.48,0,D/2,0,.55,inn);flap(W-.01,D*.48,0,-D/2,Math.PI,-.35,out);flap(D-.01,W*.34,W/2,0,Math.PI/2,.9,inn);flap(D-.01,W*.34,-W/2,0,-Math.PI/2,.15,inn);
    // --- crumpled newspaper in it
    const news=canvas(256,256,(g,r)=>{g.fillStyle='#b8b09a';g.fillRect(0,0,256,256);for(let c=0;c<4;c++)for(let y=8;y<250;y+=5){g.fillStyle=`rgba(30,28,24,${.35+r()*.3})`;let x=6+c*63;while(x<c*63+58){const w=3+r()*9;g.fillRect(x,y,Math.min(w,c*63+60-x),1.7);x+=w+2;}}g.fillStyle='rgba(30,28,24,.8)';g.fillRect(6,40,118,14);},21);
    {const g=new T.PlaneGeometry(W-.02,D-.02,22,16).rotateX(-Math.PI/2),p=g.getAttribute('position'),r=random(8),h=Array.from({length:12},()=>[(r()-.5)*W,(r()-.5)*D,r()*6.28,30+r()*60]);for(let i=0;i<p.count;i++){let y=0;for(const [x,z,a,f] of h)y+=Math.abs(Math.sin(((p.getX(i)-x!)*Math.cos(a!)+(p.getZ(i)-z!)*Math.sin(a!))*f!))*.0052;p.setY(i,y);}const f=g.toNonIndexed();f.computeVertexNormals();add(f,mat({map:news,roughness:.95}),box,0,.035,0);}
    // --- cut twine over the edge
    {const c=new T.CatmullRomCurve3([[-.15,.004,-.06],[-.142,.09,-.05],[-.12,.122,-.045],[-.06,.118,-.05],[-.045,.13,-.02],[-.075,.126,.02]].map(q=>new T.Vector3(...q as [number,number,number])));add(new T.TubeGeometry(c,36,.0016,5),mat({color:0xb59a6c,roughness:1}),box);}
    // --- the recorder lies in front of the box, its face up and turned to the driver
    const rec=new T.Group();rec.position.set(.105,.052,.045);rec.rotation.set(0,1.42,0);rec.rotateX(.72);this.root.add(rec);const w=.108,d=.176,h=.040;
    const face=canvas(432,704,(g,r)=>{
      g.fillStyle='#3a3d40';g.fillRect(0,0,432,704);for(let i=0;i<9000;i++){g.fillStyle=`rgba(${r()<.5?'255,255,255':'0,0,0'},${r()*.05})`;g.fillRect(r()*432,r()*704,1.5,1.5);}
      // speaker slots, the name of the works, the scratches of forty years
      g.fillStyle='#060607';for(let y=0;y<11;y++)g.fillRect(52,58+y*16,328,7);g.fillStyle='#b9b5a6';g.font='700 30px "PT Sans Narrow",Arial';g.fillText('ЗАРЯ-302',52,268);g.font='22px "PT Sans Narrow",Arial';g.fillStyle='#8f8b7e';g.textAlign='right';g.fillText('диктофон',380,268);
      g.strokeStyle='rgba(190,190,185,.25)';for(let i=0;i<46;i++){g.lineWidth=.5+r();g.beginPath();const x=r()*432,y=r()*704,a=r()*6.28,l=8+r()*60;g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
      g.strokeStyle='rgba(150,150,146,.35)';g.lineWidth=7;g.strokeRect(2,2,428,700);
    },31);
    const body=mat({color:0x34373a,roughness:.5}),top=mat({map:face,roughness:.46});add(new RoundedBoxGeometry(w,h,d,3,.006),body,rec);
    // the face is a frame round the window
    {const s=new T.Shape();s.moveTo(-w/2+.004,-d/2+.004);s.lineTo(w/2-.004,-d/2+.004);s.lineTo(w/2-.004,d/2-.004);s.lineTo(-w/2+.004,d/2-.004);s.closePath();const q=new T.Path(),x=.043,a=-.038,b=.020;q.moveTo(-x,a);q.lineTo(-x,b);q.lineTo(x,b);q.lineTo(x,a);q.closePath();s.holes.push(q);const g=new T.ExtrudeGeometry(s,{depth:.0045,bevelEnabled:false}),u=g.getAttribute('uv'),p=g.getAttribute('position');for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/d+.5);g.rotateX(-Math.PI/2);add(g,top,rec,0,h/2-.0005,0);}
    // the cassette behind the window
    const label=canvas(512,330,(g,r)=>{g.fillStyle='#cfc6ab';g.fillRect(0,0,512,330);g.fillStyle='#7a2117';g.fillRect(0,0,512,26);g.strokeStyle='#8b836c';g.lineWidth=2;for(const y of [82,118]){g.beginPath();g.moveTo(34,y);g.lineTo(478,y);g.stroke();}g.fillStyle='#26304a';g.font='46px "Gate Hand","Segoe Script",cursive';g.fillText('Тебе. Слушай в дороге',40,76);g.fillStyle='#141516';g.beginPath();g.roundRect(120,138,272,104,14);g.fill();for(let i=0;i<500;i++){g.fillStyle=`rgba(70,52,30,${r()*.16})`;g.beginPath();g.arc(r()*512,r()*330,r()*4,0,7);g.fill();}},17);
    const L=.0205;add(new T.PlaneGeometry(.084,.0545).rotateX(-Math.PI/2),mat({map:label,roughness:.8}),rec,0,L,.009);
    const tape=mat({color:0x2a1a10,roughness:.3}),cog=mat({color:0xd8d4c6,roughness:.5});
    for(const [i,s] of [-1,1].entries()){const reel=new T.Group();reel.position.set(s*.0205,L+.0006,.0095);rec.add(reel);this.reels.push(reel);add(new T.CylinderGeometry(i?.0145:.0105,i?.0145:.0105,.0008,28),tape,reel);
      const ring=new T.Mesh(new T.TorusGeometry(.0056,.0014,6,22).rotateX(Math.PI/2),cog);ring.position.y=.0010;reel.add(ring);for(let t=0;t<6;t++){const a=t/6*Math.PI*2,m=add(new T.BoxGeometry(.0024,.0014,.0011),cog,reel,Math.cos(a)*.0043,.0011,Math.sin(a)*.0043);m.rotation.y=-a;}}
    {const pane=new T.MeshStandardMaterial({color:0x0c1012,transparent:true,opacity:.20,roughness:.08,envMapIntensity:1.4,depthWrite:false});add(new T.PlaneGeometry(.086,.058).rotateX(-Math.PI/2),pane,rec,0,h/2+.0032,.009).renderOrder=2;}
    // five keys, the second one is down; the lamp
    for(let i=0;i<5;i++){const down=i===1;add(new RoundedBoxGeometry(.0165,.012,.022,2,.0016),i===0?mat({color:0x6d1d14,roughness:.5}):mat({color:0x9b988c,roughness:.45}),rec,-.0385+i*.01925,h/2+(down?-.001:.0035),.0665);}
    this.led=mat({color:0x300805,emissive:0xff2210,emissiveIntensity:1.6});add(new T.CylinderGeometry(.0019,.0019,.003,10),this.led,rec,.043,h/2+.005,-.016);
  }
  /** turn of the reels, seconds of tape run */
  update(t:number,on:boolean){this.reels.forEach((r,i)=>{r.rotation.y=-t*(i?1.35:1.9);});this.led.emissiveIntensity=on?1.6:0;}
}
