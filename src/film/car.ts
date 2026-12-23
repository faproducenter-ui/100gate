import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {MeshoptSimplifier} from '../vendor/meshopt_simplifier.module.js';
import {CAR,type Pose} from './motion';

/** A car of the film: the supplied hatchback on the wheels, springs and dents that the crash solver gives it. Its frame: ground between the axles, +z forward, +x left. */
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** a point given in the model's own units, in the car's frame */
export const raw=(x:number,y:number,z:number)=>v(x*CAR.scale,y*CAR.scale+CAR.lift,z*CAR.scale);
/** the axle of the steering wheel toward the driver, and the way up along the wheel */
export const COLUMN=v(0,.388,-.922).normalize(),RIM_UP=v(0,.922,.388).normalize(),HUB=raw(.335,.197,.447),WHEEL_GROW=1.22,RIM=.121*CAR.scale*WHEEL_GROW;

/**
 * The model comes as two hundred small pieces. Everything that never moves against its neighbours is joined into one mesh per material, in the
 * car's own frame, and the pivots that do move keep their place with their axes along the car's: a quarter of the draw calls and no nested turns.
 */
const MOVES={LF:'Left_Front_Tire_Pivot',RF:'Right_Front_Tire_Pivot',LB:'Left_Back_Tire_Pivot',RB:'Right_Back_Tire_Pivot',steer:'Steering_Wheel_Pivot',trunk:'Trunk_Pivot',door:'Left_Front_Door_Pivot001',wiper:'Windshield_wiper_pivot'} as const;
type Move=keyof typeof MOVES;
type Piece={/** what the eye is close to, and the same with fewer triangles for a car seen from outside */geometry:T.BufferGeometry;far:T.BufferGeometry;material:T.MeshStandardMaterial;inside:boolean;wheel:boolean;body:boolean};
export type CarKit={parts:{move?:Move;at:T.Vector3;pieces:Piece[]}[]};
/** Fewer triangles over the same points; error is in metres. */
function thin(g:T.BufferGeometry,share:number,error:number){
  const idx=new Uint32Array(g.index!.array),pos=g.getAttribute('position').array as Float32Array,out=new T.BufferGeometry();
  const [less]=MeshoptSimplifier.simplify(idx,pos,3,Math.max(3,Math.floor(idx.length*share/3)*3),error/MeshoptSimplifier.getScale(pos,3));
  for(const k of ['position','normal','uv'])out.setAttribute(k,g.getAttribute(k));out.setIndex(new T.BufferAttribute(less,1));return out;
}
export async function bakeCar(model:T.Object3D):Promise<CarKit>{
  await MeshoptSimplifier.ready;
  const holder=new T.Group();model.scale.setScalar(CAR.scale);model.position.set(0,CAR.lift,0);holder.add(model);holder.updateMatrixWorld(true);
  const pivots=new Map<T.Object3D,Move>();for(const [k,n] of Object.entries(MOVES)){const o=model.getObjectByName(n);if(o)pivots.set(o,k as Move);}
  const groups=new Map<string,{move?:Move;at:T.Vector3;sort:Omit<Piece,'geometry'|'far'>;list:T.BufferGeometry[]}>(),p=v(0,0,0),nm=new T.Matrix3();
  model.traverse(o=>{
    const mesh=o as T.Mesh;if(!mesh.isMesh||/^Circle_/.test(mesh.name))return;
    let move:Move|undefined,at=v(0,0,0),inside=false;for(let a:T.Object3D|null=mesh;a;a=a.parent){const k=pivots.get(a);if(k&&!move){move=k;a.getWorldPosition(at);}if(a.name==='Car_Interior')inside=true;if(/Door_Pivot/.test(a.name))inside=true;}
    const body=/car_body/.test(mesh.name),wheel=/^[LR][FB]$/.test(move??''),src=mesh.geometry,n=src.getAttribute('position').count,g=new T.BufferGeometry();if(body)inside=false;
    const P=src.getAttribute('position'),N=src.getAttribute('normal'),U=src.getAttribute('uv'),pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2);nm.getNormalMatrix(mesh.matrixWorld);
    for(let i=0;i<n;i++){p.fromBufferAttribute(P,i).applyMatrix4(mesh.matrixWorld).sub(at).toArray(pos,i*3);p.fromBufferAttribute(N,i).applyMatrix3(nm).normalize().toArray(nor,i*3);if(U){uv[i*2]=U.getX(i);uv[i*2+1]=U.getY(i);}}
    g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));
    g.setIndex(src.index?Array.from(src.index.array):Array.from({length:n},(_,i)=>i));
    const material=mesh.material as T.MeshStandardMaterial,key=`${move}|${material.uuid}|${inside}|${body}`;
    (groups.get(key)??groups.set(key,{move,at,sort:{material,inside,wheel,body},list:[]}).get(key)!).list.push(g);
  });
  const parts=new Map<Move|undefined,CarKit['parts'][number]>();
  for(const g of groups.values()){const part=parts.get(g.move)??parts.set(g.move,{move:g.move,at:g.at,pieces:[]}).get(g.move)!;const whole=mergeGeometries(g.list);part.pieces.push({...g.sort,geometry:thin(whole,.35,g.sort.inside?.0012:.003),far:thin(whole,g.sort.inside?.05:.14,g.sort.inside?.03:.012)});for(const x of g.list)x.dispose();}
  return{parts:[...parts.values()]};
}
type Pivot={o:T.Group;at:T.Vector3};
export type Shared={/** how much of the light outside gets into the cabin */outside:{value:number};lamp:{value:T.Vector3};lampColor:{value:T.Color}};
/** Under a roof: the lights of the scene know nothing of the bodywork, so what sits inside takes only a part of them and has a small lamp of its own. */
export function shade(m:T.MeshStandardMaterial,u:Shared,trim=false){
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uOutside:u.outside,uLamp:u.lamp,uLampColor:u.lampColor});
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uOutside;uniform vec3 uLamp,uLampColor;')
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        reflectedLight.directDiffuse=min(reflectedLight.directDiffuse,vec3(3.))*uOutside;reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.6))*uOutside*.25;reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*uOutside+diffuseColor.rgb*uLampColor*1.6;reflectedLight.indirectSpecular*=uOutside*.5;
        {vec3 to=(viewMatrix*vec4(uLamp,1.)).xyz+vViewPosition;float dd=dot(to,to);vec3 l=to/sqrt(dd);float k=max(dot(normal,l)*.8+.2,0.)/(dd+.05);
         reflectedLight.directDiffuse+=diffuseColor.rgb*uLampColor*k;
         reflectedLight.directSpecular+=uLampColor*k*.05*pow(max(dot(normal,normalize(l+normalize(vViewPosition))),0.),24.)*(1.-roughnessFactor);}`);
    // the model's trim runs from pure black to near white: real plastic and cloth at night lie much closer together
    if(trim)sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\ndiffuseColor.rgb=mix(vec3(.05,.052,.055),diffuseColor.rgb,.38);');
  };
  m.customProgramCacheKey=()=>trim?'film-inside':'film-arms';
}

export class FilmCar{
  readonly root=new T.Group();
  /** 0..1, left and right headlight; tail light */
  readonly lights={left:1,right:1,tail:.35,hazard:0};
  readonly shared:Shared={outside:{value:.12},lamp:{value:v(0,0,0)},lampColor:{value:new T.Color(0,0,0)}};
  private readonly crush={inv:{value:new T.Matrix4()},plane:{value:new T.Vector4(0,0,1,99)},amount:{value:0}};
  private readonly pivots:Partial<Record<Move,Pivot>>={};
  private readonly heads:T.MeshStandardMaterial[]=[];private readonly tails:T.MeshStandardMaterial[]=[];
  private readonly flares:T.Sprite[]=[];private readonly beams:T.Mesh[]=[];
  readonly spots:T.SpotLight[]=[];

  constructor(kit:CarKit,opt:{paint:number;plane?:{n:[number,number,number];from:number};flare:T.Texture;far?:boolean;spots?:number}){
    if(opt.plane)this.crush.plane.value.set(...opt.plane.n,opt.plane.from);
    const made=new Map<string,T.MeshStandardMaterial>();
    for(const part of kit.parts){
      const g=new T.Group();g.position.copy(part.at);if(part.move==='steer')g.scale.setScalar(WHEEL_GROW);this.root.add(g);if(part.move)this.pivots[part.move]={o:g,at:part.at};
      for(const k of part.pieces){const key=`${k.material.uuid}|${k.inside}|${k.wheel}|${k.body}`,mat=made.get(key)??made.set(key,this.material(k,opt.paint)).get(key)!,mesh=new T.Mesh(opt.far?k.far:k.geometry,mat);mesh.frustumCulled=false;if(mat.transparent)mesh.renderOrder=6;g.add(mesh);}
    }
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

  private material(k:Piece,paint:number){
    const u=this.crush;
    const fold=(sh:{vertexShader:string;fragmentShader:string;uniforms:Record<string,unknown>})=>{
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
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.62,vFold*.7);diffuseColor.rgb*=1.-.35*vFold;');
    };
    const s=k.material.clone(),name=(s.name||'').toLowerCase();
    if(s.transparent){s.depthWrite=false;s.opacity=.10;s.map=null;s.color.set(0x0a1114);s.emissive.set(0);s.roughness=.06;s.metalness=0;s.envMapIntensity=1.2;return s;}
    if(name==='headlights')this.heads.push(s);else if(name==='rear_light')this.tails.push(s);
    if(k.inside){s.roughness=Math.max(.62,s.roughness);s.metalness=Math.min(.2,s.metalness);s.envMapIntensity=.25;if(name==='panel'&&s.map){s.emissive.set(0xffffff);s.emissiveMap=s.map;s.emissiveIntensity=.16;}s.normalScale.setScalar(.35);shade(s,this.shared,true);return s;}
    if(k.body){s.map=null;s.color.set(paint);s.roughness=.34;s.metalness=.35;s.envMapIntensity=1.5;}
    else{if(s.emissive.getHex()===0)s.color.multiplyScalar(k.wheel?.5:.35);s.roughness=Math.max(.45,s.roughness);s.envMapIntensity=.8;}
    if(!k.wheel){s.onBeforeCompile=fold;s.customProgramCacheKey=()=>'film-body';}
    return s;
  }

  /** steering wheel angle in radians, + to the left */
  static wheelAngle(steer:number){return Math.max(-1.9,Math.min(1.9,steer*8));}

  pose(p:Pose,extra:{t:number;wheel?:number;trunk?:number;door?:number;wiper?:number}){
    this.root.position.set(...p.p);this.root.quaternion.set(...p.q);
    const y=v(0,1,0),x=v(1,0,0),P=this.pivots,set=(k:Move,axis:T.Vector3,a:number)=>P[k]?.o.quaternion.setFromAxisAngle(axis,a);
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
      const b=this.beams[i]!;b.visible=k>.01&&near>0;(b.material as T.ShaderMaterial).uniforms.uK!.value=k*.075*near;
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
