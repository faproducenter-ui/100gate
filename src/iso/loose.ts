import * as T from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type {Physics} from './physics';

/**
 * Small things standing about the rooms that can be picked up, carried, put down and thrown. They are ordinary rigid bodies the whole time:
 * a carried one is pulled toward the hand by its velocity, so it still bumps into walls and furniture, and heavy things lag behind the hand.
 */
type Spec={id:string;label:string;/** kg */mass:number;at:[number,number,number];turn?:number;make:()=>T.Object3D};
export type Loose={spec:Spec;object:T.Object3D;body?:RAPIER.RigidBody;home:T.Matrix4;radius:number;speed:number};

const std=(color:number,roughness:number,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const lathe=(points:[number,number][],m:T.Material)=>{const o=new T.Mesh(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),28),m);m.side=T.DoubleSide;return o;};
function mug(color:number){
  const g=new T.Group(),enamel=std(color,.32,.05),rim=std(0x1b2a4a,.4);
  g.add(lathe([[0,.003],[.036,.003],[.041,.009],[.041,.082],[.0385,.082],[.0385,.010],[0,.008]],enamel));
  const edge=new T.Mesh(new T.TorusGeometry(.040,.0018,8,28),rim);edge.rotation.x=Math.PI/2;edge.position.y=.082;g.add(edge);
  const handle=new T.Mesh(new T.TorusGeometry(.022,.0045,8,20,Math.PI),enamel);handle.rotation.z=-Math.PI/2;handle.position.set(.041,.044,0);g.add(handle);return g;
}
function can(){
  const g=new T.Group(),c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d')!;
  x.fillStyle='#6f3a24';x.fillRect(0,0,256,128);x.fillStyle='#d9cda6';x.fillRect(0,34,256,56);x.fillStyle='#33291f';x.font='bold 30px sans-serif';x.fillText('ТУШЁНКА',14,72);x.font='12px sans-serif';x.fillText('338 г · ГОСТ',150,72);
  for(let i=0;i<260;i++){x.fillStyle=`rgba(60,34,18,${Math.random()*.4})`;x.fillRect(Math.random()*256,Math.random()*128,1+Math.random()*3,1+Math.random()*2);}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const steel=std(0x9b9a92,.42,.8),side=new T.MeshStandardMaterial({map,roughness:.7,metalness:.15});
  const body=new T.Mesh(new T.CylinderGeometry(.0365,.0365,.094,28,1,true),side);body.position.y=.050;g.add(body);
  for(const y of [.003,.097]){const lid=new T.Mesh(new T.CylinderGeometry(.0375,.0375,.005,28),steel);lid.position.y=y;g.add(lid);}return g;
}
function bottle(){const m=new T.MeshPhysicalMaterial({color:0x2f4a33,roughness:.12,metalness:0,transparent:true,opacity:.72});
  return lathe([[0,.003],[.032,.003],[.036,.010],[.036,.135],[.030,.160],[.0145,.185],[.0135,.228],[.0165,.230],[.0165,.242],[.0125,.242]],m);}
function carton(w:number,h:number,d:number,label:string){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d')!;x.fillStyle='#8d6f49';x.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){x.fillStyle=`rgba(${Math.random()<.5?'40,28,14':'190,160,115'},${Math.random()*.10})`;x.fillRect(Math.random()*256,Math.random()*256,4+Math.random()*24,1);}
  x.fillStyle='#b9a679';x.fillRect(0,112,256,30);x.fillStyle='#2c251b';x.font='bold 26px monospace';x.fillText(label,24,88);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({map,roughness:.92}));o.position.y=h/2;const g=new T.Group();g.add(o);return g;
}
function tapeRoll(){const o=new T.Mesh(new T.TorusGeometry(.030,.012,10,30),std(0x20211f,.5));o.scale.z=1.1;o.rotation.x=Math.PI/2;o.position.y=.013;const g=new T.Group();g.add(o);return g;}

const SPECS:Spec[]=[
  {id:'mug',label:'Кружка',mass:.28,at:[-3.15,1.1,.86],turn:.8,make:()=>mug(0xd8d4c4)},
  {id:'mug2',label:'Кружка',mass:.28,at:[3.92,1.2,1.12],turn:2.2,make:()=>mug(0x7b8f86)},
  {id:'can',label:'Тушёнка',mass:.42,at:[-2.1,1.3,-1.74],turn:.4,make:can},
  {id:'can2',label:'Тушёнка',mass:.42,at:[-2.24,1.3,-1.84],turn:2.1,make:can},
  {id:'bottle',label:'Бутылка',mass:.38,at:[-3.02,1.3,-1.76],make:bottle},
  {id:'carton',label:'Коробка с лентой',mass:.9,at:[4.1,1.2,-1.6],turn:.2,make:()=>carton(.17,.11,.13,'ЛЕНТА')},
  {id:'carton2',label:'Коробка',mass:1.6,at:[.42,.6,4.2],turn:-.3,make:()=>carton(.26,.20,.22,'РАЙОН 0')},
  {id:'tape',label:'Изолента',mass:.12,at:[-1.94,1.3,-1.66],make:tapeRoll},
];
/** Groups for the solver: the player's capsule must not fight the thing in the player's own hand. */
const PLAYER=0x0002,CARRIED=(0x0004<<16)|(0xffff&~PLAYER),FREE=0xffffffff;

export class LooseThings{
  readonly list:Loose[]=[];
  held?:Loose;
  /** something hit something: loudness 0..1 */
  onKnock?:(loudness:number)=>void;
  constructor(scene:T.Scene,private readonly physics:Physics,rest:(o:T.Object3D,fromY:number)=>void){
    for(const spec of SPECS){
      const object=spec.make();object.position.set(...spec.at);object.rotation.y=spec.turn??0;
      object.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
      scene.add(object);rest(object,spec.at[1]);object.updateMatrixWorld(true);
      const size=new T.Box3().setFromObject(object).getSize(new T.Vector3());
      this.list.push({spec,object,home:object.matrixWorld.clone(),radius:Math.min(size.x,size.z)/2,speed:0});
    }
  }
  /** Bodies are made once the building's collision exists. */
  begin(){for(const l of this.list){l.body=this.physics.addDynamic(l.object,l.spec.mass);l.body.sleep();}}
  /** Everything back where it stood (a new game). */
  reset(){this.held=undefined;for(const l of this.list){if(l.body)this.physics.remove(l.body);l.home.decompose(l.object.position,l.object.quaternion,l.object.scale);l.object.updateMatrixWorld(true);}this.begin();}
  centre(l:Loose){return new T.Box3().setFromObject(l.object).getCenter(new T.Vector3());}
  /** The thing nearest the middle of the view and in reach. */
  aim(camera:T.PerspectiveCamera):Loose|undefined{
    let best:Loose|undefined,score=.13;const eye=camera.position,v=new T.Vector3();
    for(const l of this.list){
      if(l===this.held||eye.distanceTo(l.object.position)>1.75)continue;
      v.copy(this.centre(l)).project(camera);if(v.z>1||v.z<-1)continue;
      const d=Math.hypot(v.x*camera.aspect,v.y);if(d<score){score=d;best=l;}
    }
    return best;
  }
  take(l:Loose){this.held=l;l.body?.collider(0).setCollisionGroups(CARRIED);l.body?.wakeUp();l.body?.setAngularDamping(6);}
  /** speed 0 puts it down, more throws it. Light things fly further. */
  drop(direction:T.Vector3,speed:number){
    const l=this.held;if(!l?.body)return;this.held=undefined;
    l.body.collider(0).setCollisionGroups(FREE);l.body.setAngularDamping(.35);
    if(speed>0){const v=direction.clone().multiplyScalar(speed/Math.sqrt(1+l.spec.mass)).add(new T.Vector3(0,1.1,0));l.body.setLinvel(v,true);l.body.setAngvel({x:4*(Math.random()-.5),y:3*(Math.random()-.5),z:5*(Math.random()-.5)},true);}
    else{const v=l.body.linvel();l.body.setLinvel({x:v.x*.35,y:Math.min(0,v.y*.35),z:v.z*.35},true);}
  }
  /** Before the solver runs: pull the carried thing to where the hand is. Returns false when it was torn out of the hand. */
  drive(goal:T.Vector3){
    const l=this.held;if(!l?.body)return true;
    const p=l.body.translation(),d=new T.Vector3(goal.x-p.x,goal.y-p.y-l.radius*.6,goal.z-p.z);
    if(d.length()>1.15){this.drop(d,0);return false;}
    const v=d.multiplyScalar(13/(1+l.spec.mass*.5));if(v.length()>5)v.setLength(5);l.body.setLinvel(v,true);return true;
  }
  /** After the solver: meshes follow the bodies, and a sudden loss of speed is a knock. */
  sync(){
    for(const l of this.list){
      if(!l.body||l.body.isSleeping())continue;
      const v=l.body.linvel(),s=Math.hypot(v.x,v.y,v.z);
      if(l!==this.held&&l.speed-s>.9)this.onKnock?.(Math.min(1,(l.speed-s)/4*Math.sqrt(l.spec.mass*2)));
      l.speed=s;this.physics.pull(l.body,l.object);
      if(l.object.position.y<-3){l.home.decompose(l.object.position,l.object.quaternion,l.object.scale);l.body.setTranslation(l.object.position,true);l.body.setLinvel({x:0,y:0,z:0},true);}
    }
  }
}
