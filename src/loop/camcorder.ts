import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';
import {Driver} from '../film/driver';

/**
 * The camera he films with, held up in his right hand while the button is down. It is drawn over the finished world, in a small scene of its own,
 * so it neither goes into walls nor smears when he turns; its screen shows the very picture that lies behind it, as the camera sees it: grey and
 * better in the dark than his eyes.
 */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ease=(x:number)=>x*x*(3-2*x),FOV=28;
/** where the camera is, in front of the eyes: down on the left, and held up */
const LOW={p:V(-.21,-.255,-.37),r:new T.Euler(.42,.45,.62)},MID=V(-.150,-.055,-.40),UP={p:V(.063,-.050,-.322),r:new T.Euler(.0,.045,.012)};
/** the middle of the window of the screen, in the model */
const GLASS={at:V(.0930,.0540,.0379),w:.0885,h:.0505};
export type Signs={charge:number;rec:number;pulse:number;/** the word for the pulse in the player's language */word:string};
export class Camcorder{
  /** the button is down */want=false;/** 0 down .. 1 before the eyes */k=0;signs:Signs={charge:100,rec:0,pulse:0,word:'ПУЛЬС'};motion=true;/** the computer hardly keeps up: its edges are drawn without smoothing */cheap=false;
  readonly ready:Promise<void>;private readonly scene=new T.Scene();private readonly cam=new T.PerspectiveCamera(FOV,1,.02,4);private readonly body=new T.Group();private driver?:Driver;
  private readonly sky=new T.HemisphereLight(0xffffff,0x6b6458,0);private readonly bounce=new T.DirectionalLight(0xfff0dc,0);private readonly glow=new T.PointLight(0xc4d4e6,0,.9,2);
  private rt?:T.WebGLRenderTarget;private readonly glass:T.ShaderMaterial;private readonly back:FullScreenQuad;private readonly paper=document.createElement('canvas');private readonly marks:T.CanvasTexture;private shown='';
  private t=0;private yaw=0;private pitch=0;private readonly lag=V();private readonly lagV=V();private stride=0;private readonly e=new T.Euler();private readonly q0=new T.Quaternion();private readonly q1=new T.Quaternion();
  constructor(private readonly r:T.WebGLRenderer,private readonly samples:number=2,base='./'){
    this.paper.width=704;this.paper.height=402;this.marks=new T.CanvasTexture(this.paper);this.marks.colorSpace=T.NoColorSpace;
    this.glass=new T.ShaderMaterial({uniforms:{tH:{value:null},tM:{value:this.marks},uEx:{value:1},uT:{value:0},uOn:{value:1},uCut:{value:new T.Vector2(.8,.8)}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 q;uniform sampler2D tH,tM;uniform float uEx,uT,uOn;uniform vec2 uCut;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 u=.5+(q-.5)*uCut,d=uCut/vec2(520.,300.);vec3 c=(texture2D(tH,u).rgb*2.+texture2D(tH,u+d).rgb+texture2D(tH,u-d).rgb+texture2D(tH,u+vec2(d.x,-d.y)).rgb+texture2D(tH,u+vec2(-d.x,d.y)).rgb)/6.;
 float L=dot(c,vec3(.36,.52,.12))*uEx;L=1.-exp(-L*1.7);L=pow(max(L,0.),.66);
 vec2 g=floor(q*vec2(520.,300.));L+=(h(g+fract(uT*7.13)*91.)-.5)*mix(.13,.03,smoothstep(0.,.5,L));L*=.95+.05*sin(q.y*300.*3.14159);L*=1.-.45*smoothstep(.25,.75,length((q-.5)*vec2(1.,.8)));
 vec3 o=max(L,0.)*vec3(.76,.81,.86)*.50+vec3(.006,.008,.010);vec4 m=texture2D(tM,q);o=mix(o*uOn,m.rgb*m.rgb*.95,m.a);
 // the sheen of the glass over it
 o+=vec3(.010,.012,.014)*smoothstep(.55,.0,abs(q.x*.7+q.y-1.15));gl_FragColor=vec4(o*1.25/uEx,1.);}`});
    this.back=new FullScreenQuad(new T.ShaderMaterial({uniforms:{tH:{value:null},uK:{value:0},uPx:{value:new T.Vector2()}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 q;uniform sampler2D tH;uniform float uK;uniform vec2 uPx;
void main(){vec3 c=texture2D(tH,q).rgb;if(uK>.001){vec3 s=c;for(int i=0;i<4;i++){float a=float(i)*2.39996;s+=texture2D(tH,q+vec2(cos(a),sin(a))*uPx*sqrt(float(i)+.6)*1.35*uK).rgb;}c=s/5.*(1.-.42*uK);}gl_FragColor=vec4(c,1.);}`}));
    this.scene.add(this.sky,this.bounce,this.bounce.target,this.body);this.bounce.position.set(-.5,1,-.35);this.body.add(this.glow);this.glow.position.copy(GLASS.at).add(V(0,0,-.07));
    const l=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    this.ready=Promise.all([l.loadAsync(`${base}assets/loop/props/cam.glb`),l.loadAsync(`${base}assets/iso/viewmodel-9.glb`)]).then(([c,a])=>{
      const turn=new T.Group();turn.rotation.y=Math.PI;turn.add(c.scene);this.body.add(turn);c.scene.traverse(o=>{o.frustumCulled=false;const m=(o as T.Mesh).material as T.MeshStandardMaterial|undefined;if(m)m.color.setScalar(1.75);});
      const g=new T.Mesh(new T.PlaneGeometry(GLASS.w,GLASS.h),this.glass);g.position.copy(GLASS.at);g.rotation.y=Math.PI;g.frustumCulled=false;turn.add(g);this.glow.position.set(-GLASS.at.x,GLASS.at.y,-GLASS.at.z+.05);
      this.driver=new Driver(a.scene,(m,skin)=>{m.envMapIntensity=0;if(skin)m.color.setRGB(.40,.60,.72);else m.color.setScalar(1.6);});this.scene.add(this.driver.root);
    }).catch(e=>{console.warn('camera in the hand is missing',e);});
  }
  get on(){return this.k>0&&!!this.driver;}
  /** light: how bright the place is; lamp: how much of his lamp comes back from what is before him */
  update(dt:number,eye:{yaw:number;pitch:number;speed:number},light:T.Color,lamp:number){
    this.t+=dt;const to=this.want&&this.driver?1:0;this.k=to>this.k?Math.min(1,this.k+dt/.62):Math.max(0,this.k-dt/.42);
    const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),dy=wrap(eye.yaw-this.yaw),dp=eye.pitch-this.pitch;this.yaw=eye.yaw;this.pitch=eye.pitch;if(!this.on)return;
    // it comes a little after the eyes, as a thing with weight does
    const s=Math.max(dt,1e-3),goal=V(T.MathUtils.clamp(dy/s*.006,-.016,.016),T.MathUtils.clamp(-dp/s*.005,-.012,.012),0);
    for(let n=2;n--;){const h=Math.min(dt,.05)/2;this.lagV.addScaledVector(goal.clone().sub(this.lag),h*170).multiplyScalar(Math.exp(-h*17));this.lag.addScaledVector(this.lagV,h);}
    this.stride+=dt*Math.min(eye.speed,3)*3.1;const w=this.motion?Math.min(1,eye.speed/1.6):0,k=ease(this.k),b=this.body;
    b.position.copy(LOW.p).multiplyScalar((1-k)*(1-k)).addScaledVector(MID,2*k*(1-k)).addScaledVector(UP.p,k*k).add(this.lag);
    b.position.x+=.0016*w*Math.sin(this.stride);b.position.y+=.0022*w*Math.abs(Math.cos(this.stride))+(this.motion?.0011*Math.sin(this.t*1.3):0);
    b.quaternion.slerpQuaternions(this.q0.setFromEuler(LOW.r),this.q1.setFromEuler(UP.r),ease(Math.min(1,this.k*1.12)));this.e.set(this.lag.y*1.6,-this.lag.x*2.2,-this.lag.x*1.4+(this.motion?.006*Math.sin(this.t*.9)+.007*w*Math.sin(this.stride):0));b.quaternion.multiply(this.q1.setFromEuler(this.e));b.updateMatrixWorld(true);
    this.sky.color.copy(light).addScalar(.030);this.sky.intensity=5;this.bounce.intensity=lamp*2.6;this.glow.intensity=this.signs.charge>0?.0034*Math.max(.2,k):0;
    this.hold();this.draw();
  }
  readonly grip=HAND;private readonly face=new T.Matrix4().makeRotationY(Math.PI);
  /** The hand goes through the strap: the palm lies on the right side, the fingers over the upper edge, the thumb behind. */
  private hold(){
    const d=this.driver!,m=this.body.matrixWorld,at=(v:T.Vector3)=>{const p=v.clone().applyMatrix4(m);return V(-p.x,p.y,-p.z);},way=(v:T.Vector3)=>{const p=v.clone().transformDirection(m);return V(-p.x,p.y,-p.z);};
    d.pose(this.face,V(0,-.24,-.02),{r:{at:at(this.grip.at),along:way(this.grip.along),palm:way(this.grip.palm),grip:this.grip.grip}});
  }
  /** what is written on the screen; drawn again only when it has changed */
  private draw(){
    const s=this.signs,blink=Math.floor(this.t*1.4)%2===0,p=(n:number)=>String(Math.floor(n)).padStart(2,'0'),dead=s.charge<=0,time=`${p(s.rec/3600)}:${p(s.rec/60%60)}:${p(s.rec%60)}`,id=[Math.ceil(s.charge),time,s.pulse,blink,s.word].join('|');if(id===this.shown)return;this.shown=id;
    const g=this.paper.getContext('2d')!,W=704,H=402;g.clearRect(0,0,W,H);this.glass.uniforms.uOn!.value=dead?0:1;this.marks.needsUpdate=true;g.fillStyle=g.strokeStyle='#e9ebe6';g.textBaseline='middle';g.shadowColor='#000';g.shadowBlur=9;
    if(dead){if(blink){g.lineWidth=4;g.strokeRect(W/2-46,H/2-20,84,40);g.fillRect(W/2+40,H/2-9,8,18);}return;}
    g.font='25px "Gate Mono",monospace';g.lineWidth=3;g.strokeRect(28,25,46,22);g.fillRect(76,31,5,10);const c=Math.ceil(s.charge/25);if(s.charge>24||blink)for(let i=0;i<c;i++)g.fillRect(32+i*10,29,8,14);g.fillText(Math.round(s.charge)+'%',92,37);
    g.textAlign='right';g.fillText(time,W-26,37);g.textAlign='left';g.fillText('REC',W/2-16,37);if(blink){g.fillStyle='#d23a2a';g.beginPath();g.arc(W/2-34,36,9,0,7);g.fill();g.fillStyle='#e9ebe6';}
    g.fillText('SP',28,H-36);if(s.pulse>0){g.textAlign='right';g.fillText(`${s.word} ${s.pulse}`,W-26,H-36);g.textAlign='left';}
    g.lineWidth=2.5;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){const X=W/2+x*62,Y=H/2+y*42;g.beginPath();g.moveTo(X-x*18,Y);g.lineTo(X,Y);g.lineTo(X,Y-y*18);g.stroke();}
  }
  /** the finished picture of the world goes in, the same with the camera before it comes out */
  over(from:T.WebGLRenderTarget,w:number,h:number):T.WebGLRenderTarget{
    if(!this.on)return from;const world=from.texture;const r=this.r,f=r.getRenderTarget(),auto=r.autoClear;
    const n=this.cheap?0:this.samples;if(this.rt&&this.rt.samples!==n&&this.k<.1){this.rt.dispose();this.rt=undefined;}this.rt??=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:n});if(this.rt.width!==w||this.rt.height!==h)this.rt.setSize(w,h);
    if(this.cam.aspect!==w/h){this.cam.aspect=w/h;this.cam.updateProjectionMatrix();}
    const b=(this.back.material as T.ShaderMaterial).uniforms,u=this.glass.uniforms,A=w/h,a=GLASS.w/GLASS.h;b.tH!.value=u.tH!.value=world;b.uK!.value=ease(this.k);b.uPx!.value.set(1/h/A,1/h).multiplyScalar(Math.max(1,h/720));u.uEx!.value=Math.max(.05,r.toneMappingExposure);u.uT!.value=this.t%50;u.uCut!.value.set(.82*Math.min(1,a/A),.82*Math.min(1,A/a));
    r.autoClear=false;r.setRenderTarget(this.rt);r.clear();this.back.render(r);r.render(this.scene,this.cam);r.setRenderTarget(f);r.autoClear=auto;return this.rt;
  }
  /** one picture that nobody sees, so that nothing is built when he raises it for the first time */
  warm(from:T.WebGLRenderTarget){const k=this.k;this.k=.99;if(this.on){this.sky.intensity=5;this.over(from,from.width,from.height);}this.k=k;}
  dispose(){this.rt?.dispose();this.marks.dispose();this.glass.dispose();this.back.dispose();}
}
/** the wrist and the hand, in the frame of the camera held before the eyes (x right, y up, -z forward) */
export const HAND={at:V(.091,.027,.064),along:V(-.34,.46,-.82).normalize(),palm:V(-.84,-.50,-.10).normalize(),grip:.55};
