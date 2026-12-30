import * as T from 'three';
import type {Door} from './door';
import type {ZoneWorld} from '../zone/world';
import type {Unseen} from './unseen';
import type {Viewfinder} from './viewfinder';
/**
 * What the camera does to him (docs/specs/GATE-100-CAMERA.md, 6). None of it is a scream or a picture thrown at the eyes: the corners take hold of nothing,
 * a photograph brings her nearer, somebody stands on a print who was not in the room. One at a time, and only while the camera is up.
 */
export type Glimpse='empty'|'closer'|'print';
/** how far away she stands after each photograph, metres */
const STEPS=[18,3,2.3,1.7,1.25],MIDDLE=.92;
/** one print of eight at the most, from the sixth gate on, never one of a paper or of a piece of the case */
export const mayHaunt=(gate:number,tag:string|undefined,sinceLast:number,chance:number)=>gate>=6&&!tag&&sinceLast>=8&&chance<.4;
export class Glimpses{
  now?:Glimpse;/** photographs since somebody stood on one */since=8;
  private k=0;private readonly dir=new T.Vector3();private place?:{p:T.Vector3;yaw:number};private blink=0;
  constructor(private readonly w:ZoneWorld,private readonly finder:Viewfinder,private readonly unseen:Unseen,private readonly cue:(what:'focus')=>void){}
  private get feet(){return this.w.pl.feet;}
  /** the way he looks, level */
  private ahead(){return this.w.cam.getWorldDirection(this.dir).setY(0).normalize();}
  /** how far one can go that way, at the height of the breast */
  private free(d:T.Vector3,max:number){const p=this.w.pl.pos,h=this.w.P.ray({x:p.x,y:this.feet+1.1,z:p.z},d,max,this.w.pl.c);return h?h.timeOfImpact:max;}
  private at(d:number,side=0){const p=this.w.pl.pos,f=this.dir;return new T.Vector3(p.x+f.x*d-f.z*side,this.feet,p.z+f.z*d+f.x*side);}
  private facing(p:T.Vector3){const q=this.w.pl.pos;return Math.atan2(q.x-p.x,q.z-p.z);}
  /** 1. The corridor is empty for the eyes and on the screen; the corners find something as tall as a man and follow it to him. False: there is no room here. */
  empty(){
    if(this.now||!this.w.hand?.steady)return false;const far=Math.min(this.free(this.ahead(),14)-.6,13);if(far<5)return false;
    this.now='empty';this.cue('focus');const a=this.at(far,.55),b=this.at(2.1,.10);a.y=b.y=this.feet+MIDDLE;void this.finder.chase(a,b,5.6).then(()=>{if(this.now==='empty')this.now=undefined;});return true;
  }
  /** 2. She stands at the end of the corridor, on the screen alone. Every photograph lets her come. */
  closer(){
    if(this.now||!this.w.hand?.steady)return false;const far=Math.min(this.free(this.ahead(),STEPS[0]!+.6)-.6,STEPS[0]!);if(far<6)return false;this.now='closer';this.k=0;this.stand(far);return true;
  }
  private stand(d:number){const free=this.free(this.dir,d+.5)-.45,p=this.at(Math.max(.9,Math.min(d,free)));this.unseen.stand(p,this.facing(p),'stand');}
  /** 3. The next ordinary print has somebody in the door. The screen shows nobody. */
  print(){
    const h=this.w.hand,s=h&&this.somewhere();if(!s||this.now)return false;this.now='print';this.place=s;this.since=0;
    h.late=on=>{if(on&&this.place)this.unseen.stand(this.place.p,this.place.yaw,'stand',.42);else{this.unseen.stand();h.late=undefined;this.place=undefined;if(this.now==='print')this.now=undefined;}};return true;
  }
  /** a door in the picture, not too near; if there is none, a place by the wall */
  private somewhere(){
    const {w}=this,h=w.hand!,eye=w.cam.position,ok=(p:T.Vector3)=>{const d=Math.hypot(p.x-eye.x,p.z-eye.z);if(d<2.6||d>11)return false;for(const y of [.5,1.6]){const q=p.clone().setY(p.y+y),g=h.find(q,w.cam);if(!g||g.x<.08||g.x>.92||!w.clear(q,.2))return false;}return true;};
    const door=(d:Door)=>{const o=d.o.position,c=new T.Vector3(o.x+Math.cos(d.yaw)*d.w/2,o.y,o.z-Math.sin(d.yaw)*d.w/2);if(Math.abs(c.y-this.feet)>.6)return undefined;c.y=this.feet;if(d.angle<.9){const v=new T.Vector3(eye.x-c.x,0,eye.z-c.z).normalize();c.addScaledVector(v,.42);}return c;};
    const l=w.inn.leaves.map(door).filter((p):p is T.Vector3=>!!p&&ok(p)).sort((a,b)=>a.distanceToSquared(eye)-b.distanceToSquared(eye));let p=l.find(q=>q.distanceTo(eye)>3.5)??l[0];
    if(!p){const f=this.ahead().clone();for(const a of [.20,-.20,.30,-.30,0]){const d=f.clone().applyAxisAngle(new T.Vector3(0,1,0),a),n=Math.min(8,this.free(d,9)-.5),q=new T.Vector3(w.pl.pos.x+d.x*n,this.feet,w.pl.pos.z+d.z*n);if(n>3&&ok(q)){p=q;break;}}}
    return p&&{p,yaw:this.facing(p)+.5};
  }
  /** the screen lives again after a photograph */
  taken(){this.since++;if(this.now==='closer'){this.k++;if(this.k<STEPS.length)this.stand(STEPS[this.k]!);else this.vanish();}}
  private vanish(){this.unseen.stand();this.blink=.45;if(this.now==='closer')this.now=undefined;}
  /** every frame; returns how much the picture is torn */
  update(dt:number){
    const h=this.w.hand;if(!h)return 0;this.blink=Math.max(0,this.blink-dt);
    if(this.now==='closer'){if(h.k<.5){this.unseen.stand();this.now=undefined;}else if(this.unseen.her.position.distanceTo(this.w.pl.pos)<.75+Math.abs(this.w.pl.pos.y-this.feet))this.vanish();}
    if(this.now==='print'&&!h.want){h.late?.(false);}
    return this.blink>0?.8:0;
  }
}
