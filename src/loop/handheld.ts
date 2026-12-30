import * as T from 'three';
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';
import {W as SW,H as SH,paint,type Show} from './scanner';
import {char} from './charm';
/**
 * What he holds before him: the instrument on the left, the cross on the right. No hands are seen, the lower edge of a thing is always outside the picture.
 * Drawn over the finished world in a small scene of its own (as the camera, camcorder.ts): it cannot go into a wall and does not smear when he turns.
 */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ease=(x:number)=>x*x*(3-2*x),go=(k:number,to:boolean,dt:number,i:number,o:number)=>to?Math.min(1,k+dt/i):Math.max(0,k-dt/o),D=Math.PI/180;
type Pose={p:T.Vector3;q:T.Quaternion};const pose=(x:number,y:number,z:number,rx:number,ry:number,rz:number):Pose=>({p:V(x,y,-z),q:new T.Quaternion().setFromEuler(new T.Euler(rx*D,ry*D,rz*D,'YXZ'))});
export const PHONE={calm:pose(-.24,-.17,.42,-14,18,3),use:pose(0,-.045,.235,0,0,0),off:pose(-.30,-.50,.40,-50,30,14)};
export const CROSS={calm:pose(.22,-.20,.45,-6,-10,-12),use:pose(.05,-.05,.50,0,0,0),off:pose(.27,-.52,.42,-40,-16,-34)};
/** what the picture round a thing loses when he looks into the instrument */
const SMOKE=7;
export type Wish={phone:boolean;/** into the face */near:boolean;cross:boolean;/** held out */show:boolean;/** both down: a heavy thing, the computer, the bag */away:boolean;/** he runs or crouches */low:boolean;/** metres to what is before him */wall:number};
export class Handheld{
  wish:Wish={phone:false,near:false,cross:false,show:false,away:false,low:false,wall:9};screen?:()=>Show;motion=true;cheap=false;/** seconds the wood smoulders, times it has worked, how it trembles 0..1 */rest=0;burnt=0;shake=0;
  /** how far each is out and in use, 0..1 */phone=0;near=0;cross=0;show=0;/** pictures painted on the glass: for the measurements */painted=0;
  private readonly scene=new T.Scene();private readonly cam=new T.PerspectiveCamera(60,1,.02,3);private readonly P=new T.Group();private readonly C=new T.Group();private readonly sensor:T.Object3D;private readonly sky=new T.HemisphereLight(0xffffff,0x6b6458,0);private readonly bounce=new T.DirectionalLight(0xfff0dc,0);private readonly glow=new T.PointLight(0xffffff,0,1.2,2);
  private readonly puff=new T.Vector3();private readonly haze=new T.Color();private readonly paper=document.createElement('canvas');private readonly tex:T.CanvasTexture;private readonly glass:T.ShaderMaterial;private readonly back:FullScreenQuad;private rt?:T.WebGLRenderTarget;private readonly burn={uChar:{value:0},uGlow:{value:0},uTm:{value:0}};private readonly smoke:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
  private t=0;private clock=0;private yaw=0;private pitch=0;private stride=0;private lowK=0;private wallK=0;private readonly lag=V();private readonly lagV=V();private readonly goal=V();private readonly q=new T.Quaternion();private readonly e=new T.Euler();private readonly a=V();
  constructor(private readonly r:T.WebGLRenderer,models:{scanner:T.Object3D;cross:T.Object3D},private readonly samples=2){
    this.paper.width=SW;this.paper.height=SH;this.tex=new T.CanvasTexture(this.paper);this.tex.colorSpace=T.SRGBColorSpace;this.tex.anisotropy=8;
    // the world has dressed these for rain and fog; in the hand they are plain
    const plain=(src:T.Object3D,n:string)=>{const m=src.getObjectByName(n) as T.Mesh,a=m.material as T.MeshStandardMaterial,o=new T.Mesh(m.geometry,new T.MeshStandardMaterial({map:a.map,normalMap:a.normalMap,roughnessMap:a.roughnessMap,metalnessMap:a.metalnessMap,normalScale:a.normalScale.clone(),metalness:Math.min(a.metalness,.6),roughness:1,envMapIntensity:0}));o.position.copy(m.position);o.quaternion.copy(m.quaternion);o.scale.copy(m.scale);o.frustumCulled=false;return o;};
    this.sensor=plain(models.scanner,'sensor');{const g=plain(models.scanner,'glass'),m=g.material as T.MeshStandardMaterial;m.roughnessMap=m.metalnessMap=null;m.metalness=0;m.roughness=1;this.P.add(plain(models.scanner,'scanner'),g,this.sensor);}for(const o of this.P.children)((o as T.Mesh).material as T.MeshStandardMaterial).color.setScalar(1.5);
    this.glass=new T.ShaderMaterial({uniforms:{tS:{value:this.tex},uEx:{value:1},uB:{value:1}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 q;uniform sampler2D tS;uniform float uEx,uB;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec3 c=texture2D(tS,q).rgb;/* breath and fingers on the glass */float f=.5+.5*sin(q.x*9.+sin(q.y*6.)*2.)*sin(q.y*11.+q.x*3.);c*=.90+.10*f;vec2 d=min(q,1.-q);c*=smoothstep(0.,.012,min(d.x,d.y*2.));gl_FragColor=vec4(c*uB*.72/uEx+vec3(.0016,.0018,.0019)*f/uEx,1.);}`});
    const g=new T.Mesh(new T.PlaneGeometry(.066,.137),this.glass);g.position.set(0,-.001,.0055);g.frustumCulled=false;g.renderOrder=2;this.P.add(g);
    const wood=plain(models.cross,'cross'),m=wood.material as T.MeshStandardMaterial;m.color.setScalar(2.6);m.onBeforeCompile=s=>{Object.assign(s.uniforms,this.burn);s.vertexShader='varying vec3 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vL=position;');
      s.fragmentShader=`varying vec3 vL;uniform float uChar,uGlow,uTm;
float h3(vec3 p){p=fract(p*vec3(127.1,311.7,74.7));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}
`+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float nn=n3(vL*vec3(150.,70.,150.))*.6+n3(vL*420.)*.4;float en=max(smoothstep(.045,.110,abs(vL.y)),smoothstep(.026,.064,abs(vL.x)));float bk=en+(nn-.5)*.55-(1.-uChar*1.12);float brn=smoothstep(-.10,.10,bk);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.011,.010)*(1.+nn*2.2),brn*step(.001,uChar));`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 {float rim=smoothstep(.16,0.,abs(bk-.02)),fl=n3(vec3(vL.xy*190.,uTm*1.7))*n3(vL*330.+vec3(0.,uTm*.6,0.));totalEmissiveRadiance+=vec3(1.9,.34,.035)*rim*smoothstep(.12,.55,fl)*uGlow*3.4;}`);};this.C.add(wood);
    const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d')!,gr=x.createRadialGradient(32,32,1,32,32,31);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(.5,'rgba(255,255,255,.2)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);const sm=new T.CanvasTexture(c);
    // all the puffs are one mesh: four corners each, coloured and faded in the points
    {const g=new T.BufferGeometry(),n=SMOKE*4,uv=new Float32Array(n*2),ix:number[]=[];for(let i=0;i<SMOKE;i++){uv.set([0,0,1,0,1,1,0,1],i*8);ix.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);}
      g.setIndex(ix);g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(n*4),4));
      this.smoke=new T.Mesh(g,new T.MeshBasicMaterial({map:sm,transparent:true,depthWrite:false,vertexColors:true}));this.smoke.renderOrder=3;this.smoke.frustumCulled=false;this.smoke.visible=false;this.scene.add(this.smoke);}
    this.scene.add(this.sky,this.bounce,this.bounce.target,this.glow,this.P,this.C);this.bounce.position.set(.4,.7,.6);
    this.back=new FullScreenQuad(new T.ShaderMaterial({uniforms:{tH:{value:null},uK:{value:0},uPx:{value:new T.Vector2()}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 q;uniform sampler2D tH;uniform float uK;uniform vec2 uPx;
void main(){vec3 c=texture2D(tH,q).rgb;if(uK>.001){vec3 s=c;for(int i=0;i<8;i++){float a=float(i)*2.39996;s+=texture2D(tH,q+vec2(cos(a),sin(a))*uPx*sqrt(float(i)+.6)*2.1*uK).rgb;}c=s/9.*(1.-.50*uK);}gl_FragColor=vec4(c,1.);}`}));
  }
  get on(){return this.phone>0||this.cross>0;}
  /** it jumps in his hand: a blow, a landing */
  jolt(v:number){this.lagV.y-=v;}
  update(dt:number,eye:{yaw:number;pitch:number;speed:number},light:T.Color,lamp:number){
    const w=this.wish,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));this.t+=dt;
    this.phone=go(this.phone,w.phone&&!w.away,dt,.35,.25);this.near=go(this.near,w.near&&w.phone&&!w.away&&this.phone>.6,dt,.30,.26);const aside=this.near>.02;
    this.cross=go(this.cross,w.cross&&!w.away&&!aside,dt,.35,.25);this.show=go(this.show,w.show&&w.cross&&!w.away&&!aside&&this.cross>.6,dt,.45,.45);
    const dy=wrap(eye.yaw-this.yaw),dp=eye.pitch-this.pitch;this.yaw=eye.yaw;this.pitch=eye.pitch;if(!this.on)return;
    // a thing in the hand comes forty milliseconds after the eyes, a centimetre and a half at the most
    const s=Math.max(dt,1e-3);this.goal.set(T.MathUtils.clamp(dy/s*.0060,-.015,.015),T.MathUtils.clamp(-dp/s*.0050,-.012,.012),0);
    for(let n=2;n--;){const h=Math.min(dt,.05)/2;this.lagV.addScaledVector(this.a.copy(this.goal).sub(this.lag),h*620).multiplyScalar(Math.exp(-h*34));this.lag.addScaledVector(this.lagV,h);}
    this.stride+=dt*Math.min(eye.speed,4.3)*3.1;this.lowK+=((w.low?1:0)-this.lowK)*Math.min(1,dt*7);this.wallK+=(T.MathUtils.clamp((.62-w.wall)/.35,0,1)-this.wallK)*Math.min(1,dt*10);
    const walk=this.motion?Math.min(1.4,eye.speed/1.6):0,put=(g:T.Group,q:{calm:Pose;use:Pose;off:Pose},out:number,use:number,side:number)=>{
      const o=ease(out),u=ease(use),calm=1-u;g.visible=out>0;if(!g.visible)return;
      g.position.lerpVectors(q.off.p,q.calm.p,o).lerp(q.use.p,u);g.quaternion.slerpQuaternions(q.off.q,q.calm.q,o).slerp(q.use.q,u);
      g.position.x+=this.lag.x*(.35+.65*calm)+.0042*walk*Math.sin(this.stride+side)*(.3+.7*calm);g.position.y+=this.lag.y*(.35+.65*calm)-.0060*walk*Math.abs(Math.cos(this.stride+side))*(.3+.7*calm)-this.lowK*.062*calm+(this.motion?.0016*Math.sin(this.t*1.35+side):0);
      g.position.z+=this.wallK*.10*calm;g.position.y-=this.wallK*.030*calm;
      this.e.set(this.lag.y*1.8,-this.lag.x*2.6,-this.lag.x*1.7+(this.motion?.010*Math.sin(this.t*.9+side):0)+.012*walk*Math.sin(this.stride+side)*calm);g.quaternion.multiply(this.q.setFromEuler(this.e));
    };
    put(this.P,PHONE,this.phone,this.near,0);put(this.C,CROSS,this.cross,this.show,1.7);
    if(this.shake>0&&this.C.visible){const k=this.shake*(this.motion?1:.35),t=this.t;this.C.position.x+=.0030*k*Math.sin(t*71)*Math.sin(t*23);this.C.position.y+=.0026*k*Math.sin(t*83+1);this.C.quaternion.multiply(this.q.setFromEuler(this.e.set(.014*k*Math.sin(t*67),0,.022*k*Math.sin(t*59+2))));}
    this.sky.color.copy(light).addScalar(.020);this.sky.intensity=5;this.bounce.intensity=lamp*2.6;
    const smoulder=this.rest>0?Math.min(1,this.rest/6):0,b=this.burn;b.uChar.value+=(char(this.burnt)-b.uChar.value)*Math.min(1,dt*(this.burnt?.9:9));b.uGlow.value+=(smoulder*(.8+.2*Math.sin(this.t*5.1)*Math.sin(this.t*2.3))-b.uGlow.value)*Math.min(1,dt*4);b.uTm.value=this.t%100;
    this.smoke.visible=smoulder>.02&&this.C.visible;
    if(this.smoke.visible){const P=this.smoke.geometry.getAttribute('position') as T.BufferAttribute,K=this.smoke.geometry.getAttribute('color') as T.BufferAttribute,q=this.puff,c=this.haze.copy(light).multiplyScalar(1.6).addScalar(.012+lamp*.12);
      for(let i=0;i<SMOKE;i++){const k=(this.t*.23+i/SMOKE)%1,a=smoulder*Math.sin(Math.PI*k)*.30,m=i%3-1,r=(.018+.070*k)*Math.SQRT1_2;q.set(m*.050,m?.045:.105,.012).applyQuaternion(this.C.quaternion).add(this.C.position);q.x+=.018*Math.sin(k*5+i*2.1)*k-this.lag.x*k*2;q.y+=k*.16;
        for(let v=0;v<4;v++){const w=i+k+Math.PI*(1.25+v*.5);P.setXYZ(i*4+v,q.x+Math.cos(w)*r,q.y+Math.sin(w)*r,q.z);K.setXYZW(i*4+v,c.r,c.g,c.b,a);}}
      P.needsUpdate=K.needsUpdate=true;}
    // --- the glass
    const show=this.phone>0?this.screen?.():undefined;this.clock-=dt;
    if(show){this.sensor.visible=show.sensor;if(this.clock<=0){this.clock=1/(this.near>.5?15:8);paint(this.paper.getContext('2d')!,show);this.tex.needsUpdate=true;this.painted++;}
      this.glow.color.set(show.app===0?0xffd27a:show.app===1?0xa8dcf2:0xff8a72);this.glow.intensity=show.sensor?.0075*this.phone:.003;this.glow.position.copy(this.P.position);this.glow.position.z+=.09;}else this.glow.intensity=0;
  }
  /** the finished picture of the world goes in, the same with the things before it comes out */
  over(from:T.WebGLRenderTarget,w:number,h:number):T.WebGLRenderTarget{
    if(!this.on)return from;const r=this.r,f=r.getRenderTarget(),auto=r.autoClear,n=this.cheap?0:this.samples;
    if(this.rt&&this.rt.samples!==n&&Math.max(this.phone,this.cross)<.1){this.rt.dispose();this.rt=undefined;}this.rt??=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:n});if(this.rt.width!==w||this.rt.height!==h)this.rt.setSize(w,h);
    if(this.cam.aspect!==w/h){this.cam.aspect=w/h;this.cam.updateProjectionMatrix();}
    const b=(this.back.material as T.ShaderMaterial).uniforms;b.tH!.value=from.texture;b.uK!.value=ease(this.near);b.uPx!.value.set(1/w,1/h).multiplyScalar(Math.max(1,h/720));this.glass.uniforms.uEx!.value=Math.max(.05,r.toneMappingExposure);
    r.autoClear=false;r.setRenderTarget(this.rt);r.clear();this.back.render(r);r.render(this.scene,this.cam);r.setRenderTarget(f);r.autoClear=auto;return this.rt;
  }
  dispose(){this.rt?.dispose();this.tex.dispose();this.glass.dispose();this.back.dispose();}
}
