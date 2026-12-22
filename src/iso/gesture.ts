import * as T from 'three';

/**
 * Procedural hands: either arm can reach for any point in the world, take a thing off it, press it or push it.
 * The arm is solved from the shoulder (two bones, elbow kept low and outside), the hand is turned along the reach and the fingers are
 * curled joint by joint, so nothing here needs an authored clip. The authored clips of the torch and the lighter stay as they are.
 */
export type HandSide='l'|'r';
/** take: close the fingers on it and bring it back; press: one finger; push: the open palm, following through; carry: hold on until let go. */
export type GestureKind='take'|'press'|'push'|'carry';
export type GestureRequest={
  kind:GestureKind;side:HandSide;
  /** where the thing is now, in camera space (it may move while the hand travels) */
  target:()=>T.Vector3;
  /** a copy of the thing, drawn in the hand once it is taken */
  item?:T.Object3D;
  /** the fingers touch it: the game acts now, not at the key press */
  onContact?:()=>void;
};
type Joint={bone:T.Object3D;bind:T.Quaternion;hinge:T.Vector3;row:number;finger:string};
type Arm={side:HandSide;upper:T.Object3D;lower:T.Object3D;hand:T.Object3D;upperPos:T.Vector3;upperQ:T.Quaternion;lowerQ:T.Quaternion;handQ:T.Quaternion;
  joints:Joint[];/** the hand's own frame (fingers, palm) in the hand bone's space */frame:T.Quaternion;L1:number;L2:number;handScale:number};

/** Minimum-jerk travel: how a real hand moves between two points, starting and stopping without a jolt. */
export const travel=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*x*(10-15*x+6*x*x);};
/** Seconds the hand needs to get there: further takes longer, but far from proportionally. */
export const reachTime=(distance:number)=>.24+.26*Math.min(1,Math.max(0,distance)/.7);

/** A mass on a spring with damping, stepped finely enough to stay stable on a slow frame. */
export class Spring{
  value=0;velocity=0;
  constructor(readonly stiffness:number,readonly damping:number){}
  step(goal:number,dt:number){
    const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;
    for(let i=0;i<n;i++){this.velocity+=(this.stiffness*(goal-this.value)-this.damping*this.velocity)*h;this.value+=this.velocity*h;}
    return this.value;
  }
}

const FINGERS=['index','middle','ring','pinky','thumb'] as const;
/** Curl of each finger (radians at the knuckle; the two outer joints follow) for the shapes the hand takes. */
const SHAPE:Record<'open'|'pinch'|'point'|'palm'|'hold',readonly number[]>={
  open:[.18,.22,.28,.34,.10],pinch:[.50,.58,.74,.86,.40],point:[.06,1.15,1.25,1.3,.5],palm:[.05,.04,.06,.10,.02],hold:[.66,.70,.74,.80,.42],
};
/** how far a stretched arm holds the hand from the eye, metres */
const ARM=.60;
const basis=(along:T.Vector3,palm:T.Vector3)=>{
  const z=along.clone().normalize(),y=palm.clone().addScaledVector(z,-palm.dot(z)).normalize(),x=new T.Vector3().crossVectors(y,z);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
};

export class Gestures{
  private readonly arms:Partial<Record<HandSide,Arm>>={};
  private now?:GestureRequest&{t:number;inT:number;touched:boolean;leaving:number;from:T.Vector3;last:T.Vector3;scale:number};
  private readonly held=new T.Group();

  /** rig: the hero's arms in their bind pose (arms out, palms down, fingers straight). root: what the item is attached to. */
  constructor(rig:T.Object3D,root:T.Object3D){
    rig.updateMatrixWorld(true);root.add(this.held);this.held.visible=false;
    for(const side of ['l','r'] as const){
      const get=(n:string)=>rig.getObjectByName(`${n}_${side}`);
      const upper=get('upperarm'),lower=get('lowerarm'),hand=get('hand'),middle=get('middle_01'),index=get('index_01'),pinky=get('pinky_01');
      if(!upper||!lower||!hand||!middle||!index||!pinky)continue;
      const at=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3());
      const along=at(middle).sub(at(hand)).normalize(),across=at(index).sub(at(pinky)).normalize();
      // the palm's normal: square to the fingers and the knuckle row, on the side that faces the floor in the bind pose
      const palm=new T.Vector3().crossVectors(along,across).normalize();if(palm.y>0)palm.negate();
      const hinge=new T.Vector3().crossVectors(along,palm).normalize(),joints:Joint[]=[];
      for(const finger of FINGERS)for(const row of [1,2,3]){
        const bone=get(`${finger}_0${row}`);if(!bone?.parent)continue;
        const parent=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
        const axis=finger==='thumb'?along.clone().multiplyScalar(side==='r'?-1:1).addScaledVector(hinge,.8).normalize():hinge.clone();
        joints.push({bone,bind:bone.quaternion.clone(),hinge:axis.applyQuaternion(parent),row,finger});
      }
      this.arms[side]={side,upper,lower,hand,upperPos:upper.position.clone(),upperQ:upper.quaternion.clone(),lowerQ:lower.quaternion.clone(),handQ:hand.quaternion.clone(),joints,
        frame:hand.getWorldQuaternion(new T.Quaternion()).invert().multiply(basis(along,palm)),
        L1:at(upper).distanceTo(at(lower)),L2:at(lower).distanceTo(at(hand)),handScale:at(hand).distanceTo(at(middle))};
    }
  }
  get active(){return !!this.now;}
  get side(){return this.now?.side;}
  get kind(){return this.now?.kind;}
  can(side:HandSide){return !!this.arms[side];}

  start(r:GestureRequest){
    if(this.now||!this.arms[r.side])return false;
    const from=new T.Vector3(r.side==='r'?.24:-.24,-.44,-.24),to=this.onScreen(r.target());
    this.now={...r,t:0,inT:reachTime(from.distanceTo(to)),touched:false,leaving:-1,from,last:to,scale:1};
    this.held.clear();if(r.item)this.held.add(r.item);this.held.visible=false;
    return true;
  }
  /** Let go of a carried thing: the arm goes back down. */
  release(){if(this.now?.kind==='carry'&&this.now.leaving<0)this.now.leaving=0;}
  cancel(){this.now=undefined;this.held.clear();this.held.visible=false;}

  /** A far thing is reached toward along the line of sight: the hand covers it on screen at the length of the arm. */
  private onScreen(p:T.Vector3){const d=p.length();return d>ARM?p.clone().multiplyScalar(ARM/d):p.clone();}

  /** Advance the time (before the rig is drawn). Contact is reported from here. */
  update(dt:number){
    const g=this.now;if(!g)return;
    g.t+=dt;
    if(!g.touched&&g.t>=g.inT){g.touched=true;const p=g.target(),d=p.length();g.last.copy(this.onScreen(p));g.scale=Math.min(1,ARM/Math.max(ARM,d));if(g.item&&g.kind==='take')this.held.visible=true;g.onContact?.();}
    if(g.leaving>=0)g.leaving+=dt;
  }
  /** Pose the arm. Runs after the mixer, so it has the last word on the bones it uses. */
  pose(){
    const g=this.now,a=g&&this.arms[g.side];if(!g||!a)return;
    const sign=g.side==='r'?1:-1,rest=g.from,after=g.t-g.inT;
    if(!g.touched||g.kind==='carry'&&g.leaving<0)g.last.copy(this.onScreen(g.target()));
    const hold={take:.12,press:.09,push:.20,carry:0}[g.kind],back={take:.62,press:.34,push:.36,carry:.4}[g.kind];
    let k:number,close:number;
    if(!g.touched){k=travel(g.t/g.inT);close=0;}
    else if(g.kind==='carry'){k=g.leaving<0?1:1-travel(g.leaving/back);close=1;if(g.leaving>=back){this.cancel();return this.rest(a);}}
    else{k=1-travel((after-hold)/back);close=Math.min(1,after/.11);if(after>=hold+back){this.cancel();return this.rest(a);}}
    // the hand does not fly along a ruler: it rises a little on the way out and drops on the way home
    const p=rest.clone().lerp(g.last,k);p.y+=Math.sin(Math.PI*k)*(g.touched?-.02:.045);
    if(g.kind==='push'&&g.touched)p.z-=.07*Math.sin(Math.PI*Math.min(1,after/(hold+back*.5)));
    if(g.kind==='press'&&g.touched)p.z-=.018*Math.sin(Math.PI*Math.min(1,after/hold));
    const shoulder=new T.Vector3(.19*sign,-.27,.04),along=p.clone().sub(shoulder).normalize();
    if(g.kind==='push')along.lerp(new T.Vector3(0,.95,-.30),.75*k).normalize();else along.lerp(new T.Vector3(-.12*sign,.02,-1),g.kind==='take'?.18:.45).normalize();
    const palm=g.kind==='push'?new T.Vector3(0,.1,-1):g.kind==='carry'?new T.Vector3(-.85*sign,.25,-.3):g.kind==='take'?new T.Vector3(-.85*sign,-.5,-.1):new T.Vector3(-.45*sign,-1,-.1);
    const q=basis(along,palm);
    // the target is where the fingers work, not the wrist
    const tip=g.kind==='push'?.55:g.kind==='press'?2.0:g.kind==='carry'?1.0:1.45;
    // basis z runs along the fingers: step back from the target along them
    const wrist=p.clone().addScaledVector(new T.Vector3(0,0,1).applyQuaternion(q),-tip*a.handScale).addScaledVector(new T.Vector3(0,1,0).applyQuaternion(q),-.25*a.handScale);
    this.solve(a,shoulder,wrist,q.multiply(a.frame.clone().invert()),new T.Vector3(.55*sign,-1,.15));
    const [from,to]=g.kind==='push'?[SHAPE.open,SHAPE.palm]:g.kind==='press'?[SHAPE.open,SHAPE.point]:g.kind==='carry'?[SHAPE.open,SHAPE.hold]:[SHAPE.open,SHAPE.pinch];
    // the finger points before it arrives; a grasp closes only on the thing itself
    const c=g.kind==='take'||g.kind==='carry'?travel(close):travel(k*1.6);
    this.shape(a,FINGERS.map((_,i)=>from[i]!+(to[i]!-from[i]!)*c));
    if(this.held.visible){
      const grow=g.scale+(1-g.scale)*travel(after/.3);
      this.held.position.copy(p);this.held.scale.setScalar(grow);
      this.held.updateMatrixWorld(true);
    }
  }
  /** Give the bones back exactly as they were bound; the clips rewrite what they own. */
  private rest(a:Arm){a.upper.position.copy(a.upperPos);a.upper.quaternion.copy(a.upperQ);a.lower.quaternion.copy(a.lowerQ);a.hand.quaternion.copy(a.handQ);for(const j of a.joints)j.bone.quaternion.copy(j.bind);}
  private shape(a:Arm,curl:readonly number[]){
    for(const j of a.joints){const c=curl[FINGERS.indexOf(j.finger as typeof FINGERS[number])]!*(j.row===1?1:j.row===2?1.15:.75);
      j.bone.quaternion.setFromAxisAngle(j.hinge,c).multiply(j.bind);}
    a.hand.updateMatrixWorld(true);
  }
  private solve(a:Arm,S:T.Vector3,goal:T.Vector3,Q:T.Quaternion,pole:T.Vector3){
    const parent=a.upper.parent!;parent.updateWorldMatrix(true,false);
    a.upper.position.copy(parent.worldToLocal(S.clone()));a.upper.quaternion.copy(a.upperQ);a.lower.quaternion.copy(a.lowerQ);a.upper.updateMatrixWorld(true);
    const max=(a.L1+a.L2)*.995,P=goal.clone();
    // out of reach: the shoulder goes with it, as a leaning body does
    const far=P.distanceTo(S)-max;if(far>0){S=S.clone().addScaledVector(P.clone().sub(S).normalize(),far);a.upper.position.copy(parent.worldToLocal(S.clone()));a.upper.updateMatrixWorld(true);}
    const dir=P.clone().sub(S),d=Math.max(.05,dir.length());dir.normalize();
    const cos=T.MathUtils.clamp((a.L1*a.L1+d*d-a.L2*a.L2)/(2*a.L1*d),-1,1),sin=Math.sqrt(1-cos*cos);
    const out=pole.clone().addScaledVector(dir,-pole.dot(dir)).normalize();
    const elbow=S.clone().addScaledVector(dir,a.L1*cos).addScaledVector(out,a.L1*sin);
    const turn=(bone:T.Object3D,end:T.Object3D,to:T.Vector3)=>{
      const o=bone.getWorldPosition(new T.Vector3()),have=end.getWorldPosition(new T.Vector3()).sub(o).normalize(),want=to.clone().sub(o).normalize();
      const world=new T.Quaternion().setFromUnitVectors(have,want).multiply(bone.getWorldQuaternion(new T.Quaternion()));
      bone.quaternion.copy(bone.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));bone.updateMatrixWorld(true);
    };
    turn(a.upper,a.lower,elbow);turn(a.lower,a.hand,P);
    a.hand.quaternion.copy(a.hand.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(Q));a.hand.updateMatrixWorld(true);
  }
}
