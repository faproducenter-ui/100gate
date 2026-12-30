import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {U} from '../../zone/engine/mats.js';

/** The ray of the camera lamp in the air: a third or a quarter of the size of the picture, a few steps from the eye to what stands in the way, each asks the shadow of the lamp. */
const VS='varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const FS=n=>`varying vec2 u; uniform highp sampler2D tD; uniform sampler2D tS,uNoise; uniform mat4 uInv,uShM; uniform vec3 uEye,uAt,uDir,uC; uniform float uCos,uTime,uFrame;
#include <packing>
void main(){ float z=texture2D(tD,u).r; vec4 w=uInv*vec4(u*2.-1.,z*2.-1.,1.); vec3 v=w.xyz/w.w-uEye; float L=min(length(v),9.); v=normalize(v);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*uFrame,vec2(.06711056,.00583715)))),s=0.,d=L/${n}.;
 for(int i=0;i<${n};i++){ vec3 p=uEye+v*(float(i)+j)*d,q=p-uAt; float r2=dot(q,q),c=dot(q,uDir)/sqrt(r2); float k=smoothstep(uCos,uCos+.16,c); if(k<=0.)continue; vec4 h=uShM*vec4(p,1.); vec3 t=h.xyz/h.w; float lit=t.z>1.?1.:step(t.z-.002,unpackRGBAToDepth(texture2D(tS,t.xy)));
  float n=texture2D(uNoise,p.xz*.23+vec2(uTime*.011,p.y*.31-uTime*.006)).r; s+=k*k*lit*(.45+1.1*n)/(r2+1.1); }
 gl_FragColor=vec4(uC*s*d,1.); }`;
export class Beam{
 /** n steps, a picture `part` times smaller */
 constructor(r,n=14,part=3){this.r=r;this.part=part;this.rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false});this.on=false;const v=x=>({value:x});
  this.m=new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:VS,fragmentShader:FS(n),uniforms:{tD:v(null),tS:v(null),uNoise:U.uNoise,uInv:v(new T.Matrix4),uShM:v(new T.Matrix4),uEye:v(new T.Vector3),uAt:v(new T.Vector3),uDir:v(new T.Vector3),uC:v(new T.Color),uCos:v(.8),uTime:U.uTime,uFrame:U.uFrame}});
  this.add=new T.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,vertexShader:VS,fragmentShader:'varying vec2 u; uniform sampler2D t; void main(){gl_FragColor=texture2D(t,u);}',uniforms:{t:v(this.rt.texture)}});
  this.a=new FullScreenQuad(this.m);this.b=new FullScreenQuad(this.add);}
 size(w,h){this.rt.setSize(Math.max(4,Math.round(w/this.part)),Math.max(4,Math.round(h/this.part)));}
 set(cam,l,k){this.on=k>.01&&!!l.shadow.map;if(!this.on)return;const u=this.m.uniforms;u.uAt.value.setFromMatrixPosition(l.matrixWorld);u.uDir.value.setFromMatrixPosition(l.target.matrixWorld).sub(u.uAt.value).normalize();u.uEye.value.setFromMatrixPosition(cam.matrixWorld);u.uCos.value=Math.cos(l.angle);u.uC.value.copy(l.color).multiplyScalar(k);this.l=l;}
 /** onto the picture, before it is gathered over time */
 draw(cam,to,depth){if(!this.on)return;const {r}=this,u=this.m.uniforms,ac=r.autoClear;u.tS.value=this.l.shadow.map.texture;u.uShM.value.copy(this.l.shadow.matrix);u.tD.value=depth;u.uInv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);r.autoClear=false;r.setRenderTarget(this.rt);this.a.render(r);r.setRenderTarget(to);this.b.render(r);r.autoClear=ac;}
}
