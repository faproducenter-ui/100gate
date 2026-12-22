import * as T from 'three';
import {buildEnvironment} from './environment';
import {loadActor} from './actor';
import {FpRig} from './fps';
import {PaperInspectView,publishSheet} from './paperInspect';
import {Flame,fireFlicker} from './flame';
import {AnalogPass,throughLens} from './analog';
import {antialias,pictureLines,pixelRatio} from './quality';
import {KeyProp} from './keys';
import {scanned} from './env-materials';
import {boxProjectUV} from './env-kit';
import {createPhysics,type Physics} from './physics';
import {TitleMenu} from './titleMenu';
import {HandController,Pickup} from './interaction';
import {LooseThings,type Loose} from './loose';
import type {GestureKind} from './gesture';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {Intro,loadTrailerAssets} from './intro';
import {YANDEX} from '../platform';
import {KnifeSwitch,makeBattery,makeCamera,makeFuseBox,makePhone} from './props';
import {DOORS,OBJECTS,ROOMS,doorFor,doorSwing,movedProps,roomAt,withinReach,type DoorId,type DoorStates,type ObjectId,type Point} from './map';
import type {CameraId,CCTVView,PaperKind,Save,Settings} from './contracts';
import {byteFraction,managerIdle,paintOpportunity,type LoadingController} from '../boot/loading';

type Cast=Awaited<ReturnType<typeof loadActor>>;
type Decor={phone?:T.Object3D;cctv?:T.Object3D;fusebox?:T.Object3D;battery?:T.Object3D;key?:T.Object3D;book?:T.Object3D;viewmodel?:{scene:T.Object3D;animations:T.AnimationClip[]};doorKit?:T.Object3D;paper?:{scene:T.Object3D;animations:T.AnimationClip[]}};
/** onFraction gets the share of the nine files received: bytes where the server gives sizes, whole files otherwise. */
async function loadDecor(onFraction?:(f:number)=>void):Promise<Decor>{
  // the book's licence forbids commercial use: it is not in the build that carries advertising
  const files=['key-tag',...(YANDEX?[]:['antique-book']),'viewmodel-9','door-kit','phone-sfm','cctv-cam','fusebox','battery9v','paper-inspect-2'];
  const got=files.map(()=>0),report=()=>onFraction?.(got.reduce((a,b)=>a+b,0)/files.length);
  const gltf=async(i:number)=>{
    try{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);return await l.loadAsync(import.meta.env.BASE_URL+'assets/iso/'+files[i]+'.glb',e=>{const f=byteFraction(e);if(f>got[i]){got[i]=Math.min(.99,f);report();}});}
    catch(e){console.warn('[100GATE] optional model failed:',files[i],e);return undefined;}
    finally{got[i]=1;report();}
  };
  const [key,book,viewmodel,doorKit,phone,cctv,fusebox,battery,paper]=await Promise.all(files.map((_,i)=>gltf(i)));
  return {phone:phone?.scene,cctv:cctv?.scene,fusebox:fusebox?.scene,battery:battery?.scene,key:key?.scene,book:book?.scene,viewmodel:viewmodel&&{scene:viewmodel.scene,animations:viewmodel.animations},doorKit:doorKit?.scene,paper:paper&&{scene:paper.scene,animations:paper.animations}};
}
type Frame={state:Save;settings:Settings;menu:boolean;paused:boolean;cctv:CCTVView|null;time:number;dt:number;
  direction:Point;speed:number;target:ObjectId|null;drawer:boolean;perf?:number;charge?:number;zoom?:number;focusK?:number;focusId?:'breaker'|'fuse'|'diagram'|'inventory'|'terminal'|null;crank?:number;reading?:boolean;readingDoc?:{title:string;text:string;kind?:PaperKind};
  look:{yaw:number;pitch:number};crouch:number;sprint:boolean;press:number;kick:number};
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const smooth=T.MathUtils.smoothstep;
const cameraPos:Record<CameraId,[T.Vector3,T.Vector3]>={
  reception:[V(-.42,2.43,4.78),V(-3.82,.80,2.55)],
  corridor:[V(.46,2.45,4.54),V(1.3,.75,-2.45)],
  archive:[V(2.82,2.48,-1.55),V(6.25,1,-3.9)],
};
function tapeProp(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('CCTV texture unavailable');
  draw(ctx);const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.89,side:T.DoubleSide}));
}
const clockScreen=()=>new T.ShaderMaterial({
  uniforms:{feed:{value:null},time:{value:0},noise:{value:0},enabled:{value:.8}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
    varying vec2 v;uniform sampler2D feed;uniform float time,noise,enabled;
    float grain(vec2 p){return fract(sin(dot(p,vec2(27.17,83.43)))*43758.54);}
    void main(){
      float roll=fract(v.y+time*.31),tear=step(.91,roll)*noise;
      vec2 uv=clamp(v+vec2(tear*.12*(grain(vec2(floor(time*32.),floor(v.y*80.)))-.5),0.),0.,1.);
      vec3 c=texture2D(feed,uv).rgb;
      float lum=dot(c,vec3(.299,.587,.114));
      float line=.90+.1*sin(v.y*540.+time*12.);
      float speck=(grain(gl_FragCoord.xy+floor(time*44.))-.5)*noise*.35;
      vec3 outColor=vec3(.23,.63,.51)*(lum*1.5+.026+speck)*line*enabled;
      gl_FragColor=vec4(outColor,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export class IsoWorld {
  private readonly renderer:T.WebGLRenderer;
  private readonly scene=new T.Scene();
  private readonly gameCamera=new T.OrthographicCamera(-5,5,3.75,-3.75,.05,70);
  private readonly titleCamera=new T.PerspectiveCamera(51,1,.045,45);
  private readonly securityCamera=new T.PerspectiveCamera(60,1,.055,45);
  private readonly monitorCamera=new T.PerspectiveCamera(69,1.23,.065,45);
  private readonly observer=T.MathUtils.degToRad(48);
  private readonly aim=V(0,.5,0);
  private readonly activeRay=new T.Raycaster();
  private readonly clickRay=new T.Raycaster();
  private readonly cursor=new T.Vector2();
  private readonly feed=new T.WebGLRenderTarget(256,208,{depthBuffer:true});
  private readonly crt=clockScreen();
  private readonly oldScreens:T.Material[]=[];
  private readonly env:ReturnType<typeof buildEnvironment>;
  // --- hand interaction and prop physics ---
  private readonly hand=new HandController();
  private torchPickup!:Pickup;
  private readonly torchHome=new T.Matrix4();
  private readonly doorSync:(()=>void)[]=[];
  private fovMatch=0;
  private dropAt?:T.Matrix4;
  private grabAt?:T.Matrix4;
  private dropWorld?:T.Vector3;
  private settleTimer=0;private sunClock=1;
  /** mugs, tins, boxes: anything that can be carried and thrown */
  loose?:LooseThings;
  /** A free prop came to rest: its world pose [x,y,z,qx,qy,qz,qw] (for the save). */
  onPropSettled?:(id:'torch',pose:number[])=>void;
  private readonly doorSpin:Record<DoorId,number>={technical:0,surveillance:0,archive:0,reception:0};
  private readonly cast:Cast;
  private readonly echoes:Record<'hero'|'staff'|'shadow',Cast>;
  private readonly drawerRest:number;
  private readonly shiftEnvelope:T.Mesh;
  private readonly shippingSlip:T.Mesh;
  private readonly lamp:T.PointLight;
  private deskKey?:KeyProp;
  private cabinetKey?:KeyProp;
  private slotTarget?:T.Object3D;
  private hookTarget?:T.Object3D;
  /** Called when the hanging keys clink: loudness 0..1 already scaled by distance to the listener. */
  onKeyClink?:(loudness:number)=>void;
  private listener={x:0,z:0};
  private readonly fps:FpRig;
  private fpActive=false;
  private readonly hemi:T.HemisphereLight;
  private readonly sun:T.DirectionalLight;
  private readonly fire:T.PointLight;
  private readonly wallRay=new T.Raycaster();private wallAhead=0;private flameLit=false;
  private torchProp:T.Object3D;
  private torchFlame?:Flame;
  private readonly analog=new AnalogPass();
  private lowHeight=720;private perf=0;
  private lastAim?:ObjectId;
  private cctvFrom?:CameraId;
  private cctvCut=0;
  private cctvEvidence=false;
  private cctvSized=false;
  private readonly cctvEye=new T.Vector3();
  private readonly cctvFocus=new T.Vector3();
  private powerAt=-1;
  private readonly lampLevel:number[]=[];
  /** the supplied props: the telephone with its dial, the cameras with their LEDs, the fuse box with its lever, the battery */
  phoneDial?:T.Object3D;
  private camLeds:{led:T.Mesh;halo:T.Sprite}[]=[];
  fuseLever?:T.Object3D;
  /** the fuse box's rotary switch (its handle and the rag wound on it move with the crank) */
  fuseKnife?:KnifeSwitch;
  private fuseKnifeSet=false;
  private focusLight!:T.PointLight;
  /** the tapes on the console that are the main menu */
  private menu!:TitleMenu;
  private readonly focusTmp=new T.PerspectiveCamera();
  /** Where the camera goes to look closely at something on the wall (position, point looked at, field of view). */
  private focusPose(id:'breaker'|'fuse'|'diagram'|'inventory'|'terminal'){
    if(id==='terminal'){const s=new T.Vector3(5.176+.06,1.156,1.06);return {pos:s.clone().add(new T.Vector3(.19,.02,.60)),look:s,fov:42};}   // the middle monitor of the console
    if(id==='inventory'){
      // down on one knee: the eye drops to knee height and looks at the floor just ahead
      const cam=this.fps.camera,dir=cam.getWorldDirection(new T.Vector3());dir.y=0;if(dir.lengthSq()<1e-4)dir.set(0,0,-1);dir.normalize();
      const pos=new T.Vector3(cam.position.x,.82,cam.position.z).addScaledVector(dir,.1);
      return {pos,look:pos.clone().addScaledVector(dir,.55).add(new T.Vector3(0,-.62,0)),fov:62};
    }
    const t=this.env.targets[id==='breaker'?'breaker':id==='fuse'?'fuseBox':'powerDiagram']!,p=t.getWorldPosition(new T.Vector3());
    if(id==='breaker')return {pos:p.clone().add(new T.Vector3(0,.06,1.0)),look:p.clone().add(new T.Vector3(0,0,-.2)),fov:40};
    if(id==='fuse'){const l=this.fuseLever?this.fuseLever.getWorldPosition(new T.Vector3()):p.clone().add(new T.Vector3(-.03,.55,.03));
      return {pos:l.clone().add(new T.Vector3(.02,.03,.62)),look:l.clone().add(new T.Vector3(0,-.02,0)),fov:36};}
    return {pos:p.clone().add(new T.Vector3(0,0,.85)),look:p.clone(),fov:40};
  }
  /** The breaker lever under the cursor (0, 1, 2) or -1. */
  pickLever(event:{clientX:number;clientY:number}):number{
    const box=this.canvas.getBoundingClientRect();
    this.cursor.set((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2);
    this.clickRay.setFromCamera(this.cursor,this.fps.camera);this.clickRay.far=4;
    const hit=this.clickRay.intersectObjects(this.env.levers,true)[0];this.clickRay.far=Infinity;
    return hit?Number(hit.object.userData.lever??-1):-1;
  }
  /** the dial of the telephone is pulled round to the stop and runs back; seconds since it was started, -1 when idle */
  private phoneT=-1;
  beginPhone(){if(this.phoneT>=0||!this.phoneDial)return false;this.phoneT=0;return true;}
  get phoneBusy(){return this.phoneT>=0;}
  private updatePhone(dt:number){
    if(this.phoneT<0||!this.phoneDial)return;
    this.phoneT+=dt;const t=this.phoneT;
    const out=Math.min(1,t/1.1),back=Math.min(1,Math.max(0,(t-1.35)/1.15)),e=out*out*(3-2*out);
    this.phoneDial.rotation.z=-4.3*(e*(1-back));
    if(t>2.55){this.phoneDial.rotation.z=0;this.phoneT=-1;}
  }
  private batteryProp?:T.Object3D;
  private installProps(decor:Decor){
    const tel=this.env.targets.phone;
    if(tel&&decor.phone){
      for(const c of [...tel.children])c.visible=false;
      const {group,dial}=makePhone(decor.phone);group.rotation.y=Math.PI;tel.add(group);this.phoneDial=dial;
    }
    if(decor.cctv){
      this.env.root.traverse(o=>{
        if(o.name!=='Fixed surveillance camera')return;
        for(const c of [...o.children])c.visible=false;
        const cam=makeCamera(decor.cctv!);cam.group.position.set(0,-.02,.13);cam.group.rotation.set(.25,Math.PI,0);o.add(cam.group);
        this.camLeds.push({led:cam.led,halo:cam.halo});
      });
    }
    const fuse=this.env.targets.fuseBox;
    if(fuse&&decor.fusebox){
      const fb=makeFuseBox(decor.fusebox);fb.group.scale.setScalar(1.7);fuse.add(fb.group);fb.group.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});this.fuseLever=fb.lever;this.fuseKnife=fb.knife;
    }
    const spot=this.env.targets.battery;
    if(spot&&decor.battery){
      const b=makeBattery(decor.battery);b.rotation.set(0,.6,Math.PI/2);spot.add(b);this.batteryProp=spot;
      // lies on its side exactly on the plank (the top of the plank is at 72.5 cm)
      this.env.root.updateMatrixWorld(true);const lowest=new T.Box3().setFromObject(b).min.y;b.position.y+=.7255-lowest;
    }
  }
  private intro?:Intro;
  /** how far the sheet has settled in front of the eye, 0..1 (the readable ink is laid over it near 1) */
  private paperW=0;
  /** the two-handed view of a paper being read */
  readonly inspect?:PaperInspectView;
  private paperDocKey='';
  private paperWant=false;
  private armWait=0;
  private paperPoseDirty=false;
  private readonly fogFx=new T.FogExp2(0x03070a,.16);
  private readonly darkBg=new T.Color(0x020506);
  private readonly lightBg=new T.Color(0x121615);
  private readonly torchHeads:T.MeshStandardMaterial[]=[];
  private lighterProp?:T.Object3D;
  private darkness=1;
  private readonly poweredLevels:number[];
  private readonly mark:T.Mesh;
  private readonly originalVisible=new Map<T.Object3D,boolean>();
  private readonly angles:Record<DoorId,number>={technical:0,surveillance:0,archive:0,reception:0};
  private room?:string;
  private lastFeed=-1;
  private frameSettings?:string;
  private lastWidth=0;
  private lastHeight=0;

  /** Each step reports to the loading controller as the task of the same id (see BOOT_TASKS). */
  static async create(canvas:HTMLCanvasElement,boot:LoadingController,signal:AbortSignal){
    const actor=await boot.track('actor',()=>loadActor(e=>boot.progress('actor',byteFraction(e)*.98)));
    try{
      const decor=await boot.track('models',()=>loadDecor(f=>boot.progress('models',f)));
      // physics is optional: without it the props simply stay put
      const physics=await boot.track('physics',createPhysics).catch(()=>undefined);
      signal.throwIfAborted();
      // building the level is synchronous work; let the screen paint its new stage line before it starts
      return boot.track('world',async()=>{await paintOpportunity();return new IsoWorld(canvas,actor,decor,physics);});
    }catch(error){actor.dispose();throw error;}
  }
  /**
   * Before the menu is shown: wait for the wall textures the level asked for, hand them to the GPU, and compile the
   * shaders of the title view, so the first visible frame is the finished picture and nothing pops in or stalls.
   */
  async warmup(boot:LoadingController){
    await boot.track('textures',async()=>{
      await managerIdle(f=>boot.progress('textures',f*.98));
      this.scene.traverse(o=>{const m=(o as T.Mesh).material as T.Material|T.Material[]|undefined;if(!m)return;
        for(const mat of Array.isArray(m)?m:[m])for(const v of Object.values(mat as unknown as Record<string,unknown>))if(v instanceof T.Texture&&v.image)this.renderer.initTexture(v);});
    });
    await boot.track('shaders',()=>this.analog.compile(this.renderer,this.scene,this.titleCamera));
  }
  private constructor(private readonly canvas:HTMLCanvasElement,actor:Cast,decor:Decor,private readonly physics?:Physics){
    this.env=buildEnvironment({modelFrames:!!decor.doorKit});
    if(decor.doorKit)this.fitDoorKit(decor.doorKit);
    this.renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.13;
    this.renderer.debug.checkShaderErrors=import.meta.env.DEV;   // asking for the log makes the browser wait for every shader
    this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.scene.background=new T.Color(0x121615);
    this.scene.add(this.env.root);
    this.hemi=new T.HemisphereLight(0xc9d9cf,0x524333,1.05);this.scene.add(this.hemi);
    const sun=this.sun=new T.DirectionalLight(0xced9db,1.55);
    sun.position.set(-3,8,6);sun.castShadow=true;sun.shadow.autoUpdate=false;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-10,right:10,top:9,bottom:-9,near:.2,far:27});
    sun.shadow.normalBias=.016;sun.shadow.bias=-.00011;sun.shadow.radius=2;
    this.scene.add(sun,sun.target);
    this.focusLight=new T.PointLight(0xffc27a,0,2.2,1.6);this.scene.add(this.focusLight);
    this.menu=new TitleMenu(this.scene,new T.Vector3(4.33,.855,1.335));
    this.fire=new T.PointLight(0xff9a40,0,11,1.7);
    this.scene.add(this.fire);
    // The torch stands against the reception's west wall, foot on the floor; its grip point is the model's origin. It is the very model the hand holds in the viewmodel,
    // so handing it over between world and hand never changes its shape or size.
    const held=decor.viewmodel?.scene.getObjectByName('Torch');
    this.torchProp=new T.Group();
    if(held){
      const mesh=held.clone(true);mesh.position.set(0,0,0);
      mesh.traverse(o=>{
        if(!(o instanceof T.Mesh))return;
        o.castShadow=o.receiveShadow=true;o.frustumCulled=true;
        const mats=Array.isArray(o.material)?o.material:[o.material];
        const cloned=mats.map(m=>{const c=(m as T.MeshStandardMaterial).clone();if(c.name==='Torch_head')this.torchHeads.push(c);return c;});
        o.material=Array.isArray(o.material)?cloned:cloned[0]!;
      });
      this.torchProp.add(mesh);
    }else{
      const stick=new T.Mesh(new T.CylinderGeometry(.022,.026,.95,10),new T.MeshStandardMaterial({color:0x6b4a2a,roughness:.9}));
      stick.rotation.z=-Math.PI/2;stick.position.x=.195;this.torchProp.add(stick);
    }
    this.placeTorchHome();
    this.scene.add(this.torchProp);
    this.torchFlame=new Flame(.34,0,16);
    const flameAt=new T.Object3D();flameAt.position.set(.64,.0,0);flameAt.add(this.torchFlame.root);this.torchProp.add(flameAt);
    // The lighter lies in the desk drawer and rides with it.
    const lit=decor.viewmodel?.scene.getObjectByName('prop_lighter_r');
    if(lit&&this.env.drawer){
      const g=lit.clone(true);g.position.set(0,0,0);g.quaternion.identity();g.scale.set(1,1,1);
      g.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=o.receiveShadow=true;}});
      const holder=new T.Group();holder.add(g);holder.rotation.set(0,.5,Math.PI/2);holder.position.set(.045,-.0505,-.15);
      this.env.drawer.add(holder);this.lighterProp=holder;
    }
    if(decor.key){
      // Key on the hook under the reception desk; the archive key lies on the filing cabinet once its place is known.
      // Technical-room key: left lying on the reception desk top, in plain sight (dropped onto the surface below).
      this.deskKey=new KeyProp(decor.key,'flat');this.deskKey.root.position.set(-4.19,1.2,1.2);this.deskKey.root.rotation.set(0,-.6,0);
      this.cabinetKey=new KeyProp(decor.key,'flat');this.cabinetKey.root.position.set(-4.43,1.128,3.70);this.cabinetKey.root.rotation.set(0,.9,0);
      this.scene.add(this.deskKey.root,this.cabinetKey.root);
      this.hookTarget=this.env.targets.underDesk;this.slotTarget=this.env.targets.archiveCache;
    }
    if(decor.book){
      // Open antique book left on the top plank of the reception shelf; dusty, because nobody has read it for years.
      const book=decor.book.clone(true);
      book.traverse(o=>{
        if(!(o instanceof T.Mesh))return;
        o.castShadow=o.receiveShadow=true;
        const mat=(o.material as T.MeshStandardMaterial).clone();
        mat.color.lerp(new T.Color(0x9b968a),.42);mat.roughness=1;mat.metalness*=.5;mat.envMapIntensity=.4;
        o.material=mat;
      });
      book.updateMatrixWorld(true);
      const frame=book.getObjectByName('Book_open')??book,size=new T.Box3().setFromObject(frame).getSize(new T.Vector3());
      const scale=.33/Math.max(size.x,size.z);
      book.scale.multiplyScalar(scale);book.rotation.y=.35;book.updateMatrixWorld(true);
      // the model was made on a slant: level the cover by the best-fit plane of its vertices, so the book lies flat
      for(let pass=0;pass<4;pass++){
        const pts:T.Vector3[]=[];book.traverse(o=>{if(o instanceof T.Mesh&&o.name.startsWith('Book_frame')){const a=o.geometry.getAttribute('position');for(let i=0;i<a.count;i++)pts.push(new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld));}});
        if(!pts.length)break;
        const m=pts.reduce((q,v)=>q.add(v),new T.Vector3()).divideScalar(pts.length);let xx=0,xy=0,yy=0,yz=0,zz=0;
        for(const v of pts){const d=v.clone().sub(m);xx+=d.x*d.x;xy+=d.x*d.y;yy+=d.y*d.y;yz+=d.y*d.z;zz+=d.z*d.z;}
        const around=(axis:T.Vector3,a:number)=>{book.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,a));book.updateMatrixWorld(true);};
        around(new T.Vector3(1,0,0),.5*Math.atan2(2*yz,zz-yy));around(new T.Vector3(0,0,1),-.5*Math.atan2(2*xy,xx-yy));
      }
      const lowest=new T.Box3().setFromObject(frame);
      book.position.set(-1.06,.727-lowest.min.y,4.5);
      this.scene.add(book);
      this.env.root.updateMatrixWorld(true);this.restOn(book,.95);
    }
    this.installProps(decor);
    // Loose props rest on whatever is really under them (floor, desk top, shelf plank), never in the air.
    this.env.root.updateMatrixWorld(true);
    if(this.cabinetKey)this.restOn(this.cabinetKey.root,1.9);
    if(this.deskKey)this.restOn(this.deskKey.root,1.4);
    // Physics: the building is static collision, door leaves are kinematic boxes, loose props are rigid bodies.
    this.torchHome.copy(this.torchProp.matrixWorld);
    this.torchPickup=new Pickup({id:'torch',mass:.6,grip:'torch'},this.torchProp);
    if(this.physics){
      const skip=new Set<T.Object3D>([...Object.values(this.env.doors),this.env.drawer]);
      this.physics.addStatic(this.env.root,skip);
      const span=2*DOORS.technical.half-.021;
      for(const g of Object.values(this.env.doors))
        this.doorSync.push(this.physics.addKinematicBox(g,new T.Vector3(0,1.081,span/2),new T.Vector3(.033,1.065,span/2)));
    }
    if(this.physics){this.loose=new LooseThings(this.scene,this.physics,(o,y)=>this.restOn(o,y));this.loose.begin();}
    // Aim the crosshair at the real props, not at invisible anchors.
    this.env.targets.torch=this.torchProp;
    this.listener={x:0,z:0};
    this.cast=actor;
    this.fps=new FpRig(this.scene,decor.viewmodel);
    // a document is read held up in both hands: drawn with the viewmodel camera, the torch arm goes down meanwhile
    if(decor.viewmodel&&decor.paper){this.inspect=new PaperInspectView(decor.viewmodel,decor.paper);this.fps.vm.scene.add(this.inspect.root);this.fps.vm.extras.push(this.inspect);}
    this.scene.add(actor.root);
    this.echoes={hero:actor.createEcho('hero'),staff:actor.createEcho('staff'),shadow:actor.createEcho('shadow')};
    for(const echo of Object.values(this.echoes)){echo.root.visible=false;this.scene.add(echo.root);}
    this.drawerRest=this.env.drawer?.position.z??0;
    this.shiftEnvelope=tapeProp(.20,.107,g=>{
      g.fillStyle='#c2b297';g.fillRect(0,0,256,128);g.strokeStyle='#716857';g.lineWidth=5;
      g.beginPath();g.moveTo(0,8);g.lineTo(128,77);g.lineTo(256,8);g.stroke();
    });
    this.shiftEnvelope.position.set(-4.26,1.065,3.91);this.shiftEnvelope.rotation.y=Math.PI/2;
    this.shippingSlip=tapeProp(.46,.23,g=>{
      g.fillStyle='#c4bfa4';g.fillRect(0,0,256,128);g.fillStyle='#242e2a';g.font='bold 17px monospace';
      g.fillText('АРХИВ / СЕКЦИЯ',15,29);g.font='bold 68px monospace';g.fillText('Б–4',16,100);
    });
    this.shippingSlip.position.set(1.77,1.43,-.80);this.shippingSlip.rotation.y=-.4;
    this.scene.add(this.shiftEnvelope,this.shippingSlip);
    this.poweredLevels=this.env.powerLights.map(l=>l.intensity);
    this.lamp=this.env.lamp??new T.PointLight(0xffc982,21,7,2);
    if(!this.env.lamp){this.lamp.position.set(5.06,2.42,1.55);this.scene.add(this.lamp);}
    this.crt.uniforms.feed!.value=this.feed.texture;
    for(const screen of this.env.screens){
      if(!Array.isArray(screen.material))this.oldScreens.push(screen.material);
      screen.material=this.crt;
    }
    const ring=new T.RingGeometry(.24,.27,34);
    this.mark=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xdfc393,transparent:true,opacity:.57,depthWrite:false,side:T.DoubleSide}));
    this.mark.rotation.x=-Math.PI/2;this.mark.visible=false;this.scene.add(this.mark);
  }
  /** The torch at its home: foot on the floor, head leaning on the west wall (grip point = the prop's origin). */
  private placeTorchHome(){
    const t=.17,axis=new T.Vector3(-Math.sin(t),Math.cos(t),0);
    this.torchProp.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),axis);
    this.torchProp.position.set(OBJECTS.torch.x,.28*Math.cos(t),OBJECTS.torch.z);
    this.torchProp.updateMatrixWorld(true);
  }
  /** Interactable things near the player that are on screen in first person: where they appear (0..1, after the CRT bulge of the analog pass) and how far they are. */
  markers(p:Point,ok:(id:ObjectId)=>boolean=()=>true){
    const cam=this.fps.camera,out:{id:ObjectId;x:number;y:number;dist:number}[]=[];
    cam.updateMatrixWorld(true);
    const box=new T.Box3(),c=new T.Vector3(),v=new T.Vector3();
    for(const [key,obj] of Object.entries(this.env.targets)){
      const id=key as ObjectId;
      if(!obj||!obj.visible||!withinReach(id,p,.7)||!ok(id))continue;
      box.setFromObject(obj);
      if(box.isEmpty())continue;
      box.getCenter(c);
      v.copy(c).project(cam);
      if(v.z>1||v.z<-1||Math.abs(v.x)>1.05||Math.abs(v.y)>1.05)continue;
      // the analog pass bulges the picture toward its edges: put the marker where the point is really drawn
      const [ux,uy]=throughLens(v.x,v.y);
      out.push({id,x:(ux+1)/2,y:(1-uy)/2,dist:Math.hypot(c.x-p.x,c.z-p.z)});
    }
    return out;
  }
  /** The interactable under the crosshair in first person, within arm's reach. */
  aimTarget(p:Point,ok:(id:ObjectId)=>boolean=()=>true):ObjectId|undefined{
    const cam=this.fps.camera;
    const options=Object.entries(this.env.targets).filter(([key])=>withinReach(key as ObjectId,p,.7)&&ok(key as ObjectId));
    this.cursor.set(0,0);
    this.clickRay.setFromCamera(this.cursor,cam);
    this.clickRay.far=2.7;
    // A door is aimed at by its whole leaf, not only by the small handle point that marks it.
    const solid=(id:string,o:T.Object3D)=>{const d=doorFor[id as ObjectId];return (d&&this.env.doors[d])||o;};
    const hit=this.clickRay.intersectObjects(options.map(([id,o])=>solid(id,o!)),true)[0];
    this.clickRay.far=Infinity;
    if(hit){
      let node:T.Object3D|null=hit.object;
      while(node){const n=node;const id=options.find(([k,o])=>solid(k,o!)===n)?.[0];if(id)return id as ObjectId;node=node.parent;}
    }
    // Anything else gets a forgiving cone around the crosshair, measured to the middle of the object (not its origin, which can sit on the floor),
    // wider the closer you stand and wider still for the object that was already aimed at, so a prompt does not flicker away at arm's length.
    let best=Infinity,id:ObjectId|undefined;
    const box=new T.Box3(),c=new T.Vector3(),fwd=cam.getWorldDirection(new T.Vector3());
    for(const [key,target] of options){
      box.setFromObject(target!);
      if(box.isEmpty())target!.getWorldPosition(c);else box.getCenter(c);
      const dist=c.distanceTo(cam.position),v=c.clone().project(cam);
      if(v.z>1||c.clone().sub(cam.position).dot(fwd)<=0)continue;     // beyond the far plane, or behind the camera (it projects mirrored)
      const d=Math.hypot(v.x*cam.aspect,v.y),limit=(.13+Math.max(0,1.6-dist)*.1)*(key===this.lastAim?1.5:1);
      if(d<limit&&d<best){best=d;id=key as ObjectId;}
    }
    this.lastAim=id;
    return id;
  }
  get firstPerson(){return this.fpActive;}
  actorAction(kind:'interact'|'pick-up'|'door'|'fear'|'examine',point?:Point){
    this.cast.react?.(kind,point?.x,point?.z);
  }
  private restoreOcclusion(){
    for(const [object,visible] of this.originalVisible)object.visible=visible;
    this.originalVisible.clear();
  }
  private hideOcclusion(state:Point){
    const origin=this.gameCamera.position,aim=V(state.x,1.10,state.z);
    const dir=aim.sub(origin);const distance=dir.length();dir.normalize();
    this.activeRay.set(origin,dir);this.activeRay.far=distance-.22;
    for(const hit of this.activeRay.intersectObjects(this.env.occluders,false)){
      const o=hit.object;
      if(!this.originalVisible.has(o)){this.originalVisible.set(o,o.visible);o.visible=false;}
    }
  }
  select(event:{clientX:number;clientY:number},p:Point):ObjectId|undefined{
    const box=this.canvas.getBoundingClientRect();
    const options=Object.entries(this.env.targets).filter(([key])=>withinReach(key as ObjectId,p));
    this.cursor.set((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2);
    this.clickRay.setFromCamera(this.cursor,this.gameCamera);
    const hit=this.clickRay.intersectObjects(options.map(([,o])=>o!),true)[0];
    if(hit){
      let node:T.Object3D|null=hit.object;
      while(node){const id=options.find(([,target])=>target===node)?.[0];if(id)return id as ObjectId;node=node.parent;}
    }
    // Very small props still have a practical screen-space click target.
    let best=.125,id:ObjectId|undefined;
    for(const [key,target] of options){
      const v=target!.getWorldPosition(new T.Vector3()).project(this.gameCamera);
      const d=Math.hypot((v.x-this.cursor.x)*box.width/box.height,v.y-this.cursor.y);
      if(d<best){best=d;id=key as ObjectId;}
    }
    return id;
  }
  get walkableDoors():DoorStates{
    return Object.fromEntries(Object.entries(this.angles).map(([k,a])=>[k,Math.abs(a)>1.31])) as DoorStates;
  }
  /**
   * A heavy wooden leaf on three hinges: pushed, it gathers speed, swings a little past the target and
   * settles (hinge friction); at the wall stop it knocks back softly instead of passing through.
   */
  animateDoors(state:Save,dt:number){
    const h=Math.min(dt,.05),steps=Math.max(1,Math.ceil(h/.008)),s=h/steps;
    for(const [id,g] of Object.entries(this.env.doors) as [DoorId,T.Group][]){
      const sign=doorSwing(id),goal=state.doors[id]?sign*Math.PI/2:0,stop=Math.PI/2+.1;
      let a=this.angles[id],w=this.doorSpin[id];
      for(let i=0;i<steps;i++){
        w+=(38*(goal-a)-7.4*w)*s;
        a+=w*s;
        if(Math.abs(a)>stop){a=Math.sign(a)*stop;w*=-.25;}
        if(sign*a<-.004&&!state.doors[id]){a=0;w*=-.15;}   // the frame stop: a shut door cannot swing the other way
      }
      this.angles[id]=a;this.doorSpin[id]=w;
      g.rotation.y=a;
    }
  }
  /** Replace the box-built doors and frames with the Blender door kit (panelled leaves, hardware, casings). */
  private fitDoorKit(kit:T.Object3D){
    const leaf=kit.getObjectByName('DoorLeaf'),glazed=kit.getObjectByName('DoorLeafGlazed'),frame=kit.getObjectByName('DoorFrame');
    // The kit's painted-wood parts get the scanned wood; the vertex colours (hand grime, kicked bottom) stay.
    const woods={DoorWood:scanned('Door oak','fine_grained_wood',0xb89878,.62,.9),DoorPanel:scanned('Door panel oak','fine_grained_wood',0x9a7a5e,.68,.9)};
    for(const m of Object.values(woods))m.vertexColors=true;
    kit.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const wood=woods[(o.material as T.Material).name as keyof typeof woods];
      if(!wood)return;
      boxProjectUV(o.geometry,.9);o.material=wood;
    });
    const prep=(o:T.Object3D)=>{const c=o.clone(true);c.position.set(0,0,0);c.rotation.set(0,0,0);
      c.traverse(m=>{if(m instanceof T.Mesh){m.castShadow=true;m.receiveShadow=true;}});return c;};
    const swap=(g:T.Object3D,model:T.Object3D|undefined)=>{
      if(!model)return;
      const old:T.Object3D[]=[];
      g.traverse(c=>{if(c!==g&&c instanceof T.Mesh)old.push(c);});
      for(const c of old)c.removeFromParent();
      g.add(prep(model));
    };
    for(const [id,g] of Object.entries(this.env.doors) as [DoorId,T.Group][])swap(g,id==='surveillance'?glazed:leaf);
    if(frame)for(const p of this.env.portals){const f=prep(frame);f.position.set(p.x,0,p.z);this.env.root.add(f);}
  }
  projectTarget(id:ObjectId){
    const target=this.env.targets[id];
    if(!target)return undefined;
    const p=target.getWorldPosition(new T.Vector3()).project(this.gameCamera),box=this.canvas.getBoundingClientRect();
    return {x:box.left+(p.x+1)*box.width/2,y:box.top+(1-p.y)*box.height/2};
  }
  private resize(settings:Settings){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    if(!w||!h)return false;
    const key=[settings.quality,settings.scale,settings.shadows].join(':');
    if(w!==this.lastWidth||h!==this.lastHeight||key!==this.frameSettings){
      this.frameSettings=key;this.lastWidth=w;this.lastHeight=h;
      this.renderer.setPixelRatio(pixelRatio(settings));this.analog.setDetail(antialias(settings.quality));
      this.lowHeight=pictureLines(settings,h,this.perf);
      this.renderer.setSize(w,h,false);
      this.analog.resize(w,h,this.lowHeight);
      this.renderer.shadowMap.enabled=settings.shadows&&settings.quality!=='low';
      this.titleCamera.aspect=this.securityCamera.aspect=w/h;
      this.fps.setAspect(w/h);
      const half=Math.max(3.68,4.05/(w/h));
      Object.assign(this.gameCamera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half});
      this.gameCamera.updateProjectionMatrix();
    }
    return true;
  }
  /** The opening sequence at time t (seconds): its own scene through the same analog pass. */
  renderIntro(t:number,settings:Settings,time:number,frame_perf=0){
    if(!this.resize(settings))return;
    if(!this.intro){this.analog.render(this.renderer,()=>{},time,1,0,0);return;}   // the models are still arriving: black
    {const coarse=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches,h=Math.min(coarse?540:900,pictureLines(settings,this.lastHeight,frame_perf));
      this.analog.resize(this.lastWidth,this.lastHeight,h);}
    const {fade,flash}=this.intro.update(t,this.lastWidth/Math.max(1,this.lastHeight));
    this.analog.setExposure(1.7);this.analog.setBlack(.002);   // a night that can be read: the slopes and the car keep their shape
    this.analog.render(this.renderer,()=>this.renderer.render(this.intro!.scene,this.intro!.camera),time,1,fade,flash);
  }
  /** Loads the road, the car and the backpack for the opening (about 22 MB, only when a new game starts). */
  async prepareIntro(light=false){
    if(this.intro||this.introLoading)return;
    this.introLoading=true;this.introSkipped=false;
    try{
      const coarse=light||typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
      const assets=await Promise.race([loadTrailerAssets('',coarse),new Promise<never>((_,no)=>setTimeout(()=>no(new Error('opening assets timed out')),45000))]);
      // skipped while the models were on their way: building and compiling the scene now would only freeze the game
      if(this.introSkipped){for(const o of Object.values(assets))o.traverse(m=>{const mesh=m as T.Mesh;if(!mesh.isMesh)return;mesh.geometry.dispose();for(const mat of [mesh.material].flat())mat.dispose();});return;}
      this.shadowWas=this.renderer.shadowMap.enabled;
      this.renderer.shadowMap.enabled=!coarse;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
      this.intro=new Intro(assets,!coarse);
      this.intro.update(0,this.lastWidth/Math.max(1,this.lastHeight||1));
      // compile every shader in the background before the first frame, so the opening does not stall when it starts
      // Everything that appears later (the wreck's smoke and cracks, the trunk lamp, the house light) is made visible once here, so its shaders and
      // textures are built now and nothing stalls at the moment of the crash.
      const aspect=this.lastWidth/Math.max(1,this.lastHeight||1),intro=this.intro;
      for(const at of [intro.crash+.5,24.6,27.5,8,0]){
        intro.update(at,aspect);
        await this.analog.compile(this.renderer,intro.scene,intro.camera);
      }
      intro.scene.traverse(o=>{const m=(o as T.Mesh).material as T.Material|T.Material[]|undefined;if(!m)return;
        for(const mat of Array.isArray(m)?m:[m])for(const v of Object.values(mat as unknown as Record<string,unknown>))if(v instanceof T.Texture)this.renderer.initTexture(v);});
    }finally{this.introLoading=false;}
  }
  get introReady(){return !!this.intro;}
  private introLoading=false;private introSkipped=false;
  private shadowWas=false;
  introPrompt(t:number){return this.intro?.prompt(t)??'';}
  introCaption(t:number){return this.intro?.caption(t)??'';}
  get introCrashTime(){return this.intro?.crash??12.1;}
  endIntro(){this.introSkipped=true;if(this.intro)this.renderer.shadowMap.enabled=this.shadowWas;this.analog.setExposure(1);this.analog.setBlack(.012);this.intro?.dispose();this.intro=undefined;this.analog.resize(this.lastWidth,this.lastHeight,this.lowHeight);}
  render(frame:Frame){
    if(!this.resize(frame.settings))return;
    const {state,settings,time,dt,menu,cctv}=frame;
    this.restoreOcclusion();
    if(!cctv){this.cctvFrom=undefined;if(this.cctvSized){this.cctvSized=false;this.analog.resize(this.lastWidth,this.lastHeight,this.lowHeight);}}
    const fp=settings.view==='fps'&&!menu&&!cctv;
    this.fpActive=fp;
    {this.perf=frame.perf??0;const hgt=pictureLines(settings,this.lastHeight,this.perf);
      if(hgt!==this.lowHeight){this.lowHeight=hgt;this.analog.resize(this.lastWidth,this.lastHeight,hgt);}}
    for(const o of this.env.fpOnly)o.visible=fp;
    for(const o of this.env.isoOnly)o.visible=!fp;
    if(fp){
      // Hand interaction: where the hand reaches (the prop, or the spot it is put down) and how the fingers close.
      const reading=!!frame.reading;
      const focusK=frame.focusK??0;
      // The hand with the torch goes down first, and only then does the hand with the sheet come up (and the other way round when it is put away): no torch popping into the fingers.
      if(reading!==this.paperWant){this.paperWant=reading;this.armWait=state.items.includes('torch')?.32:0;}
      this.armWait=Math.max(0,this.armWait-dt);
      // both hands lift the sheet (authored clips in paper-inspect-1.glb) once the torch arm is down; it is lowered when the reading ends
      const ins=this.inspect;
      if(ins){
        const doc=frame.readingDoc;
        if(reading&&this.armWait<=0&&doc){
          const key=doc.title+'|'+(doc.kind??'document');
          if(this.paperDocKey!==key||!ins.visible){this.paperDocKey=key;ins.open({kind:doc.kind??'document',title:doc.title,text:doc.text,textOnSheet:false});}
        }else if(!reading)ins.close();
        ins.update(frame.paused&&!reading?0:dt,frame.look,frame.speed);
        if(!ins.visible)this.paperDocKey='';
        this.paperW=ins.settled;
      }else this.paperW=0;
      document.documentElement.style.setProperty('--paper-w',String(Math.min(1,this.paperW)));
      this.paperPoseDirty=true;
      const hf=this.hand.update(frame.paused&&!reading?0:dt);
      const active=hf.phase==='reaching'||hf.phase==='releasing';
      this.fovMatch=T.MathUtils.damp(this.fovMatch,active?1:0,9,dt);
      const eyeCam=this.fps.camera;
      let target:T.Matrix4|undefined;
      if(hf.phase==='reaching'&&!hf.carrying&&hf.item){
        target=eyeCam.matrixWorldInverse.clone().multiply(hf.item.object.matrixWorld);
        // A round handle can be taken either way up: pick the roll that keeps the wrist closest to its holding pose.
        // Take it from the side facing the eye: the hand comes down onto it, it does not reach round behind it.
        const flipped=target.clone().multiply(new T.Matrix4().makeRotationX(Math.PI));
        if(this.fps.vm.handDistanceFor(flipped)<this.fps.vm.handDistanceFor(target))target=flipped;
        // where it was taken from, kept in the world so the arm brings it back from that very spot
        this.grabAt=eyeCam.matrixWorld.clone().multiply(target);
      }else if(hf.phase==='reaching'&&this.grabAt)target=eyeCam.matrixWorldInverse.clone().multiply(this.grabAt);
      else if(hf.phase==='releasing'&&this.dropAt)target=this.dropAt;
      if(hf.phase==='holding'||hf.phase==='idle')this.grabAt=undefined;
      const paperUp=!!this.inspect?.visible;
      this.fps.vm.setHand({reach:hf.reach,grip:hf.grip,carrying:hf.carrying,target,up:new T.Vector3(0,1,0).transformDirection(eyeCam.matrixWorldInverse),fovMatch:this.fovMatch,mainFov:eyeCam.fov});
      const armShown=focusK>.06||this.armWait>0||paperUp||reading?0:active||this.fps.vm.igniting||this.fps.vm.lighterPlaying?1:hf.phase==='holding'?1:0;
      // Bending over: the body leans toward what the hand goes for, so the arm can reach it naturally.
      let bend:{x:number;y:number;z:number}|undefined;
      const goalWorld=hf.phase==='reaching'?(this.grabAt?new T.Vector3().setFromMatrixPosition(this.grabAt):hf.item?.object.position):
        hf.phase==='releasing'&&this.dropWorld?this.dropWorld:undefined;
      if(goalWorld&&hf.reach>0){
        const eye=new T.Vector3(state.x,1.64-.39*frame.crouch,state.z),d=goalWorld.clone().sub(eye),dist=d.length();
        const amount=Math.min(1.15,Math.max(0,dist-.33))*hf.reach;   // up to a deep squat for things on the floor
        d.setLength(amount);bend={x:d.x,y:d.y*1.1,z:d.z};
      }
      this.fps.zoom=frame.zoom??0;
      this.fps.update({x:state.x,z:state.z,yaw:frame.look.yaw,pitch:frame.look.pitch,speed:frame.speed,sprint:frame.sprint,
        crouch:frame.crouch,dt:frame.paused&&!reading?0:dt,time,hasLight:state.items.includes('torch'),lightOn:state.lightOn,
        press:frame.press,kick:frame.kick,armShown,bend,wall:this.wallAhead});
      if(this.paperPoseDirty){this.paperPoseDirty=false;if(this.paperW>=.01)publishSheet(this.inspect?.corners(),this.fps.vm.camera);}
      if(focusK>.001&&frame.focusId){
        const f=this.focusPose(frame.focusId),cam=this.fps.camera,e=focusK*focusK*(3-2*focusK);
        cam.position.lerp(f.pos,e);this.focusTmp.position.copy(f.pos);this.focusTmp.lookAt(f.look);cam.quaternion.slerp(this.focusTmp.quaternion,e);
        cam.fov=T.MathUtils.lerp(cam.fov,f.fov,e);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      }
      const lit=frame.focusId==='fuse'||frame.focusId==='breaker'||frame.focusId==='diagram';this.focusLight.intensity=lit?focusK*2.4:0;
      if(lit)this.focusLight.position.copy(this.fps.camera.position).add(new T.Vector3(.12,.22,-.15));
      this.cast.setCrouch(frame.crouch);
      const cam=this.fps.camera;
      this.cast.setFirstPerson({yaw:frame.look.yaw,eye:cam.position.clone(),forward:new T.Vector3(0,0,-1).applyQuaternion(cam.quaternion),
        right:new T.Vector3(1,0,0).applyQuaternion(cam.quaternion),up:new T.Vector3(0,1,0).applyQuaternion(cam.quaternion)});
    }else{this.cast.setFirstPerson(null);this.cast.setCrouch(0);}
    const drawerOpen=frame.drawer||this.fps.vm.lighterPlaying;
    if(this.env.drawer)this.env.drawer.position.z=T.MathUtils.damp(this.env.drawer.position.z,this.drawerRest+(drawerOpen?.15:0),11,dt);
    if(this.lighterProp)this.lighterProp.visible=!state.items.includes('lighter');
    this.updatePhone(dt);
    // the breaker levers rise smoothly when their line is on; the knife switch of the fuse box turns with the crank
    {const lines=['lights','locks','cctv'] as const;
      this.env.levers.forEach((l,i)=>{const on=state.breaker.includes(lines[i]!);l.rotation.x=T.MathUtils.damp(l.rotation.x,on?-.72:.72,7,dt);});
      if(this.fuseKnife){
        // a loaded game with the power already fed starts with the handle on ON, without turning it there
        if(!this.fuseKnifeSet){this.fuseKnifeSet=true;if(state.fed)this.fuseKnife.snap(-2.1);}
        this.fuseKnife.update(state.fed?-2.1:-(frame.crank??0)*2.1,dt);
      }}
    if(this.batteryProp)this.batteryProp.visible=!state.items.includes('battery');
    if(this.env.targets.vhs)this.env.targets.vhs.visible=!state.items.includes('vhs');
    // The cameras' red LEDs breathe slowly once the power is on (not before).
    {const k=state.power?Math.pow(.5+.5*Math.sin(time*2.3),2.2):0;for(const c of this.camLeds){(c.led.material as T.MeshBasicMaterial).opacity=k;(c.halo.material as T.SpriteMaterial).opacity=k*.75;}}
    this.cast.root.visible=!menu&&!cctv&&!fp;   // first person: no body, no legs, no arms of the actor, only the camera and what is held
    this.cast.update(frame.paused?0:dt,state.x,state.z,frame.direction.x,frame.direction.z,frame.speed);
    for(const [i,l] of this.env.powerLights.entries()){
      const value=this.poweredLevels[i]!;
      // The current arrives: the lamps strike one after another, flicker and settle (smoothly, never a hard cut); later a lamp now and then dips.
      let k=state.power?1:.07;
      if(state.power){
        if(this.powerAt<0)this.powerAt=time;
        const a=time-this.powerAt-i*.45,ramp=Math.min(1,Math.max(0,a/2.2));
        const f=.5+.5*Math.sin(a*19+i*2.3)*Math.sin(a*7.1+i);
        k=a<0?.07:ramp>=1?1-.18*Math.max(0,Math.sin(time*.9+i*5)*Math.sin(time*2.7+i))**6:Math.min(1,.07+ramp*ramp*.4+ramp*(1-ramp)*2.2*Math.max(0,f));
        this.lampLevel[i]=T.MathUtils.damp(this.lampLevel[i]??k,k,26,dt);k=this.lampLevel[i]!;
      }else{this.powerAt=-1;this.lampLevel[i]=k;}
      l.intensity=value*k*(fp?.3:1);
    }
    // In play the house is a dark, half-lit place: the torch has to do the work.
    this.renderer.toneMappingExposure=fp?.94:1.13;
    this.fps.vm.around=this.flameLit?1:state.power?.5:.2;
    this.scene.fog=fp?this.fogFx:null;this.scene.background=fp?this.darkBg:this.lightBg;
    const interval=time%34;
    const flicker=settings.reducedFlicker?1:1-.64*Math.exp(-((interval-8.7)**2)/.19)-.78*Math.exp(-((interval-23.4)**2)/.075);
    this.lamp.intensity=menu?25*flicker:(state.power?3.6:1.0)*flicker;
    const lit=menu||state.power,has=state.items.includes('torch');
    this.darkness=T.MathUtils.damp(this.darkness,lit?1:.3,3,dt);
    const fill=fp?.36:1;
    this.hemi.intensity=1.05*this.darkness*fill;this.sun.intensity=1.55*this.darkness*fill;
    // the sun's shadows change only with doors, props and the hero's body: four times a second is enough when nothing swings
    this.sunClock+=dt;
    if(this.sunClock>.25||!fp||Object.values(this.doorSpin).some(w=>Math.abs(w)>.01)){this.sunClock=0;this.sun.shadow.needsUpdate=true;}
    const pick=this.torchPickup;
    this.torchProp.visible=!pick.held;   // in the hand it is drawn by the viewmodel
    if(this.physics){
      this.physics.movePlayer(state.x,state.z,this.fps.camera.position.y);
      for(const sync of this.doorSync)sync();
      if(this.loose?.held){
        const cam=this.fps.camera,goal=new T.Vector3(this.hand.phase==='holding'?-.13:.13,-.17,-.62).applyQuaternion(cam.quaternion).add(cam.position);
        if(!this.loose.drive(goal))this.fps.vm.gestures?.release();
      }
      this.physics.step(frame.paused||menu?0:dt);this.loose?.sync();
      if(pick.body&&!pick.held){
        this.physics.pull(pick.body,this.torchProp);
        const at=this.torchProp.position;
        if(state.props?.torch||movedProps.torch)movedProps.torch={x:at.x,z:at.z};
        // Report the resting pose once the body has gone to sleep (or after a few quiet seconds).
        this.settleTimer=pick.body.isSleeping()||pick.body.linvel().y**2+pick.body.linvel().x**2+pick.body.linvel().z**2<1e-4?this.settleTimer+dt:0;
        if(this.settleTimer>.4&&this.settleTimer-dt<=.4&&state.props?.torch)this.onPropSettled?.('torch',this.poseOf(this.torchProp));
      }
    }
    this.cast.setGear({flashlight:false,on:false,armHidden:fp&&this.fps.vm.shownNow});
    this.listener={x:state.x,z:state.z};
    if(this.deskKey&&this.cabinetKey){
      const hangVisible=!state.items.includes('technicalKey'),lieVisible=state.archiveClue&&!state.items.includes('archiveKey');
      this.deskKey.root.visible=hangVisible;this.cabinetKey.root.visible=lieVisible;
      if(hangVisible){
        const d=Math.hypot(state.x-this.deskKey.root.position.x,state.z-this.deskKey.root.position.z);
        const stir=Math.max(0,1-d/1.7)*Math.min(1,frame.speed/2.4);
        this.deskKey.update(frame.paused?0:dt,stir,l=>this.onKeyClink?.(l*Math.max(.15,1-d/7)));
      }
      this.env.targets.underDesk=hangVisible?this.deskKey.root:this.hookTarget;
      this.env.targets.archiveCache=lieVisible?this.cabinetKey.root:this.slotTarget;
    }
    // A burning torch: in the hand (the flame bone of the viewmodel), or lying / standing lit wherever it was put down.
    const lyingLit=!pick.held&&!!state.props?.torch&&!!state.torchLit;
    const handFlame=fp&&state.items.includes('torch')?this.fps.flamePose():undefined;
    const flick=fireFlicker(time);
    this.fire.color.setHSL(.075+.012*(fireFlicker(time,3)-1),1,.6);
    const shadows=settings.shadows&&settings.quality==='high';
    if(this.fire.castShadow!==shadows){this.fire.castShadow=shadows;this.fire.shadow.mapSize.set(512,512);this.fire.shadow.radius=5;this.fire.shadow.bias=-.002;this.fire.shadow.camera.near=.12;}
    if(this.torchFlame){
      this.torchFlame.root.parent!.visible=lyingLit&&!menu&&!cctv;
      if(lyingLit)this.torchFlame.update(time,1);
    }
    let burn=0;
    if(!menu&&!cctv){
      if(handFlame){
        this.fire.position.copy(handFlame.position);burn=(fp?12:30)*handFlame.level*flick;
        // Held up against a wall the flame would sit inside it and the whole room would go dark: the light is drawn back to the wall's surface.
        if(fp){
          const eye=this.fps.camera.position,dir=this.fire.position.clone().sub(eye),len=dir.length();
          if(len>.05){
            dir.divideScalar(len);this.wallRay.set(eye,dir);this.wallRay.far=len;this.wallRay.camera=this.fps.camera;
            const hit=this.wallRay.intersectObject(this.env.root,true).find(h=>h.object.visible);
            this.wallAhead=hit?1-hit.distance/len:0;
            if(hit)this.fire.position.copy(hit.point).addScaledVector(dir,-Math.min(.14,hit.distance*.5));
          }
        }
      }else if(lyingLit){
        const tip=this.torchProp.localToWorld(new T.Vector3(.66,.05,0));
        this.fire.position.copy(tip);burn=15*flick;
      }else if(state.lightOn&&state.items.includes('torch')&&!fp){
        this.fire.position.set(state.x+frame.direction.x*.3,1.3,state.z+frame.direction.z*.3);burn=28*flick;
      }
    }
    // seen from first person the light burns a little above and behind the flame, so a table or a sheet right under it is lit, not bleached
    if(handFlame&&fp)this.fire.position.lerp(this.fps.camera.position,.30).y+=.16;
    // eyes get used to the dark: without a flame a faint cold light goes with the hero, enough to make out walls and furniture two steps away
    this.flameLit=burn>0;
    if(!burn&&fp&&!menu&&!cctv){this.fire.position.copy(this.fps.camera.position).y+=.15;this.fire.color.setHex(0x9db6c4);burn=5;}
    this.fire.intensity=burn;
    // The wrapped head is charred dark when the torch is out and glows when it burns.
    for(const m of this.torchHeads){const k=lyingLit?1:0;m.color.setScalar(.12+.88*k);m.emissive.setRGB(1,.42,.12);m.emissiveIntensity=k*.9;}
    this.crt.uniforms.time!.value=time;
    this.crt.uniforms.enabled!.value=menu||state.power?1:.045;
    this.crt.uniforms.noise!.value=settings.ambient?(settings.reducedFlicker?.07:interval%11>10.1?.66:.16):0;
    this.mark.visible=false;
    this.shiftEnvelope.visible=this.shippingSlip.visible=false;
    for(const echo of Object.values(this.echoes))echo.root.visible=false;
    this.scene.updateMatrixWorld(true);
    if((menu||state.power)&&!cctv&&time-this.lastFeed>=.13&&!frame.paused)this.refreshFeed(time);
    if(!menu)this.menu.update(dt,time,this.titleCamera,false,false);
    if(menu){
      const into=this.menu.update(dt,time,this.titleCamera,settings.motion,true);
      this.focusLight.position.set(4.62,1.62,1.95);this.focusLight.intensity=1.5*flicker;
      const culled=Object.keys(ROOMS).filter(k=>k!=='surveillance').flatMap(k=>this.env.root.getObjectByName(k)??[]);
      culled.forEach(o=>{o.visible=false;});
      this.analog.render(this.renderer,()=>this.renderer.render(this.scene,this.titleCamera),time,.55+into*2.4,1-Math.max(0,into-.55)/.45);
      culled.forEach(o=>{o.visible=true;});
      return;
    }
    if(cctv){
      // The picture glides from one camera to the next (a pan with a burst of interference) instead of cutting; it is drawn through the same
      // low-fi pass as the player's own camera, but in green night-vision with noise and a wobbling signal.
      const [eye,focus]=cameraPos[cctv.camera];
      // a real switcher cuts: the old picture tears, a short burst of static, the new camera settles in about a third of a second
      if(this.cctvFrom!==cctv.camera){if(this.cctvFrom)this.cctvCut=1;this.cctvEye.copy(eye);this.cctvFocus.copy(focus);this.cctvFrom=cctv.camera;}
      // something that matters comes into the frame: the signal stumbles for a moment
      if(cctv.evidence&&!this.cctvEvidence)this.cctvCut=Math.max(this.cctvCut,.5);
      this.cctvEvidence=cctv.evidence;
      this.cctvCut=Math.max(0,this.cctvCut-dt*3.2);
      this.securityCamera.position.copy(this.cctvEye);this.securityCamera.lookAt(this.cctvFocus);
      // the picture fills only the monitor's screen, framed by its housing and the recorder below
      const scr=typeof document!=='undefined'?document.querySelector('[data-cctv-screen]')?.getBoundingClientRect():undefined;
      const view=scr&&scr.width>40&&scr.height>40?{x:scr.left,y:scr.top,w:scr.width,h:scr.height}:undefined;
      this.securityCamera.aspect=view?view.w/view.h:this.lastWidth/this.lastHeight;
      this.securityCamera.fov=T.MathUtils.damp(this.securityCamera.fov||60,cctv.zoom?43:60,6,dt);this.securityCamera.updateProjectionMatrix();
      this.stageFootage(cctv);
      this.analog.resize(view?view.w:this.lastWidth,view?view.h:this.lastHeight,480);this.cctvSized=true;
      this.analog.render(this.renderer,()=>this.renderer.render(this.scene,this.securityCamera),time,1.25,1,0,1,this.cctvCut,view);
      for(const echo of Object.values(this.echoes))echo.root.visible=false;
      return;
    }
    if(fp){
      this.mark.visible=false;
      // The camera's battery running down: the picture gets noisier, then flickers, and at the end it fades out with a burst of static.
      const ch=frame.charge??100,low=T.MathUtils.clamp((24-ch)/24,0,1),dying=ch<=0?0:1-low*(.45*Math.max(0,Math.sin(time*13)*Math.sin(time*5.1+1)));
      this.analog.render(this.renderer,()=>{this.renderer.render(this.scene,this.fps.camera);this.fps.vm.draw(this.renderer);},time,1+low*.9,dying,0);
      return;
    }
    const id=roomAt(state.x,state.z)??'corridor',r=ROOMS[id];
    const tx=(r.minX+r.maxX)*.40+state.x*.20,tz=(r.minZ+r.maxZ)*.40+state.z*.20;
    if(!this.room||!settings.motion)this.aim.set(tx,.55,tz);
    else {this.aim.x=T.MathUtils.damp(this.aim.x,tx,6,dt);this.aim.z=T.MathUtils.damp(this.aim.z,tz,6,dt);}
    this.room=id;
    const yaw=.69;
    this.gameCamera.position.set(this.aim.x+12*Math.sin(yaw),this.aim.y+12*Math.tan(this.observer),this.aim.z+12*Math.cos(yaw));
    this.gameCamera.lookAt(this.aim);this.gameCamera.updateMatrixWorld();
    if(frame.target&&settings.hints){
      const o=OBJECTS[frame.target];this.mark.position.set(o.x,.024,o.z);this.mark.visible=true;
    }
    this.hideOcclusion(state);
    this.renderer.render(this.scene,this.gameCamera);
  }
  private refreshFeed(t:number){
    const which=Math.floor(t/13)%3,camera=(['corridor','archive','reception'] as const)[which]!;
    const [eye,focus]=cameraPos[camera];
    this.monitorCamera.position.copy(eye);this.monitorCamera.lookAt(focus);this.monitorCamera.updateMatrixWorld();
    const cast=this.cast.root.visible;this.cast.root.visible=false;
    this.env.screens.forEach(s=>s.visible=false);
    const auto=this.renderer.shadowMap.autoUpdate;this.renderer.shadowMap.autoUpdate=false;
    this.renderer.setRenderTarget(this.feed);
    this.renderer.render(this.scene,this.monitorCamera);
    this.renderer.setRenderTarget(null);this.renderer.shadowMap.autoUpdate=auto;
    this.env.screens.forEach(s=>s.visible=true);this.cast.root.visible=cast;this.lastFeed=t;
  }
  private stageFootage(c:CCTVView){
    let pose:Parameters<Cast['poseTape']>[0],echo:Cast;
    const t=c.time;
    if(c.tape==='shift'&&c.camera==='reception'&&c.time>=8&&c.time<17){
      const a=smooth(t,8,12),b=smooth(t,15,17);
      pose={x:-.65-3.25*a+2.3*b,z:2.15+1.75*a-.8*b,time:t,distance:3.70*a+2.44*b,
        yaw:-1.11+2.98*smooth(t,14.65,15.30),walk:smooth(t,8,8.35)*(1-smooth(t,11.45,12))+smooth(t,15,15.4)*(1-smooth(t,16.65,17)),
        action:{kind:'interact',t:t-11.98,x:-4.38,z:3.94}};
      this.shiftEnvelope.visible=t>=12.28&&t<=15.75;
      echo=this.echoes.staff;
    }else if(c.tape==='shift'&&c.camera==='corridor'&&c.time>=18&&c.time<21){
      pose={x:1.45,z:-4.06+(t-18)*.085,time:t,yaw:0,distance:0,walk:0};
      this.shippingSlip.visible=true;
      echo=this.echoes.shadow;
    }else if(c.tape==='future'&&c.camera==='archive'&&c.time>=2&&c.time<9){
      const a=smooth(t,2,6);
      pose={x:3.25+3*a,z:-3.17,time:t,yaw:Math.PI/2,distance:3*a,
        walk:smooth(t,2,2.5)*(1-smooth(t,5.5,6)),action:{kind:'examine',t:t-6,x:6.69,z:-3.30}};
      echo=this.echoes.hero;
      if(t>=7.4){
        const shadow=this.echoes.shadow;shadow.root.visible=true;
        shadow.poseTape({x:3.4,z:-4.02,time:t,yaw:Math.PI/2,distance:0,walk:0});
      }
    }else return;
    echo.root.visible=true;
    echo.poseTape(pose);
  }
  // ---------------- hand interaction API (used by the page) ----------------
  /**
   * The free hand goes to a thing and `contact` runs when the fingers are on it, not when the key is pressed. A thing that is taken is
   * carried back in the fingers. False when the hands cannot (busy, or no first-person view): the caller acts at once instead.
   */
  gesture(id:ObjectId,kind:GestureKind,contact:()=>void){
    if(!this.fpActive)return false;
    const door=doorFor[id],source=this.env.targets[id];if(!source)return false;
    const point=()=>{
      // a door is pushed beside its handle, on the leaf, wherever the leaf has swung to
      if(door){const leaf=this.env.doors[door],span=2*DOORS[door].half;return leaf.localToWorld(new T.Vector3(0,1.12,span*.80));}
      if(id==='exitDoor')return source.getWorldPosition(new T.Vector3()).setY(1.05);
      const box=new T.Box3().setFromObject(source);return box.isEmpty()?source.getWorldPosition(new T.Vector3()):box.getCenter(new T.Vector3());
    };
    return this.reachPoint(point,kind,contact,kind==='take'?source:undefined);
  }
  /** The finger goes to one of the breaker's levers. */
  pressLever(i:number,contact:()=>void){const l=this.env.levers[i];return !!l&&this.reachPoint(()=>new T.Box3().setFromObject(l).getCenter(new T.Vector3()),'press',contact);}
  private reachPoint(point:()=>T.Vector3,kind:GestureKind,contact:()=>void,source?:T.Object3D){
    const cam=this.fps.camera,last=point();
    return this.fps.vm.reach({kind,item:source&&this.inFingers(source),onContact:()=>{last.copy(point());contact();},
      target:()=>{const g=this.fps.vm.gestures;if(!g?.active||kind!=='take')last.copy(point());return cam.worldToLocal(last.clone());}},this.hand.phase==='holding');
  }
  /** A copy of a prop as it is seen now, centred on the fingers; big things (a file box) shrink to what one hand holds. */
  private inFingers(source:T.Object3D){
    source.updateWorldMatrix(true,true);
    const box=new T.Box3().setFromObject(source);if(box.isEmpty())return undefined;
    const c=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),k=Math.min(1,.20/Math.max(size.x,size.y,size.z));
    const copy=source.clone(true),holder=new T.Group();
    const m=new T.Matrix4().makeScale(k,k,k).multiply(new T.Matrix4().makeRotationFromQuaternion(this.fps.camera.getWorldQuaternion(new T.Quaternion()).invert()))
      .multiply(new T.Matrix4().makeTranslation(-c.x,-c.y,-c.z)).multiply(source.matrixWorld);
    m.decompose(copy.position,copy.quaternion,copy.scale);copy.visible=true;holder.add(copy);return holder;
  }
  get gesturing(){return !!this.fps.vm.gestures?.active;}
  /** A loose thing under the crosshair, its place on the screen (0..1). */
  aimLoose(){
    const l=this.fpActive&&!this.loose?.held?this.loose?.aim(this.fps.camera):undefined;if(!l)return undefined;
    const v=this.loose!.centre(l).project(this.fps.camera),[x,y]=throughLens(v.x,v.y);return {thing:l,x:(x+1)/2,y:(1-y)/2};
  }
  takeLoose(l:Loose){
    const side=()=>{const c=this.loose!.centre(l),right=new T.Vector3(1,0,0).applyQuaternion(this.fps.camera.quaternion);return c.addScaledVector(right,(this.hand.phase==='holding'?-1:1)*l.radius*.6);};
    return this.fps.vm.reach({kind:'carry',target:()=>this.fps.camera.worldToLocal(side()),onContact:()=>this.loose!.take(l)},this.hand.phase==='holding');
  }
  /** speed 0: put it down; more: throw it. */
  dropLoose(speed=0){if(!this.loose?.held)return false;this.loose.drop(this.fps.camera.getWorldDirection(new T.Vector3()),speed);this.fps.vm.gestures?.release();return true;}
  /** Is the hand free to take something / is it holding the torch. */
  get handPhase(){return this.hand.phase;}
  /**
   * Reach for the torch: the arm moves onto it, the fingers open and close round the shaft, and only
   * then (`attach`) does the prop leave physics and become the one in the hand.
   */
  beginPickup(attach:()=>void){
    const p=this.torchPickup;
    const handOver=()=>{
      if(p.body&&this.physics){this.physics.remove(p.body);p.body=undefined;}
      delete movedProps.torch;attach();
    };
    if(!this.fpActive||!this.fps.vm.ready){p.held=true;handOver();this.hand.hold(p);return true;}
    const started=this.hand.reachFor(p,handOver);
    if(started)this.fps.vm.startPickup();   // the authored take-from-the-table motion
    return started;
  }
  /** Put the torch down: the hand moves forward and down, the fingers open, physics takes over. */
  beginDrop(release:(pose:number[])=>void){
    if(this.hand.phase!=='holding'||!this.fpActive)return false;
    const held=this.fps.vm.heldMatrix();if(!held)return false;
    // Lower and a little forward of where it is held, in camera space.
    this.dropAt=new T.Matrix4().makeTranslation(.03,-.17,-.2).multiply(held);
    this.dropWorld=new T.Vector3().setFromMatrixPosition(this.fps.camera.matrixWorld.clone().multiply(this.dropAt));
    const p=this.torchPickup;
    return this.hand.release(()=>{
      const inHand=this.fps.vm.heldMatrix()??held;
      const cam=this.fps.camera;cam.updateMatrixWorld(true);
      const world=cam.matrixWorld.clone().multiply(inHand);
      const pos=new T.Vector3(),quat=new T.Quaternion(),scl=new T.Vector3();world.decompose(pos,quat,scl);
      // Never spawn it inside a wall: keep it on the eye's side of anything between eye and hand.
      const eye=cam.getWorldPosition(new T.Vector3()),dir=pos.clone().sub(eye),len=dir.length();
      const hit=new T.Raycaster(eye,dir.normalize(),0,len+.05).intersectObject(this.env.root,true)[0];
      if(hit)pos.copy(eye).addScaledVector(dir,Math.max(.05,hit.distance-.06));
      this.torchProp.position.copy(pos);this.torchProp.quaternion.copy(quat);this.torchProp.updateMatrixWorld(true);
      this.torchProp.visible=true;
      if(this.physics){
        p.body=this.physics.addDynamic(this.torchProp,p.def.mass);
        const fwd=new T.Vector3(0,0,-1).applyQuaternion(cam.quaternion);fwd.y=0;fwd.normalize();
        p.body.setLinvel({x:fwd.x*.55,y:-.25,z:fwd.z*.55},true);
        p.body.setAngvel({x:(Math.random()-.5)*1.5,y:(Math.random()-.5)*1.2,z:(Math.random()-.5)*1.5},true);
      }
      movedProps.torch={x:pos.x,z:pos.z};this.settleTimer=0;this.dropAt=undefined;
      release(this.poseOf(this.torchProp));
    });
  }
  /** Bring props and hand in line with a loaded or fresh save. */
  syncPickups(state:Save){
    const p=this.torchPickup;if(!p)return;
    if(state.items.includes('torch')){
      if(p.body&&this.physics)this.physics.remove(p.body);
      p.body=undefined;this.hand.hold(p);delete movedProps.torch;return;
    }
    this.hand.reset();p.held=false;
    const pose=state.props?.torch;
    if(p.body&&this.physics){this.physics.remove(p.body);p.body=undefined;}
    if(pose&&pose.length===7){
      this.torchProp.position.set(pose[0]!,pose[1]!,pose[2]!);this.torchProp.quaternion.set(pose[3]!,pose[4]!,pose[5]!,pose[6]!);
      movedProps.torch={x:pose[0]!,z:pose[2]!};
      this.torchProp.updateMatrixWorld(true);
      if(this.physics)p.body=this.physics.addDynamic(this.torchProp,p.def.mass);
    }else{
      // Untouched: it stands against the wall, held there (no body: a rigid body would just fall over).
      this.placeTorchHome();delete movedProps.torch;
    }
    this.torchProp.updateMatrixWorld(true);
  }
  /** F: light the torch. onFlame runs when the flame catches (the state changes then, not before). */
  beginIgnite(onFlame:()=>void){
    if(!this.fpActive||!this.fps.vm.ready){onFlame();return true;}
    return this.fps.vm.startIgnite(onFlame);
  }
  /** Take the lighter out of the desk drawer: the drawer slides open, the hand takes the lighter; onTaken runs as the fingers close on it. */
  beginLighter(onTaken:()=>void){
    if(!this.fpActive||!this.fps.vm.ready){onTaken();return true;}
    return this.fps.vm.startLighter(onTaken);
  }
  get busy(){return this.fps.vm.igniting||this.fps.vm.lighterPlaying||this.fps.vm.pickupPlaying;}
  private poseOf(o:T.Object3D){
    const r=(n:number)=>Math.round(n*1e4)/1e4;
    return [o.position.x,o.position.y,o.position.z,o.quaternion.x,o.quaternion.y,o.quaternion.z,o.quaternion.w].map(r);
  }
  /** Drop a prop straight down onto the first upward-facing surface below `fromY` at its footprint. */
  private restOn(obj:T.Object3D,fromY:number){
    obj.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(obj);
    if(box.isEmpty())return;
    const c=box.getCenter(new T.Vector3());
    const ray=new T.Raycaster(new T.Vector3(c.x,fromY,c.z),new T.Vector3(0,-1,0),0,fromY+1);
    const n=new T.Vector3();
    for(const hit of ray.intersectObject(this.env.root,true)){
      if(!hit.face)continue;
      n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if(n.y<.7)continue;
      obj.position.y+=hit.point.y+.0015-box.min.y;
      obj.updateMatrixWorld(true);
      return;
    }
  }
  diagnostics(){const r=this.renderer.info.render;return {calls:r.calls,triangles:r.triangles,scale:this.renderer.getPixelRatio()};}
  dispose(){
    this.menu.dispose();this.restoreOcclusion();this.cast.root.removeFromParent();
    for(const echo of Object.values(this.echoes))echo.dispose();
    this.cast.dispose();
    const geometry=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(this.oldScreens),textures=new Set<T.Texture>();
    this.scene.traverse(o=>{if(o instanceof T.Mesh){geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
    for(const mat of materials){for(const value of Object.values(mat))if(value instanceof T.Texture)textures.add(value);mat.dispose();}
    for(const tex of textures)tex.dispose();for(const geo of geometry)geo.dispose();
    this.feed.dispose();this.renderer.dispose();this.scene.clear();
  }
}
