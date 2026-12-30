import * as T from 'three';
import * as Skeleton from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {Camcorder} from './camcorder';
import type {Ghost} from './monsters/creatures.js';
/** What only the camera sees: chalk of the shifts before, warmth, and her. All of it stands in a scene of its own (Camcorder.unseen) and costs nothing while nothing is shown. */
/** Two have been writing on these walls. The letters of one lean to the right: he is never wrong. Those of the other stand straight. */
export type Writer='leaning'|'straight';
const canvas=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return{c,g:c.getContext('2d')!};};
const noise=(s:number)=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
function chalk(lines:readonly string[],who:Writer,seed:number){
  const {c,g}=canvas(1024,140*lines.length+90),r=noise(seed);g.textAlign='center';g.textBaseline='alphabetic';g.lineJoin='round';
  // Marck Script leans by itself: the straight hand is set upright and presses harder
  lines.forEach((l,i)=>{const size=who==='leaning'?128:122;g.font=`${size}px "Gate Hand","Segoe Script",cursive`;const w=[...l].reduce((s,ch)=>s+g.measureText(ch).width,0),k=Math.min(1,960/w);let x=512-w*k/2;
    for(const ch of l){const a=g.measureText(ch).width*k;g.save();g.translate(x+a/2,140*(i+1)+(r()-.5)*9+i*4);g.rotate((r()-.5)*.05);g.transform(k,0,who==='leaning'?-.20:.27,k,0,0);g.fillStyle=g.strokeStyle='#fff';if(who==='straight'){g.lineWidth=3.4;g.strokeText(ch,0,0);}g.fillText(ch,0,0);g.restore();x+=a;}});
  // the wall under the chalk is rough
  g.globalCompositeOperation='destination-out';for(let i=0;i<5200;i++){g.fillStyle=`rgba(0,0,0,${.25+r()*.7})`;const s=.6+r()*2.6;g.fillRect(r()*c.width,r()*c.height,s*(1+r()*2.5),s);}
  g.globalCompositeOperation='destination-over';g.filter='blur(7px)';g.globalAlpha=.16;g.drawImage(c,3,4);return c;
}
/** a hand that has pushed, a man who has leaned: warmth has no edges */
function warmth(what:'palm'|'man'){
  const {c,g}=canvas(256,what==='man'?512:256);g.fillStyle='#fff';g.strokeStyle='#fff';g.lineCap='round';
  if(what==='palm'){g.filter='blur(5px)';g.beginPath();g.ellipse(124,168,40,46,.1,0,7);g.fill();g.lineWidth=20;for(const [x,y,X,Y] of [[96,140,80,66],[116,130,112,42],[138,132,146,48],[158,144,176,76],[92,176,44,140]] as const){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();}}
  else{g.filter='blur(11px)';g.beginPath();g.ellipse(128,62,27,35,0,0,7);g.fill();g.beginPath();g.roundRect(112,90,32,34,10);g.fill();g.beginPath();g.roundRect(74,112,108,164,30);g.fill();
    g.beginPath();g.roundRect(62,120,30,132,14);g.roundRect(166,120,30,140,14);g.fill();g.beginPath();g.roundRect(84,262,40,196,16);g.roundRect(132,262,40,202,16);g.fill();
    // the bag on his back held the warmth away: a dark square between the shoulders
    g.globalCompositeOperation='destination-out';g.globalAlpha=.62;g.beginPath();g.roundRect(94,138,68,104,16);g.fill();}
  g.filter='none';return c;
}
export class Unseen{
  /** her, as the camera sees her */readonly her=new T.Group();private body?:T.Object3D;private mixer?:T.AnimationMixer;private clips:T.AnimationClip[]=[];private pose='';private matter?:T.MeshStandardMaterial;
  private readonly own:{dispose():void}[]=[];
  constructor(private readonly hand:Camcorder,private readonly ghost?:Ghost){
    const day=new T.HemisphereLight(0xffffff,0x4c4c4c,4.2),key=new T.DirectionalLight(0xffffff,4.6);key.position.set(1,2,2);hand.unseen.add(day,key,this.her);this.her.visible=false;
  }
  private flat(c:HTMLCanvasElement,w:number,h:number,tone:number,opacity:number){
    const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.anisotropy=8;const m=this.hand.lens(new T.MeshBasicMaterial({map:t,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}));m.color.setScalar(tone);
    const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.visible=false;this.hand.unseen.add(o);this.own.push(t,m,o.geometry);return o;
  }
  /** chalk on a wall, w metres wide; on a lit wall it has to be dark to be read at all */
  words(lines:readonly string[],who:Writer,w:number,seed=lines.join('').length*31){const c=chalk(lines,who,seed);return this.flat(c,w,w*c.height/c.width,.86,.86);}
  warm(what:'palm'|'man',h:number){return this.flat(warmth(what),h*(what==='man'?.5:1),h,.92,.62);}
  tone(o:T.Object3D,dark:boolean){((o as T.Mesh).material as T.MeshBasicMaterial).color.setScalar(dark?.03:.86);}
  /** She is made of the same body as the one who stands in the corridors, but of another matter. Built when she is first needed. */
  private build(){
    if(this.body||!this.ghost)return;const src=this.ghost.near as T.SkinnedMesh,own=src.material as T.MeshStandardMaterial,g=Skeleton.clone(this.ghost.model as T.Object3D);const drop:T.Object3D[]=[];
    g.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;if(m.name!==src.name||m.geometry!==src.geometry||(m as T.SkinnedMesh).isSkinnedMesh!==true||drop.length&&this.kept){drop.push(o);return;}if(this.kept){drop.push(o);return;}this.kept=true;
      m.visible=true;m.frustumCulled=false;const a=this.hand.lens(new T.MeshStandardMaterial({map:own.map,normalMap:own.normalMap,roughness:1,side:T.DoubleSide,alphaTest:.5}));m.material=a;this.matter=a;this.own.push(a);});
    for(const o of drop)o.removeFromParent();this.body=g;g.position.set(0,0,0);this.her.add(g);this.mixer=new T.AnimationMixer(g);this.clips=Object.values(this.ghost.clips as Record<string,T.AnimationAction>).map(a=>a.getClip());
  }
  private kept=false;
  get names(){return this.clips.map(c=>c.name);}
  /** puts her there; without a place she is gone. A small tone: a dark figure without a face */
  stand(p?:{x:number;y:number;z:number},yaw=0,pose='stand',tone=1){
    if(!p){this.her.visible=false;return;}this.build();if(!this.body)return;this.matter?.color.setScalar(tone);this.her.position.set(p.x,p.y,p.z);this.her.rotation.y=yaw;this.her.visible=true;
    if(this.pose!==pose&&this.mixer){const c=this.clips.find(q=>q.name===pose)??this.clips[0];this.mixer.stopAllAction();if(c)this.mixer.clipAction(c).reset().play();this.pose=pose;this.mixer.update(.4);}
  }
  update(dt:number){if(this.her.visible)this.mixer?.update(dt);}
  dispose(){for(const o of this.own)o.dispose();this.hand.unseen.clear();}
}
