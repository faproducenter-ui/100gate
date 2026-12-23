import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {U} from './mats.js';
/**
 * The light engine (Yandex Games). One picture of the scene, smoothed by the graphics card itself while it is drawn, and one pass that brings it to
 * the size of the screen: sharpening, glow of the lamps, tone, film. Nothing is kept from frame to frame, so a phone needs one buffer instead of nine.
 */
const FS=`precision highp float;varying vec2 u;uniform sampler2D tC;uniform vec2 uIn,uPx;uniform float uT,uFade,uVhs,uAA;
#include <tonemapping_pars_fragment>
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 raw(vec2 p){return texture2D(tC,clamp(p,vec2(.0005),vec2(.9995))).rgb;}
vec3 T(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 I(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
void main(){vec2 uv=u,c=uv-.5;float r2=dot(c,c);
 if(uVhs>.5){uv=.5+c*(1.+r2*.05);float ln=floor(uv.y*480.);uv.x+=(h1(vec2(ln,floor(uT*30.)))-.5)*.0016+smoothstep(.035,0.,uv.y)*(h1(vec2(ln,floor(uT*60.)))-.3)*.05;}
 vec3 m=T(raw(uv)),n=T(raw(uv+vec2(0.,uPx.y))),s=T(raw(uv-vec2(0.,uPx.y))),e=T(raw(uv+vec2(uPx.x,0.))),w=T(raw(uv-vec2(uPx.x,0.)));
 vec3 lo=min(m,min(min(n,s),min(e,w))),hi=max(m,max(max(n,s),max(e,w)));float lr=L(hi)-L(lo);
 // edges: along the edge, not across it; everything else is sharpened within what its neighbours allow
 if(uAA>.5&&lr>max(.02,L(hi)*.14)){vec2 d=vec2(L(n)+L(s)-2.*L(m),L(e)+L(w)-2.*L(m));bool hz=abs(d.x)>=abs(d.y);float a=hz?L(n):L(e),b=hz?L(s):L(w);vec2 st=(hz?vec2(0.,uPx.y):vec2(uPx.x,0.))*(abs(a-L(m))>=abs(b-L(m))?1.:-1.);vec2 al=hz?vec2(uPx.x,0.):vec2(0.,uPx.y);m=(T(raw(uv+st*.45+al*.8))+T(raw(uv+st*.45-al*.8))+T(raw(uv+st*.45))*2.+m*2.)/6.;}
 else m=clamp(m+(m*4.-n-s-e-w)*.17,lo,hi);
 vec3 col=I(m),g=vec3(0.);
 for(int i=0;i<4;i++){float a=float(i)*1.5708+.78;vec2 o=vec2(cos(a),sin(a))*vec2(uIn.y/uIn.x,1.);g+=textureLod(tC,uv+o*.012,3.5).rgb*.6+textureLod(tC,uv+o*.034,5.).rgb*.4;}g*=.25;col+=max(g-.62,0.)*.30;
 col=AgXToneMapping(col);
 if(uVhs>.5){float y=L(col);col=mix(vec3(y),col,1.15)+(h1(vec2(floor(uv.x*420.),floor(uv.y*480.))+fract(uT)*71.)-.5)*.07;col*=.94+.06*sin(uv.y*1508.);}
 float l=L(col);col=mix(vec3(l),col,1.05);col=clamp((col-.42)*1.17+.428,0.,1.);col=mix(col,col*col*(3.-2.*col),.42);col=col*.985+.008*(1.-col);col*=mix(vec3(.965,1.,1.0),vec3(1.025,1.,.955),smoothstep(.1,.8,l));col*=1.-smoothstep(.16,.62,r2)*.55;
 col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+fract(uT*1.31)*91.7)*43758.5453)-.5)*.009;
 gl_FragColor=vec4(col*uFade,1.);
 #include <colorspace_fragment>
}`;
export function makePost(r,scene,cam,Q){
 const A=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:Q.msaa,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
 const u={tC:{value:A.texture},uIn:{value:new THREE.Vector2(1,1)},uPx:{value:new THREE.Vector2(1,1)},uT:{value:0},uFade:{value:0},uVhs:{value:0},uAA:{value:Q.msaa?0:1},toneMappingExposure:{value:1}};
 const q=new FullScreenQuad(new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:FS}));
 U.uFrame.value=0;
 return{f:new Map(Object.entries(u)),T:{reset:false},ao:null,rt:A,o:[4,4],c:{dispose(){A.dispose();q.material.dispose();q.dispose()}},
  size(w,h,dpr,scale){r.setPixelRatio(dpr);r.setSize(w,h,false);this.inner(Math.floor(w*dpr),Math.floor(h*dpr),scale)},
  inner(ow,oh,scale){const w=Math.max(8,Math.round(ow*scale)),h=Math.max(8,Math.round(oh*scale));this.o=[ow,oh];this.in=[w,h];A.setSize(w,h);u.uIn.value.set(w,h);u.uPx.value.set(1/w,1/h);U.uBias.value=-.25},
  render(){r.setRenderTarget(A);r.clear();r.render(scene,cam);r.setRenderTarget(null);u.toneMappingExposure.value=r.toneMappingExposure;q.render(r)}}}
