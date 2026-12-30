import * as T from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {basis,Gestures,type Arm,type HandSide} from './gesture';
import {close,seat,type Pose,type Solid} from './grip';
import {COLUMN,HUB,RIM,RIM_UP} from './car';
import type {Hands} from './wheel';

/** The hero's own arms in the film: on the turning wheel, at the door, on the lid of the trunk, on the bag. */
const RIM_TUBE:Solid={kind:'cylinder',radius:.0185,half:.07},X=new T.Vector3(1,0,0),DEG=180/Math.PI;
export type Reach={/** in the frame of the body the arms belong to */at:T.Vector3;along:T.Vector3;palm:T.Vector3;/** 0 flat hand .. 1 fist on the rim */grip:number};
/** what a body allows: wrist up and down, wrist sideways, elbow; and what it was asked for */
export type Joints={flex:number;side:number;twist:number;elbow:number;stretch:number};
const SLANT=.34;
const LEAN=(a:number)=>-1.05*Math.max(0,a-66);
/** The band that counts the pulse shown under REC: rubber, a flat capsule, a green eye. Its x lies across the wrist, y is out of the back of the hand, z along the arm. */
function band(dress:(m:T.MeshStandardMaterial,skin:boolean)=>void){
  const g=new T.Group(),part=(geo:T.BufferGeometry,color:number,rough:number,glow=0)=>{const m=new T.MeshStandardMaterial({roughness:rough,metalness:0});dress(m,false);m.color.set(color);if(glow){m.emissive.set(glow);m.emissiveIntensity=.9;}const o=new T.Mesh(geo,m);o.frustumCulled=false;g.add(o);return o;};
  const a=WRIST.x+.0016,b=WRIST.y+.0016,strap=new T.Shape().absellipse(0,0,a+.0016,b+.0016,0,Math.PI*2);strap.holes.push(new T.Path().absellipse(0,0,a-.0012,b-.0012,0,Math.PI*2));
  part(new T.ExtrudeGeometry(strap,{depth:.015,bevelEnabled:true,bevelSize:.0008,bevelThickness:.0008,bevelSegments:2,curveSegments:40}).translate(0,0,-.0075),0x15171a,.72);
  const body=part(new T.CapsuleGeometry(.0085,.017,6,18).scale(1,1,.62).rotateX(Math.PI/2).rotateY(Math.PI/2).rotateX(Math.PI/2),0x0b0c0e,.24);body.position.set(0,b+.0022,0);body.rotation.z=0;
  part(new T.CircleGeometry(.0016,12).rotateX(-Math.PI/2),0x0c1a10,.4,0x3fae5a).position.set(0,b+.0080,0);
  return g;
}
const WRIST=new T.Vector2(.0275,.0215);
export class Driver{
  private readonly band:T.Group;readonly root=new T.Group();readonly joints:Partial<Record<HandSide,Joints>>={};
  readonly gestures:Gestures;private readonly hold:Partial<Record<HandSide,{pose:Pose;seat:T.Vector3}>>={};private readonly sleeves:Partial<Record<HandSide,T.Mesh>>={};
  constructor(viewmodel:T.Object3D,dress:(m:T.MeshStandardMaterial,skin:boolean)=>void){
    const rig=clone(viewmodel);this.root.add(rig);let cloth:T.Material|undefined;
    rig.traverse(o=>{const m=o as T.SkinnedMesh;if(!m.isMesh)return;if(!m.isSkinnedMesh){m.visible=false;return;}m.frustumCulled=false;
      const one=(s:T.Material)=>{const c=s.clone() as T.MeshStandardMaterial;c.envMapIntensity=.3;const bare=/Body/.test(m.name);if(bare)skin(c);dress(c,bare);return c;};m.material=Array.isArray(m.material)?m.material.map(one):one(m.material);
      if(/Sweatshirt/.test(m.name)){cloth=[m.material].flat()[0];this.plain.copy(plainCloth(m));}});
    // the arms of the game are drawn short, for a camera between the shoulders: a man behind a wheel has forearms of the usual length and smaller hands
    for(const s of ['l','r']){const e=rig.getObjectByName(`lowerarm_${s}`),h=rig.getObjectByName(`hand_${s}`);if(!e||!h)continue;e.position.multiplyScalar(1.33);h.position.multiplyScalar(1.05);h.scale.multiplyScalar(.86);}
    this.gestures=new Gestures(rig,this.root);this.root.add(this.band=band(dress));
    for(const s of ['l','r'] as const){const a=this.gestures.arms[s];if(!a)continue;// the rim runs across the palm aslant, as every rim does: the fingers close round it as it lies
      const m=seat(RIM_TUBE,'wrap',a.shapeOf),lies=new T.Vector3(a.shapeOf.index*Math.cos(SLANT),0,Math.sin(SLANT)),c=new T.Vector3().setFromMatrixPosition(m),up=new T.Vector3(0,1,0);m.makeBasis(up,lies,up.clone().cross(lies)).setPosition(c);this.hold[s]={pose:close(RIM_TUBE,m,a.shapeOf,'wrap'),seat:new T.Vector3().setFromMatrixPosition(m)};
      if(cloth){const k=new T.Mesh(new T.BufferGeometry(),cloth);k.frustumCulled=false;this.sleeves[s]=k;this.root.add(k);}}
  }
  /** Where the hand is when it holds the rim at an angle from the top (+ toward the driver's left), in the car's frame: fingers go round the rim from outside, the thumb lies along it. */
  onRim(side:HandSide,angle:number,lift=0,hold=1):Reach{
    const r=RIM_UP.clone().multiplyScalar(Math.cos(angle)).addScaledVector(X,Math.sin(angle)),p=HUB.clone().addScaledVector(r,RIM),way=Math.sign(angle)||(side==='l'?1:-1);
    const palm=r.clone().multiplyScalar(-.94).addScaledVector(COLUMN,-.34).normalize(),forward=COLUMN.clone().multiplyScalar(-.94).addScaledVector(r,.34).normalize();
    const up=RIM_UP.clone().multiplyScalar(Math.sin(angle)).addScaledVector(X,-Math.cos(angle)).multiplyScalar(way),along=forward.multiplyScalar(Math.cos(SLANT)).addScaledVector(up,Math.sin(SLANT)).normalize();
    // across the top the fingers cannot point sideways: the hand comes over it from the driver's side
    const top=Math.max(0,1-Math.abs(angle)/.9);if(top>0){along.lerp(COLUMN.clone().multiplyScalar(-.80).addScaledVector(RIM_UP,.55),top*top*(3-2*top)).normalize();palm.lerp(RIM_UP.clone().multiplyScalar(-.85).addScaledVector(COLUMN,-.45),top*.7).normalize();}
    // the fist turns round the rim as the arm comes from higher or lower: the wrist stays straight
    const lean=LEAN(Math.abs(angle)*DEG)/DEG,turn=new T.Quaternion().setFromAxisAngle(up,lean*way);along.applyQuaternion(turn);palm.applyQuaternion(turn);
    const at=p.sub(this.hold[side]!.seat.clone().applyQuaternion(basis(along,palm)));/* let go: outward from the rim, or the fingers would come back through it */const free=Math.max(0,lift-.10)/.90;at.addScaledVector(r,.10*Math.min(1,free*2.2)).addScaledVector(COLUMN,.035*free);return{at,along,palm,grip:hold};
  }
  /** both hands as they are on the wheel */
  wheel(h:Hands){return{l:this.onRim('l',h.l.angle,h.l.lift,h.l.hold),r:this.onRim('r',h.r.angle,h.r.lift,h.r.hold)};}
  static mix(a:Reach,b:Reach,k:number):Reach{return{at:a.at.clone().lerp(b.at,k),along:a.along.clone().lerp(b.along,k).normalize(),palm:a.palm.clone().lerp(b.palm,k).normalize(),grip:a.grip+(b.grip-a.grip)*k};}
  /** body: the frame the reaches are given in; shoulders: the middle between them, in that frame; facing: +1 when the body looks along its +z */
  pose(body:T.Matrix4,shoulders:T.Vector3,reach:Partial<Record<HandSide,Reach>>,/** how far a shoulder is drawn back, metres */back:Partial<Record<HandSide,number>>={}){
    const turn=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(body));
    for(const s of ['l','r'] as const){
      const a:Arm|undefined=this.gestures.arms[s],r=reach[s];if(!a)continue;const out=s==='l'?1:-1;
      const want=r??{at:shoulders.clone().add(new T.Vector3(out*.26,-.62,-.05)),along:new T.Vector3(0,-1,.1),palm:new T.Vector3(-out,0,0),grip:.3};
      const S=shoulders.clone().add(new T.Vector3(out*.185,0,-(back[s]??0))).applyMatrix4(body),goal=want.at.clone().applyMatrix4(body),q=basis(want.along.clone().applyQuaternion(turn),want.palm.clone().applyQuaternion(turn));
      // the elbow of a man never folds shut nor locks straight: his shoulder comes after the hand, or draws back from it
      const way=goal.clone().sub(S),d=way.length(),span=(deg:number)=>Math.sqrt(a.L1*a.L1+a.L2*a.L2-2*a.L1*a.L2*Math.cos(deg/DEG)),fit=T.MathUtils.clamp(d,span(84),span(151)),from=S.clone();S.addScaledVector(way.normalize(),d-fit);
      const Q=q.multiply(a.frame.clone().invert()),pole=new T.Vector3(out*.62,-1,-.10).applyQuaternion(turn);
      this.gestures.solve(a,S,goal,Q,pole);if(this.ease(a,Q))this.gestures.solve(a,S,goal,Q,pole);
      this.gestures.fold(a,this.hold[s]!.pose,1-want.grip);this.measure(s,a,1+Math.max(0,d-fit)/(a.L1+a.L2));this.sleeve(s,a,from);
    }
    this.wear();
  }
  /** the band sits on the left wrist, square to the arm */
  private wear(){
    const a=this.gestures.arms.l;if(!a)return;const W=a.hand.getWorldPosition(new T.Vector3()),z=W.clone().sub(a.lower.getWorldPosition(new T.Vector3())).normalize(),y=new T.Vector3(0,-1,0).applyQuaternion(a.hand.getWorldQuaternion(new T.Quaternion()).multiply(a.frame));
    y.addScaledVector(z,-y.dot(z)).normalize();const m=new T.Matrix4().makeBasis(y.clone().cross(z),y,z).setPosition(W.addScaledVector(z,-.030));
    this.band.matrixAutoUpdate=false;this.band.matrix.copy(this.root.matrixWorld).invert().multiply(m);this.band.matrixWorldNeedsUpdate=true;
  }
  /** What the wrist cannot do it does not do: the hand is turned back about it until it can. */
  private ease(a:Arm,Q:T.Quaternion){
    const P=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3()),axis=P(a.hand).sub(P(a.lower)).normalize();let changed=false;
    for(let i=0;i<4;i++){
      const f=Q.clone().multiply(a.frame),palm=new T.Vector3(0,1,0).applyQuaternion(f),side=new T.Vector3(1,0,0).applyQuaternion(f);
      const over=(v:T.Vector3,max:number)=>{const e=Math.asin(T.MathUtils.clamp(axis.dot(v),-1,1));return Math.sign(e)*Math.max(0,Math.abs(e)-max/DEG);},u=over(palm,37),w=over(side,22);
      if(Math.abs(u)<.004&&Math.abs(w)<.004)break;changed=true;
      Q.premultiply(new T.Quaternion().setFromAxisAngle(side,-u)).premultiply(new T.Quaternion().setFromAxisAngle(palm,w)).normalize();
    }
    return changed;
  }
  /** The turn of the hand about its forearm is shared between the two, as the two bones of a real forearm do; the angles of the joints are kept for the check. */
  private measure(s:HandSide,a:Arm,stretch:number){
    const P=(o:T.Object3D)=>o.getWorldPosition(new T.Vector3()),S=P(a.upper),E=P(a.lower),W=P(a.hand),axis=W.clone().sub(E).normalize(),Q=a.hand.getWorldQuaternion(new T.Quaternion());
    const f=Q.clone().multiply(a.frame),along=new T.Vector3(0,0,1).applyQuaternion(f),palm=new T.Vector3(0,1,0).applyQuaternion(f),side=new T.Vector3(1,0,0).applyQuaternion(f);
    // how far the palm is turned about the forearm from where the upper arm would have it
    const hinge=E.clone().sub(S).cross(W.clone().sub(E)).normalize(),flat=palm.clone().addScaledVector(axis,-palm.dot(axis)).normalize();
    const own=new T.Vector3(0,1,0).applyQuaternion(a.lower.getWorldQuaternion(new T.Quaternion()).multiply(this.bind(s,a))),o2=own.addScaledVector(axis,-own.dot(axis)).normalize();
    let twist=Math.atan2(o2.clone().cross(flat).dot(axis),o2.dot(flat));
    a.lower.quaternion.copy(a.lower.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().setFromAxisAngle(axis,twist*.62)).multiply(a.lower.getWorldQuaternion(new T.Quaternion())));a.lower.updateMatrixWorld(true);
    a.hand.quaternion.copy(a.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(Q));if(a.hand.parent!==a.lower)a.hand.quaternion.copy(a.hand.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(Q));a.hand.updateMatrixWorld(true);
    this.joints[s]={flex:Math.asin(T.MathUtils.clamp(axis.dot(palm),-1,1))*DEG,side:Math.asin(T.MathUtils.clamp(axis.dot(side),-1,1))*DEG,twist:twist*DEG,elbow:Math.acos(T.MathUtils.clamp(S.sub(E).normalize().dot(axis),-1,1))*DEG,stretch};void along;void hinge;
  }
  /** a piece of plain cloth in the sweatshirt's picture: its middle and half its size */
  private readonly plain=new T.Vector4();
  private readonly binds:Partial<Record<HandSide,T.Quaternion>>={};
  /** the palm's frame as the forearm carries it when nothing is twisted */
  private bind(s:HandSide,a:Arm){
    if(!this.binds[s]){const q=a.lower.quaternion.clone(),h=a.hand.quaternion.clone();a.lower.quaternion.copy(a.lowerQ);a.hand.quaternion.copy(a.handQ);a.lower.updateMatrixWorld(true);this.binds[s]=a.lower.getWorldQuaternion(new T.Quaternion()).invert().multiply(a.hand.getWorldQuaternion(new T.Quaternion())).multiply(a.frame);a.lower.quaternion.copy(q);a.hand.quaternion.copy(h);a.lower.updateMatrixWorld(true);}
    return this.binds[s]!;
  }
  /** The model's sleeve ends at the elbow: the rest of it, up to the shoulder, is drawn here, so that no picture looks into an empty cloth pipe. */
  private sleeve(s:HandSide,a:Arm,root:T.Vector3){
    const m=this.sleeves[s];if(!m)return;const g=m.geometry,N=14,K=11,S=a.upper.getWorldPosition(new T.Vector3()),E=a.lower.getWorldPosition(new T.Vector3()),W=a.hand.getWorldPosition(new T.Vector3());
    if(!g.index){const ix:number[]=[];for(let k=0;k<K;k++)for(let i=0;i<N;i++){const p=k*(N+1)+i;ix.push(p,p+N+1,p+1,p+1,p+N+1,p+N+2);}g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array((K+1)*(N+1)*3),3));const uv=new Float32Array((K+1)*(N+1)*2);for(let k=0;k<=K;k++)for(let i=0;i<=N;i++){const q=this.plain;uv[(k*(N+1)+i)*2]=q.x+q.z*(i/N*2-1);uv[(k*(N+1)+i)*2+1]=q.y+q.w*(k/K*2-1);}g.setAttribute('uv',new T.BufferAttribute(uv,2));}
    const back=E.clone().sub(S).normalize(),fore=W.clone().sub(E).normalize(),from=root.clone().addScaledVector(back,-.14),to=E.clone().addScaledVector(fore,.055),pos=g.getAttribute('position') as T.BufferAttribute,c=new T.Vector3(),d=new T.Vector3(),n=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3(),ref=Math.abs(back.y)<.9?new T.Vector3(0,1,0):X;
    for(let k=0;k<=K;k++){
      const t=k/K;c.copy(from).multiplyScalar((1-t)*(1-t)).addScaledVector(E,2*t*(1-t)).addScaledVector(to,t*t);d.copy(E).sub(from).multiplyScalar(1-t).addScaledVector(to.clone().sub(E),t).normalize();n.crossVectors(d,ref).normalize();u.crossVectors(n,d);
      for(let i=0;i<=N;i++){const q=i/N*Math.PI*2,R=.074-.017*t+.0045*Math.sin(t*31+Math.sin(q*2)*1.6+(s==='l'?1:0))*Math.sin(t*Math.PI)+.003*Math.sin(q*3+t*9);w.copy(c).addScaledVector(n,Math.cos(q)*R).addScaledVector(u,Math.sin(q)*R);m.parent!.worldToLocal(w);pos.setXYZ(k*(N+1)+i,w.x,w.y,w.z);}
    }
    pos.needsUpdate=true;g.computeVertexNormals();
  }
}
/** Skin that is not one even colour: redder on the knuckles and finger ends, paler and bluer where the veins run, pores that catch the light. */
function skin(m:T.MeshStandardMaterial){m.roughness=Math.min(.62,m.roughness);m.normalScale.setScalar(1.35);m.userData.skin=true;}
/** Where in the picture of the sweatshirt its forearm lies: no seams, no print. */
function plainCloth(m:T.SkinnedMesh){
  const g=m.geometry,U=g.getAttribute('uv'),si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),b=m.skeleton.bones.findIndex(x=>x.name==='lowerarm_l'),u:number[]=[],v:number[]=[];
  for(let i=0;i<U.count;i++)for(let k=0;k<4;k++)if(si.getComponent(i,k)===b&&sw.getComponent(i,k)>.8){u.push(U.getX(i));v.push(U.getY(i));}
  u.sort((a,c)=>a-c);v.sort((a,c)=>a-c);const q=(a:number[],k:number)=>a[Math.floor((a.length-1)*k)]!,x0=q(u,.3),x1=q(u,.7),y0=q(v,.3),y1=q(v,.7);return new T.Vector4((x0+x1)/2,(y0+y1)/2,(x1-x0)/2,(y1-y0)/2);
}
