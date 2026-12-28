import * as T from 'three';
import type {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {CAR,type Pose} from './motion';
import {Dash} from './panel';
import {plateAt,plateShape,plateTexture} from './plate';

/**
 * Ilya's car in the film: the hatchback made by scripts/art/loop/hatch.py on the wheels, springs and dents that the crash solver gives it.
 * Its frame: ground between the axles, +z forward, +x left.
 */
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** a point given in the units of the model it was made from, in the car's frame */
export const raw=(x:number,y:number,z:number)=>v(x*CAR.scale,y*CAR.scale+CAR.lift,z*CAR.scale);
/** the axle of the steering wheel toward the driver, and the way up along the wheel */
export const COLUMN=v(0,.388,-.922).normalize(),RIM_UP=v(0,.922,.388).normalize(),HUB=raw(.335,.197,.447),WHEEL_GROW=1.22,RIM=.121*CAR.scale*WHEEL_GROW;
/** where the axles are */
const AXLES={LF:v(.7036,.3561,1.2413),RF:v(-.7036,.3561,1.2413),LB:v(.7036,.3561,-1.3499),RB:v(-.7036,.3561,-1.3499)} as const;

/** the cabin is the same in the whole car and in the wreck */
export type CarKit={inside:T.Object3D;outside:T.Object3D};
export async function loadCar(loader:GLTFLoader,base=''):Promise<CarKit>{
  const [inside,outside]=await Promise.all(['hatchin','hatchout'].map(n=>loader.loadAsync(`${base}assets/loop/props/${n}.glb`).then(g=>g.scene)));return{inside:inside!,outside:outside!};
}
export type Shared={/** how much of the light outside gets into the cabin */outside:{value:number};lamp:{value:T.Vector3};lampColor:{value:T.Color}};
const GRAIN={value:null as T.Texture|null};
/** Leather and plastic from close by: a small grain, the same everywhere, that a picture of the whole cabin has no room for. */
function grain(){
  if(GRAIN.value)return GRAIN;const n=128,h=new Float32Array(n*n);let s=77;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  for(let k=0;k<1500;k++){const x=r()*n,y=r()*n,q=2.2+r()*2.6;for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){const d=Math.hypot(i,j)/q;if(d<1){const p=((Math.floor(y)+j+n)%n)*n+(Math.floor(x)+i+n)%n;h[p]=Math.max(h[p]!,Math.sqrt(1-d*d)*(.6+.4*r()));}}}
  const d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const g=(a:number,b:number)=>h[((b+n)%n)*n+(a+n)%n]!,i=(y*n+x)*4;d[i]=128+(g(x-1,y)-g(x+1,y))*110;d[i+1]=128+(g(x,y-1)-g(x,y+1))*110;d[i+2]=h[y*n+x]!*255;d[i+3]=255;}
  const t=new T.DataTexture(d,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;GRAIN.value=t;return GRAIN;
}
/** Under a roof: the lights of the scene know nothing of the bodywork, so what sits inside takes only a part of them and has a small lamp of its own. */
export function shade(m:T.MeshStandardMaterial,u:Shared,cabin=false){
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uOutside:u.outside,uLamp:u.lamp,uLampColor:u.lampColor});
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uOutside;uniform vec3 uLamp,uLampColor;')
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        reflectedLight.directDiffuse=min(reflectedLight.directDiffuse,vec3(3.))*uOutside;reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.6))*uOutside*.25;reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*uOutside+diffuseColor.rgb*uLampColor*1.6;reflectedLight.indirectSpecular*=uOutside*.5;
        {vec3 to=(viewMatrix*vec4(uLamp,1.)).xyz+vViewPosition;float dd=dot(to,to);vec3 l=to/sqrt(dd);float k=max(dot(normal,l)*.8+.2,0.)/(dd+.16);
         reflectedLight.directDiffuse+=diffuseColor.rgb*uLampColor*k;
         reflectedLight.directSpecular+=uLampColor*k*.05*pow(max(dot(normal,normalize(l+normalize(vViewPosition))),0.),24.)*(1.-roughnessFactor);}`);
    if(cabin){
      sh.uniforms.uGrainMap=grain();
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBody,vBodyN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBody=position;vBodyN=normal;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBody,vBodyN;uniform sampler2D uGrainMap;')
        .replace('#include <map_fragment>',`#include <map_fragment>
          /* black plastic is never as black as the model has it: dust and the sheen of the grain lift it */
          {float l=dot(diffuseColor.rgb,vec3(.333));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*pow(max(l,1e-4),-.38)*.42+vec3(.013,.0133,.0135),smoothstep(.45,.0,l));}`)
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=smoothstep(.06,.25,dot(diffuseColor.rgb,vec3(.333)));')
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          {vec3 a=abs(vBodyN);vec2 q=a.y>a.x&&a.y>a.z?vBody.xz:a.x>a.z?vBody.zy:vBody.xy;vec2 g=(texture2D(uGrainMap,q*26.).xy-.5)*2.*smoothstep(1.7,.35,length(vViewPosition))*smoothstep(.25,.5,roughnessFactor);
           vec3 dx=normalize(dFdx(-vViewPosition)),dy=normalize(cross(normal,dx));normal=normalize(normal+(dx*g.x+dy*g.y)*.22);}`);
    }
  };
  m.customProgramCacheKey=()=>cabin?'film-cabin':'film-arms';
}

type Pivot={o:T.Group;at:T.Vector3};
export class FilmCar{
  readonly root=new T.Group();
  /** 0..1, left and right headlight; tail light */
  readonly lights={left:1,right:1,tail:.35,hazard:0};
  readonly shared:Shared={outside:{value:.12},lamp:{value:v(0,0,0)},lampColor:{value:new T.Color(0,0,0)}};
  private readonly crush={inv:{value:new T.Matrix4()},plane:{value:new T.Vector4(0,0,1,99)},amount:{value:0}};
  private readonly pivots:Partial<Record<'LF'|'RF'|'LB'|'RB'|'steer'|'trunk'|'door'|'wiper',Pivot>>={};
  private readonly heads:T.MeshStandardMaterial[]=[];private readonly tails:T.MeshStandardMaterial[]=[];
  private readonly flares:T.Sprite[]=[];private readonly beams:T.Mesh[]=[];
  readonly spots:T.SpotLight[]=[];
  /** instruments and looking glasses: only the car we sit in has them */
  readonly dash?:Dash;readonly glasses:{mesh:T.Mesh;bend:number;aim:T.Vector3}[]=[];

  constructor(kit:CarKit,opt:{plane?:{n:[number,number,number];from:number};flare:T.Texture;far?:boolean;spots?:number}){
    if(opt.plane)this.crush.plane.value.set(...opt.plane.n,opt.plane.from);
    const mesh=(from:T.Object3D,name:string)=>from.getObjectByName(name) as T.Mesh|undefined,far=opt.far?'_far':'';
    const cabin=(mesh(kit.inside,'in')!.material as T.MeshStandardMaterial).clone();cabin.envMapIntensity=.35;shade(cabin,this.shared,true);
    const body=this.body((mesh(kit.outside,'out')!.material as T.MeshStandardMaterial).clone()),lamp=(list:T.MeshStandardMaterial[])=>{const m=this.body((mesh(kit.outside,'out')!.material as T.MeshStandardMaterial).clone());m.emissive.set(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=0;list.push(m);return m;};
    const pane=new T.MeshStandardMaterial({color:0x0a1114,transparent:true,opacity:.10,roughness:.06,metalness:0,envMapIntensity:1.2,depthWrite:false});this.fold(pane);
    const put=(from:T.Object3D,name:string,material:T.Material,to:T.Object3D=this.root,at?:T.Vector3)=>{const m=mesh(from,name);if(!m)return;const c=new T.Mesh(m.geometry,material);c.frustumCulled=false;if(at)c.position.copy(m.position).sub(at);else c.position.copy(m.position);to.add(c);if(material===pane)c.renderOrder=6;return c;};
    const right=mesh(kit.inside,'door_r');if(right)put(kit.inside,'door_r',cabin);
    const pivot=(k:keyof FilmCar['pivots'],at:T.Vector3)=>{const o=new T.Group();o.position.copy(at);this.root.add(o);this.pivots[k]={o,at:at.clone()};return o;};
    const O=kit.outside,I=kit.inside;
    put(O,'out'+far,body);put(O,'glass',pane);put(O,'heads',lamp(this.heads));put(O,'tails',lamp(this.tails));put(I,'in',cabin);
    {const g=pivot('steer',mesh(I,'steer')!.position);g.scale.setScalar(WHEEL_GROW);put(I,'steer',cabin,g,mesh(I,'steer')!.position);}
    {const at=mesh(O,'door_out')!.position,g=pivot('door',at);put(O,'door_out'+far,body,g,at);put(I,'door_in',cabin,g,at);put(O,'glass_door',pane,g,at);const m=!far&&put(I,'mirror_l',body,g,at);if(m)this.glasses.push({mesh:m,bend:1.5,aim:v(.13,-.05,-1).normalize()});}
    {const at=mesh(O,'trunk')!.position,g=pivot('trunk',at);put(O,'trunk'+far,body,g,at);put(O,'glass_trunk',pane,g,at);}
    if(!far){const at=mesh(O,'wiper')!.position;put(O,'wiper',body,pivot('wiper',at),at);const mid=put(I,'mirror_mid',body);if(mid)this.glasses.unshift({mesh:mid,bend:1,aim:v(-.02,-.03,-1).normalize()});const right=put(I,'mirror_r',body);if(right)this.glasses.push({mesh:right,bend:1.6,aim:v(-.15,-.05,-1).normalize()});
      this.dash=new Dash();const d=new T.MeshStandardMaterial({color:0x111111,roughness:.18,emissive:0xffffff,emissiveMap:this.dash.texture,emissiveIntensity:.5,envMapIntensity:.25});put(I,'dash',d);this.panel=d;}
    for(const k of ['LF','RF','LB','RB'] as const){const g=pivot(k,AXLES[k]),m=put(O,'wheel'+far,body,g,mesh(O,'wheel')!.position);if(m&&k[0]==='R')m.rotation.y=Math.PI;}
    // the number: the same on every car of this film
    {const m=this.plates=new T.MeshStandardMaterial({map:plateTexture(),roughness:.45,emissive:0xffffff,emissiveIntensity:0});m.emissiveMap=m.map;this.fold(m);const skin=mesh(kit.outside,'out')!;
      for(const [y,way] of [[.50,1],[.66,-1]] as const){const lid=way<0?mesh(kit.outside,'trunk'):undefined,z=Math.max(...[skin,lid].flatMap(b=>{if(!b)return[];const at=plateAt(b,y-b.position.y,way);return at===undefined?[]:[(at+b.position.z)*way];}),-9);if(z<0)continue;const q=new T.Mesh(plateShape(),m);q.position.set(0,y,z*way);if(way<0)q.rotation.y=Math.PI;q.frustumCulled=false;this.root.add(q);}}
    // the light of the lamps: seen from outside as a glow and a cone in the rain
    for(const s of [1,-1]){
      const f=new T.Sprite(new T.SpriteMaterial({map:opt.flare,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,color:0xdfeaff}));f.position.copy(raw(s*.56,.10,1.60));f.scale.setScalar(.9);this.root.add(f);this.flares.push(f);
      const b=new T.Mesh(cone(),beam());b.position.copy(raw(s*.56,.10,1.52));b.rotation.x=.045;this.root.add(b);this.beams.push(b);
      const r=new T.Sprite(new T.SpriteMaterial({map:opt.flare,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,color:0xff2210}));r.position.copy(raw(s*.60,.16,-1.63));r.scale.setScalar(.55);this.root.add(r);this.flares.push(r);
    }
    for(let i=0;i<(opt.spots??2);i++){const s=opt.spots===1?0:i?-1:1,l=new T.SpotLight(0xe2ebf4,0,95,.36,1,1.05);l.position.copy(raw(s*.56,.10,1.66));l.target.position.copy(raw(s*.75,-.95,30));this.root.add(l,l.target);this.spots.push(l);}
    const c=document.createElement('canvas');c.width=64;c.height=128;const g=c.getContext('2d')!,img=g.createImageData(64,128);
    for(let y=0;y<128;y++)for(let x=0;x<64;x++){const a=Math.max(0,Math.abs(x-31.5)/32-.45)/.55,b=Math.max(0,Math.abs(y-63.5)/64-.70)/.30,d=Math.min(1,Math.hypot(a,b));img.data[(y*64+x)*4+3]=215*(1-d*d*(3-2*d));}
    g.putImageData(img,0,0);
    const blob=new T.Mesh(new T.PlaneGeometry(2.25,4.7).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),color:0,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
    blob.position.set(0,.085,-.03);blob.renderOrder=1;this.root.add(blob);
  }

  /** the dashboard's own light */
  panel?:T.MeshStandardMaterial;
  /** the numbers have their own small lamps */
  readonly plates!:T.MeshStandardMaterial;
  private body(m:T.MeshStandardMaterial){m.envMapIntensity=1.1;this.fold(m);return m;}
  private fold(m:T.MeshStandardMaterial){
    const u=this.crush;m.customProgramCacheKey=()=>'film-body';
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{uCarInv:u.inv,uPlane:u.plane,uCrush:u.amount});
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uCarInv;uniform vec4 uPlane;uniform float uCrush;varying float vFold;')
        .replace('#include <begin_vertex>',`#include <begin_vertex>
        vFold=0.;
        if(uCrush>.001){
          /* what stood within reach of the blow is pressed together behind the plane, and buckles up and out as sheet metal does */
          mat4 mm=uCarInv*modelMatrix;vec3 c=(mm*vec4(transformed,1.)).xyz;float zone=.62,edge=uPlane.w-uCrush-zone,q=dot(c,uPlane.xyz)-edge;
          if(q>0.){
            float full=zone+uCrush,k=clamp(q/full,0.,1.);vFold=smoothstep(.0,.35,k)*min(1.,uCrush*3.);
            float w=sin(c.x*13.+c.y*5.)*.5+sin(c.y*19.-c.x*7.+1.7)*.3+sin(c.x*31.+c.z*23.)*.2;
            float gone=uCrush*k*k*(1.15-.15*k);vec3 mv=-uPlane.xyz*(gone+max(0.,q-full));
            mv-=uPlane.xyz*(w*.5+.5)*.10*uCrush*k*2.;
            float top=smoothstep(.62,.95,c.y);mv.y+=uCrush*(top*.36*sin(k*3.1416)-.10*(1.-top)*k)+w*.05*vFold;mv.x+=sign(c.x)*uCrush*.10*sin(k*3.1416)*smoothstep(.45,.8,abs(c.x));
            transformed+=inverse(mat3(mm))*mv;
          }
        }`);
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFold;')
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(vFold>.01){vec3 face=normalize(cross(dFdx(-vViewPosition),dFdy(-vViewPosition)));if(dot(face,normal)<0.)face=-face;normal=normalize(mix(normal,face,min(1.,vFold*1.3)));}')
        .replace('#include <map_fragment>',`#include <map_fragment>
          {float l=dot(diffuseColor.rgb,vec3(.333));diffuseColor.rgb+=vec3(.007,.0072,.0074)*smoothstep(.03,.0,l);}`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.62,vFold*.7);');
    };
  }

  /** steering wheel angle in radians, + to the left */
  static wheelAngle(steer:number){return Math.max(-7,Math.min(7,steer*15));}

  pose(p:Pose,extra:{t:number;wheel?:number;trunk?:number;door?:number;wiper?:number}){
    this.root.position.set(...p.p);this.root.quaternion.set(...p.q);
    const y=v(0,1,0),x=v(1,0,0),P=this.pivots,set=(k:keyof FilmCar['pivots'],axis:T.Vector3,a:number)=>P[k]?.o.quaternion.setFromAxisAngle(axis,a);
    (['LF','RF','LB','RB'] as const).forEach((k,i)=>{
      const w=P[k];if(!w)return;w.o.quaternion.setFromAxisAngle(x,p.spin[i]!);if(i<2)w.o.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(y,p.steer+(i===0?p.crush*.5:0)));
      // the struck wheel is pushed back into its arch
      w.o.position.copy(w.at);w.o.position.y-=p.travel[i]!;if(i===0)w.o.position.z-=p.crush*.32;
    });
    set('steer',COLUMN,extra.wheel??FilmCar.wheelAngle(p.steer));set('trunk',x,extra.trunk??0);set('door',y,extra.door??0);set('wiper',v(0,.71,-.70).normalize(),extra.wiper??0);
    this.crush.amount.value=p.crush;this.root.updateMatrixWorld(true);this.crush.inv.value.copy(this.root.matrixWorld).invert();
    const l=this.lights;
    this.heads.forEach(m=>{m.emissiveIntensity=2.2*Math.max(l.left,l.right);});this.tails.forEach(m=>{m.emissiveIntensity=2.4*l.tail+1.2*l.hazard;});
  }
  /** How the lamps look from where the camera stands: they glare only along their beam. */
  glow(cam:T.Camera,power:number){
    const fw=v(0,0,1).applyQuaternion(this.root.quaternion),to=cam.getWorldPosition(v(0,0,0)).sub(this.root.position),far=to.length(),face=to.normalize().dot(fw),l=this.lights;
    [l.left,l.right].forEach((on,i)=>{
      const k=on*power,front=Math.max(0,face),near=Math.min(1,Math.max(0,(far-2.3)/2));
      const f=this.flares[i*2]!,r=this.flares[i*2+1]!;f.visible=face>.05&&k>.01;f.scale.setScalar((.35+.9*front**3)*(1+far*.022));(f.material as T.SpriteMaterial).opacity=k*(.25+.75*front**2)*near;
      r.visible=face<-.05;r.scale.setScalar(.42*(1+far*.012));(r.material as T.SpriteMaterial).opacity=Math.min(1,l.tail+.8*l.hazard)*Math.min(1,-face*1.4)*.8*near;
      const b=this.beams[i]!;b.visible=k>.01&&near>0;(b.material as T.ShaderMaterial).uniforms.uK!.value=k*.030*near;
    });
  }
  /** Only what is drawn is hidden: a lamp taken out would change the number of lights, and every material of the film would be built again. */
  show(on:boolean){for(const c of this.root.children)if(!(c as T.Light).isLight)c.visible=on;}
  hideBeams(){for(const b of this.beams)b.visible=false;for(const f of this.flares)f.visible=false;}
}
function cone(){const g=new T.CylinderGeometry(.09,2.3,15,20,8,true);g.rotateX(-Math.PI/2);g.translate(0,0,7.5);return g;}
function beam(){return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{uK:{value:0}},
  vertexShader:'varying vec3 vN,vP;varying float vZ;void main(){vZ=position.z/15.;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader:'varying vec3 vN,vP;varying float vZ;uniform float uK;void main(){float f=abs(dot(normalize(vN),normalize(vP)));float a=pow(clamp(f,0.,1.),3.)*pow(clamp(1.-vZ,0.,1.),2.4)*smoothstep(.0,1.2,length(vP));gl_FragColor=vec4(vec3(.80,.90,1.)*a*uK,1.);}'});}
