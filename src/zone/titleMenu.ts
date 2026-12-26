import {tr} from './lang';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Spring,travel} from '../film/gesture';
import {patch} from './engine/mats.js';
import {marker} from './marker';
import {canFullscreen} from '../platform';

const throughLens=(x:number,y:number):[number,number]=>[x,y];

/**
 * The main menu is a thing in the game: the duty operator's tapes on his console, with the live monitors behind them. Pointing at a tape
 * draws it out of the stack; choosing it brings it to the eye, and starting the game carries the view into the monitor.
 * The page lays invisible buttons over the tapes (Interface.tsx), so mouse, touch, keyboard and screen readers all work.
 */
export type TapeAction='continue'|'start'|'story'|'settings'|'fullscreen'|'credits';
export const TAPES:readonly {id:TapeAction;label:string;color:string}[]=[
  {id:'continue',label:'Продолжить',color:'#a9d3da'},{id:'start',label:'Новая игра',color:'#a9d3da'},{id:'story',label:'История',color:'#a9d3da'},{id:'settings',label:'Настройки',color:'#a9d3da'},
  {id:'fullscreen',label:'На весь экран',color:'#a9d3da'},{id:'credits',label:'Авторы',color:'#d0574a'},
];
/** Set by the page's buttons, read by the scene. */
export const titleMenu:{hover:TapeAction|null;press:TapeAction|null;saved:boolean;/** the menu lies over the desk: the tapes are put away */away:boolean}={hover:null,press:null,saved:false,away:false};
/** Seconds from choosing a tape to what it does. */
export const PRESS_TIME=.72;

const W=.262,H=.044,D=.135;
type Tape={id:TapeAction;root:T.Group;slide:Spring;lift:Spring;home:T.Vector3;tilt:number;seed:number;mat:T.MeshStandardMaterial};

function spine(label:string,color:string,seed:number){
  const c=document.createElement('canvas');c.width=1024;c.height=172;const g=c.getContext('2d')!;
  g.fillStyle='#1c1d1b';g.fillRect(0,0,1024,172);
  let r=seed*4591;const rnd=()=>(r=(r*9301+49297)%233280)/233280;
  // a worn paper label, stuck on by hand: yellowed, scuffed at the corners
  g.save();g.translate(512,86);g.rotate((rnd()-.5)*.008);g.fillStyle='#2b2f2b';g.fillRect(-484,-70,968,140);
  g.fillStyle='#363b36';g.fillRect(-484,-70,968,7);g.fillStyle='#232723';g.fillRect(-484,58,968,12);g.restore();
  for(let i=0;i<900;i++){g.fillStyle=`rgba(${rnd()<.6?'10,11,10':'150,150,135'},${rnd()*.10})`;g.fillRect(rnd()*1024,rnd()*172,2+rnd()*46,1+rnd()*2);}
  for(let i=0;i<70;i++){const e=rnd()<.5?rnd()*36:988+rnd()*36;g.fillStyle=`rgba(168,160,138,${rnd()*.28})`;g.fillRect(e,rnd()*172,1+rnd()*7,1+rnd()*5);}
  marker(g,label,512,43,88,color,seed,820);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
/** Edge of a tape seen from the side: the shell, the lid's seam and the ribs. */
const shell=()=>new T.MeshStandardMaterial({color:0x161715,roughness:.62});

export class TitleMenu{
  readonly root=new T.Group();
  private readonly tapes:Tape[]=[];
  private shownFor='';
  private pressT=-1;private pressed:TapeAction|null=null;
  private readonly look=new T.Vector3();
  private readonly mx=new Spring(26,10);private readonly my=new Spring(26,10);private px=0;private py=0;
  /** the console's own frame: x along the desk, y up from its top, z towards the operator */
  constructor(scene:T.Scene,private readonly at:T.Vector3,/** the middle of the monitor the view goes into */private readonly screen:T.Vector3){
    this.root.position.copy(at);scene.add(this.root);
    const body=new RoundedBoxGeometry(W,H,D,3,.0035),seam=new T.BoxGeometry(W*1.002,.0012,D*1.004),rib=new T.BoxGeometry(.0012,H*.6,.05),dark=new T.MeshStandardMaterial({color:0x070807,roughness:.8});
    TAPES.forEach((t,i)=>{
      const root=new T.Group(),mat=new T.MeshStandardMaterial({map:spine(tr(t.label),t.color,i+3),roughness:.74,emissive:0xffffff,emissiveIntensity:0});
      mat.emissiveMap=mat.map;
      const b=new T.Mesh(body,shell()),s=new T.Mesh(seam,dark);s.position.y=H*.18;root.add(b,s);
      for(let k=0;k<7;k++)for(const x of [-1,1]){const m=new T.Mesh(rib,dark);m.position.set(x*(W/2+.0002),-.004,-.03+k*.010);m.scale.z=.05;root.add(m);}
      const face=new T.Mesh(new T.PlaneGeometry(W-.007,H-.006),mat);face.position.z=D/2+.0006;root.add(face);
      root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
      this.root.add(root);this.tapes.push({id:t.id,root,slide:new Spring(150,17),lift:new Spring(120,16),home:new T.Vector3(),tilt:0,seed:i*1.7,mat});
    });
    this.root.traverse(o=>{o.userData.noVis=true;const m=(o as T.Mesh).material as T.Material|undefined;if(m&&!m.userData.dusted){m.userData.dusted=true;patch(m,{wetK:0});}});
    this.root.visible=false;this.arrange();
  }
  private arrange(){
    const key=titleMenu.saved+'|'+canFullscreen();if(key===this.shownFor)return;this.shownFor=key;
    const stack=this.tapes.filter(t=>t.id!=='credits'&&(t.id!=='continue'||titleMenu.saved)&&(t.id!=='fullscreen'||canFullscreen())).reverse();
    for(const t of this.tapes)t.root.visible=stack.includes(t)||t.id==='credits';
    stack.forEach((t,i)=>{t.home.set([.004,-.007,.006,-.003,.005][i]!,H/2+i*(H+.0008),[0,.004,-.005,.002,-.003][i]!);t.tilt=[.02,-.045,.03,-.02,.035][i]!;});
    // the last one leans on the pile
    const lean=this.tapes.find(t=>t.id==='credits')!,h=stack.length*(H+.0008),a=Math.asin(Math.min(.97,(h-H*.15)/W));
    lean.home.set(W/2+.004+Math.cos(a)*W/2+Math.sin(a)*H/2,Math.sin(a)*W/2+Math.cos(a)*H/2,.008);lean.tilt=-a;
  }
  private pointer=(e:PointerEvent)=>{if(e.pointerType==='touch')return;this.px=e.clientX/innerWidth*2-1;this.py=e.clientY/innerHeight*2-1;};
  private listening=false;
  /** Poses the tapes and the camera. Returns how much the picture breaks up and goes dark (0..1) while the view goes into the monitor. */
  update(dt:number,time:number,camera:T.PerspectiveCamera,motion:boolean,active:boolean){
    if(active!==this.listening){this.listening=active;if(active)addEventListener('pointermove',this.pointer);else removeEventListener('pointermove',this.pointer);}
    if(titleMenu.away)titleMenu.press=titleMenu.hover=null;this.root.visible=active&&!titleMenu.away;if(!active){this.pressT=-1;this.pressed=null;return 0;}
    this.arrange();
    if(titleMenu.press&&titleMenu.press!==this.pressed){this.pressed=titleMenu.press;this.pressT=0;}
    if(!titleMenu.press&&this.pressed){this.pressed=null;this.pressT=-1;}
    if(this.pressT>=0)this.pressT+=dt;
    const into=this.pressed==='start'||this.pressed==='continue',k=this.pressT>=0?travel(this.pressT/PRESS_TIME):0;
    for(const t of this.tapes){
      const on=titleMenu.hover===t.id||this.pressed===t.id,out=t.slide.step(on?1:0,dt),up=t.lift.step(this.pressed===t.id?1:0,dt);
      t.root.position.copy(t.home);t.root.rotation.set(0,t.tilt,0);
      if(t.id==='credits'){t.root.rotation.set(0,0,t.tilt);t.root.position.x+=out*.012;}
      t.root.position.z+=out*.042;t.root.rotation.y*=1-out*.85;
      if(motion)t.root.position.z+=out*Math.sin(time*2.1+t.seed)*.0012;
      if(up>.001&&into){t.root.position.addScaledVector(new T.Vector3(-.16,.03,.08),up);t.root.rotation.y+=up*.35;}
      else if(up>.001){t.root.position.addScaledVector(new T.Vector3(.02,.11,.17),up);t.root.rotation.x-=up*.12;t.root.rotation.z*=1-up*.8;}
      t.mat.emissiveIntensity=.10+out*.34;
    }
    // the view: a slow handheld drift, a slight turn after the pointer, and on narrow screens a step back so the pile fits
    const mx=this.mx.step(motion?this.px:0,dt),my=this.my.step(motion?this.py:0,dt),drift=motion?Math.sin(time*.23):0,narrow=Math.max(1,1.62/camera.aspect);
    camera.fov=37;
    camera.position.set(this.at.x+.20+drift*.012+mx*.035,this.at.y+.205+Math.sin(time*.31)*(motion?.004:0)-my*.018,this.at.z+.80*narrow);
    this.look.set(this.at.x+.20+mx*.05,this.at.y+.150-my*.02,this.at.z-.16);
    if(into&&motion){const e=k*k;const s=this.screen;camera.position.lerp(new T.Vector3(s.x,s.y,s.z+.30),e);this.look.lerp(s,Math.min(1,e*1.6));}
    camera.lookAt(this.look);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    this.publish(camera);
    return into?k*k:0;
  }
  /** Where each tape is on the page, for the button over it. */
  private publish(camera:T.PerspectiveCamera){
    const st=document.documentElement.style,v=new T.Vector3();
    for(const t of this.tapes){
      if(!t.root.visible||t.root.position.y>.4)continue;
      const lean=t.id==='credits';t.root.updateMatrixWorld(true);let x0=9,x1=-9,y0=9,y1=-9;
      for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]] as const){v.set(sx*W/2,sy*H/2,D/2).applyMatrix4(t.root.matrixWorld).project(camera);const [x,y]=throughLens(v.x,v.y);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
      if(this.pressed)continue;
      const p=(n:string,k:number)=>st.setProperty(`--tape-${t.id}-${n}`,(k*100).toFixed(2)+'%');
      if(lean){v.set(0,0,D/2).applyMatrix4(t.root.matrixWorld).project(camera);const [cx,cy]=throughLens(v.x,v.y),k=camera.aspect;
        const a=v.set(W/2,0,D/2).applyMatrix4(t.root.matrixWorld).project(camera),[ax,ay]=throughLens(a.x,a.y),half=Math.hypot((ax-cx)*k,ay-cy);
        p('x',(cx+1)/2-half/k/2);p('w',half/k);p('y',(1-cy)/2-half*H/W/2);p('h',half*H/W);st.setProperty('--tape-credits-r',Math.atan2(cy-ay,(ax-cx)*k).toFixed(3)+'rad');}
      else{p('x',(x0+1)/2);p('w',(x1-x0)/2);p('y',(1-y1)/2);p('h',(y1-y0)/2);}
    }
  }
  dispose(){removeEventListener('pointermove',this.pointer);}
}
