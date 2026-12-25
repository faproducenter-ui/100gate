import * as THREE from 'three';
import {LITE,patch,pend,set} from './engine/mats.js';

const TL=new THREE.TextureLoader();
const have={};
/** a texture laid by the uv of a glTF model; each picture is loaded and kept once */
export function tex(n,srgb){if(have[n])return have[n];const t=have[n]=new THREE.Texture();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.anisotropy=16;if(srgb)t.colorSpace=THREE.SRGBColorSpace;pend.push(TL.loadAsync(`assets/loop/tex/${n}.webp`).then(l=>{t.image=l.image;t.needsUpdate=true}));return t}
/** Varnished veneer of desks and boards (tops.glb): 2048 px a metre, 1024 in the light engine. The vertex colour is the tone of the wood, its alpha the chips;
 * the wear map only says where: the fibres and scratches of the sharp texture decide the exact border of a stain or a rubbed place. */
export function veneer(){const k=LITE?'_1k':'';
 const m=new THREE.MeshStandardMaterial({map:tex('veneer_d'+k,1),normalMap:tex('veneer_n'+k),roughnessMap:tex('veneer_arm'+k),normalScale:new THREE.Vector2(.9,-.9),roughness:1,metalness:0,vertexColors:true});
 return patch(m,{noVC:true,wetK:0,porous:0,vhead:'attribute vec2 uv1; varying vec2 vUw;',vert:'vUw=uv1;',uniforms:{tW:{value:tex('tops_wear')}},head:'varying vec2 vUw; uniform sampler2D tW;',color:`
  vec3 w0=diffuseColor.rgb; float L=dot(w0,vec3(.33))/.27,sc=texture(roughnessMap,vRoughnessMapUv,uBias).r; vec3 W=texture(tW,vUw).rgb; vec2 P2=vMapUv+vWp.y*.07; vec4 nA=texture(uNoise,P2*.62),nB=texture(uNoise,P2*3.1+.4),nC=texture(uNoise,P2*7.3);
  vec3 c=w0*vColor.rgb*mix(.62,.92,nA.r);
  float dt=(1.-L)*.55+(nC.g-.5)*.9+(nB.b-.5)*.5; float rub=smoothstep(.40,.56,W.r+dt*.62); vec3 bare=w0*vec3(.80,.70,.56);
  float st=smoothstep(.20,.62,W.g+dt*.42*step(.03,W.g)); c=mix(c,c*vec3(.34,.30,.27),st*.80); c=mix(c,c*1.35+vec3(.045,.043,.038),smoothstep(.12,.7,W.b+dt*.25*step(.05,W.b))*.75);
  c=mix(c,bare,rub*.72); c=mix(c,bare*1.1,sc*.55);
  float grime=smoothstep(.50,.70,nA.g*.55+nB.r*.38+nC.g*.12+dt*.24); c=mix(c,vec3(.040,.033,.025),grime*.40); float dust=smoothstep(.42,.72,nA.b*.35+nB.r*.55+.1)*smoothstep(.6,.95,WN.y); c=mix(c,vec3(.23,.21,.18),dust*.20);
  float ch=step(.5,vColor.a); vec3 pb=vec3(.34,.235,.135)*(.45+1.1*nC.b)*mix(.75,1.1,nB.g); c=mix(c,pb,ch); diffuseColor.rgb=c;`,
  rough:`roughnessFactor=mix(.30+.35*(roughnessFactor-.4),.74,max(max(rub,ch),max(st*.55,grime*.8))); roughnessFactor=clamp(roughnessFactor+dust*.22+sc*.2,.2,1.);`})}
/** The doors (doors.glb): oil paint in several coats over wood or steel. uv1 is the place on the door in metres: paint goes where hands, boots and the frame rub it, the middle keeps it;
 * on steel the rust starts at the bottom, the hinges and the seams, and runs down from them. The colour: r tone, g a rubbed edge, b 0 paint / .5 iron furniture / 1 a hole, alpha the second paint. */
function doorMat(steel){const k=LITE?'_1k':'';
 const m=new THREE.MeshStandardMaterial({...(steel?set('rust_coarse_01',.9):{map:tex('veneer_d'+k,1),normalMap:tex('veneer_n'+k),roughnessMap:tex('veneer_arm'+k)}),normalScale:new THREE.Vector2(.9,-.9),roughness:1,metalness:0,vertexColors:true});
 return patch(m,{noVC:true,wetK:0,porous:0,vhead:'attribute vec2 uv1; varying vec2 vUw;',vert:'vUw=uv1;',head:`varying vec2 vUw;
  // the noise without its square grid, however near the eye is
  vec4 nq(vec2 u){vec2 s=vec2(textureSize(uNoise,0)),dx=dFdx(u),dy=dFdy(u),p=u*s+.5,i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return textureGrad(uNoise,(i+f-.5)/s,dx,dy);}
  float at(float a,float b,float w){return exp(-(a-b)*(a-b)/(w*w));}`,color:`
  vec3 w0=diffuseColor.rgb; float L=dot(w0,vec3(.33))/${steel?'.12':'.27'}; vec2 D=vUw,P2=${steel?'vMapUv*.9':'vMapUv'}; vec4 nA=texture(uNoise,P2*.62),nB=nq(P2*3.1+.4),nC=nq(P2*7.3+.2); float nS=texture(uNoise,vec2(P2.x*13.,P2.y*.33)).g;
  float iron=step(.25,vColor.b),hole=step(.75,vColor.b),alt=step(.5,vColor.a);
  vec2 q=(D-vec2(${steel?'.95':'.86'},.985))*vec2(1.,.60); float hand=exp(-dot(q,q)/.0085),foot=smoothstep(.34,.0,D.y)*step(.0075,D.y),lip=vColor.g;
  float rim=max(smoothstep(.035,.0,min(abs(D.x-.003),abs(D.x-${steel?'1.017':'.914'}))),smoothstep(.03,.0,abs(D.y-${steel?'2.06':'2.05'})));
  float n=nA.r*.34+nB.g*.40+nC.b*.26+(nS-.5)*${steel?'.05':'.20'}+(1.-L)*.05;
  // where it is worn; elsewhere a chip is a rare thing
  float w=max(max(hand,foot*.95),max(rim*.72,lip*.80)); float k=n+w*.235-.075,aa=max(fwidth(k)*.9,.0035);
  float bare=smoothstep(.640-aa,.640+aa,k),under=smoothstep(.603-aa,.603+aa,k+(nC.r-.5)*.04);
  vec3 top=${steel?'vec3(.150,.185,.160)':'mix(vec3(.37,.36,.30),vec3(.215,.180,.148),alt)'}*vColor.r*(.90+.20*nS)*mix(.86,1.06,nA.b),low=${steel?'vec3(.070,.060,.050)':'mix(vec3(.150,.185,.170),vec3(.085,.088,.078),alt)'}*(.80+.4*nB.b);
  vec3 raw=${steel?'mix(w0*vec3(.62,.50,.42),vec3(.080,.055,.042)*(.6+nB.r),.55)':'mix(w0*vec3(.62,.55,.46),vec3(.15,.138,.118)*L,.55)'};
  vec3 c=mix(mix(top,low,under),raw,bare);
  float run=texture(uNoise,vec2(D.x*2.1,D.y*.14+.3)).g; float dirt=clamp(smoothstep(.50,.76,nA.g*.5+run*.5)*.34+hand*.30+foot*.45*nB.r*1.5,0.,.8); c=mix(c,c*vec3(.38,.35,.30),dirt*(1.-iron));
  float rust=0.; ${steel?`{ float hx=smoothstep(.16,.0,abs(D.x)),hin=hx*max(at(D.y,.26,.11),max(at(D.y,1.04,.11),at(D.y,1.84,.11)));
   float sl=nq(vec2(D.x*9.,D.y*.55)).r, seam=max(max(at(D.y,1.163,.012),at(D.y,.857,.012)),max(at(D.y,2.0,.010)*.6,at(abs(D.x-.065),0.,.010)));
   float drip=0.; for(int i=0;i<3;i++){float y=i==0?.857:i==1?1.16:2.0,h=y-D.y; drip=max(drip,step(0.,h)*exp(-h/(.03+.26*smoothstep(.52,.80,sl)))*smoothstep(.50,.70,sl)*(i==2?.7:1.));}
   float hd=0.; for(int i=0;i<3;i++){float y=i==0?.20:i==1?.98:1.78,h=y-D.y; hd=max(hd,step(0.,h)*exp(-h/.20)*hx*smoothstep(.40,.62,sl));}
   float src=max(max(foot*1.02,hin),max(max(seam*.72,lip*.62),max(drip*.72,hd*.80))); float r1=n+src*.30-.115,ar=max(fwidth(r1),.012); rust=smoothstep(.535-ar,.60+ar,r1)*(1.-iron);
   vec3 rc=mix(vec3(.088,.047,.028),vec3(.040,.025,.018),smoothstep(.35,.65,nB.b*.6+nC.r*.4))*(.70+.6*nC.g); c=mix(c,c*vec3(.70,.56,.44),smoothstep(.45,.56,r1)*.55*(1.-iron)); c=mix(c,rc,rust); }`:''}
  float ru=smoothstep(.50,.62,nA.r*.45+nB.g*.4+nC.b*.15-hand*.10); vec3 fe=mix(vec3(.21,.20,.185)*(.8+.4*nS),vec3(.120,.060,.034)*(.6+nB.r),ru);
  c=mix(c,fe,iron); c=mix(c,vec3(.004),hole); diffuseColor.rgb=c; gMetal=iron*(1.-hole)*(1.-ru)*.75;
  // the step of a coat, by the slope of the wear itself: smooth where the eye is near, gone where it is far
  float step1=(at(k,.603,.012)*.45+at(k,.640,.012)*.55)*(1.-iron)*smoothstep(.030,.006,aa);`,
  rough:`roughnessFactor=mix(mix(.42+.14*nS+dirt*.28,.62,under),.90,bare); roughnessFactor=mix(roughnessFactor,.93,rust); roughnessFactor=mix(roughnessFactor,mix(.34,.88,ru),iron); roughnessFactor=mix(roughnessFactor,1.,hole);`,
  normal:`normal=normalize(mix(nonPerturbedNormal,normal,(1.-iron)*(.16+.84*max(bare,rust*.8))));
  { vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec3 g=sign(dt)*(dFdx(k)*r1+dFdy(k)*r2)/max(abs(dt),1e-9); float gl=length(g); normal=normalize(normal+g/max(gl,1e-6)*step1*min(1.,gl*.05)*.55); }`})}
export const doorPaint=()=>({wood:doorMat(false),steel:doorMat(true)});
