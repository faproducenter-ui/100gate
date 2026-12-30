import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * The camera he films with, held up in his right hand while the button is down. The hand, the sleeve and the camera are one model, fitted to each
 * other once (scripts/art/loop/handcam), so the fingers cannot come off it. It is drawn over the finished world, in a small scene of its own: it
 * neither goes into walls nor smears when he turns. Its screen shows the very picture that lies behind it, as the camera sees it: grey, better in
 * the dark than his eyes, and with what his eyes do not see (`unseen`).
 */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ease=(x:number)=>x*x*(3-2*x),clamp=T.MathUtils.clamp,FOV=28;
/** Where the model is, in front of the eyes. UP is where it was modelled: the screen in the middle, the hand mostly past the right edge. */
const LOW={p:V(.070,-.205,-.235),r:new T.Euler(.62,-.42,-.34)},MID=V(.040,-.060,-.285),UP={p:V(0,0,-.30),r:new T.Euler(0,0,0)};
/** the lit glass, in the model */
const GLASS={at:V(-.0033,-.0075,.00535),w:.0906,h:.0510};
/** the photograph: the finger goes up, comes down, the blades shut, the frame stays on the screen */
const PRESS={lift:.11,down:.17,shut:.25,stay:1.30};
export type Signs={charge:number;rec:number;pulse:number;/** the word for the pulse in the player's language */word:string;/** photographs taken / that fit; nothing is written without them */shots?:number;room?:number;/** the word for a frame */frame?:string;/** its number: frames that were wiped are not numbered again */next?:number;/** what the focus has caught: the middle on the glass, 0..1 from the left upper corner (see `find`), and how wide the corners stand, 1 as usual */focus?:{x:number;y:number;s:number}|null};
/** the vertex and the picture of the screen; WHAT: 0 the living glass, 1 only the photograph, without signs */
const GLASS_FS=`varying vec2 q;uniform sampler2D tH,tM,tV,tS;uniform float uEx,uT,uOn,uVeil,uStill,uShut,uBad;uniform vec2 uCut;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 p=q;
 // a bad signal: rows slip aside
 if(uBad>.001){float row=floor(q.y*46.),n=h(vec2(row,floor(uT*17.)));p.x+=(n-.5)*.11*uBad*step(.62,h(vec2(floor(q.y*7.),floor(uT*9.))));}
 vec2 u=.5+(p-.5)*uCut,d=uCut/vec2(560.,316.);vec3 c=(texture2D(tH,u).rgb*2.+texture2D(tH,u+d).rgb+texture2D(tH,u-d).rgb+texture2D(tH,u+vec2(d.x,-d.y)).rgb+texture2D(tH,u+vec2(-d.x,d.y)).rgb)/6.;
 float L=dot(c,vec3(.36,.52,.12))*uEx;L=1.-exp(-L*1.7);L=pow(max(L,0.),.66);
 if(uVeil>.0){vec4 v=texture2D(tV,p);float s=dot(v.rgb,vec3(.36,.52,.12));L=mix(L,s/max(v.a,1e-3),clamp(v.a,0.,1.)*uVeil);}
 vec2 g=floor(q*vec2(560.,316.));L+=(h(g+fract(uT*7.13)*91.)-.5)*mix(.13+.25*uBad,.03,smoothstep(0.,.5,L));L*=.95+.05*sin(q.y*316.*3.14159);L*=1.-.45*smoothstep(.25,.75,length((q-.5)*vec2(1.,.8)));
 vec3 o=max(L,0.)*vec3(.76,.81,.86)*.50+vec3(.006,.008,.010);
#ifdef PHOTO
 gl_FragColor=vec4(pow(clamp(o*1.6,0.,1.),vec3(.4545)),1.);
#else
 vec3 s=texture2D(tS,q).rgb;s=s*s/1.6;o=mix(o,s,uStill);float bl=step(abs(q.y-.5),.5*(1.-uShut));o*=bl;
 vec4 m=texture2D(tM,q);o=mix(o*uOn,m.rgb*m.rgb*.95,m.a*mix(1.,bl,step(.001,uShut)));
 // the sheen of the glass over it
 o+=vec3(.007,.009,.010)*smoothstep(.55,.0,abs(q.x*.7+q.y-1.15));gl_FragColor=vec4(o*1.25/uEx,1.);
#endif
}`;
/** The finished frame is bent by the wide glass (zone/engine/post.js, uFish). What is held close is bent the other way beforehand, so the camera and its screen stay straight. */
const STRAIGHT=`uniform float uFish,uAsp;
vec4 straight(vec4 c){vec2 p=c.xy/c.w;return vec4(p*(1.+uFish*(p.x*p.x*uAsp*uAsp+p.y*p.y)/(uAsp*uAsp+1.))/(1.+uFish)*c.w,c.zw);}
`;
export class Camcorder{
  /** the button is down */want=false;/** 0 down .. 1 before the eyes */k=0;signs:Signs={charge:100,rec:0,pulse:0,word:'ПУЛЬС'};motion=true;/** the computer hardly keeps up: its edges are drawn without smoothing */cheap=false;
  /** 0..1: something near disturbs the picture */bad=0;/** the shutter falls; there is no frame left */heard?:(what:'shot'|'empty')=>void;/** puts into `unseen` what only the next print will show, and takes it out again: the screen itself stays clean */late?:(on:boolean)=>void;
  /** What only the camera sees: things put in here are drawn on its screen alone, hidden by the walls of the real world. Give their materials to `lens` (own copies: the same material cannot also be used in the world). */
  readonly unseen=new T.Scene();
  readonly ready:Promise<void>;private readonly scene=new T.Scene();private readonly cam=new T.PerspectiveCamera(FOV,1,.02,4);private readonly body=new T.Group();private hand?:T.Mesh;private here=false;
  private readonly sky=new T.HemisphereLight(0xffffff,0x4a4038,0);private readonly key=new T.DirectionalLight(0xfff0dc,0);private readonly glow=new T.PointLight(0xc4d4e6,0,.7,2);
  private rt?:T.WebGLRenderTarget;private readonly glass:T.ShaderMaterial;private readonly print:FullScreenQuad;private readonly back:FullScreenQuad;private readonly paper=document.createElement('canvas');private readonly marks:T.CanvasTexture;private shown='';
  private readonly still=new T.WebGLRenderTarget(640,360,{depthBuffer:false});private veil?:T.WebGLRenderTarget;private readonly eye=new T.PerspectiveCamera();private readonly lensU={tD:{value:null as T.Texture|null},uCut:{value:new T.Vector2(.8,.8)},uPx:{value:new T.Vector2(1,1)}};
  private readonly bend={uFish:{value:0},uAsp:{value:1.78}};private t=0;private yaw=0;private pitch=0;private readonly lag=V();private readonly lagV=V();private stride=0;private readonly e=new T.Euler();private readonly q0=new T.Quaternion();private readonly q1=new T.Quaternion();
  private shot=-1;private grab?:(c:HTMLCanvasElement|null)=>void;private kick=0;private kickV=0;private grip=0;private no=0;
  constructor(private readonly r:T.WebGLRenderer,private readonly samples:number=2,base='./'){
    this.paper.width=704;this.paper.height=396;this.marks=new T.CanvasTexture(this.paper);this.marks.colorSpace=T.NoColorSpace;
    const u={tH:{value:null},tM:{value:this.marks},tV:{value:null},tS:{value:this.still.texture},uEx:{value:1},uT:{value:0},uOn:{value:1},uVeil:{value:0},uStill:{value:0},uShut:{value:0},uBad:{value:0},uCut:this.lensU.uCut,...this.bend};
    this.glass=new T.ShaderMaterial({uniforms:u,vertexShader:STRAIGHT+'varying vec2 q;void main(){q=uv;gl_Position=straight(projectionMatrix*modelViewMatrix*vec4(position,1.));}',fragmentShader:GLASS_FS,/* nothing ever comes between the eyes and the glass */depthTest:false});
    this.print=new FullScreenQuad(new T.ShaderMaterial({uniforms:u,defines:{PHOTO:1},depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:GLASS_FS}));
    this.back=new FullScreenQuad(new T.ShaderMaterial({uniforms:{tH:{value:null},uK:{value:0},uPx:{value:new T.Vector2()}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 q;uniform sampler2D tH;uniform float uK;uniform vec2 uPx;
void main(){vec3 c=texture2D(tH,q).rgb;if(uK>.001){vec3 s=c;for(int i=0;i<4;i++){float a=float(i)*2.39996;s+=texture2D(tH,q+vec2(cos(a),sin(a))*uPx*sqrt(float(i)+.6)*1.05*uK).rgb;}vec2 p=q-.5;c=s/5.*mix(1.,.50*(1.-.55*smoothstep(.25,.72,length(p))),uK);}gl_FragColor=vec4(c,1.);}`}));
    this.scene.add(this.sky,this.key,this.key.target,this.body);this.key.position.set(-.55,1,.30);this.body.add(this.glow);this.glow.position.copy(GLASS.at).add(V(0,0,.05));
    // a dark room with two pale windows, for what plastic, metal and nails give back
    {const g=new T.Scene(),wall=(x:number,y:number,z:number,w:number,h:number,c:number)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c,c,c*1.03),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);g.add(m);};g.background=new T.Color(.10,.10,.105);wall(-3,4,1,3.2,1.6,3.4);wall(4,2.4,-2.5,1.2,2.6,2.2);wall(0,-4,0,8,8,.05);wall(-4,.4,3,1.2,2.4,.9);const p=new T.PMREMGenerator(r);this.scene.environment=p.fromScene(g,.035).texture;p.dispose();g.traverse(o=>{const m=o as T.Mesh;if(m.isMesh){m.geometry.dispose();(m.material as T.Material).dispose();}});}
    this.ready=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}assets/loop/props/handcam.glb`).then(({scene})=>{
      scene.traverse(o=>{o.frustumCulled=false;const m=o as T.Mesh;if(!m.isMesh)return;const a=m.material as T.MeshStandardMaterial;for(const x of [a.map,a.normalMap,a.roughnessMap])if(x)x.anisotropy=4;if(m.morphTargetInfluences)this.hand=m;
        // the finish of the film (post.js) presses the dark down and warms it: skin and black plastic are given a little more to come out right
        if(m.name==='hand'){a.color.setRGB(.74,.94,1.06);a.normalScale.setScalar(.8);}else if(m.name==='cam'){a.color.setRGB(1.35,1.35,1.4);a.envMapIntensity=5;}else a.color.setScalar(1.7);
        a.onBeforeCompile=q=>{Object.assign(q.uniforms,this.bend);q.vertexShader=STRAIGHT+q.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position=straight(gl_Position);');};a.customProgramCacheKey=()=>'straight';});
      const g=new T.Mesh(new T.PlaneGeometry(GLASS.w,GLASS.h,14,8),this.glass);g.position.copy(GLASS.at);g.frustumCulled=false;g.renderOrder=9;this.body.add(scene,g);this.here=true;
    }).catch(e=>{console.warn('camera in the hand is missing',e);});
  }
  get on(){return this.k>0&&this.here;}
  /** it is before the eyes and not busy with a photograph */
  get steady(){return this.k===1&&this.shot<0&&this.signs.charge>0;}
  /** One photograph: the finger, the shutter, the frame that stays for a second. Gives the picture back (640 x 360), or null if it cannot be taken. */
  snap():Promise<HTMLCanvasElement|null>{
    if(!this.steady)return Promise.resolve(null);if((this.signs.room??1)<=(this.signs.shots??0)){this.no=.9;this.heard?.('empty');return Promise.resolve(null);}
    this.shot=0;return new Promise(done=>{this.grab=done;});
  }
  /** Where a point of the world is on the glass, 0..1 from its left upper corner; null if it is not on it. Whether something stands before it, ask the physics. */
  find(p:T.Vector3,eye:T.PerspectiveCamera):{x:number;y:number}|null{
    const v=p.clone().project(eye),c=this.lensU.uCut.value,x=.5+v.x/2/c.x,y=.5-v.y/2/c.y;return v.z<1&&x>.03&&x<.97&&y>.03&&y<.97?{x,y}:null;
  }
  /** For the materials of the things in `unseen`: the walls of the real world hide them on the screen. */
  lens<M extends T.Material>(m:M):M{
    const u=this.lensU,was=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();m.toneMapped=false;m.onBeforeCompile=(s,r)=>{was(s,r);Object.assign(s.uniforms,{tLensD:u.tD,uLensCut:u.uCut,uLensPx:u.uPx});s.fragmentShader='uniform sampler2D tLensD;uniform vec2 uLensCut,uLensPx;\n'+s.fragmentShader.replace('void main() {','void main() {\nif(gl_FragCoord.z>texture2D(tLensD,.5+(gl_FragCoord.xy/uLensPx-.5)*uLensCut).x+.00006)discard;');};m.customProgramCacheKey=()=>'lens'+key;return m;
  }
  /** light: how bright the place is; lamp: how much of his lamp comes back from what is before him */
  update(dt:number,eye:{yaw:number;pitch:number;speed:number},light:T.Color,lamp:number){
    this.t+=dt;const to=this.want&&this.here?1:0;this.k=to?Math.min(1,this.k+dt/.58):Math.max(0,this.k-dt/.40);
    const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),dy=wrap(eye.yaw-this.yaw),dp=eye.pitch-this.pitch;this.yaw=eye.yaw;this.pitch=eye.pitch;if(!this.on){if(this.shot>=0)this.drop();return;}
    if(this.k<.5&&this.shot>=0)this.drop();
    // it comes a little after the eyes, as a thing with weight does
    const s=Math.max(dt,1e-3),goal=V(clamp(dy/s*.006,-.016,.016),clamp(-dp/s*.005,-.012,.012),0);
    for(let n=2;n--;){const h=Math.min(dt,.05)/2;this.lagV.addScaledVector(goal.clone().sub(this.lag),h*170).multiplyScalar(Math.exp(-h*17));this.lag.addScaledVector(this.lagV,h);this.kickV+=(-this.kick*900-this.kickV*34)*h;this.kick+=this.kickV*h;}
    this.stride+=dt*Math.min(eye.speed,3)*3.1;const w=this.motion?Math.min(1,eye.speed/1.6):0,m=this.motion?1:0,k=ease(this.k),b=this.body,late=ease(clamp(this.k*1.25-.25,0,1));
    b.position.copy(LOW.p).multiplyScalar((1-k)*(1-k)).addScaledVector(MID,2*k*(1-k)).addScaledVector(UP.p,k*k).add(this.lag);
    b.position.z-=.30*(Math.max(1,1.62/this.cam.aspect)-1)*k*k;   // a narrow window: a little further off, so his hand is still seen
    b.position.x+=.0016*w*Math.sin(this.stride)+m*.0006*Math.sin(this.t*.83+1);b.position.y+=.0022*w*Math.abs(Math.cos(this.stride))+m*.0010*Math.sin(this.t*1.27)+this.kick*.35;
    b.quaternion.slerpQuaternions(this.q0.setFromEuler(LOW.r),this.q1.setFromEuler(UP.r),late*.35+k*.65);
    this.e.set(this.lag.y*1.6+this.kick,-this.lag.x*2.2+m*.0030*Math.sin(this.t*.61),-this.lag.x*1.4+m*(.005*Math.sin(this.t*.9)+.007*w*Math.sin(this.stride)));b.quaternion.multiply(this.q1.setFromEuler(this.e));b.updateMatrixWorld(true);
    this.photo(dt);
    // the fingers are never quite still: he takes it better now and then, and harder while he walks
    this.grip+=((.5+.5*Math.sin(this.t*.47)*Math.sin(this.t*.31+2)+.35*w)*m-this.grip)*Math.min(1,dt*2.2);const f=this.hand?.morphTargetInfluences,at=this.shot;
    if(f){f[0]=at<0?m*.05*(1+Math.sin(this.t*.7)):at<PRESS.lift?.58*ease(at/PRESS.lift):at<PRESS.down?.58*(1-(at-PRESS.lift)/(PRESS.down-PRESS.lift)):0;f[1]=this.grip;}
    // Seen, but never bright: his hand is lit by the place, by what comes back from the lamp and a little by the screen.
    const ex=Math.max(.05,this.r.toneMappingExposure),place=clamp((light.r+light.g+light.b)/3*2.4,0,.55),back=clamp(lamp*1.5,0,.55),pale=1/ex;
    this.sky.color.copy(light).addScalar(.02).multiplyScalar(1/Math.max(.02,(light.r+light.g+light.b)/3+.02));this.sky.intensity=(.60+1.6*place+.55*back)*pale;this.key.intensity=(.92+2.4*place+2.2*back)*pale;this.scene.environmentIntensity=(.55+1.2*place+.8*back)*pale;this.glow.intensity=this.signs.charge>0?.0011*Math.max(.2,k)*pale:0;
    this.no=Math.max(0,this.no-dt);this.draw();
  }
  private drop(){this.shot=-1;this.glass.uniforms.uStill!.value=this.glass.uniforms.uShut!.value=0;this.grab?.(null);this.grab=undefined;}
  private taken=false;private number=0;
  private photo(dt:number){
    const u=this.glass.uniforms;if(this.shot<0){this.taken=false;return;}const was=this.shot;this.shot+=dt;const t=this.shot;if(was<PRESS.down&&t>=PRESS.down){this.kickV=-.55;this.heard?.('shot');}
    const x=(t-PRESS.down)/(PRESS.shut-PRESS.down);u.uShut!.value=x<=0||t>PRESS.shut+.09?0:x<1?Math.min(1,x*2.2):Math.max(0,1-(t-PRESS.shut)/.09);u.uStill!.value=this.taken&&t<PRESS.stay?1:0;if(t>=PRESS.stay){this.shot=-1;u.uStill!.value=0;}
  }
  /** what is written on the screen; drawn again only when it has changed */
  private draw(){
    const W=704,H=396,s=this.signs,blink=Math.floor(this.t*1.4)%2===0,p=(n:number)=>String(Math.floor(n)).padStart(2,'0'),dead=s.charge<=0,held=this.shot>=PRESS.shut,time=`${p(s.rec/3600)}:${p(s.rec/60%60)}:${p(s.rec%60)}`,n=s.shots??0,full=this.no>0&&Math.floor(this.no*8)%2===0,a=s.focus,fx=Math.round((a?.x??.5)*W/3)*3,fy=Math.round((a?.y??.5)*H/3)*3,fs=Math.round((a?.s??1)*20)/20,id=[Math.ceil(s.charge),time,s.pulse,blink,s.word,held&&this.number,n,s.room,full,fx,fy,fs].join('|');if(id===this.shown)return;this.shown=id;
    const g=this.paper.getContext('2d')!;g.clearRect(0,0,W,H);this.glass.uniforms.uOn!.value=dead?0:1;this.marks.needsUpdate=true;g.fillStyle=g.strokeStyle='#e9ebe6';g.textBaseline='middle';g.shadowColor='#000';g.shadowBlur=9;
    if(dead){if(blink){g.lineWidth=4;g.strokeRect(W/2-46,H/2-20,84,40);g.fillRect(W/2+40,H/2-9,8,18);}return;}
    g.font='24px "Gate Mono",monospace';
    if(held){g.lineWidth=5;g.strokeRect(9,9,W-18,H-18);g.fillText(`${s.frame??'КАДР'} ${p(this.number)}`,30,H-36);return;}
    g.lineWidth=3;g.strokeRect(28,25,46,22);g.fillRect(76,31,5,10);const c=Math.ceil(s.charge/25);if(s.charge>24||blink)for(let i=0;i<c;i++)g.fillRect(32+i*10,29,8,14);g.fillText(Math.round(s.charge)+'%',92,37);
    g.textAlign='right';g.fillText(time,W-26,37);g.textAlign='left';g.fillText('REC',W/2-16,37);if(blink){g.fillStyle='#d23a2a';g.beginPath();g.arc(W/2-34,36,9,0,7);g.fill();g.fillStyle='#e9ebe6';}
    if(s.room!==undefined){g.lineWidth=2.5;g.strokeRect(28,H-46,30,20);g.fillRect(36,H-51,13,6);g.beginPath();g.arc(43,H-36,5.5,0,7);g.stroke();if(full)g.fillStyle='#d23a2a';g.fillText(`${n}/${s.room}`,70,H-35);g.fillStyle='#e9ebe6';}else g.fillText('ИК',28,H-35);
    if(s.pulse>0){g.textAlign='right';g.fillText(`${s.word} ${s.pulse}`,W-26,H-35);g.textAlign='left';}
    g.lineWidth=2.5;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]] as const){const X=fx+x*62*fs,Y=fy+y*42*fs;g.beginPath();g.moveTo(X-x*18,Y);g.lineTo(X,Y);g.lineTo(X,Y-y*18);g.stroke();}
  }
  private other?:T.WebGLRenderTarget;
  /** draws what only the camera sees, as large as its screen */
  private unveil(eye:T.PerspectiveCamera,depth:T.Texture){
    const e=this.eye,r=this.r,u=this.glass.uniforms;this.veil??=new T.WebGLRenderTarget(640,360,{type:T.HalfFloatType});u.tV!.value=this.veil.texture;const cut=this.lensU.uCut.value;this.lensU.tD.value=depth;this.lensU.uPx.value.set(640,360);
    e.matrixAutoUpdate=e.matrixWorldAutoUpdate=false;e.matrixWorld.copy(eye.matrixWorld);e.matrixWorldInverse.copy(eye.matrixWorldInverse);const m=e.projectionMatrix.copy(eye.projectionMatrix).elements;for(const i of [0,4,8,12])m[i]!/=cut.x;for(const i of [1,5,9,13])m[i]!/=cut.y;e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    const c=r.getClearColor(new T.Color()),ca=r.getClearAlpha();r.setRenderTarget(this.veil);r.setClearColor(0,0);r.clear();r.render(this.unseen,e);r.setClearColor(c,ca);
  }
  /** The finished picture of the world goes in, the same with the camera before it comes out. eye and depth are those the world was drawn with: without them `unseen` is not shown. */
  over(from:T.WebGLRenderTarget,w:number,h:number,eye?:T.PerspectiveCamera,depth?:T.Texture|null,/** how much the finished frame will be bent */fish=0):T.WebGLRenderTarget{
    if(!this.on)return from;const world=from.texture;const r=this.r,f=r.getRenderTarget(),auto=r.autoClear;
    const n=this.cheap?0:this.samples;if(this.rt&&this.rt.samples!==n&&this.k<.1){this.rt.dispose();this.rt=undefined;}this.rt??=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:n});if(this.rt.width!==w||this.rt.height!==h)this.rt.setSize(w,h);
    if(this.cam.aspect!==w/h){this.cam.aspect=w/h;this.cam.updateProjectionMatrix();}
    this.bend.uFish.value=fish;this.bend.uAsp.value=w/h;
    const b=(this.back.material as T.ShaderMaterial).uniforms,u=this.glass.uniforms,A=w/h,a=GLASS.w/GLASS.h;b.tH!.value=u.tH!.value=world;b.uK!.value=ease(this.k);b.uPx!.value.set(1/h/A,1/h).multiplyScalar(Math.max(1,h/720));u.uEx!.value=Math.max(.05,r.toneMappingExposure);u.uT!.value=this.t%50;u.uBad!.value=this.bad;this.lensU.uCut.value.set(.82*Math.min(1,a/A),.82*Math.min(1,A/a));
    r.autoClear=false;const see=!!(eye&&depth&&this.k>.2&&this.unseen.children.some(o=>o.visible));u.uVeil!.value=see?1:0;
    if(see)this.unveil(eye!,depth!);
    if(this.shot>=PRESS.down&&!this.taken){// the blades are shut: this is the frame
      this.taken=true;this.number=this.signs.next??(this.signs.shots??0)+1;r.setRenderTarget(this.still);this.print.render(r);const done=this.grab;let from=this.still;
      if(done&&this.late&&eye&&depth){this.late(true);this.unveil(eye,depth);u.uVeil!.value=1;from=this.other??=new T.WebGLRenderTarget(640,360,{depthBuffer:false});r.setRenderTarget(from);this.print.render(r);this.late?.(false);if(see)this.unveil(eye,depth);u.uVeil!.value=see?1:0;}
      this.grab=undefined;if(done){const W=640,H=360,px=new Uint8Array(W*H*4);r.readRenderTargetPixelsAsync(from,0,0,W,H,px).then(()=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d')!,d=g.createImageData(W,H);for(let y=0;y<H;y++)d.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);g.putImageData(d,0,0);done(c);},()=>done(null));}
    }
    r.setRenderTarget(this.rt);r.clear();this.back.render(r);r.render(this.scene,this.cam);r.setRenderTarget(f);r.autoClear=auto;return this.rt;
  }
  /** one picture that nobody sees, so that nothing is built when he raises it for the first time */
  warm(from:T.WebGLRenderTarget){const k=this.k;this.k=.99;if(this.on)this.over(from,from.width,from.height);this.k=k;}
  dispose(){this.rt?.dispose();this.veil?.dispose();this.other?.dispose();this.still.dispose();this.marks.dispose();this.glass.dispose();this.scene.environment?.dispose();(this.print.material as T.Material).dispose();this.print.dispose();this.back.dispose();}
}
