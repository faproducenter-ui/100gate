import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {at,curve,heading,noise2} from './path';
import {buildRoad,loadSurfaces,type Road,type Surfaces} from './road';
import {loadMotion,piece,PIECES,pose,type Motion,type Pose} from './motion';
import {FilmCar,loadCar,raw,type CarKit,shade} from './car';
import {Driver,type Reach} from './driver';
import {at as handsAt,drive,type Drive} from './wheel';
import {Mirrors} from './mirror';
import {SeatThings} from './seat';
import {Lids} from './eyes';
import {flareTexture,Glass,nightSky,Rain,Steam,SWEEP} from './weather';

/**
 * The night of the opening, 33 seconds: Ilya drives, falls asleep and dreams of a head-on crash. What follows, the morning at the tree, happens in the
 * game's own world (zone/wake.ts). The road is ours (path.ts), the cars of the dream crash on it by a real solver (tools/film/crash.ts).
 *   0.0– 4.5  the road from above: one pair of headlights in the rain
 *   4.5– 8.0  at the roadside: the car goes by, its number, the board with the name of the town painted out
 *   8.0–19.0  behind the wheel in a bend: the opened parcel and the recorder on the seat beside him, he rubs his eyes
 *  19.0–21.0  the lids fall, twice; the third time it stays dark
 *  21.0–28.0  the dream: the road is straight, it is 03:12, he turns the wheel and the car goes straight on; behind the other glass sits he himself
 *  28.0–29.2  the blow, a blink from inside, a second from outside
 *  29.2–33.0  dark
 * Everything is a function of the time t, so it can be skipped, paused or scrubbed.
 */
export const INTRO_DURATION=33;
export const INTRO_ENABLED=true;
const LOW=4.5,WHEEL=8,DROP=19,DREAM=21,BLINK=.10,OUT=1.06,TURN=24.9;
/** somebody sits behind him: this long, in the upper mirror */
const GUEST=[23.55,23.95] as const;
export const BAG_SCALE=.65/145.955;

/** the last seconds before the blow stretch, as they do in dreams */
const SLOW=1.5;

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),UP=V(0,1,0),R=Math.PI/180;
const step=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const lerp=T.MathUtils.lerp,drift=(t:number,k:number)=>noise2(t,k*17.3)-.5;

export type TrailerAssets={car:CarKit;self:T.Object3D;surfaces:Surfaces;motion:Motion};
export async function loadTrailerAssets(base='',_lite=false):Promise<TrailerAssets>{
  const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  const [car,self,surfaces,motion]=await Promise.all([loadCar(loader,base),loader.loadAsync(`${base}assets/loop/film/self.glb`),loadSurfaces(base),loadMotion(`${base}assets/iso/film/crash-2.bin`),
    // what is written by hand on the parcel
    typeof document!=='undefined'?document.fonts.load('26px "Gate Hand"','Илье').catch(()=>[]):undefined]);
  return{car,self:self.scene,surfaces,motion};
}
export function disposeTrailerAssets(a:TrailerAssets){scrap(a.car.inside);scrap(a.car.outside);scrap(a.self);for(const t of Object.values(a.surfaces))t.dispose();}
const drop=(m:T.Material)=>{for(const x of Object.values(m as unknown as Record<string,unknown>))if(x instanceof T.Texture)x.dispose();m.dispose();};
const scrap=(o:T.Object3D)=>o.traverse(c=>{const m=c as T.Mesh;m.geometry?.dispose?.();for(const x of [m.material].flat())if(x)drop(x);});
/** seconds, metres along the road and metres a second before the dream */
const waking=(t:number)=>t<WHEEL?{s:113-15*(6.7-t),v:15}:{s:141+9.6*(t-WHEEL),v:9.6};
const WHEELBASE=2.591,LANE=1.78,READ=new T.Color(.17,.125,.075);

export class Intro{
  readonly scene=new T.Scene();readonly camera=new T.PerspectiveCamera(60,16/9,.04,260);
  /** the moment the cars touch, from the solver: the sound is scheduled from it */
  readonly crash:number;
  private readonly road:Road;private readonly hero:FilmCar;private readonly other:FilmCar;private readonly driver?:Driver;
  private readonly rain:Rain;private readonly spray=new Steam(46,.8);private readonly smoke=new Steam(46);private readonly glass:Glass;private readonly lids=new Lids();private readonly seat:SeatThings;
  private readonly bits:{mesh:T.InstancedMesh;of:number[]}[]=[];private readonly mirrors:Mirrors;private readonly guest:T.Mesh;private readonly twin:T.MeshStandardMaterial;
  private readonly moon=new T.DirectionalLight(0x9fbcd6,.5);private readonly sky=new T.HemisphereLight(0x55708a,0x0b0f10,.62);
  private readonly red=new T.PointLight(0xff2a10,0,9,1.7);private readonly plans:Drive[];
  private readonly eye0=raw(.335,.505,-.03);private readonly shoulders=raw(.335,.285,-.06);
  /** how far the eyes are out of focus just now */
  soft=0;

  constructor(private readonly assets:TrailerAssets,private readonly opt:{lite?:boolean;arms?:T.Object3D}={}){
    const s=this.scene,m=assets.motion,lite=!!opt.lite;this.crash=m.crash;
    s.background=new T.Color(0x0c1319);s.fog=new T.FogExp2(0x0c1319,.016);s.environment=nightSky();s.environmentIntensity=1;
    s.add(this.moon,this.moon.target,this.sky,this.red,this.camera);
    this.road=buildRoad(assets.surfaces,lite);s.add(this.road.root);
    const flare=flareTexture();
    this.hero=new FilmCar(assets.car,{plane:m.planes[0],flare,spots:lite?1:2});this.other=new FilmCar(assets.car,{plane:m.planes[1],flare,spots:1});s.add(this.hero.root,this.other.root);
    if(opt.arms){this.driver=new Driver(opt.arms,(m,bare)=>{/* a black sleeve at night is a hand without an arm */if(!bare)m.color.setScalar(2.6);shade(m,this.hero.shared);});s.add(this.driver.root);}
    this.glass=new Glass(raw(0,.335,.905),raw(0,.70,.235),.66,new T.Vector2(-.18,.0));this.hero.root.add(this.glass.mesh);
    this.smoke.points.position.copy(raw(.2,.12,1.0));this.hero.root.add(this.smoke.points);this.spray.points.position.set(0,-.25,-1.7);this.spray.points.scale.set(1.5,.42,2.4);this.hero.root.add(this.spray.points);
    this.rain=new Rain(lite?700:1900);s.add(this.rain.lines);
    // the man in the other car is he himself; and somebody sits on his own back seat for a moment
    {const man=assets.self.getObjectByName('sit') as T.Mesh,skin=(k:T.MeshStandardMaterial)=>{const c=k.clone();c.envMapIntensity=.3;c.metalness=0;c.roughness=.8;return c;},put=(car:FilmCar,seat:T.Vector3)=>{const o=new T.Mesh(man.geometry,skin(man.material as T.MeshStandardMaterial));o.geometry.computeBoundingBox();const b=o.geometry.boundingBox!;o.position.copy(seat).sub(V(0,b.max.y-.115,b.max.z*0-.02));o.frustumCulled=false;car.root.add(o);return o;};
      this.guest=put(this.hero,raw(-.03,.665,-.66));this.guest.visible=false;(this.guest.material as T.MeshStandardMaterial).color.setScalar(.8);{const g=this.guest.material as T.MeshStandardMaterial;g.emissiveMap=g.map;g.emissive.setRGB(.035,.042,.045);}this.twin=put(this.other,this.eye0.clone().add(V(0,-.01,-.05))).material as T.MeshStandardMaterial;this.twin.emissiveMap=this.twin.map;}
    this.seat=new SeatThings(this.hero.shared);this.hero.root.add(this.seat.root);this.settle(assets.car.inside);
    this.mirrors=new Mirrors(this.hero.glasses,lite);this.mirrors.drops.value=.35;{const g=this.mirrors.glasses[0];if(g)this.upper.copy(g.centre).add(g.mesh.position);}
    this.debris();s.add(this.lids.mesh);
    // the wheel is turned by the road; in the dream it is turned by him, and the car does not care
    this.plans=[drive(t=>this.wheelOf(t),WHEEL-1,DREAM),drive(t=>this.wheelOf(t),DREAM-.5,m.crash+.4)];
  }
  /** the parcel stands on the cushion of the passenger's seat, wherever that is in this car */
  private settle(cabin:T.Object3D){
    const o=cabin.getObjectByName('in') as T.Mesh,mat=o.material as T.Material,was=mat.side;mat.side=T.DoubleSide;const probe=new T.Mesh(o.geometry,mat),hit=(x:number,z:number)=>new T.Raycaster(V(x,1.05,z),V(0,-1,0)).intersectObject(probe,false)[0]?.point.y,p=raw(-.335,0,-.02);mat.side=was;
    const f=hit(p.x,p.z+.16)??.52,b=hit(p.x,p.z-.12)??.50;this.seat.root.position.set(p.x,(f+b)/2,p.z);this.seat.root.rotation.x=-Math.atan2(f-b,.28);
  }
  /** pieces of a bumper, a lamp, glass and plastic: the solver threw boxes of these sizes, each of them has a shape of its own here */
  private debris(){
    let q=9;const r=()=>{q=(q*1664525+1013904223)>>>0;return q/4294967296;};
    const curved=()=>{const g=new T.BoxGeometry(1,1,1,14,3,2),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,p.getZ(i)*.45-1.1*x*x+.2+(Math.abs(x)>.42?(r()-.5)*.5:0));p.setY(i,p.getY(i)*(1-.35*Math.abs(x))+(Math.abs(x)>.46?(r()-.5)*.7:0));}g.computeVertexNormals();return g;};
    const shard=()=>{const s=new T.Shape(),n=3+Math.floor(r()*3);for(let i=0;i<n;i++){const a=(i+r()*.7)/n*6.283,l=.35+r()*.3;if(i)s.lineTo(Math.cos(a)*l,Math.sin(a)*l);else s.moveTo(Math.cos(a)*l,Math.sin(a)*l);}s.closePath();return new T.ExtrudeGeometry(s,{depth:.35,bevelEnabled:false}).rotateX(Math.PI/2);};
    const black=new T.MeshStandardMaterial({color:0x15181a,roughness:.55}),paint=new T.MeshStandardMaterial({color:0x1d3444,roughness:.35,metalness:.3}),lens=new T.MeshStandardMaterial({color:0xb9c6cc,roughness:.08,metalness:.1,transparent:true,opacity:.55}),glass=new T.MeshStandardMaterial({color:0x9fb8b4,roughness:.05,transparent:true,opacity:.5,side:T.DoubleSide});
    const put=(g:T.BufferGeometry,m:T.Material,of:number[])=>{const mesh=new T.InstancedMesh(g,m,of.length);mesh.frustumCulled=false;this.scene.add(mesh);this.bits.push({mesh,of});};
    put(curved(),black,[0,1]);put(new T.SphereGeometry(.5,14,10),lens,[2]);const rest=Array.from({length:PIECES-3},(_,i)=>i+3);put(shard(),paint,rest.filter(i=>i%4===0));put(shard(),black,rest.filter(i=>i%4===1));put(shard(),glass,rest.filter(i=>i%4>1));
  }

  /** a caption of the film, bottom left: what the player is told before anything happens */
  caption(t:number):string{return t>.9&&t<4.1?'3 декабря, 03:09':'';}
  /** nothing to press: a film does not ask for keys */
  prompt(_t:number):string{return '';}

  /** Time of the solved motion for a time of the film. The dream runs slower the nearer the other glass comes; the blow is seen twice, from inside for a blink and from outside. */
  private motionTime(t:number){const C=this.crash,q=C-t;return q>=0?C-(q>SLOW?q-SLOW+SLOW*.42:q*(.24+.18*(q/SLOW))):t<C+BLINK?t:C-.30+(t-C-BLINK)*.92;}
  private heroPose(t:number):Pose{
    const m=this.assets.motion;if(t>=DREAM)return pose(m,0,Math.max(m.start,this.motionTime(t)));
    // awake: the same car rolling along the axis of its lane, leaning out of the bend
    const {s,v:v0}=waking(t),tired=t>13?.16*Math.sin((t-13)*.8)*step(13,18,t):0,d=LANE+tired,a=at(s,d),b=at(s+1.2,d),yaw=Math.atan2(b.x-a.x,b.z-a.z),k=curve(s),lean=.018-v0*v0*k*.010,pitch=-Math.atan2(b.y-a.y,1.2);
    const rough=.0045*Math.sin(t*23)+.006*drift(t*5.1,2),q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,-lean,'YXZ'));
    return{p:[a.x,a.y-.05+rough,a.z],q:[q.x,q.y,q.z,q.w],travel:[-.05,-.05,-.05,-.05],spin:[1,1,1,1].map(()=>(s-102)/.356),steer:Math.atan(WHEELBASE*curve(s+.8)),speed:v0,crush:0};
  }
  /** + to the left. Awake it is the road that turns it, asleep it is he, further and further, for nothing */
  private wheelOf(t:number){
    if(t<DREAM){const {s}=waking(t);return FilmCar.wheelAngle(Math.atan(WHEELBASE*(curve(s+.4)+curve(s+1.6)+curve(s+2.8))/3))+.030*Math.sin(t*1.9)+.018*Math.sin(t*4.3);}
    return R*(158*step(TURN,26.25,t)-300*step(26.35,28.0,t))+.02*Math.sin(t*1.9);
  }

  update(t:number,aspect:number):{fade:number;flash:number}{
    t=Math.min(INTRO_DURATION,Math.max(0,t));const cam=this.camera,C=this.crash,m=this.assets.motion,mt=this.motionTime(t),dream=t>=DREAM,hit=t>=C;
    const inside=t>=WHEEL&&t<C+BLINK,p=this.heroPose(t),hero=this.hero,other=this.other,broken=dream&&mt>=C;
    const op=pose(m,1,Math.max(m.start,mt)),gap=dream?Math.hypot(op.p[0]-p.p[0],op.p[2]-p.p[2]):999;
    // --- lights
    const flick=broken?(Math.sin(t*47)*Math.sin(t*13.1)>.45?.25:1):1;
    hero.lights.left=broken?0:1;hero.lights.right=flick;hero.lights.tail=broken?1:.35;hero.lights.hazard=0;
    other.lights.left=broken?0:1;other.lights.right=flick;other.lights.tail=.4;
    hero.spots.forEach((l,i)=>{l.intensity=(hero.spots.length===1?(broken?.55:1.6)*flick:i===0?hero.lights.left:hero.lights.right)*(inside?190*Math.min(1,.10+gap/26):hit?70:95);});
    const facing=Math.min(1,Math.max(0,1-gap/110));other.spots[0]!.intensity=dream?(hit&&!inside?40:210)*(broken?.35*other.lights.right:1+1.1*facing):0;
    hero.plates.emissiveIntensity=t<WHEEL?.20:.04;other.plates.emissiveIntensity=.10+.10*facing;
    // --- cars
    const wheel=this.wheelOf(t),sweep=.62*Math.sin(t*SWEEP);
    hero.pose(p,{t,wheel,wiper:sweep});other.pose(op,{t,wiper:.62*Math.sin(t*SWEEP+.4)});other.show(dream);
    this.guest.visible=t>=GUEST[0]&&t<GUEST[1];
    this.road.time.value=t;this.road.reflect(hit?.25:1);this.seat.update(t,true);
    hero.dash?.draw({speed:p.speed*3.6,revs:dream?2.4:1.7+.3*step(13,16,t),clock:dream?192:189,light:1,hazard:false,dead:false,fuel:.4,odo:84371+t*.01});
    for(const {mesh,of} of this.bits){mesh.visible=broken;if(!broken)continue;const M=new T.Matrix4(),q=new T.Quaternion(),z=V(0,0,0),s=V(1,1,1);of.forEach((i,k)=>{const b=piece(m,i,mt),h=SIZES[i]!,g=i>2?1.0:2;M.compose(z.set(...b.p),q.set(...b.q),s.set(h[0]!*g,h[1]!*(i>2?.5:2),h[2]!*g));mesh.setMatrixAt(k,M);});mesh.instanceMatrix.needsUpdate=true;}
    // --- the camera
    const eye=V(0,0,0),look=V(0,0,0);let roll=0,fov=60,lid=0;const bob=(k:number)=>Math.sin(t*k),carM=hero.root.matrixWorld;this.soft=0;
    if(t<LOW){
      // from high above, drifting along with the light
      const k=t/LOW,a=at(92-6*k,-2.4);eye.set(a.x,a.y+17.5-2.2*k,a.z);const c=at(lerp(46,78,step(-.1,1.05,k)),.4);look.set(c.x,c.y,c.z);fov=44;
    }else if(t<WHEEL){
      const a=at(101.5,-2.9);eye.set(a.x,a.y+.62,a.z);const late=this.heroPose(t-.09),to=V(late.p[0],late.p[1]+.62,late.p[2]),sg=at(113,4.4);
      // the head turns after the car, never quite catching it, and stays on the board it has lit
      look.copy(to).lerp(V(sg.x,sg.y+1.5,sg.z),.78*step(6.15,6.75,t));fov=52-16*step(6.0,6.9,t);const rush=Math.exp(-Math.pow((t-5.93)*4,2));eye.y+=rush*.02*Math.sin(t*70);roll=.02*rush;
    }else if(inside){
      const s=dream?0:waking(t).s,k=dream?0:curve(s),ahead=dream?0:T.MathUtils.clamp(Math.atan2(Math.sin(heading(s+11)-heading(s)),Math.cos(heading(s+11)-heading(s))),-.5,.5);
      eye.copy(this.eye0).add(V(.010*drift(t*.9,1)-p.speed*p.speed*k*.010,.008*drift(t*7,2)+.004*bob(29),0));
      // he looks at the seat beside him while the tape begins; in the dream up into the mirror, without knowing why
      const seat=step(8.7,9.3,t)*(1-step(10.5,11.1,t)),glance=step(23.05,23.45,t)*(1-step(24.05,24.5,t)),wheelLook=dream?step(TURN+.1,TURN+.5,t)*(1-step(26.6,27.1,t)):0;
      const ahead2=V(eye.x-.08+.25*drift(t*.35,3)+Math.sin(ahead)*3.2,eye.y-.30+.05*drift(t*.4,4),4);
      look.copy(ahead2).lerp(V(raw(-.335,0,0).x+.06,this.seat.root.position.y+.02,.20),seat).lerp(this.upper,glance).lerp(V(eye.x-.05,eye.y-.62,2.0),wheelLook*.55);
      fov=62-16*seat-38*glance;eye.x-=.10*seat;eye.y-=.02*seat;eye.z+=.06*seat;roll=p.speed*p.speed*k*.006;
      // --- sleep: the head sinks, the picture rises, he starts up; the third time he does not
      if(t>=DROP&&t<DREAM){const a=t-DROP,sink=Math.max(step(0,.55,a)*(1-step(.60,.74,a)),step(.80,1.20,a)*(1-step(1.24,1.36,a))*.95,step(1.36,1.72,a));lid=Math.max(step(.05,.50,a)*(1-step(.56,.70,a)),step(.78,1.12,a)*(1-step(1.18,1.30,a)),step(1.30,1.60,a));look.y-=1.55*sink;eye.y-=.035*sink;eye.z+=.03*sink;roll+=.10*sink;this.soft=.020*Math.max(sink,step(0,.3,a)*.45);}
      else if(t>16.2&&t<DROP){const b=Math.max(0,1-Math.abs(t-16.9)/.13,1-Math.abs(t-18.1)/.20);lid=b*b*(3-2*b);this.soft=.006*step(16.8,18.9,t);}
      if(dream){lid=1-step(DREAM,DREAM+.5,t);}
      if(hit){const q=Math.min(1,(t-C)/BLINK);eye.add(V(-.04*q,-.05*q,.28*q));look.y-=1.3*q;roll-=.16*q;}
      eye.applyMatrix4(carM);look.applyMatrix4(carM);
    }else{
      // from across the guard rail: his car comes from the left, the other from the right, then they meet
      const a=at(374.6,9.0),mid=at(374.9,1.4),q=t-C-BLINK,since=Math.max(0,mt-C),sh=since>0?Math.exp(-since*3.4):0;eye.set(a.x,mid.y+2.35,a.z).add(V(.05*sh*Math.sin(q*71),.06*sh*Math.sin(q*83),0));look.set(mid.x,mid.y+.75,mid.z);fov=47-2*q;
    }
    this.lids.set(lid);
    // a narrow screen keeps the sides of the picture, not its height
    const wide=aspect>=1.5?fov:2*Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1.45,1.5/aspect))*180/Math.PI;
    if(Math.abs(cam.aspect-aspect)>1e-3||Math.abs(cam.fov-wide)>1e-3){cam.aspect=aspect;cam.fov=wide;cam.updateProjectionMatrix();}
    cam.position.copy(eye);cam.up.copy(UP);if(inside)cam.up.applyQuaternion(hero.root.quaternion);cam.lookAt(look);cam.rotateZ(roll);cam.updateMatrixWorld(true);

    // --- what the lights do around the camera
    hero.glow(cam,1);other.glow(cam,dream?1:0);if(inside)hero.hideBeams();
    const glare=dream&&!broken?Math.pow(facing,1.6):0;
    // in the cabin: the dials from below, the lamps of the other car as a wave that rises to the roof
    hero.shared.outside.value=inside?.10+.42*glare:.16;hero.shared.lamp.value.copy(raw(.335,.31,.50)).applyMatrix4(carM);hero.shared.lampColor.value.setRGB(.020,.027,.024).multiplyScalar(inside?1.1:0);
    {const read=inside&&!dream?1-step(11.4,11.5,t):0;if(read>0){hero.shared.lamp.value.copy(raw(-.17,.60,.20)).applyMatrix4(carM);hero.shared.lampColor.value.lerp(READ,read);}}
    this.twin.emissive.setRGB(.20,.21,.22).multiplyScalar(dream&&!broken?step(16,6,gap):0);other.shared.outside.value=broken||hit?.16:.8;other.shared.lampColor.value.setRGB(0,0,0);
    this.glass.mesh.visible=inside;this.glass.update(t,.05+.95*glare,hit&&inside?1:0,true,dream?-1.6:1);
    this.red.position.copy(raw(0,.2,-1.95)).applyMatrix4(carM);this.red.intensity=inside?0:broken?4:1.6;
    this.moon.intensity=hit&&!inside?1.2:.5;this.moon.target.position.copy(eye);this.moon.position.copy(eye).add(V(-20,34,-12));
    this.rain.update(t,eye,inside?.10:t<LOW?.30:.24);
    this.smoke.update(t,broken?.75*step(C,C+.5,mt):0,900);this.smoke.light(.16,.18,.20);this.spray.update(t*2.2,!inside&&!broken?.34:0,700);this.spray.light(.10,.10,.11);
    this.arms(t,carM);
    const black=t>=C+BLINK+OUT?1:0,cut=t<LOW?1-step(0,1.1,t):0,asleep=t>=20.62&&t<DREAM?1:0;
    return{fade:1-Math.max(black,cut,asleep),flash:hit&&t<C+BLINK?.28*(1-(t-C)/BLINK):0};   // fade: how much of the picture is left
  }
  /** the looking glasses, before the picture itself */
  reflect(r:T.WebGLRenderer,every=false){
    const g=this.guest.visible;if(!this.mirrorsOn)return;this.mirrors.update(r,this.scene,this.camera.getWorldPosition(V(0,0,0)),[this.rain.lines,this.lids.mesh,this.glass.mesh,...(this.driver?[this.driver.root]:[])],every||g);
  }
  /** the middle of the upper mirror, in the car's frame */
  private readonly upper=V(0,1.3,.5);
  private get mirrorsOn(){return this.glass.mesh.visible;}
  private arms(t:number,car:T.Matrix4){
    const d=this.driver;if(!d)return;const C=this.crash;d.root.visible=t>=WHEEL&&t<C+BLINK;if(!d.root.visible)return;
    const h=d.wheel(handsAt(this.plans[t<DREAM?0:1]!,t)),k=t>=C?Math.min(1,(t-C)/BLINK):0,off=(a:Reach,s:number):Reach=>Driver.mix(a,{at:a.at.clone().add(V(s*.10,.18,.06)),along:V(s*.2,.5,1).normalize(),palm:V(0,-.4,1).normalize(),grip:.15},k);
    // the right hand goes to the eyes and rubs them, on the straight after the bend
    const rub=step(13.75,14.35,t)*(1-step(15.15,15.75,t)),w=Math.sin((t-14.3)*7.5)*.014,face:Reach={at:this.eye0.clone().add(V(-.105+w,-.135,.155)),along:V(.50,.86,.02).normalize(),palm:V(.35,-.15,-.92).normalize(),grip:.55};
    const swing=4*rub*(1-rub);h.r.at.x-=.07*swing;if(rub>0)h.r.grip*=1-Math.min(1,rub*6);
    // asleep the hands grow heavy and slide down the rim
    const lean=t<DREAM?curve(waking(t).s)*9.6*9.6*.010:0;
    d.pose(car,this.shoulders.clone().add(V(-lean,0,.01+.05*k)),{l:off(h.l,1),r:off(rub>0?Driver.mix(h.r,face,rub):h.r,-1)});
  }

  dispose(){
    // the arms belong to the game: only the film's own copies of their materials go
    if(this.driver){this.driver.root.removeFromParent();this.driver.root.traverse(o=>{for(const x of [(o as T.Mesh).material].flat())x?.dispose?.();});}
    this.mirrors.dispose();this.hero.dash?.dispose();this.other.dash?.dispose();
    this.scene.traverse(o=>{const m=o as T.Mesh;m.geometry?.dispose?.();for(const x of [m.material].flat())if(x)drop(x);});
    (this.scene.environment as T.Texture|null)?.dispose();disposeTrailerAssets(this.assets);
  }
}
/** half sizes of the debris, the same boxes the solver threw (tools/film/crash.ts) */
const SIZES=Array.from({length:PIECES},(_,i)=>i===0?[.42,.05,.09]:i===1?[.30,.04,.12]:i===2?[.19,.02,.19]:[.03+.09*((i*37%11)/11),.012+.02*((i*53%7)/7),.03+.06*((i*29%13)/13)]);
