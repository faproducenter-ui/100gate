import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {Driver,type Reach} from '../film/driver';
import {Lids} from '../film/eyes';
import {BAG_SCALE} from '../film/intro';
import {raw} from '../film/car';
import {patch,U} from './engine/mats.js';
import {height} from './engine/terrain.js';
import {START,type ZoneWorld} from './world.js';
import {CABIN,SHEET,TRACK} from './wreck.js';

/**
 * The second half of the opening, in the game's own world and light: the crash was a dream, the car did hit a tree.
 *  33–40  morning: his head lies on the wheel, he looks up, touches his forehead
 *  40–46  the door is stuck, the second push opens it; the tree stands in the bonnet
 *  46–51  the trunk, the backpack
 *  51–57  the passenger's door is open, the seat is wet, prints of his own size lead away; somebody stands under the lamp
 *  57–62  he follows them, and the player has him
 * Everything is a function of the film's time, so it can be skipped or scrubbed. What it leaves behind is what the player finds.
 */
export const WAKE={from:33,to:62,rec:60.4};
const DOOR=40,TRUNK=46,SEAT=51,WALK=57,JOIN=61.3;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp;
const step=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/** he stands there while nobody looks straight at him */
const MAN=V(-5.5,0,37.4);
/** t, the eye, what it looks at (both in the car's frame), how the head leans, field of view */
type Key=[number,number,number,number,number,number,number,number,number];
const HEAD:Key[]=[
  [33.0, .43,1.16,.33,  .86,.93,.72,  .82,58],[34.7, .43,1.165,.32, .84,.95,.76, .78,58],[35.6, .42,1.22,.20, .62,1.02,1.1, .40,60],[36.5, .375,1.325,-.03, .22,1.10,3, .06,62],
  [37.3, .375,1.335,-.04, .05,1.16,3, .0,60],[38.2, .375,1.330,-.04, .20,1.14,.9, .03,60],[38.7, .375,1.325,-.04, .30,1.12,.55, .04,57],[39.5, .375,1.325,-.04, .32,1.11,.55, .03,57],[40.2, .385,1.33,-.05, .82,1.02,.42, -.02,60],
  [41.4, .40,1.325,-.05, .88,1.02,.36, -.03,60],[41.75, .47,1.31,-.05, .90,1.02,.34, -.07,60],[42.3, .40,1.325,-.05, .88,1.03,.36, -.02,60],[43.0, .39,1.325,-.05, .88,1.03,.36, -.02,60],[43.4, .55,1.30,-.05, 1.1,1.0,.25, -.08,61],
  [44.2, .92,1.30,-.08, 1.35,.86,.75, .02,64],[44.9, 1.22,1.60,-.12, 1.1,1.0,.9, .01,62],[45.5, 1.25,1.655,-.10, .15,.92,1.85, .0,56],[46.0, 1.25,1.655,-.10, .10,.92,1.85, .0,54]];
const BACK:Key[]=[
  [46.0, .08,1.34,-2.58, .04,.76,-2.00, .0,68],[46.4, .08,1.26,-2.50, .04,.74,-1.96, .0,68],[47.3, .08,1.56,-2.66, .02,.84,-1.80, .0,68],[48.2, .06,1.26,-2.44, .02,.70,-1.75, .0,66],[48.9, .06,1.32,-2.48, .02,.76,-1.85, .01,66],[49.6, .10,1.56,-2.74, .0,.88,-2.05, .02,66],[50.4, .10,1.62,-2.98, -.35,1.00,-2.2, .05,63],[51.0, .12,1.63,-3.0, -.8,1.2,-1.6, .02,61]];
/** the same, in the world: along the prints to where the game begins */
const SIDE:Key[]=[
  [51.0, -1.95,1.62,-1.25, -.70,.98,.0, .0,60],[52.3, -1.85,1.62,-.55, -.35,.72,-.05, .0,56],[53.4, -1.85,1.62,-.35, -.40,.70,-.05, .0,50]];
/** a smooth way through the keys: each passes at the speed of its neighbours */
function along(keys:Key[],t:number){
  let i=0;while(i<keys.length-2&&t>=keys[i+1]![0])i++;const a=keys[i]!,b=keys[i+1]!,p=keys[Math.max(0,i-1)]!,n=keys[Math.min(keys.length-1,i+2)]!,h=b[0]-a[0],u=Math.min(1,Math.max(0,(t-a[0])/h)),u2=u*u,u3=u2*u;
  return a.map((_,k)=>{if(k===0)return t;const ma=i===0?0:(b[k]!-p[k]!)/(b[0]-p[0])*h*.8,mb=i+2>=keys.length?0:(n[k]!-a[k]!)/(n[0]-a[0])*h*.8;return (2*u3-3*u2+1)*a[k]!+(u3-2*u2+u)*ma+(3*u2-2*u3)*b[k]!+(u3-u2)*mb;}) as Key;
}
export type WakeAssets={arms?:T.Object3D;bag:T.Object3D;self:T.Object3D};
export async function loadWake(base=''):Promise<WakeAssets>{
  const l=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),[arms,bag,self]=await Promise.all([l.loadAsync(`${base}assets/iso/viewmodel-9.glb`).then(g=>g.scene,()=>undefined),l.loadAsync(`${base}assets/iso/trailer/backpack.glb`),l.loadAsync(`${base}assets/loop/film/self.glb`)]);return{arms,bag:bag.scene,self:self.scene};
}
export class Wake{
  private readonly lids=new Lids();private readonly driver?:Driver;private readonly bag=new T.Group();private readonly man:T.Mesh;private readonly blood={value:new T.Vector4(0,-99,0,.02)};
  private readonly eye0=raw(.335,.505,-.03);private readonly eyeP=V();private readonly eyeQ=new T.Quaternion();private last=-1;
  /** field of view and how much of the picture is left, for the world's own picture */
  fov=60;fade=1;cut=false;
  /** where the pull of the door and the lip of the trunk's lid are, found on the model itself */
  private readonly pull=V(.70,1.0,.36);private readonly lip=V(.2,.8,-2.1);

  constructor(private readonly w:ZoneWorld,private readonly assets:WakeAssets){
    const s=w.scene;
    if(assets.arms){this.driver=new Driver(assets.arms,(m,skin)=>{m.envMapIntensity=1;if(!skin)m.color.setScalar(2.4);patch(m,skin?{porous:.05,wetK:0,ao:SHEET+CABIN,uniforms:{uBlood:this.blood},head:'uniform vec4 uBlood;',color:'{vec4 b=texture(uNoise,vWp.xz*6.+vWp.y*4.);float d=distance(vWp,uBlood.xyz)/uBlood.w+(b.r-.5)*1.1;float k=smoothstep(1.,.62,d);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.020,.014)*(.6+.7*b.g),k*.85);gRough=mix(.55,.22,k);}'}:{porous:.05,wetK:0,ao:SHEET+CABIN});});this.driver.root.traverse(o=>{o.userData.noVis=true;const m=o as T.Mesh;if(m.isMesh){m.castShadow=false;m.receiveShadow=true;}});s.add(this.driver.root);this.driver.root.visible=false;}
    const bag=assets.bag;bag.scale.setScalar(BAG_SCALE);bag.traverse(o=>{const x=o as T.Mesh;o.userData.noVis=true;if(x.isMesh){x.castShadow=x.receiveShadow=true;for(const m of [x.material].flat() as T.MeshStandardMaterial[]){m.roughness=Math.max(.75,m.roughness);patch(m,{porous:.1,wetK:.3});}}});
    {const box=new T.Box3().setFromObject(bag);bag.position.sub(box.getCenter(V()));}this.bag.add(bag);this.bag.visible=false;w.A.wreck.root.add(this.bag);
    const o=assets.self.getObjectByName('stand') as T.Mesh,skin=(o.material as T.MeshStandardMaterial).clone();skin.metalness=0;skin.roughness=.85;patch(skin,{porous:.4});
    this.man=new T.Mesh(o.geometry,skin);this.man.userData.noVis=true;this.man.position.set(MAN.x,height(MAN.x,MAN.z),MAN.z);this.man.rotation.y=Math.atan2(START.x-MAN.x,START.z-MAN.z);this.man.visible=false;this.man.castShadow=true;s.add(this.man);
    {const {door,trunk}=w.A.wreck.part,skin=door.children.find(o=>/in/.test(o.name)) as T.Mesh|undefined;
      if(skin){const mat=skin.material as T.Material,was=mat.side;mat.side=T.DoubleSide;const probe=new T.Mesh(skin.geometry,mat);probe.position.copy(skin.position).add(door.position);probe.updateMatrixWorld();const h=new T.Raycaster(V(.35,1.0,.36),V(1,0,0)).intersectObject(probe)[0];mat.side=was;if(h)this.pull.copy(h.point);}
      const lid=trunk.children[0] as T.Mesh|undefined;if(lid){const p=lid.geometry.getAttribute('position'),a=V();let low=9;for(let i=0;i<p.count;i++){a.fromBufferAttribute(p,i).add(lid.position).add(trunk.position);if(Math.abs(a.x)<.35&&a.y<low){low=a.y;this.lip.set(.17,a.y,a.z);}}}}
    this.lids.mesh.userData.noVis=true;s.add(this.lids.mesh);this.lids.set(0);
  }
  /** Moves the car, the hands and the camera to one moment. `cam` already stands where the player's own eyes are at START. */
  pose(t:number,cam:T.PerspectiveCamera,motion=true){
    const {root,part}=this.w.A.wreck,W=this.w.A.wreck,eye=V(),look=V();root.updateMatrixWorld(true);const M=root.matrixWorld;let roll=0,shut=0;
    const shot=t<DOOR?0:t<TRUNK?1:t<SEAT?2:3;this.cut=shot!==this.last&&(this.last<0||shot>1);this.last=shot;
    // --- the car: the driver's door gives way at the second push, the lid of the trunk rises on its struts
    const push=.085*step(41.45,41.7,t)*(1-step(41.75,42.2,t)),door=Math.max(push,.055*step(41.7,42.2,t))+1.0*step(43.05,43.75,t)-.06*step(43.75,44.3,t);
    part.door.rotation.y=door;const lid=t<SEAT?1.12*step(46.35,47.35,t)-.05*Math.sin(Math.min(1,Math.max(0,(t-47.35)/.5))*Math.PI):0;part.trunk.rotation.x=lid;
    const alive=t<50&&(t<37.5||Math.sin(t*41)*Math.sin(t*12.7)>-.2);this.lamp(alive?1:0);W.steam=1;
    if(t<TRUNK||t<SEAT){
      const k=along(t<TRUNK?HEAD:BACK,t);eye.set(k[1],k[2],k[3]);look.set(k[4],k[5],k[6]);roll=k[7];this.fov=k[8];
      if(motion){const br=Math.sin(t*1.7);eye.y+=.004*br;look.y+=.003*Math.sin(t*1.7-.5);eye.x+=.002*Math.sin(t*.9);}
      if(t>44.1&&t<45.2)eye.y-=.03*Math.sin((t-44.1)/1.1*Math.PI*2);
      eye.applyMatrix4(M);look.applyMatrix4(M);
    }else{
      // round the car, down to the prints, along them, up to the lamp; then after them
      const a=along(SIDE,Math.min(t,53.4)),A1=V(a[1],a[2],a[3]).applyMatrix4(M),L1=V(a[4],a[5],a[6]).applyMatrix4(M),g=(x:number,z:number,h:number)=>V(x,height(x,z)+h,z);
      const near=g(2.35,58.75,.02),far=g(5.9,54.5,.02),lamp=g(MAN.x,MAN.z,1.25);
      const walk=step(WALK-.3,JOIN+.3,t)*(JOIN+.3-WALK+.3),way=walk/(JOIN+.6-WALK),from=g(2.75,59.35,1.62),to=g(START.x,START.z,1.62);
      eye.copy(A1).lerp(from,step(53.5,55.2,t)).lerp(to,way);
      look.copy(L1).lerp(near,step(53.2,54.1,t)).lerp(far,step(54.1,54.9,t)).lerp(lamp,step(54.8,55.6,t));
      const ahead=eye.clone().add(V(-Math.sin(START.yaw)*8,-1.1,-Math.cos(START.yaw)*8)),after=far.clone();look.lerp(after,step(57.0,57.9,t)*(1-step(59.4,60.8,t))).lerp(ahead,step(59.2,60.9,t));
      if(motion){const v=step(53.4,53.9,t)*(1-step(54.9,55.3,t))+step(56.9,57.5,t)*(1-step(JOIN-.4,JOIN+.2,t)),ph=t*Math.PI*1.75;eye.y-=.034*Math.abs(Math.sin(ph))*v;eye.x+=.016*Math.sin(ph)*v;roll=.006*Math.sin(ph)*v;eye.y+=.003*Math.sin(t*1.6);}
      this.fov=lerp(a[8],62,step(53.2,54.4,t));this.fov=lerp(this.fov,34,step(55.0,56.0,t)*(1-step(56.75,57.3,t)));this.fov=lerp(this.fov,70,step(57.6,60.8,t));
      const b=Math.max(0,1-Math.abs(t-56.62)/.13);shut=Math.max(shut,b*b*(3-2*b)*1.05);
    }
    // --- the eyes open twice before they stay open
    if(t<36)shut=Math.max(shut,1-.55*step(33.7,34.2,t)*(1-step(34.4,34.75,t))-step(34.95,35.7,t));
    // it hurts: the eyes close while he touches it
    if(t>37.3&&t<38.6)shut=Math.max(shut,step(37.4,37.62,t)*(1-step(38.12,38.42,t)));
    this.lids.set(shut);
    this.man.visible=t>54.2&&t<56.62;
    const joined=step(JOIN,WAKE.to-.05,t);this.eyeP.copy(cam.position);this.eyeQ.copy(cam.quaternion);
    cam.position.copy(eye);cam.up.set(0,1,0);cam.lookAt(look);cam.rotateZ(roll);
    if(joined>0){cam.position.lerp(this.eyeP,joined);cam.quaternion.slerp(this.eyeQ,joined);}
    this.fade=1;this.arms(t,M,eye,cam);
  }
  /** the lamp that is still alive, until the battery gives up */
  private lamp(k:number){const m=this.w.A.wreck.part.lamp_r?.material as T.MeshStandardMaterial|undefined;if(m)m.emissiveIntensity=2.2*k;}
  private arms(t:number,M:T.Matrix4,_eye:T.Vector3,cam:T.PerspectiveCamera){
    const d=this.driver;if(!d)return;const inv=M.clone().invert(),e=cam.position.clone().applyMatrix4(inv),R=(x:number,y:number,z:number,a:[number,number,number],p:[number,number,number],grip:number):Reach=>({at:V(x,y,z),along:V(...a).normalize(),palm:V(...p).normalize(),grip});
    const lap=(s:number):Reach=>R(this.eye0.x+s*.17,.92,.24,[s*-.15,-.25,1],[0,-1,0],.25),low=(s:number):Reach=>({at:e.clone().add(V(s*.30,-.95,.02)),along:V(0,-1,.15).normalize(),palm:V(-s,0,0),grip:.3});
    let l:Reach|undefined,r:Reach|undefined;const back={l:t<DOOR+3.8?.14*step(43.0,43.35,t):0,r:0};this.bag.visible=false;
    if(t<DOOR+3.8){
      // the right hand feels the forehead, then he looks at the fingers
      const up=step(37.25,37.75,t)*(1-step(38.0,38.5,t)),show=step(38.0,38.6,t)*(1-step(39.6,40.2,t));
      const brow:Reach={at:e.clone().add(V(-.075,-.085,.135)),along:V(.30,.95,-.05).normalize(),palm:V(.25,-.05,-.97).normalize(),grip:.35},seen:Reach={at:e.clone().add(V(-.075,-.225,.33)),along:V(.26,.94,.20).normalize(),palm:V(.10,.24,-.97).normalize(),grip:.22};
      r=Driver.mix(Driver.mix(lap(-1),brow,up),seen,show);
      // the left one works at the handle of the door; the shoulder goes after it
      const at=step(40.4,41.0,t)*(1-step(43.55,43.95,t)),P=this.pull.clone().sub(this.w.A.wreck.part.door.position).applyAxisAngle(V(0,1,0),this.w.A.wreck.part.door.rotation.y).add(this.w.A.wreck.part.door.position);
      l=Driver.mix(lap(1),{at:P.add(V(-.150,.055,-.105)),along:V(.62,-.12,.77).normalize(),palm:V(.10,-.99,-.08).normalize(),grip:.62},at);
      if(t<36.6){const k=step(35.2,36.4,t);const slack=(s:number):Reach=>R(this.eye0.x+s*.16,1.02,.42,[0,-.3,1],[0,-1,0],.35);l=Driver.mix(slack(1),l,k);r=Driver.mix(slack(-1),r,k);}
    }else if(t>=TRUNK&&t<SEAT){
      // the lid, then the handle on top of the pack; it is heavy
      const T0=this.w.A.wreck.part.trunk,edge=this.lip.clone().sub(T0.position).applyAxisAngle(V(1,0,0),T0.rotation.x).add(T0.position),on=step(46.0,46.35,t)*(1-step(46.95,47.35,t));back.l=.16*(1-on)+.05*step(46.5,46.7,t);back.r=.16*(1-step(47.6,48.2,t))+.08*step(49.9,50.2,t);
      l=Driver.mix(low(1),{at:edge.add(V(0,-.10,-.10)),along:V(0,.58,.81).normalize(),palm:V(0,.81,-.58).normalize(),grip:.34},on);
      const lift=step(48.55,49.45,t),away=step(49.55,50.45,t),heave=.012*Math.sin(t*13)*step(48.5,48.7,t)*(1-lift);
      this.bag.visible=t<50.5;this.bag.position.set(.02-away*.62,.70+lift*.30+heave+away*.22,-1.62-lift*.50-away*.55);this.bag.rotation.set(-1.30*(1-lift),.10+away*1.1,.06+.10*lift-.35*away);this.bag.updateMatrixWorld(true);
      const top=V(0,.285,-.02).applyEuler(this.bag.rotation).add(this.bag.position),h:Reach={at:top.clone().add(V(0,.075,-.06)),along:V(0,-.62,.78).normalize(),palm:V(0,-.78,-.62).normalize(),grip:.95};
      r=Driver.mix(low(-1),h,step(47.6,48.4,t));
    }
    d.root.visible=!!(l||r);if(!d.root.visible)return;
    const facing=t<TRUNK?V(0,-.225,-.055):V(0,-.22,.03);d.pose(M,e.clone().add(facing),{l,r},back);
    const f=d.gestures.arms.r?.hand;this.blood.value.w=t>37.7&&t<TRUNK?.019:.0001;
    if(f){const tip=f.getObjectByName('middle_03_r')??f,q=f.getObjectByName('index_03_r')??tip,a=tip.getWorldPosition(V()).lerp(q.getWorldPosition(V()),.5);this.blood.value.set(a.x,a.y,a.z,this.blood.value.w);}
  }
  /** Everything this half shows is drawn once, so that nothing stalls in the middle of it. */
  async warm(stopped:()=>boolean){for(const t of [35.9,38.6,41.7,45.7,48.8,52.5,55.8,59]){if(stopped())return;this.w.render(0,{pose:c=>this.pose(t,c),fov:60,fade:0});await new Promise(q=>setTimeout(q,0));}this.last=-1;this.lids.set(0);this.leave();}
  /** what the player finds: his door open, the trunk shut, the pack gone, the lamp dead */
  private leave(){const {part}=this.w.A.wreck;part.door.rotation.y=.94;part.trunk.rotation.x=0;this.lamp(0);this.bag.visible=false;this.man.visible=false;if(this.driver)this.driver.root.visible=false;}
  dispose(){
    this.leave();const gone=(o:T.Object3D,shape=true)=>{o.removeFromParent();o.traverse(c=>{const m=c as T.Mesh;if(shape)m.geometry?.dispose?.();for(const x of [m.material].flat())if(x){for(const v of Object.values(x as unknown as Record<string,unknown>))if(v instanceof T.Texture&&v!==U.uNoise?.value)v.dispose();x.dispose();}});};
    if(this.driver)gone(this.driver.root);gone(this.bag);gone(this.man);gone(this.lids.mesh);gone(this.assets.self);
  }
}
void TRACK;
