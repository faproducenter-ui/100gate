import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * The bag: he kneels, sets the backpack down and rolls out a cloth with pockets; the things lie on it, each in its own place, and are taken up to be looked at.
 * A small scene of its own over the stopped frame, drawn with the renderer of the game. What may be done with a thing is told by the page (BagView.tsx).
 */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),smooth=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
export type BagItem={id:string;/** which model */model:'battery'|'fuse'|'key'|'tape'|'scanner'|'cross'|'thermos'|'notebook'|'note'|'photos';/** the number on the cassette */n?:number};
type Place={at:T.Vector3;yaw:number;/** worn into the cloth, half sizes */trace?:[number,number]};
/** where everything belongs; x to the right, z towards him, metres; the middle stays empty */
export const PLACES:Record<string,Place>={
  battery0:{at:V(-.511,.004,-.243),yaw:0},battery1:{at:V(-.4425,.004,-.243),yaw:0},battery2:{at:V(-.374,.004,-.243),yaw:0},
  fuse:{at:V(-.405,.006,-.085),yaw:0,trace:[.150,.036]},switchKey:{at:V(-.43,.006,.075),yaw:.25,trace:[.024,.072]},
  notebook:{at:V(.03,.006,-.265),yaw:-.10,trace:[.056,.076]},thermos:{at:V(.415,.006,-.245),yaw:.06,trace:[.115,.04]},
  photos:{at:V(-.165,.006,-.262),yaw:.12,trace:[.064,.046]},
  scanner:{at:V(.475,.006,-.055),yaw:-.05,trace:[.045,.13]},cross:{at:V(.335,.006,-.06),yaw:.08,trace:[.066,.112]},
  ...Object.fromEntries([0,1,2,3,4,5].map(i=>['tape'+(i+1),{at:V(-.4125+i*.165,.005,.280),yaw:[.02,-.03,.01,.03,-.02,-.01][i]!}])),
};
const NOTE_AT=(i:number):Place=>({at:V(.135+i*.062,.006+i*.0012,-.262+i*.012),yaw:[.18,-.12,.30,-.25][i%4]!});
type Thing={item:BagItem;place:Place;root:T.Group;/** turns the model so that it lies */lie:T.Group;up:number;held:number;shade:T.Mesh;size:number;spin:T.Quaternion};
export type BagLook={floor:string;wet:number;/** the light of the place */sky:T.Color;/** the lamp of the camera burns */lamp:boolean;motion:boolean;first:boolean;still:HTMLCanvasElement|HTMLImageElement};
export type BagView={/** over what the pointer is, what he holds up */hover?:string;held?:string;/** all is laid out */open:boolean};

/** the picture of the floor and how many metres it covers */
const FLOOR:Record<string,[string,number]>={hard:['asphalt_02',3.1],puddle:['asphalt_02',3.1],soft:['forest_leaves_04',2.4],tile:['worn_tile_floor',2],concrete:['concrete_debris',2.4]};
export class Bag{
  readonly ready:Promise<void>;/** told when something has changed */onChange?:(v:BagView)=>void;/** a thing is touched, taken, laid back */onSound?:(what:'over'|'take'|'put',id:string)=>void;
  private readonly scene=new T.Scene();private readonly cam=new T.PerspectiveCamera(40,1,.05,8);private readonly sky=new T.HemisphereLight(0xffffff,0x4a443a,1);private readonly lamp=new T.SpotLight(0xffe2b8,0,5,.80,.80,1.6);private readonly over=new T.PointLight(0xfff0dc,0,.5,1.8);
  private readonly models:Record<string,T.Object3D>={};private readonly things:Thing[]=[];private readonly cloth=new T.Group();private readonly ground:T.Mesh<T.PlaneGeometry,T.MeshStandardMaterial>;private readonly textures=new Map<string,T.Texture>();private readonly traces=new T.Group();private readonly pack=new T.Group();
  private readonly roll={value:0};private rt?:T.WebGLRenderTarget;private readonly last:FullScreenQuad;private readonly blot:T.Texture;private readonly back=document.createElement('canvas');private readonly backT:T.CanvasTexture;
  private t=0;private goal=0;private speed=1;private motion=true;private clock=0;private readonly mouse=new T.Vector2(9,9);private readonly aim=new T.Vector2();private hover?:Thing;private held?:Thing;private readonly ray=new T.Raycaster();private told='';private aspect=1;
  constructor(private readonly r:T.WebGLRenderer,/** a picture of the world's own floors */private readonly tex:(file:string,colour?:boolean)=>T.Texture,private readonly samples=4,private readonly base='./'){
    this.scene.background=new T.Color(0);this.scene.add(this.sky,this.lamp,this.lamp.target,this.over,this.cloth,this.pack);this.lamp.castShadow=true;this.lamp.shadow.mapSize.setScalar(1024);this.lamp.shadow.camera.near=.2;this.lamp.shadow.bias=-.0006;this.lamp.shadow.normalBias=.002;this.lamp.shadow.radius=3;
    this.lamp.position.set(.36,1.12,.62);this.lamp.target.position.set(-.02,0,-.06);this.back.width=48;this.back.height=27;this.backT=new T.CanvasTexture(this.back);this.backT.colorSpace=T.NoColorSpace;
    this.ground=new T.Mesh(new T.PlaneGeometry(14,14),new T.MeshStandardMaterial({roughness:1}));this.ground.rotation.x=-Math.PI/2;this.ground.position.y=-.002;this.ground.receiveShadow=true;this.scene.add(this.ground);
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!,q=g.createRadialGradient(32,32,3,32,32,32);q.addColorStop(0,'rgba(0,0,0,.85)');q.addColorStop(.45,'rgba(0,0,0,.5)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);this.blot=new T.CanvasTexture(c);
    this.last=new FullScreenQuad(new T.ShaderMaterial({uniforms:{tA:{value:null},tB:{value:this.backT},uT:{value:0},uIn:{value:0},uA:{value:1}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 q;uniform sampler2D tA,tB;uniform float uT,uIn,uA;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 c=q-.5;float d=dot(c*vec2(1.,.9),c*vec2(1.,.9));vec3 o=vec3(texture2D(tA,q+c*d*.010).r,texture2D(tA,q).g,texture2D(tA,q-c*d*.010).b);
 o=max(o*1.05-.002,0.);o=(o*(2.51*o+.03))/(o*(2.43*o+.59)+.14);float l=dot(o,vec3(.3,.6,.1));o=mix(vec3(l),o,.90);o=pow(clamp(o,0.,1.),vec3(1./2.2));
 vec3 b=texture2D(tB,q).rgb;b=mix(vec3(dot(b,vec3(.33))),b,.6)*.42;
 // the world he kneels in is left at the edges, dark and out of focus
 float e=smoothstep(.36,.66,length(c*vec2(1.,.80)));o=mix(o,b,e);o=mix(texture2D(tB,q).rgb*.8,o,uIn);
 o*=uA*(1.-.38*smoothstep(.10,.50,d));o+=(h(floor(gl_FragCoord.xy)+fract(uT)*91.)-.5)*.030;gl_FragColor=vec4(o,1.);}`}));
    this.traces.visible=false;this.cloth.add(this.traces);
    const l=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),p=(n:string)=>l.loadAsync(`${base}assets/loop/props/${n}.glb`).then(g=>{this.models[n]=g.scene;});
    this.ready=Promise.all([p('roll'),p('battery'),p('fuse'),p('key'),p('tape'),p('thermos'),p('notebook'),p('scanner'),p('cross'),l.loadAsync(`${base}assets/iso/trailer/backpack-lite.glb`).then(g=>{this.models.pack=g.scene;})]).then(()=>this.build());
  }
  private build(){
    const shade=(o:T.Object3D)=>o.traverse(m=>{const q=m as T.Mesh;if(!q.isMesh)return;if(m.name==='shadow'||m.name==='hookshadow'){m.visible=false;return;}m.castShadow=m.receiveShadow=true;const a=q.material as T.MeshStandardMaterial;a.envMapIntensity=0;});
    for(const k in this.models)shade(this.models[k]!);
    // the cloth is rolled out from the backpack towards him: what is not yet flat is still wound up
    const roll=this.models.roll!;roll.traverse(m=>{const q=m as T.Mesh;if(!q.isMesh)return;const a=q.material as T.MeshStandardMaterial;q.frustumCulled=false;q.castShadow=false;a.onBeforeCompile=s=>{s.uniforms.uRoll=this.roll;s.vertexShader='uniform float uRoll;\n'+s.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
 {float w=max(0.,position.z+.375-uRoll),r=.024+.030*sqrt(max(0.,.75-uRoll)),a=w/r;float c=cos(a),s=sin(a);if(w>0.)objectNormal=vec3(objectNormal.x,c*objectNormal.y+s*objectNormal.z,c*objectNormal.z-s*objectNormal.y);}`).replace('#include <begin_vertex>',`#include <begin_vertex>
 {float w=max(0.,position.z+.375-uRoll);if(w>0.){float r=.024+.030*sqrt(max(0.,.75-uRoll)),a=w/r,q=r-w*.012-position.y;transformed.z=uRoll-.375+sin(a)*q;transformed.y=r-cos(a)*q;}}`);};});this.cloth.add(roll);
    const pack=this.models.pack!;pack.traverse(m=>{const a=(m as T.Mesh).material as T.MeshStandardMaterial|undefined;if(a?.color){a.metalness=0;a.metalnessMap=null;a.color.setScalar(1.9);}});pack.updateMatrixWorld(true);const b=new T.Box3().setFromObject(pack),s=b.getSize(V()),c=b.getCenter(V()),k=.58/s.y,h=new T.Group();pack.position.sub(c);h.add(pack);h.scale.setScalar(k);h.position.y=s.z*k/2;h.rotation.x=-Math.PI/2+.10;this.pack.add(h);this.pack.position.set(-.12,0,-.665);this.pack.rotation.y=.10;
    // a place that has been used for years shows it, also when nothing lies there
    const dc=document.createElement('canvas');dc.width=dc.height=128;const g=dc.getContext('2d')!;g.filter='blur(5px)';g.fillStyle='rgba(20,19,14,.55)';g.beginPath();g.roundRect(14,14,100,100,18);g.fill();g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.75)';g.beginPath();g.roundRect(24,24,80,80,14);g.fill();const t=new T.CanvasTexture(dc);
    for(const k in PLACES){const p=PLACES[k]!;if(!p.trace)continue;const m=new T.Mesh(new T.PlaneGeometry(p.trace[0]*2.35,p.trace[1]*2.35),new T.MeshBasicMaterial({map:t,color:0,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8}));m.rotation.set(-Math.PI/2,0,p.yaw,'YXZ');m.rotation.set(-Math.PI/2,0,0);m.rotation.z=p.yaw;m.position.set(p.at.x,.0135,p.at.z);this.traces.add(m);}
  }
  private make(item:BagItem,place:Place):Thing{
    const root=new T.Group(),lie=new T.Group(),m=item.model;root.add(lie);let o:T.Object3D;
    if(m==='note'){o=new T.Mesh(this.sheet(),new T.MeshStandardMaterial({color:0xa49d86,map:this.scrawl(),roughness:.95,side:T.DoubleSide}));o.castShadow=o.receiveShadow=true;}
    else if(m==='photos'){o=new T.Group();const t=this.printed(),g=new T.PlaneGeometry(.112,.077).rotateX(-Math.PI/2);for(const [i,x,z,a] of [[0,.006,-.003,.10],[1,-.004,.002,-.07],[2,0,0,0]] as const){const q=new T.Mesh(g,new T.MeshStandardMaterial({color:i===2?0xb8b4aa:0x8f8b80,map:i===2?t:null,roughness:.55,side:T.DoubleSide}));q.position.set(x,i*.0011,z);q.rotation.y=a;q.castShadow=q.receiveShadow=true;o.add(q);}}
    else o=this.models[m]!.clone();
    if(m==='key'||m==='fuse')o.traverse(q=>{if(['hook','clip','blade'].includes(q.name))q.visible=false;});
    if(m==='tape')o.traverse(q=>{if(/^n\d$/.test(q.name))q.visible=q.name==='n'+item.n;});
    if(m==='scanner')o.traverse(q=>{if(q.name==='sensor')q.visible=!!item.n;});
    if(m==='key'||m==='scanner'||m==='cross')o.rotation.x=-Math.PI/2;if(m==='thermos')o.rotation.z=-Math.PI/2;if(m==='fuse')o.rotation.x=-.45;
    // it lies on the lowest point of its body and turns about the middle
    const b=new T.Box3();o.updateMatrixWorld(true);o.traverse(q=>{const e=q as T.Mesh;if(!e.isMesh)return;let v=true;for(let x:T.Object3D|null=q;x;x=x.parent)v&&=x.visible;if(v&&e.geometry.attributes.position!.count>2)b.union(new T.Box3().setFromBufferAttribute(e.geometry.attributes.position as T.BufferAttribute).applyMatrix4(e.matrixWorld));});
    const c=b.getCenter(V()),s=b.getSize(V());o.position.sub(c);lie.add(o);lie.position.y=s.y/2;
    const shade=new T.Mesh(new T.PlaneGeometry(s.x*1.5+.02,s.z*1.5+.02),new T.MeshBasicMaterial({map:this.blot,transparent:true,depthWrite:false,opacity:.8,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));shade.rotation.x=-Math.PI/2;shade.renderOrder=1;
    root.userData.half=s.y/2;const base=place.at.y+.006;root.position.set(place.at.x,base,place.at.z);root.rotation.y=place.yaw;shade.position.set(place.at.x,base+.001,place.at.z);shade.rotation.z=place.yaw;return{item,place,root,lie,up:0,held:0,shade,size:Math.max(s.x,s.z),spin:new T.Quaternion()};
  }
  private written?:T.CanvasTexture;
  /** a sheet written full, seen from too far to be read */
  private scrawl(){
    if(this.written)return this.written;const c=document.createElement('canvas');c.width=256;c.height=364;const g=c.getContext('2d')!;g.fillStyle='#efe6cc';g.fillRect(0,0,256,364);g.strokeStyle='rgba(70,90,120,.16)';g.lineWidth=1;for(let i=14;i<364;i+=14){g.beginPath();g.moveTo(0,i);g.lineTo(256,i);g.moveTo(i,0);g.lineTo(i,364);g.stroke();}
    g.fillStyle='rgba(120,90,50,.12)';g.fillRect(0,180,256,3);g.strokeStyle='#2a2d3c';g.lineWidth=1.7;let r=7;const rnd=()=>{r=r*16807%2147483647;return r/2147483647;};
    for(let y=40;y<316;y+=24){if(y>84&&y<90||y===208)continue;let x=26;const end=y===40?130:180+rnd()*50;while(x<end){const w=16+rnd()*34;g.beginPath();g.moveTo(x,y);for(let q=0;q<w;q+=3)g.lineTo(x+q,y-2-Math.abs(Math.sin(q*.75+x))*(rnd()>.86?14:7));g.stroke();x+=w+8;}}
    const t=this.written=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  private readonly face=document.createElement('canvas');private faceT?:T.CanvasTexture;
  private printed(){if(!this.faceT){this.face.width=448;this.face.height=308;this.faceT=new T.CanvasTexture(this.face);this.faceT.colorSpace=T.SRGBColorSpace;this.faceT.anisotropy=4;void this.photograph();}return this.faceT;}
  /** the last photograph lies uppermost */
  async photograph(b?:Blob){const t=this.printed(),i=b&&await createImageBitmap(b).catch(()=>undefined),g=this.face.getContext('2d')!;g.fillStyle='#dedacb';g.fillRect(0,0,448,308);g.fillStyle='#1c1f1d';g.fillRect(18,18,412,232);if(i){g.drawImage(i,18,18,412,232);i.close();}t.needsUpdate=true;}
  private paper?:T.BufferGeometry;
  private sheet(){if(this.paper)return this.paper;const g=new T.PlaneGeometry(.095,.135,8,10);g.rotateX(-Math.PI/2);const p=g.attributes.position!;for(let i=0;i<p.count;i++){const x=p.getX(i)/.095,z=p.getZ(i)/.135;p.setY(i,.0035*Math.abs(z)+.003*x*x*4+.0012*Math.sin(x*9+z*7));}g.computeVertexNormals();return this.paper=g;}
  /** what lies on the cloth now */
  lay(items:readonly BagItem[]){
    const keep=this.held?.item.id;for(const t of this.things){this.cloth.remove(t.root,t.shade);(t.shade.material as T.Material).dispose();t.shade.geometry.dispose();}this.things.length=0;this.hover=this.held=undefined;let notes=0;
    for(const i of items){const p=i.model==='note'?NOTE_AT(notes++):PLACES[i.id];if(!p)continue;const t=this.make(i,p);this.things.push(t);this.cloth.add(t.root,t.shade);if(i.id===keep){t.held=1;this.held=t;}}
    for(const m of this.traces.children)m.visible=true;this.tell();
  }
  open(items:readonly BagItem[],l:BagLook){
    this.held=undefined;this.lay(items);this.t=0;this.goal=1;this.speed=l.motion?l.first?1/1.0:1/.6:1/.25;this.motion=l.motion;this.mouse.set(9,9);this.aim.set(0,0);
    const g=this.back.getContext('2d')!;g.imageSmoothingQuality='high';const mid=document.createElement('canvas');mid.width=192;mid.height=108;mid.getContext('2d')!.drawImage(l.still,0,0,192,108);g.filter='blur(1.5px)';g.drawImage(mid,0,0,48,27);g.filter='none';this.backT.needsUpdate=true;
    const [n,k]=FLOOR[l.floor]??FLOOR.tile!,m=this.ground.material,t=(e:string)=>this.floor(n,k,e);
    m.map=t('d');m.normalMap=t('n');m.roughnessMap=t('arm');m.color.setRGB(1,1,1);if(l.floor==='soft')m.color.setRGB(.40,.47,.52);m.color.multiplyScalar(1-.45*l.wet);m.roughness=1-.72*l.wet;m.needsUpdate=true;
    // when the lamp has gone out the things can still be told apart
    const q=Math.max(l.sky.r,l.sky.g,l.sky.b,1e-4);this.sky.color.copy(l.sky).multiplyScalar(1/q);this.sky.intensity=Math.min(1.6,Math.max(l.lamp?.42:.62,q*7));this.lamp.intensity=l.lamp?8.5:0;
  }
  close(){this.goal=0;this.speed=this.motion?1/.4:1/.2;if(this.held)this.put();this.tell();}
  /** it has been packed away */
  get gone(){return this.goal===0&&this.t<=0;}
  get isOpen(){return this.goal===1&&this.t>=1;}
  /** the pointer, 0..1 from the upper left corner */
  point(x:number,y:number){this.mouse.set(x*2-1,1-y*2);if(!this.isOpen||this.held)return;this.ray.setFromCamera(this.mouse,this.cam);let best:Thing|undefined,d=9;for(const t of this.things){const p=t.root.getWorldPosition(V()),h=this.ray.ray.distanceToPoint(p),near=Math.max(.035,Math.min(.075,t.size*.5));const hit=this.ray.intersectObject(t.lie,true).length>0,q=hit?0:h/near;if(q<1&&q<d){d=q;best=t;}}this.over_(best);}
  private over_(t?:Thing){if(t===this.hover)return;this.hover=t;if(t)this.onSound?.('over',t.item.id);this.tell();}
  /** the next thing in a direction, for the keys */
  move(dx:number,dy:number){if(!this.isOpen||this.held)return;const f=this.hover?.root.position??V(0,0,0);let best:Thing|undefined,m=9;for(const t of this.things){if(t===this.hover)continue;const p=t.root.position,x=p.x-f.x,y=p.z-f.z,a=x*dx+y*dy,b=Math.abs(x*dy)+Math.abs(y*dx);if(a<.02&&this.hover)continue;const k=(this.hover?a:0)+b*2.2;if(k<m){m=k;best=t;}}if(best)this.over_(best);}
  take(id=this.hover?.item.id){const t=this.things.find(x=>x.item.id===id);if(!t||this.held||this.goal!==1)return false;this.held=t;t.spin.identity();this.hover=undefined;this.onSound?.('take',t.item.id);this.tell();return true;}
  put(){if(!this.held)return false;this.onSound?.('put',this.held.item.id);this.held=undefined;this.tell();return true;}
  /** turned in the fingers */
  spin(dx:number,dy:number){const t=this.held;if(!t)return;t.spin.premultiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),dx*.011)).premultiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),dy*.011));}
  private tell(){const v:BagView={hover:this.hover?.item.id,held:this.held?.item.id,open:this.isOpen},k=JSON.stringify(v);if(k===this.told)return;this.told=k;this.onChange?.(v);}
  /** where a thing is on the screen, 0..1 */
  where(id:string){const t=this.things.find(x=>x.item.id===id);if(!t)return undefined;const p=t.root.getWorldPosition(V());p.y+=.02;p.project(this.cam);return{x:p.x/2+.5,y:.5-p.y/2};}
  frame(dt:number,w:number,h:number,bright=1){this.draw(dt,w,h,bright,true);}
  private draw(dt:number,w:number,h:number,bright:number,shown:boolean){
    const r=this.r;this.clock+=dt;const was=this.isOpen;this.t=this.goal?Math.min(1,this.t+dt*this.speed):Math.max(0,this.t-dt*this.speed);if(this.isOpen!==was)this.tell();
    const t=this.t,mo=this.motion,q=mo?smooth(t/.92):1,un=mo?smooth((t-.10)/.72):1,A=w/h;this.aspect=A;
    this.roll.value=.02+un*.78;this.traces.visible=un>.98;
    // he looks down as he kneels; afterwards the eyes follow the pointer a little and breathe
    this.aim.lerp(this.held?V() as unknown as T.Vector2:new T.Vector2(Math.abs(this.mouse.x)>1?0:this.mouse.x,Math.abs(this.mouse.y)>1?0:this.mouse.y),1-Math.exp(-dt*4));const b=mo?Math.sin(this.clock*1.1):0;
    const half=Math.atan(Math.max(Math.tan(23*Math.PI/180),.655/1.08/A)),pitch=(24+31*q)*Math.PI/180,fx=this.aim.x*.05,fy=this.aim.y*.045;this.cam.fov=half*360/Math.PI;this.cam.aspect=A;this.cam.position.set(.02*b*.1,1.30-.35*q+.0025*b,.96-.365*q);this.cam.rotation.set(-pitch+fy,-fx,0,'YXZ');this.cam.updateProjectionMatrix();this.cam.updateMatrixWorld();
    this.pack.position.y=mo?.10*(1-smooth(t/.26)):0;let lit=0;
    const right=V(),up=V(),fwd=V();this.cam.matrixWorld.extractBasis(right,up,fwd);fwd.negate();
    for(const o of this.things){const s=o.place.at.z+.375,k=mo?smooth((un*.80-s)/.10+.2):t,p=o.place.at;o.root.visible=o.shade.visible=k>.01;
      const hv=o===this.hover?1:0,hd=o===this.held?1:0;o.up+=(hv-o.up)*(1-Math.exp(-dt*13));o.held=hd?Math.min(1,o.held+dt/.35):Math.max(0,o.held-dt/.30);const e=smooth(o.held),half_=o.root.userData.half as number;
      const lying=V(p.x,p.y+.006+(1-k)*.05+o.up*.030,p.z),dist=Math.max(.20,o.size*1.75),shift=A>1.2?-.16*dist*Math.min(1.8,A):0,eye=this.cam.position.clone().addScaledVector(fwd,dist).addScaledVector(right,shift).addScaledVector(up,A>1.2?0:dist*.16);
      eye.y-=half_;o.root.position.lerpVectors(lying,eye,e);o.root.position.y+=Math.sin(e*Math.PI)*.03;
      const flat=new T.Quaternion().setFromAxisAngle(V(0,1,0),p.x*0+o.place.yaw),face=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2-(55-6)*Math.PI/180,0,0)).premultiply(new T.Quaternion()),turn=o.spin.clone().multiply(face);o.root.quaternion.identity();o.lie.position.y=half_;o.lie.quaternion.slerpQuaternions(flat,turn,e);
      (o.shade.material as T.MeshBasicMaterial).opacity=.8*k*(1-e)*(1-o.up*.45);o.shade.scale.setScalar(1+o.up*.25);const l=Math.max(o.up,e);if(l>lit){lit=l;this.over.position.copy(o.root.position).addScaledVector(fwd,-.16).add(V(-.05,.12,.02));}}
    this.over.intensity=.050*lit*(this.lamp.intensity?1:.55);
    const W=Math.max(1,Math.round(w)),H=Math.max(1,Math.round(h));this.rt??=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,samples:this.samples});if(this.rt.width!==W||this.rt.height!==H)this.rt.setSize(W,H);
    const sm=r.shadowMap.autoUpdate,sn=r.shadowMap.needsUpdate,ac=r.autoClear,tm=r.toneMapping,tg=r.getRenderTarget();r.shadowMap.autoUpdate=true;r.autoClear=true;r.toneMapping=T.NoToneMapping;r.setRenderTarget(this.rt);r.render(this.scene,this.cam);
    const u=(this.last.material as T.ShaderMaterial).uniforms;u.tA!.value=this.rt.texture;u.uT!.value=this.clock%60;u.uIn!.value=smooth(t/(mo?.30:1));u.uA!.value=bright;if(shown){r.setRenderTarget(null);this.last.render(r);}r.shadowMap.autoUpdate=sm;r.shadowMap.needsUpdate=sn;r.autoClear=ac;r.toneMapping=tm;r.setRenderTarget(tg);
  }
  private floor(n:string,k:number,e:string){let q=this.textures.get(n+e);if(!q){q=this.tex(`${n}_${e}.webp`,e==='d');q.repeat.setScalar(14/k);this.textures.set(n+e,q);}return q;}
  /** built while he does not wait for it */
  async warm(){
    for(const f of ['tile','hard'])for(const e of ['d','n','arm'])this.floor(...FLOOR[f]!,e);
    await this.ready;const l:BagItem[]=[{id:'battery0',model:'battery'},{id:'fuse',model:'fuse'},{id:'switchKey',model:'key'},{id:'tape1',model:'tape',n:1},{id:'thermos',model:'thermos'},{id:'notebook',model:'notebook'},{id:'scanner',model:'scanner'},{id:'cross',model:'cross'},{id:'n',model:'note'}];
    this.open(l,{floor:'tile',wet:0,sky:new T.Color(.1,.1,.1),lamp:true,motion:false,first:false,still:this.back});await this.r.compileAsync(this.scene,this.cam);this.t=1;this.draw(1/60,64,36,1,false);this.goal=0;this.t=0;this.lay([]);
  }
  dispose(){this.written?.dispose();this.faceT?.dispose();this.rt?.dispose();this.last.dispose();this.backT.dispose();this.blot.dispose();for(const t of this.textures.values())t.dispose();}
}
