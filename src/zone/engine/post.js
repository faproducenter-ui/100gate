import * as THREE from 'three';
import {EffectComposer,RenderPass,EffectPass,BloomEffect,ToneMappingEffect,ToneMappingMode,Effect,EffectAttribute,SMAAEffect,SMAAPreset} from 'postprocessing';
import {N8AOPostPass} from 'n8ao';
import {Temporal} from './taa.js';
import {U} from './mats.js';
import {Beam} from '../../loop/light/beam.js';
const FR=`uniform float uVhs,uExpo,uT,uFade,uFish; uniform vec2 uPx;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 smpl(vec2 u){return texture2D(inputBuffer,clamp(u,0.,1.)).rgb;}
void mainImage(const in vec4 ic,const in vec2 uv0,out vec4 oc){ vec2 uv=uv0; vec2 c=uv-.5; float r2=dot(c,c); vec3 col;
 if(uFish>0.){vec2 a=c*vec2(uPx.y/uPx.x,1.);float e=uPx.y/uPx.x;uv=.5+c*(1.+uFish*4.*dot(a,a)/(e*e+1.))/(1.+uFish);}
 if(uVhs<.5){ vec2 o=c*r2*.0055; o*=1.+uFish*1.6; col=vec3(smpl(uv-o).r,uFish>0.?smpl(uv).g:ic.g,smpl(uv+o).b); vec3 bl=(smpl(uv+vec2(uPx.x,0.))+smpl(uv-vec2(uPx.x,0.))+smpl(uv+vec2(0.,uPx.y))+smpl(uv-vec2(0.,uPx.y)))*.25; col+=clamp((col-bl)*.55,-.05,.05); }
 else { uv=.5+c*(1.+r2*.06); float ln=floor(uv.y*480.); float jt=(h1(vec2(ln,floor(uT*30.)))-.5)*.0016+.0022*sin(uT*1.7+uv.y*9.)*step(.985,h1(vec2(floor(uv.y*14.),floor(uT*6.)))); float hb=smoothstep(.035,0.,uv.y); jt+=hb*(h1(vec2(ln,floor(uT*60.)))-.3)*.06; uv.x+=jt; vec2 q=vec2(uv.x,(ln+.5)/480.);
  vec3 a=smpl(q),b=smpl(q-vec2(.0022,0.)),d=smpl(q+vec2(.0022,0.)); float Y=dot(a*.5+b*.25+d*.25,vec3(.299,.587,.114)); vec3 C=vec3(0.); for(int i=-3;i<=3;i++)C+=smpl(q+vec2(float(i)*.0032+.004,0.)); C/=7.; float yc=dot(C,vec3(.299,.587,.114)); col=Y+(C-yc)*1.18; col=pow(max(col,0.),vec3(.92))*1.04+vec3(.012,.008,.02); col+=(h1(vec2(floor(uv.x*420.),ln)+fract(uT)*71.)-.5)*.085; col*=.93+.07*sin(uv.y*480.*3.14159); col+=hb*.12*h1(vec2(uv.x*90.,uT)); }
 float l=dot(col,vec3(.3,.59,.11)); col=mix(vec3(l),col,1.05); col=clamp((col-.42)*1.17+.428,0.,1.); col=mix(col,col*col*(3.-2.*col),.42); col=col*.985+.008*(1.-col); col*=mix(vec3(.965,1.,1.0),vec3(1.025,1.,.955),smoothstep(.1,.8,l)); col*=1.-smoothstep(.16,.62,r2)*(.55+uFish*.9); col+=(h1(floor(uv0/uPx)*.731+vec2(fract(uT*1.31)*91.7,fract(uT*.77)*53.1))-.5)*mix(.017,.006,smoothstep(.0,.45,l)); oc=vec4(col*uFade,1.); }`;
class Final extends Effect{constructor(){super('Final',FR,{attributes:EffectAttribute.CONVOLUTION,uniforms:new Map([['uVhs',new THREE.Uniform(0)],['uExpo',new THREE.Uniform(1)],['uT',new THREE.Uniform(0)],['uFade',new THREE.Uniform(0)],['uPx',new THREE.Uniform(new THREE.Vector2(.001,.001))],['uFish',new THREE.Uniform(0)]])})}}
/** scene (small) -> occlusion (small) -> temporal upscale -> bloom, tone, film finish (full size) */
export function makePost(r,scene,cam,Q){const hf={type:THREE.HalfFloatType};const A=new THREE.WebGLRenderTarget(4,4,{...hf,depthTexture:new THREE.DepthTexture(4,4,THREE.UnsignedIntType)}),B=new THREE.WebGLRenderTarget(4,4,{...hf,depthBuffer:false}),T=new Temporal(r,cam),beam=Q.beam?new Beam(r,...Q.beam):null;let ao=null;
 if(Q.ao){ao=new N8AOPostPass(scene,cam,64,64);const k=ao.configuration;k.aoRadius=.9;k.distanceFalloff=.6;k.intensity=1.55;k.color=new THREE.Color(0,0,0);k.halfRes=Q.ao<3;k.depthAwareUpsampling=true;k.gammaCorrection=false;k.transparencyAware=false;ao.autoDetectTransparency=false;ao.setQualityMode('Low');k.denoiseSamples=Q.ao>2?8:6;k.denoiseRadius=10;ao.setDepthTexture(A.depthTexture)}
 const c=new EffectComposer(r,{frameBufferType:THREE.HalfFloatType,multisampling:0,depthBuffer:false});const bl=new BloomEffect({intensity:.32,luminanceThreshold:.72,luminanceSmoothing:.35,mipmapBlur:true,radius:.75,levels:6}),tm=new ToneMappingEffect({mode:ToneMappingMode.AGX});const p1=new EffectPass(cam,bl,tm),f=new Final;c.addPass(p1);c.addPass(new EffectPass(cam,f));let H=null;const pr=p1.render.bind(p1);p1.render=(rr,i,o,...a)=>pr(rr,H,o,...a);
 const P={c,f:f.uniforms,ao,T,beam,frame:0,rt:A,
  size(w,h,dpr,scale){r.setPixelRatio(dpr);c.setSize(w,h,false);const ow=Math.floor(w*dpr),oh=Math.floor(h*dpr);this.inner(ow,oh,scale);f.uniforms.get('uPx').value.set(1/ow,1/oh)},
  inner(ow,oh,scale){const iw=Math.max(8,Math.round(ow*scale)),ih=Math.max(8,Math.round(oh*scale));this.o=[ow,oh];A.setSize(iw,ih);B.setSize(iw,ih);ao?.setSize(iw,ih);beam?.size(iw,ih);T.size(iw,ih,ow,oh);U.uBias.value=Math.log2(Math.min(1,scale))-.35;this.in=[iw,ih]},
  render(dt){U.uFrame.value=(this.frame=(this.frame+1)%64);T.begin();r.setRenderTarget(A);r.clear();r.render(scene,cam);let col=A.texture;if(ao&&ao.enabled!==false){ao.render(r,A,B,dt);col=B.texture;beam?.draw(cam,B,A.depthTexture)}H=T.end(col,A.depthTexture);if(this.hand?.on)H=this.hand.over(H,...this.o);c.render(dt)}};return P}
