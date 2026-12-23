import * as T from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {basis,Gestures,type Arm,type HandSide} from './gesture';
import {close,seat,type Pose,type Solid} from './grip';
import {COLUMN,HUB,RIM,RIM_UP,shade,type Shared} from './car';

/** The hero's own arms in the film: on the turning wheel, thrown off it by the blow, raised to the eyes, on the lid of the trunk, on the bag. */
const RIM_TUBE:Solid={kind:'cylinder',radius:.0155,half:.07};
export type Reach={/** in the frame of the body the arms belong to */at:T.Vector3;along:T.Vector3;palm:T.Vector3;/** 0 flat hand .. 1 fist on the rim */grip:number};
export class Driver{
  readonly root=new T.Group();
  private readonly gestures:Gestures;private readonly hold:Partial<Record<HandSide,{pose:Pose;seat:T.Vector3}>>={};
  constructor(viewmodel:T.Object3D,shared:Shared){
    const rig=clone(viewmodel);this.root.add(rig);
    rig.traverse(o=>{const m=o as T.SkinnedMesh;if(!m.isMesh)return;if(!m.isSkinnedMesh){m.visible=false;return;}m.frustumCulled=false;
      const one=(s:T.Material)=>{const c=s.clone() as T.MeshStandardMaterial;c.envMapIntensity=.3;shade(c,shared);return c;};m.material=Array.isArray(m.material)?m.material.map(one):one(m.material);});
    this.gestures=new Gestures(rig,this.root);
    for(const s of ['l','r'] as const){const a=this.gestures.arms[s];if(!a)continue;const m=seat(RIM_TUBE,'wrap',a.shapeOf);this.hold[s]={pose:close(RIM_TUBE,m,a.shapeOf,'wrap'),seat:new T.Vector3().setFromMatrixPosition(m)};}
  }
  /** Where the hand is when it holds the rim at an angle from the top (+ toward the driver's left), in the car's frame. */
  onRim(side:HandSide,angle:number):Reach{
    const r=RIM_UP.clone().multiplyScalar(Math.cos(angle)).addScaledVector(new T.Vector3(1,0,0),Math.sin(angle)),p=HUB.clone().addScaledVector(r,RIM);
    const palm=r.clone().multiplyScalar(-.42).addScaledVector(COLUMN,-.90).normalize(),along=COLUMN.clone().multiplyScalar(-.42).addScaledVector(r,.90).normalize();
    const at=p.sub(this.hold[side]!.seat.clone().applyQuaternion(basis(along,palm)));return{at,along,palm,grip:1};
  }
  static mix(a:Reach,b:Reach,k:number):Reach{return{at:a.at.clone().lerp(b.at,k),along:a.along.clone().lerp(b.along,k).normalize(),palm:a.palm.clone().lerp(b.palm,k).normalize(),grip:a.grip+(b.grip-a.grip)*k};}
  /** body: the frame the reaches are given in; shoulders: the middle between them, in that frame; facing: +1 when the body looks along its +z */
  pose(body:T.Matrix4,shoulders:T.Vector3,reach:Partial<Record<HandSide,Reach>>){
    const turn=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(body));
    for(const s of ['l','r'] as const){
      const a:Arm|undefined=this.gestures.arms[s],r=reach[s];if(!a)continue;const out=s==='l'?1:-1;
      const want=r??{at:shoulders.clone().add(new T.Vector3(out*.26,-.62,-.05)),along:new T.Vector3(0,-1,.1),palm:new T.Vector3(-out,0,0),grip:.3};
      const S=shoulders.clone().add(new T.Vector3(out*.185,0,0)).applyMatrix4(body),goal=want.at.clone().applyMatrix4(body),q=basis(want.along.clone().applyQuaternion(turn),want.palm.clone().applyQuaternion(turn));
      this.gestures.solve(a,S,goal,q.multiply(a.frame.clone().invert()),new T.Vector3(out*.62,-1,-.10).applyQuaternion(turn));
      this.gestures.fold(a,this.hold[s]!.pose,1-want.grip);
    }
  }
}
