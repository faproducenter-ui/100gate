import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
/** Temporal anti-aliasing with upscaling: the scene is drawn small with a sub-pixel shift each frame,
 *  detail is accumulated in a full-size history buffer that follows the camera. */
const FS=`precision highp float;varying vec2 u;uniform sampler2D tC,tH;uniform highp sampler2D tD;uniform vec2 uIn,uOut,uJ;uniform mat4 uInv,uPrev;uniform float uReset,uMove;
vec3 Y(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 R(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 T(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));} vec3 I(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
vec3 hist(vec2 p){vec2 s=p*uOut,c=floor(s-.5)+.5,f=s-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,o=w2/w12;vec2 a=(c-1.)/uOut,b=(c+2.)/uOut,m=(c+o)/uOut;
 vec4 r=vec4(texture2D(tH,vec2(m.x,a.y)).rgb,1.)*w12.x*w0.y+vec4(texture2D(tH,vec2(a.x,m.y)).rgb,1.)*w0.x*w12.y+vec4(texture2D(tH,m).rgb,1.)*w12.x*w12.y+vec4(texture2D(tH,vec2(b.x,m.y)).rgb,1.)*w3.x*w12.y+vec4(texture2D(tH,vec2(m.x,b.y)).rgb,1.)*w12.x*w3.y;return max(r.rgb/r.a,0.);}
void main(){vec2 q=(u+uJ)*uIn,c=floor(q)+.5;vec3 s=vec3(0.),m1=vec3(0.),m2=vec3(0.),lo=vec3(1e3),hi=vec3(-1e3);float w=0.,best=0.,zd=1.;vec2 zo=vec2(0.);
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(i,j),t=(c+o)/uIn;vec3 k=Y(T(max(texture2D(tC,t).rgb,0.)));vec2 d=c+o-q;float g=exp(-2.3*dot(d,d));s+=k*g;w+=g;best=max(best,g);m1+=k;m2+=k*k;lo=min(lo,k);hi=max(hi,k);float z=texture2D(tD,t).r;if(z<zd){zd=z;zo=o;}}
 s/=w;m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.));vec4 wp=uInv*vec4((u+zo/uIn)*2.-1.,zd*2.-1.,1.);wp/=wp.w;vec4 pp=uPrev*wp;vec2 pv=pp.xy/pp.w*.5+.5-zo/uIn;
 if(uReset>.5||pv.x<0.||pv.y<0.||pv.x>1.||pv.y>1.||pp.w<=0.){gl_FragColor=vec4(I(R(s)),1.);return;}
 vec3 h=Y(T(hist(pv)));float mv=length((pv-u)*uOut);float G=mix(1.6,1.0,clamp(mv*.12,0.,1.));vec3 A=max(m1-sd*G,lo),B=min(m1+sd*G,hi);vec3 cc=(A+B)*.5,e=(B-A)*.5+.0008,dv=h-cc,un=abs(dv/e);float mx=max(un.x,max(un.y,un.z));vec3 hc=mx>1.?cc+dv/mx:h;
 float a=mix(.045,.13,clamp(mv*.10,0.,1.))*mix(.35,1.,best)+.05*clamp((mx-1.)*.35,0.,1.);gl_FragColor=vec4(I(R(mix(hc,s,clamp(a,.02,1.)))),1.);}`;
export class Temporal{constructor(r,cam){this.r=r;this.cam=cam;const o={type:THREE.HalfFloatType,depthBuffer:false};this.H=[new THREE.WebGLRenderTarget(4,4,o),new THREE.WebGLRenderTarget(4,4,o)];this.i=0;this.n=0;this.reset=true;this.vp=new THREE.Matrix4;this.J=new THREE.Vector2;
  this.m=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tC:{value:null},tH:{value:null},tD:{value:null},uIn:{value:new THREE.Vector2},uOut:{value:new THREE.Vector2},uJ:{value:this.J},uInv:{value:new THREE.Matrix4},uPrev:{value:new THREE.Matrix4},uReset:{value:1},uMove:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:FS});this.q=new FullScreenQuad(this.m)}
 size(iw,ih,ow,oh){const u=this.m.uniforms;u.uIn.value.set(iw,ih);if(u.uOut.value.x!=ow||u.uOut.value.y!=oh){u.uOut.value.set(ow,oh);this.H.forEach(h=>h.setSize(ow,oh));this.reset=true}}
 /** shift the projection by a fraction of a pixel; call after the un-jittered matrices were used elsewhere */
 begin(){const c=this.cam,u=this.m.uniforms,h=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};this.n=(this.n+1)%32;const jx=(h(this.n+1,2)-.5)/u.uIn.value.x,jy=(h(this.n+1,3)-.5)/u.uIn.value.y;this.nowVP=(this._n??=new THREE.Matrix4).multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse.copy(c.matrixWorld).invert());u.uInv.value.copy(this.nowVP).invert();const e=c.projectionMatrix.elements;this.s8=e[8];this.s9=e[9];e[8]-=2*jx;e[9]-=2*jy;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();this.J.set(jx,jy)}
 end(color,depth){const c=this.cam,u=this.m.uniforms,e=c.projectionMatrix.elements;e[8]=this.s8;e[9]=this.s9;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();u.tC.value=color;u.tD.value=depth;u.tH.value=this.H[this.i].texture;u.uPrev.value.copy(this.vp);u.uReset.value=this.reset?1:0;this.reset=false;this.i^=1;this.r.setRenderTarget(this.H[this.i]);this.q.render(this.r);this.vp.copy(this.nowVP);return this.H[this.i]}}
