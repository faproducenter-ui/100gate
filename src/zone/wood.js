import * as THREE from 'three';
import {LITE,patch,pend} from './engine/mats.js';

const TL=new THREE.TextureLoader();
/** a texture laid by the uv of a glTF model */
function tex(n,srgb){const t=new THREE.Texture();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.anisotropy=16;if(srgb)t.colorSpace=THREE.SRGBColorSpace;pend.push(TL.loadAsync(`assets/loop/tex/${n}.webp`).then(l=>{t.image=l.image;t.needsUpdate=true}));return t}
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
