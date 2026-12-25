import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {at,heading,height,HOUSE,locate,noise2} from './path';
import {buildRoad,loadSurfaces,type Road,type Surfaces} from './road';
import {loadMotion,piece,PIECES,pose,type Motion,type Pose} from './motion';
import {bakeCar,FilmCar,raw,type CarKit} from './car';
import {Driver,type Reach} from './driver';
import {flareTexture,Glass,nightSky,Rain,Steam,SWEEP} from './weather';

/**
 * The opening, 26.6 seconds; the arrival at the square that follows it is drawn by the game itself (zone/ZonePage.tsx). The road is ours (film/path.ts), the cars drive and crash on it by a real solver (tools/film/crash.ts), the arms are the
 * same arms the player has in the game.
 *   0.0– 4.0  from the slope: one pair of headlights comes round the bend in the rain
 *   4.0– 6.6  low at the roadside: the car comes, passes, its tail lights go
 *   6.6–crash behind the wheel, hands on it: the sign, the lights of another car, it drifts over, the wheel is torn to the right
 *   crash     a blink inside, then the blow from outside, black, ringing in the ears
 *  15.6–19.4  waking up: the cracked glass, a hand raised to the eyes, steam, the other car across the road
 *  19.4–25.7  out, along the car, the trunk, the backpack
 *  25.1–26.6  a lone lamp ahead between the trees
 * Everything is a function of the time t, so it can be skipped, paused or scrubbed.
 */
export const INTRO_DURATION=26.6;
export const INTRO_ENABLED=true;
const LOW=4,WHEEL=6.6,BLINK=.10,OUT=1.75,WAKE=15.6,HOME=26.6;
/** the last instant of the solved motion: both wrecks at rest */
const REST=19.9;
export const BAG_SCALE=.65/145.955;
/** height of the lamp at the end of the road */
const LAMP=5;

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),UP=V(0,1,0);
const step=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const lerp=T.MathUtils.lerp,drift=(t:number,k:number)=>noise2(t,k*17.3)-.5;

export type TrailerAssets={car:CarKit;bag:T.Object3D;surfaces:Surfaces;motion:Motion};
export async function loadTrailerAssets(base='',lite=false):Promise<TrailerAssets>{
  const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  const [[car,bag],surfaces,motion]=await Promise.all([Promise.all((lite?['car-lite','backpack-lite']:['car','backpack']).map(n=>loader.loadAsync(`${base}assets/iso/trailer/${n}.glb`))),loadSurfaces(base),loadMotion(`${base}assets/iso/film/crash-1.bin`)]);
  return{car:await bakeCar(car!.scene),bag:bag!.scene,surfaces,motion};
}
export function disposeTrailerAssets(a:TrailerAssets){
  for(const p of a.car.parts)for(const k of p.pieces){k.geometry.dispose();k.far.dispose();drop(k.material);}
  scrap(a.bag);for(const t of Object.values(a.surfaces))t.dispose();
}
const drop=(m:T.Material)=>{for(const x of Object.values(m as unknown as Record<string,unknown>))if(x instanceof T.Texture)x.dispose();m.dispose();};
const scrap=(o:T.Object3D)=>o.traverse(c=>{const m=c as T.Mesh;m.geometry?.dispose?.();for(const x of [m.material].flat())if(x)drop(x);});

type Key={t:number;eye:T.Vector3;look:T.Vector3;roll:number};
export class Intro{
  readonly scene=new T.Scene();readonly camera=new T.PerspectiveCamera(60,16/9,.04,260);
  /** the moment the cars touch, from the solver: the sound is scheduled from it */
  readonly crash:number;
  private readonly road:Road;private readonly hero:FilmCar;private readonly other:FilmCar;private readonly driver?:Driver;
  private readonly rain:Rain;private readonly steam=[new Steam(46),new Steam(40)];private readonly glass:Glass;private readonly bits:T.InstancedMesh;
  private readonly bag=new T.Group();private readonly door={p:V(0,0,0),n:V(0,0,1)};
  private readonly moon=new T.DirectionalLight(0x9fbcd6,.55);private readonly sky=new T.HemisphereLight(0x55708a,0x0b0f10,.75);
  /** two lamps do for everything small: the tail and hazard lights, and whatever is near the camera (trunk, porch) */
  private readonly red=new T.PointLight(0xff2a10,0,9,1.7);private readonly lamp=new T.PointLight(0xffd9a0,0,30,1.5);
  private readonly lantern:T.Sprite;private readonly keys:Key[]=[];private readonly eye0=raw(.335,.505,-.03);
  private readonly shoulders=raw(.335,.285,-.06);

  constructor(private readonly assets:TrailerAssets,private readonly opt:{lite?:boolean;arms?:T.Object3D}={}){
    const s=this.scene,m=assets.motion,lite=!!opt.lite;this.crash=m.crash;
    s.background=new T.Color(0x10181f);s.fog=new T.FogExp2(0x10181f,.017);s.environment=nightSky();s.environmentIntensity=1;
    this.moon.position.set(-20,34,-12);s.add(this.moon,this.moon.target,this.sky,this.red,this.lamp,this.camera);
    this.road=buildRoad(assets.surfaces,lite);s.add(this.road.root);
    const flare=flareTexture();
    this.hero=new FilmCar(assets.car,{paint:0x26343c,plane:m.planes[0],flare,spots:lite?1:2});this.other=new FilmCar(assets.car,{paint:0x3a1512,plane:m.planes[1],flare,spots:1,far:true});s.add(this.hero.root,this.other.root);
    if(opt.arms){this.driver=new Driver(opt.arms,this.hero.shared);s.add(this.driver.root);}
    this.glass=new Glass(raw(0,.335,.905),raw(0,.70,.235),.66,new T.Vector2(-.18,.0));this.hero.root.add(this.glass.mesh);
    this.steam[0]!.points.position.copy(raw(.2,.12,1.0));this.hero.root.add(this.steam[0]!.points);this.steam[1]!.points.position.copy(raw(.2,.12,1.0));this.other.root.add(this.steam[1]!.points);
    this.rain=new Rain(lite?700:1900);s.add(this.rain.lines);
    this.bits=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0x1b2024,roughness:.5,metalness:.3}),PIECES);this.bits.frustumCulled=false;s.add(this.bits);
    const bag=assets.bag.clone(true);bag.scale.setScalar(BAG_SCALE);bag.traverse(o=>{const x=o as T.Mesh;if(x.isMesh)for(const mat of [x.material].flat() as T.MeshStandardMaterial[]){mat.roughness=Math.max(.75,mat.roughness);mat.envMapIntensity=.5;}});
    {const box=new T.Box3().setFromObject(bag);bag.position.sub(box.getCenter(V(0,0,0)));}this.bag.add(bag);this.hero.root.add(this.bag);
    this.placeLamp();
    this.lantern=new T.Sprite(new T.SpriteMaterial({map:flare,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,color:0xffc47a}));this.lantern.scale.setScalar(2.4);s.add(this.lantern);
    this.buildKeys();
  }

  /** a street lamp where the road ends */
  private placeLamp(){
    const d=at(HOUSE.s,HOUSE.d),h=heading(HOUSE.s);this.door.p.set(d.x,d.y,d.z);this.door.n.set(-Math.cos(h),0,Math.sin(h));
    const m=new T.MeshStandardMaterial({color:0x4b4f4c,roughness:.7,metalness:.4}),pole=new T.Mesh(new T.CylinderGeometry(.06,.09,LAMP,10),m),arm=new T.Mesh(new T.CylinderGeometry(.035,.035,1.3,8).rotateX(Math.PI/2),m);
    pole.position.copy(this.door.p).add(V(0,LAMP/2,0));arm.position.copy(this.door.p).add(V(0,LAMP,0)).addScaledVector(this.door.n,.6);arm.lookAt(arm.position.clone().add(this.door.n));this.scene.add(pole,arm);
  }

  /** a caption of the film, bottom left: what the player is told before anything happens */
  caption(t:number):string{
    if(t>.9&&t<3.3)return 'Город Зарница. 3 декабря, 03:12';
    if(t>4.2&&t<6.3)return 'Последний рейс перед закрытием дороги';
    if(t>6.9&&t<9.4)return 'Навигатор молчит уже сорок минут';
    return '';
  }
  /** the prompt shown on screen at time t, in the style of the game's own hints */
  prompt(t:number):string{
    if(t>18.3&&t<19.6)return '[E] выйти из машины';
    if(t>22.0&&t<22.9)return '[E] открыть багажник';
    if(t>24.0&&t<24.6)return '[E] взять рюкзак';
    return '';
  }

  /** Time of the solved motion for a time of the film: the blow is seen twice, first from inside for a blink, then from outside a little slower. */
  private motionTime(t:number){const C=this.crash;return t<C+BLINK?t:t<WAKE?C-.05+(t-C-BLINK)*.72:REST;}
  private heroPose(t:number):Pose{
    const m=this.assets.motion;if(t>=m.start)return pose(m,0,t);
    // before the solved part: the same car rolling along the axis of its lane
    const s=102-15*(m.start-t),a=at(s,1.78),b=at(s+1.2,1.78),c=at(s+3,1.78),yaw=Math.atan2(b.x-a.x,b.z-a.z),pitch=-Math.atan2(b.y-a.y,1.2),q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,-.018,'YXZ'));
    let bend=Math.atan2(c.x-b.x,c.z-b.z)-yaw;bend=Math.atan2(Math.sin(bend),Math.cos(bend));
    return{p:[a.x,a.y-.05+.006*Math.sin(t*23),a.z],q:[q.x,q.y,q.z,q.w],travel:[-.05,-.05,-.05,-.05],spin:[1,1,1,1].map(()=>(s-102)/.356),steer:bend*1.3,speed:15,crush:0};
  }
  private wheelAngle(t:number,p:Pose){return FilmCar.wheelAngle(p.steer)*(t<this.crash?1:.6)+(t<this.crash?.035*Math.sin(t*1.9)+.02*Math.sin(t*4.3):0);}

  private buildKeys(){
    const e=this.eye0,k=(t:number,eye:T.Vector3,look:T.Vector3,roll=0)=>this.keys.push({t,eye,look,roll});
    // in the frame of the wreck: the driver's door is on +x, the back on -z
    k(15.6,e.clone().add(V(-.05,-.20,.10)),V(.10,.75,1.5),.62);k(16.8,e.clone().add(V(-.03,-.10,.06)),V(.20,.95,2.4),.30);k(18.2,e.clone(),V(.10,1.18,3.5),.05);
    k(19.1,e.clone().add(V(.03,0,0)),V(1.9,1.0,1.4),-.04);k(19.9,V(1.02,1.36,-.10),V(3.1,1.0,1.2),-.10);k(20.7,V(1.75,1.66,-.45),V(2.2,1.0,-3.4));k(21.6,V(1.62,1.64,-1.9),V(.2,.9,-3.1));
    k(22.5,V(.36,1.52,-2.56),V(-.05,1.00,-1.75));k(23.4,V(.30,1.56,-2.74),V(0,1.05,-1.7));k(24.3,V(.05,1.40,-2.27),V(.02,.74,-1.60));k(25.1,V(.10,1.50,-2.46),V(.02,.95,-1.75));k(25.8,V(.9,1.64,-3.1),V(3.5,1.7,1.5));k(27.2,V(1.7,1.66,-2.2),V(5,1.9,9));
  }
  private follow(t:number,eye:T.Vector3,look:T.Vector3){
    // the eye and the gaze travel on one smooth path through the key poses: no stop and go
    const ks=this.keys;let i=0;while(i<ks.length-2&&t>ks[i+1]!.t)i++;
    const a=ks[i]!,b=ks[i+1]!,prev=ks[Math.max(0,i-1)]!,next=ks[Math.min(ks.length-1,i+2)]!,h=b.t-a.t,s=Math.min(1,Math.max(0,(t-a.t)/h)),s2=s*s,s3=s2*s;
    for(const [pick,out] of [[(k:Key)=>k.eye,eye],[(k:Key)=>k.look,look]] as const){
      const ma=pick(b).clone().sub(pick(prev)).multiplyScalar(h/Math.max(.001,b.t-prev.t)),mb=pick(next).clone().sub(pick(a)).multiplyScalar(h/Math.max(.001,next.t-a.t));
      out.copy(pick(a)).multiplyScalar(2*s3-3*s2+1).addScaledVector(ma,s3-2*s2+s).addScaledVector(pick(b),-2*s3+3*s2).addScaledVector(mb,s3-s2);
    }
    return lerp(a.roll,b.roll,step(0,1,s));
  }

  update(t:number,aspect:number):{fade:number;flash:number}{
    t=Math.min(INTRO_DURATION,Math.max(0,t));const cam=this.camera,C=this.crash,m=this.assets.motion,mt=this.motionTime(t),hit=t>=C,wreck=t>=WAKE;
    const inside=t>=WHEEL&&t<C+BLINK||wreck&&t<19.75,p=this.heroPose(mt),hero=this.hero,other=this.other;
    const near=mt>=m.start,op=pose(m,1,Math.max(m.start,mt)),gap=Math.hypot(op.p[0]-p.p[0],op.p[2]-p.p[2]);
    // --- lights
    const broken=mt>=C,flick=broken?(Math.sin(t*47)*Math.sin(t*13.1)>.45?.25:1):1,blink=wreck&&Math.sin(t*7.4)>0?1:0;
    hero.lights.left=broken?0:1;hero.lights.right=flick;hero.lights.tail=mt>10.95?1:.35;hero.lights.hazard=blink;
    other.lights.left=!near||broken?0:1;other.lights.right=!near?0:broken?(wreck?.55*flick:flick):1;other.lights.tail=.4;
    hero.spots.forEach((l,i)=>{l.intensity=(hero.spots.length===1?(broken?.55:1.6)*flick:i===0?hero.lights.left:hero.lights.right)*(t<WHEEL?95:t<C?230:120);});
    const facing=Math.min(1,Math.max(0,1-gap/110));other.spots[0]!.intensity=(near?t>=C&&!wreck?45:230:0)*(broken?(wreck?.5:.35)*other.lights.right:1+1.2*facing);
    // --- cars
    const wheel=this.wheelAngle(t,p),trunk=step(22.75,24.0,t)*1.28,open=step(19.0,19.65,t)*1.05,sweep=.62*Math.sin((wreck?1.1:t)*SWEEP);
    hero.pose(p,{t,wheel,trunk,door:-open,wiper:sweep});other.pose(op,{t});other.show(near);
    this.road.time.value=t;this.road.reflect(t<C?1:.25);
    // --- debris
    this.bits.visible=mt>=C;
    if(this.bits.visible){const M=new T.Matrix4(),q=new T.Quaternion(),z=V(0,0,0),s=V(1,1,1);for(let i=0;i<PIECES;i++){const b=piece(m,i,mt),h=SIZES[i]!;M.compose(z.set(...b.p),q.set(...b.q),s.set(h[0]!*2,h[1]!*2,h[2]!*2));this.bits.setMatrixAt(i,M);}this.bits.instanceMatrix.needsUpdate=true;}
    // --- the backpack lies in the trunk, comes up in both hands and goes over the shoulder
    const lift=step(24.45,25.05,t),away=step(25.05,25.6,t);this.bag.visible=t>19&&t<25.65;
    this.bag.position.set(.02+away*.55,.74+lift*.42-away*.25,-1.56-.22*step(24.2,24.55,t)-lift*.30-away*.55);this.bag.rotation.set(-1.35*(1-lift*.75),.12+away*1.2,.1*lift);
    // --- the camera
    const eye=V(0,0,0),look=V(0,0,0);let roll=0,fov=60;const bob=(k:number)=>Math.sin(t*k);
    const carM=hero.root.matrixWorld;
    if(t<LOW){
      // a slow crane on the slope above the outside of the bend
      const a=at(88,-5.2),k=t/LOW;eye.set(a.x,a.y+5.6-1.2*k,a.z);const c=at(lerp(40,66,step(0,1,k)),.6);look.set(c.x,c.y+1.0,c.z);fov=40;
    }else if(t<WHEEL){
      const a=at(97,4.35);eye.set(a.x,a.y+.42,a.z);const to=V(p.p[0],p.p[1]+.62,p.p[2]);look.copy(to);fov=50;
      // the head turns after the car, never quite catching it as it goes by
      const late=this.heroPose(Math.max(0,t-.10));look.lerp(V(late.p[0],late.p[1]+.62,late.p[2]),.8);
      const rush=Math.exp(-Math.pow((t-5.70)*4,2));eye.y+=rush*.02*Math.sin(t*70);roll=.02*rush;
    }else if(t<C+BLINK){
      const swerve=step(10.95,C,t);eye.copy(this.eye0).add(V(.012*drift(t*.9,1)+swerve*.05,.010*drift(t*7,2)+.006*bob(29),0));
      look.set(eye.x-.10+.35*drift(t*.35,3)-p.steer*-1.2,eye.y-.255+.05*drift(t*.4,4),4);roll=-p.steer*.35+swerve*.05;
      if(hit){const k=Math.min(1,(t-C)/BLINK);eye.add(V(.10*k,-.06*k,.30*k));look.y-=1.5*k;roll+=.25*k;}
      eye.applyMatrix4(carM);look.applyMatrix4(carM);fov=62;
    }else if(!wreck){
      const a=at(174.2,-3.3),q=(t-C-BLINK),mid=at(182,1.5);eye.set(a.x,a.y+1.05,a.z);const sh=Math.exp(-q*3.2);eye.add(V(.05*sh*Math.sin(q*71),.06*sh*Math.sin(q*83),.03*sh));look.set(mid.x,mid.y+.65,mid.z);fov=42-3*q;
    }else{
      roll=this.follow(t,eye,look);const walk=step(19.8,20.6,t);
      // steps: the head rises and falls with each foot and sways over the one it stands on
      const ph=t*Math.PI/.56,moving=walk*(1-step(22.3,22.9,t))+step(25.7,26.2,t)*.8;eye.y+=moving*.022*Math.cos(ph*2);eye.x+=moving*.014*Math.sin(ph);
      eye.add(V(.010*drift(t*1.1,5),.012*drift(t*1.3,6),0));look.add(V(.10*drift(t*.8,7),.09*drift(t*.9,8),0));
      eye.applyMatrix4(carM);look.applyMatrix4(carM);
      if(t>19.6){const l=locate(eye.x,eye.z,181);eye.y=lerp(eye.y,Math.max(eye.y,height(l.s,l.d)+1.5),step(19.8,20.4,t));}
    }
    // a narrow screen keeps the sides of the picture, not its height
    const wide=aspect>=1.5?fov:2*Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1.45,1.5/aspect))*180/Math.PI;
    if(Math.abs(cam.aspect-aspect)>1e-3||Math.abs(cam.fov-wide)>1e-3){cam.aspect=aspect;cam.fov=wide;cam.updateProjectionMatrix();}
    cam.position.copy(eye);cam.up.copy(UP);if(inside&&!wreck)cam.up.applyQuaternion(hero.root.quaternion);cam.lookAt(look);cam.rotateZ(roll);cam.updateMatrixWorld(true);

    // --- what the lights do around the camera
    hero.glow(cam,1);other.glow(cam,near?1:0);if(inside)hero.hideBeams();
    const glare=near&&!broken?Math.pow(facing,1.6):0;
    hero.shared.outside.value=inside?(wreck?.30:.10+.42*glare):.75;hero.shared.lamp.value.copy(raw(.335,.33,.50)).applyMatrix4(carM);
    // the instruments: a dim green, amber in the wreck when the hazard lights tick
    hero.shared.lampColor.value.setRGB(.020,.031,.028).multiplyScalar(inside?1:0);if(wreck)hero.shared.lampColor.value.setRGB(.026+.026*blink,.025+.011*blink,.025);
    if(t>=19.75){hero.shared.lamp.value.copy(raw(0,.62,-1.05)).applyMatrix4(carM);hero.shared.lampColor.value.setRGB(.11,.10,.085).multiplyScalar(step(22.7,23.2,t));}
    this.glass.mesh.visible=inside;this.glass.update(t,wreck?.10+.10*blink:.05+.95*glare,wreck?1:0,!wreck);
    this.red.position.copy(raw(0,.2,-1.95)).applyMatrix4(carM);this.red.color.setHex(blink?0xff7a20:0xff2410);this.red.intensity=inside?0:wreck?.9+1.5*blink:mt>10.95?4:1.6;
    const flame=1-.22*Math.max(0,Math.sin(t*9)*Math.sin(t*3.7))-.12*noise2(t*8,3);
    if(t<25.4){this.lamp.color.setHex(0xdfe8ff);this.lamp.position.copy(raw(0,.66,-1.30)).applyMatrix4(carM);this.lamp.intensity=1.6*step(22.7,23.2,t);this.lamp.distance=5;}
    else{this.lamp.color.setHex(0xffc07a);this.lamp.position.copy(this.door.p).add(V(0,LAMP-.1,0)).addScaledVector(this.door.n,1.25);this.lamp.intensity=34*flame*step(25.4,26,t);this.lamp.distance=30;}
    this.lantern.position.copy(this.door.p).add(V(0,LAMP-.1,0)).addScaledVector(this.door.n,1.2);this.lantern.visible=t>25.4;(this.lantern.material as T.SpriteMaterial).opacity=.75*flame*step(25.4,26,t);
    this.moon.intensity=!inside&&hit&&!wreck?1.3:.55;this.moon.target.position.copy(eye);this.moon.position.copy(eye).add(V(-20,34,-12));
    this.rain.update(t,eye,inside?.10:t<LOW?.30:.24);
    this.steam.forEach((s,i)=>{s.update(t+i*7,mt>=C?(wreck?.30:.75*step(C,C+.5,mt)):0,900);s.light(.16+.05*blink,.18+.03*blink,.20);});

    this.arms(t,wheel,carM,cam);
    const flash=t>=C&&t<C+BLINK?.28*(1-(t-C)/BLINK):0;
    const black=t>=C+BLINK+OUT&&t<WAKE?1:0,wake=t>=WAKE?1-Math.max(step(15.6,16.3,t)*(1-step(16.35,16.55,t)),step(16.6,17.2,t)):0;
    const cut=t<LOW?1-step(0,1.1,t):t>=HOME-.35?step(HOME-.35,HOME-.02,t):0;
    const tail=t<C+BLINK+OUT&&t>C?step(C+BLINK+OUT-.12,C+BLINK+OUT,t):0;
    return{fade:1-Math.max(black,wake,cut,tail),flash};   // fade: how much of the picture is left
  }

  private arms(t:number,wheel:number,car:T.Matrix4,cam:T.Camera){
    const d=this.driver;if(!d)return;const C=this.crash,drive=t>=WHEEL&&t<C+BLINK,wake=t>=WAKE&&t<19.8,back=t>=22&&t<25.8;d.root.visible=drive||wake||back;if(!d.root.visible)return;
    if(drive){
      // both hands ride the rim; past a comfortable turn a hand stops and lets the rim slide through it
      const slide=(a:number)=>1.25*Math.tanh(a/1.25),breathe=.015*Math.sin(t*1.3),l=d.onRim('l',.98+breathe+slide(wheel)),r=d.onRim('r',-.98+slide(wheel));
      const k=t>=C?Math.min(1,(t-C)/BLINK):0,off=(a:Reach,s:number):Reach=>Driver.mix(a,{at:a.at.clone().add(V(s*.10,.20,.16)),along:V(s*.2,.5,1).normalize(),palm:V(0,-.4,1).normalize(),grip:.15},k);
      d.pose(car,this.shoulders.clone().add(V(-wheel*.02,0,.01+.05*k)),{l:off(l,1),r:off(r,-1)});return;
    }
    if(wake){
      // the right hand comes up in front of the eyes, turns over, sinks; the left one lies on the wheel and then finds the door
      const up=step(16.5,17.3,t)*(1-step(18.0,18.7,t)),over=step(17.2,17.9,t),shake=.006*Math.sin(t*41)+.004*Math.sin(t*29),lap:Reach={at:this.shoulders.clone().add(V(-.10,-.46,.22)),along:V(.3,-.35,1).normalize(),palm:V(.2,-1,-.2).normalize(),grip:.45};
      const seen:Reach={at:this.eye0.clone().add(V(-.10+shake,-.17+shake,.40)),along:V(.18,.94,.22).normalize(),palm:V(.75-1.1*over,.1,-1+.3*over).normalize(),grip:.22+.12*Math.sin(t*2.2)};
      const door:Reach={at:raw(.62,.17,.22),along:V(.35,-.25,.9).normalize(),palm:V(1,-.1,-.2).normalize(),grip:.6},k=step(18.3,18.95,t);
      d.pose(car,this.shoulders.clone().add(V(0,-.05*(1-step(15.8,17.6,t)),.03)),{r:Driver.mix(lap,seen,up),l:Driver.mix(d.onRim('l',.98+wheel),door,k)});return;
    }
    // standing behind the car: the body faces the trunk, so its own +z is where the camera looks along the ground
    const eye=cam.position.clone(),f=V(0,0,1).applyQuaternion(this.hero.root.quaternion).setY(0).normalize(),body=new T.Matrix4().makeBasis(V(f.z,0,-f.x),UP,f).setPosition(eye),inv=body.clone().invert();
    const local=(p:T.Vector3)=>p.applyMatrix4(inv),dir=(v:T.Vector3)=>v.applyQuaternion(this.hero.root.quaternion).transformDirection(inv),sh=V(0,-.31,-.15),reach:Partial<Record<'l'|'r',Reach>>={};
    const lidT=step(22.75,24.0,t)*1.28,edge=raw(0,.705,-1.253),lid=V(-.18,-.62*1.12,-.36*1.12).applyAxisAngle(V(1,0,0),lidT).add(edge),toLid=step(22.25,22.75,t)*(1-step(23.7,24.15,t));
    const rest=(s:number):Reach=>({at:sh.clone().add(V(s*.22,-.52,.10)),along:V(0,-.9,.35).normalize(),palm:V(-s,0,.1).normalize(),grip:.35});
    reach.r=Driver.mix(rest(-1),{at:local(lid.clone().add(V(0,-.05,-.07)).applyMatrix4(car)),along:dir(V(0,.75,.65).normalize()),palm:dir(V(0,.65,-.75).multiplyScalar(-1).applyAxisAngle(V(1,0,0),lidT*.4)),grip:.55},toLid);
    const grab=step(24.0,24.45,t),b=this.bag.position;
    if(grab>0)for(const [s,k] of [[1,'l'],[-1,'r']] as const){const w=local(b.clone().add(V(s*.20,.17,-.13)).applyMatrix4(car));reach[k]=Driver.mix(reach[k]??rest(s),{at:w,along:V(-s*.38,-.62,.70).normalize(),palm:V(-s*.80,-.45,.10).normalize(),grip:.7*step(24.35,24.5,t)},grab);}
    reach.l??=rest(1);d.pose(body,sh,reach);
  }

  dispose(){
    // the arms belong to the game: only the film's own copies of their materials go
    if(this.driver){this.driver.root.removeFromParent();this.driver.root.traverse(o=>{for(const x of [(o as T.Mesh).material].flat())x?.dispose?.();});}
    this.scene.traverse(o=>{const m=o as T.Mesh;m.geometry?.dispose?.();for(const x of [m.material].flat())if(x)drop(x);});
    (this.scene.environment as T.Texture|null)?.dispose();disposeTrailerAssets(this.assets);
  }
}
/** half sizes of the debris, the same boxes the solver threw (tools/film/crash.ts) */
const SIZES=Array.from({length:PIECES},(_,i)=>i===0?[.42,.05,.09]:i===1?[.30,.04,.12]:i===2?[.19,.02,.19]:[.03+.09*((i*37%11)/11),.012+.02*((i*53%7)/7),.03+.06*((i*29%13)/13)]);

