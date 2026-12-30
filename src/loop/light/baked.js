import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {U,want} from '../../zone/engine/mats.js';
import {BLOCK,GRID,LAMPS} from './charts.js';
import maps from './maps.json';

/** The light counted beforehand (scripts/light): six layers, each from one source. Here they are laid together by how strongly each source burns now,
 * into one picture for the walls and one small block of points for all that moves. Nothing is done while nothing changes. */
const pic=(n,half)=>{const t=new T.Texture;t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;t.colorSpace=T.NoColorSpace;want(()=>new T.ImageLoader().loadAsync(`assets/loop/light/${n}-${maps.tag}.webp`).then(i=>half?createImageBitmap(i,{resizeWidth:i.width/2,resizeHeight:i.height/2,resizeQuality:'medium',colorSpaceConversion:'none'}):i).then(i=>{t.image=i;t.needsUpdate=true;}));return t;};
/** An eye that has got used to a room sees it many times brighter than it is; the street in the window would burn white if the whole picture were raised,
 * so the light of the room is. [the sky, the lamps] */
export const GAIN=[13,4.5];
/** what comes from the corridor through the door is lifted more: in the dark room the eye is wide open */
const WEDGE=8;
/** and it sees more in the shade than there is: light of 1 stays, the less there is the more it is lifted, and nothing is flat black */
const SOFT=.6,LEAST=[.018,.004],soft=(e,k)=>Math.pow(e+LEAST[k],SOFT)/(e+1e-6);
const FS=`precision highp float; varying vec2 u; uniform sampler2D f1,f2,s1,s2,s3,s4,mo; uniform vec4 k1,k2; uniform float a2,split; uniform vec3 m1,m2;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec3 d(vec3 c){return c*c*c;}
void main(){ vec4 more=texture(mo,u); float a=more.b*24.<split?k2.x:a2; vec3 p=d(texture(f1,u).rgb)*m1*k1.xyz,q=d(texture(f2,u).rgb)*m2*vec3(a,k2.yz);
 vec3 A=texture(s1,u).rgb,B=texture(s2,u).rgb,C=texture(s3,u).rgb,D=texture(s4,u).rgb; float s=p.x+p.y,l=p.z+q.x+q.y+q.z;
 // the twelve numbers of the sides lie three by three: sky, its door, the lamps through the door, a, b, c
 o0=vec4(pow(vec2(s,l)+vec2(${LEAST}),vec2(${SOFT})),more.r,more.g); o1=vec4((A.rg*p.x+vec2(A.b,B.r)*p.y)/max(s,1e-6),(B.gb*p.z+C.rg*q.x+vec2(C.b,D.r)*q.y+D.gb*q.z)/max(l,1e-6)); if(s<1e-6)o1.xy=vec2(.333); if(l<1e-6)o1.zw=vec2(.333); }`;
export class Baked{
 /** low: the maps are half the size */
 constructor(r,low=false){this.r=r;this.k=[-1,-1,-1,-1,-1,-1,-1];const [w,h]=maps.size.map(v=>low?v/2:v);const rt=this.rt=new T.WebGLRenderTarget(w,h,{count:2,type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});rt.textures[1].type=T.UnsignedByteType;
  const x=maps.max,[gs,gl]=GAIN,un={k1:{value:new T.Vector4},k2:{value:new T.Vector4},a2:{value:0},split:{value:LAMPS.split},m1:{value:new T.Vector3(x.sky*gs,x.door_sky*gs,x.door_lamp*gl*WEDGE)},m2:{value:new T.Vector3(x.a,x.b,x.c).multiplyScalar(gl)}};
  this.pics=[['f1','full1'],['f2','full2'],['s1','side1'],['s2','side2'],['s3','side3'],['s4','side4'],['mo','more']].map(([u,n])=>(un[u]={value:pic(n,low&&n.startsWith('full'))}).value);
  this.q=new FullScreenQuad(new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:un,depthTest:false,depthWrite:false,vertexShader:'out vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:FS.replace('varying vec2 u;','in vec2 u;')}));
  const [bx,by,bz]=BLOCK;this.air=new T.Data3DTexture(new Uint16Array(bx*by*2*bz*4),bx,by*2,bz);Object.assign(this.air,{format:T.RGBAFormat,type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,unpackAlignment:1});
  // where each point lies in the block, and how far along the corridor it is
  this.at=[];this.far=[];for(const g of GRID)for(let k=0;k<g.n[2];k++)for(let j=0;j<g.n[1];j++)for(let i=0;i<g.n[0];i++){this.at.push(g.at+i+(j+k*by*2)*bx);this.far.push(g.lo[2]+g.size[2]*k/(g.n[2]-1)-4);}
  this.now=new Float32Array(this.at.length*8);
  want(()=>fetch(`assets/loop/light/air-${maps.tag}.bin?2`).then(q=>{if(!q.ok)throw new Error('light: '+q.status);return q.arrayBuffer();}).then(b=>{const h=new Uint16Array(b);this.v=new Float32Array(h.length);for(let i=0;i<h.length;i++)this.v[i]=T.DataUtils.fromHalfFloat(h[i])*(i<h.length/3?GAIN[0]:GAIN[1]);}));
  U.uLm.value=rt.textures[0];U.uLs.value=rt.textures[1];U.uPv.value=this.air;U.uZa.value.set(48.3,-.05,6);U.uZb.value.set(56.92,3.6,25.2);
  [U.uZ0,U.uZ1].forEach((u,i)=>{const g=GRID[i];u.value.fromArray([...g.lo,...g.size,...g.n]);});U.uBoxC.value.w=2.5;}
 /** door 0..1, lamps by their names 0..1 */
 update(door,lamp,force=false){if(!this.v)return;const [a0,a1]=LAMPS.a.map(lamp),b=lamp(LAMPS.b[0]),c=lamp(LAMPS.c[0]),k=[1,door,door*(.72*b+.10*a0+.18*c),a0,b,c,a1].map(v=>v<.004?0:v);/* a lamp that has gone out is out: the soft curve would show the last thousandth of it */if(!force&&k.every((v,i)=>Math.abs(v-this.k[i])<.004&&(v>0)===(this.k[i]>0)))return;this.k=k;
  const {r}=this,u=this.q.material.uniforms;u.k1.value.set(k[0],k[1],k[2],0);u.k2.value.set(k[3],k[4],k[5],0);u.a2.value=k[6];const was=r.getRenderTarget(),sm=r.shadowMap.needsUpdate;r.shadowMap.needsUpdate=false;r.setRenderTarget(this.rt);this.q.render(r);r.setRenderTarget(was);r.shadowMap.needsUpdate=sm;
  const N=this.at.length,D=this.air.image.data,row=BLOCK[0]*BLOCK[1],{v,now}=this,H=T.DataUtils.toHalfFloat;for(let i=0;i<N;i++){const a=this.far[i]<LAMPS.split?k[3]:k[6],o=this.at[i]*4;let fs=1,fl=1;for(let j=0;j<4;j++){const e=l=>v[(l*N+i)*4+j];let s=e(0)+k[1]*e(1),l=k[2]*WEDGE*e(2)+a*e(3)+k[4]*e(4)+k[5]*e(5);if(!j){fs=soft(s*.5,0);fl=soft(l*.5,1)}s*=fs;l*=fl;now[i*8+j]=s;now[i*8+4+j]=l;D[o+j]=H(s);D[o+row*4+j]=H(l);}}
  this.air.needsUpdate=true;U.uLOn.value=1;}
 /** light in the air at a point: [of the sky, of the lamps]; nothing outside the trial rooms */
 lit(p){if(!this.v||p.x<48.3||p.x>56.92||p.y<0||p.y>3.6||p.z<6||p.z>25.2||p.x<54.7&&(p.z<9||p.z>19.1))return null;const i=p.x<54.7?0:1,g=GRID[i],q=[p.x,p.y,p.z].map((c,a)=>Math.round(Math.min(1,Math.max(0,(c-g.lo[a])/g.size[a]))*(g.n[a]-1))),n=(i?GRID[0].n.reduce((a,b)=>a*b):0)+q[0]+(q[1]+q[2]*g.n[1])*g.n[0];return[this.now[n*8]*.5,this.now[n*8+4]*.5];}
 dispose(){this.rt.dispose();this.air.dispose();this.pics.forEach(t=>t.dispose());this.q.material.dispose();}
}
