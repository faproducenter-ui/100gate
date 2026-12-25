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
/** The doors (doors.glb): oil paint in several coats over wood or steel. uv1 is the place on the door in metres, so the paint is gone where hands and boots have been;
 * the colour: r tone, g a rubbed edge, b 0 paint / .5 iron furniture / 1 a hole, alpha the second paint. The border of a chip is as sharp as the wood under it, and it has a thickness. */
function doorMat(steel){const k=LITE?'_1k':'';
 const m=new THREE.MeshStandardMaterial({...(steel?set('rust_coarse_01',.9):{map:tex('veneer_d'+k,1),normalMap:tex('veneer_n'+k),roughnessMap:tex('veneer_arm'+k)}),normalScale:new THREE.Vector2(.9,-.9),roughness:1,metalness:0,vertexColors:true});
 return patch(m,{noVC:true,wetK:0,porous:0,vhead:'attribute vec2 uv1; varying vec2 vUw;',vert:'vUw=uv1;',head:'varying vec2 vUw;',color:`
  vec3 w0=diffuseColor.rgb; float L=dot(w0,vec3(.33))/${steel?'.12':'.27'}; vec2 D=vUw,P2=${steel?'vMapUv*.9':'vMapUv'}; vec4 nA=texture(uNoise,P2*.62),nB=texture(uNoise,P2*3.1+.4),nC=texture(uNoise,P2*7.3+.2); float nS=texture(uNoise,vec2(P2.x*13.,P2.y*.33)).g;
  float iron=step(.25,vColor.b),hole=step(.75,vColor.b),alt=step(.5,vColor.a);
  vec2 q=(D-vec2(${steel?'.95':'.86'},.985))*vec2(1.,.62); float hand=exp(-dot(q,q)/.0065),foot=smoothstep(.50,.03,D.y),lip=vColor.g;
  float k=nA.r*.40+nB.g*.36+nC.b*.24+(nS-.5)*${steel?'.10':'.26'}+(1.-L)*.10+hand*.17+foot*foot*.17+lip*.13;
  float bare=smoothstep(.655,.667,k),under=smoothstep(.612,.622,k+(nC.r-.5)*.10);
  vec3 top=${steel?'vec3(.150,.185,.160)':'mix(vec3(.43,.42,.345),vec3(.100,.050,.030),alt)'}*vColor.r*(.84+.32*nS)*mix(.80,1.08,nA.b),low=${steel?'vec3(.095,.038,.026)':'mix(vec3(.105,.195,.190),vec3(.37,.35,.28),alt)'}*(.75+.5*nB.b);
  vec3 raw=${steel?'mix(w0*vec3(.62,.50,.42),vec3(.085,.040,.022)*(.5+nB.r),.40)':'mix(w0*vec3(1.02,.90,.74),vec3(.20,.185,.16)*L,.45)'};
  vec3 c=mix(mix(top,low,under),raw,bare);
  float run=texture(uNoise,vec2(D.x*2.1,D.y*.14+.3)).g; float dirt=clamp(smoothstep(.46,.72,nA.g*.5+run*.5)*.55+hand*.34+foot*.42*nB.r*1.6,0.,.85); c=mix(c,c*vec3(.30,.27,.22),dirt*(1.-iron)); ${steel?'c=mix(c,vec3(.10,.050,.028),smoothstep(.555,.62,k)*(1.-bare)*.55);':''}
  float ru=smoothstep(.50,.62,nA.r*.45+nB.g*.4+nC.b*.15-hand*.10); vec3 fe=mix(vec3(.21,.20,.185)*(.8+.4*nS),vec3(.120,.052,.024)*(.6+nB.r),ru);
  c=mix(c,fe,iron); c=mix(c,vec3(.004),hole); diffuseColor.rgb=c; gMetal=iron*(1.-hole)*(1.-ru)*.75;
  float relief=mix(mix(1.,.55,under),0.,bare)+nS*.10*(1.-bare);`,
  rough:`roughnessFactor=mix(mix(.36+.16*nS+dirt*.30,.60,under),.90,bare); roughnessFactor=mix(roughnessFactor,mix(.34,.88,ru),iron); roughnessFactor=mix(roughnessFactor,1.,hole);`,
  normal:`normal=normalize(mix(nonPerturbedNormal,normal,(1.-iron)*(.16+.84*bare)));
  { float h=relief*(1.-iron)*.00034; vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2); float far=smoothstep(4.,1.5,length(vViewPosition)); normal=normalize(abs(dt)*normal-g*far); }`})}
export const doorPaint=()=>({wood:doorMat(false),steel:doorMat(true)});
