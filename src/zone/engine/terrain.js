import * as THREE from 'three';
import {U,HSPAN,patch,set,tex} from './mats.js';
import {clamp} from './util.js';
const N=1024; let D=null;
// islands are shared by the shader, kerbs and planting: [x,z,rx,rz]
export const ISLANDS=[[-21,13,13.5,12.5],[5.5,14,4.6,8.5],[24,20,7,3.6],[-8,-33,13.5,9],[-30,-14,8,6]];
export function genTerrain(r){
 const rt=new THREE.WebGLRenderTarget(N,N,{type:THREE.FloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
 const isl=ISLANDS.map(i=>`vec4(${i.map(v=>v.toFixed(2)).join()})`).join();
 const m=new THREE.ShaderMaterial({uniforms:{n:U.uNoise},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 u; uniform sampler2D n;
 float bx(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
 vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
 vec2 vor(vec2 x){vec2 c=floor(x),f=fract(x),mr;float md=8.;vec2 mg;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h2(c+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h2(c+g)-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return vec2(md,h2(c+mg).x);}
 void main(){ vec2 p=(u-.5)*${HSPAN}.; vec4 a=texture(n,p*.013),b=texture(n,p*.05+.3),c=texture(n,p*.21+.7);
  vec2 w=p+(vec2(a.r,b.r)-.5)*3.+(vec2(b.g,c.g)-.5)*1.2; float d=bx(w,vec2(4.,8.),vec2(32.,47.),4.); d=min(d,bx(w,vec2(-46.,36.),vec2(34.,4.2),1.)); d=min(d,bx(w,vec2(4.,-54.),vec2(5.,22.),1.)); d=min(d,bx(p,vec2(43.,4.),vec2(7.,27.),1.)); d=min(d,bx(w,vec2(10.,62.),vec2(5.,14.),1.));
  vec4 I[${ISLANDS.length}]=vec4[](${isl}); float di=1e3; for(int i=0;i<${ISLANDS.length};i++){vec2 q=(p-I[i].xy)/I[i].zw; di=min(di,(length(q)-1.)*min(I[i].z,I[i].w));}
  float asp=1.-smoothstep(-.6,.9,d); asp*=smoothstep(-.05,.1,di);
  float path=1.-smoothstep(.9,1.5,abs(length((p-vec2(-21.,13.))/vec2(1.05,1.))-6.)); path=max(path,1.-smoothstep(1.,1.6,abs(p.x+21.+(b.r-.5)*2.)+step(.5,-di)*0.)); if(length((p-vec2(-21.,13.))/vec2(13.5,12.5))<1.)asp=max(asp,path*.8*smoothstep(.35,.55,b.g+.15));
  vec2 v1=vor(p*.24+(vec2(b.r,b.g)-.5)*.9),v2=vor(p*.62+7.+(vec2(c.r,c.g)-.5)*.5); float wd=smoothstep(.35,.7,a.g*.6+b.a*.4);
  float cr=(1.-smoothstep(.01,.03+.055*wd,v1.x))*smoothstep(.30,.5,b.r+.1); cr=max(cr,(1.-smoothstep(.0,.05,v2.x))*smoothstep(.47,.62,a.r*.5+b.g*.5)*.85); float brk=smoothstep(.62,.72,a.g*.45+b.r*.55); asp*=1.-brk*.95;
  float h=.028+(a.a-.5)*.20+(b.r-.5)*.10+(v1.y-.5)*.030+(v2.y-.5)*.012*wd; h+=.022*cr; float soil=1.-asp; h+=soil*(.115+(a.r-.35)*.38+(b.g-.4)*.16+(c.r-.5)*.05); h+=smoothstep(.0,-1.5,di)*.07;
  float flat_=0.; flat_=max(flat_,1.-smoothstep(0.,1.5,bx(p,vec2(55.8,4.),vec2(8.,25.),0.))); flat_=max(flat_,1.-smoothstep(0.,1.2,bx((mat2(.9689,.2474,-.2474,.9689)*(p-vec2(23.,-10.)))+vec2(0.),vec2(0.),vec2(10.7,6.7),0.))); h=mix(h,.02,flat_);
  gl_FragColor=vec4(h,asp,cr,soil*smoothstep(.32,.6,a.r*.4+b.g*.6)); }`});
 const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m),s=new THREE.Scene();s.add(q);q.frustumCulled=false; r.setRenderTarget(rt);r.render(s,new THREE.Camera());
 D=new Float32Array(N*N*4);r.readRenderTargetPixels(rt,0,0,N,N,D);r.setRenderTarget(null);U.uH.value=rt.texture;
}
export function smp(x,z,c=0){const u=clamp((x/HSPAN+.5)*N-.5,0,N-1.001),v=clamp((z/HSPAN+.5)*N-.5,0,N-1.001),i=u|0,j=v|0,a=u-i,b=v-j,k=(j*N+i)*4+c;return (D[k]*(1-a)+D[k+4]*a)*(1-b)+(D[k+N*4]*(1-a)+D[k+N*4+4]*a)*b}
export const height=(x,z)=>smp(x,z,0);
export const RIP=`
vec2 hh(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
vec2 ripple(vec2 p){vec2 s=vec2(0.);for(int i=0;i<3;i++){vec2 q=p*(3.+float(i)*1.7)+float(i)*11.;vec2 c=floor(q),h=hh(c);float t=fract(uTime*(.9+.4*h.y)+h.x);h=hh(c+floor(uTime*(.9+.4*h.y)+h.x)*7.);if(h.x>uRain*1.1)continue;vec2 f=fract(q)-.5-(h-.5)*.5;float d=length(f),r=t*.42;s+=f/max(d,.01)*sin((d-r)*52.)*smoothstep(.07,0.,abs(d-r))*(1.-t)*(1.-t);}return s;}
`;
export function buildGround(){
 const n=300,g=new THREE.PlaneGeometry(HSPAN,HSPAN,n,n);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,height(x,z));uv.setXY(i,x,z)}g.computeVertexNormals();
 const a=set('asphalt_02',3.1); const m=new THREE.MeshStandardMaterial({...a,roughness:1,metalness:0});
 patch(m,{uniforms:{tL:{value:tex('forest_leaves_04_d.webp',1)},tLn:{value:tex('forest_leaves_04_n.webp')},tG:{value:tex('grass_path_2_d.webp',1)},tGn:{value:tex('grass_path_2_n.webp')},uH:U.uH,uRefl:U.uRefl,uReflOn:U.uReflOn,uReflM:U.uReflM},
  vert:`transformed.y=max(position.y,uLevel);`,vhead:'uniform float uLevel;',
  head:'uniform sampler2D tL,tLn,tG,tGn,uH,uRefl; uniform float uReflOn; uniform mat4 uReflM;'+RIP,porous:.0,
  color:`vec2 w=vWp.xz,P2=w; vec4 nA=texture(uNoise,w*.031),nB=texture(uNoise,w*.17+.37),nC=texture(uNoise,w*.9); vec4 hm=texture(uH,w/${HSPAN}.+.5);
  vec3 A=diffuseColor.rgb; vec2 w2=mat2(.8,.6,-.6,.8)*w; vec3 A2=texture(map,w2/2.3).rgb; A=mix(A,A2,smoothstep(.42,.58,nA.g)); float la=dot(A,vec3(.333)); A=mix(vec3(la),A,.35)*mix(.95,1.55,nA.r)*vec3(1.03,1.,.95); A=pow(A*1.9,vec3(1.35))*.62; A*=mix(.62,1.10,nB.r);
  float asp=clamp(hm.g,0.,1.); float soil=1.-smoothstep(.38,.62,asp+(la-.10)*1.8+(nC.r-.5)*.35); float cr=smoothstep(.25,.7,hm.b+(nC.g-.5)*.5); soil=max(soil,cr*.95);
  vec2 ul=w/2.1,ug=mat2(.9,.436,-.436,.9)*w/2.7; vec3 L=texture(tL,ul).rgb,L2=texture(tL,mat2(.5,.866,-.866,.5)*w/1.7).rgb; L=mix(L,L2,smoothstep(.4,.6,nB.g)); vec3 G=texture(tG,ug).rgb;
  float gm=smoothstep(.35,.62,nA.g*.45+nB.r*.55); L=mix(vec3(dot(L,vec3(.33))),L,.55)*vec3(.80,.74,.64); G=mix(vec3(dot(G,vec3(.33))),G,.75)*vec3(.62,.70,.46); vec3 S=mix(L,G,max(gm,cr*.8)); float mo=smoothstep(.50,.66,nB.g*.55+nA.r*.45)*.8; S=mix(S,vec3(.050,.072,.020)*(.45+1.3*nC.b),max(mo*.75,cr*.55*nC.g*1.6));
  float edge=smoothstep(.0,.6,hm.b)+smoothstep(.95,.55,asp)*.8; float film=smoothstep(.50,.70,nC.r*.35+nB.g*.4+nA.g*.25+.16*edge)*(1.-soil); A=mix(A,vec3(.062,.078,.022)*(.5+nC.b),film*.72); float lf=smoothstep(.60,.70,nB.b*.2+nC.g*.35+nA.r*.45+.1*edge); A=mix(A,L*.6,lf*.75);
  diffuseColor.rgb=mix(A,S,soil); float det=(la-.12)*.045-nC.g*.012; float depth=uLevel-hm.r-det*(1.-soil)*1.; float water=smoothstep(.0,.010,depth)*smoothstep(.2,.5,V0.x); float damp=smoothstep(-.05,.004,depth);
  float wz=max(wetG*.85,damp); diffuseColor.rgb*=mix(1.,.40,wz*(1.-.25*soil)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.56,.5)*exp(-max(depth,0.)*14.),water); wetG=max(wetG,damp);`,
  rough:`roughnessFactor=mix(mix(.86,.62,(1.-soil)*wz),.97,soil); roughnessFactor=mix(roughnessFactor,.44,(1.-soil)*wz*smoothstep(.35,.65,nC.r+.2)); roughnessFactor=mix(roughnessFactor,.02,water); wetG*=0.;`,
  normal:`{ vec3 ln=texture(tLn,ul).xyz*2.-1.,gn=texture(tGn,ug).xyz*2.-1.; vec3 q=normalize(mix(ln,gn,gm)); vec3 sn=normalize(normalize(vWn)+vec3(q.x,0.,q.y)*1.1); normal=normalize(mix(normal,(viewMatrix*vec4(sn,0.)).xyz,soil));
   vec2 wv=(texture(uNoise,w*.35+uTime*vec2(.03,.021)).rg+texture(uNoise,w*.8-uTime*vec2(.05,.03)).gr-1.)*.028*(.3+uWind); vec2 rp=uRain>.02?ripple(w)*.22*uRain*smoothstep(28.,6.,length(vWp-cameraPosition)):vec2(0.); gRip=wv+rp; normal=normalize(mix(normal,normalize((viewMatrix*vec4(gRip.x,1.,gRip.y,0.)).xyz),water)); }`,
  spec:`if(uReflOn>.5){ vec4 rq=uReflM*vec4(vWp.x,uLevel,vWp.z,1.); vec2 ru=rq.xy/rq.w; float wetA=(1.-soil)*wz*smoothstep(.95,.3,roughnessFactor); vec2 jn=water>.5?gRip*.9:(nC.rg-.5)*.05; vec3 rf=textureLod(uRefl,clamp(ru+jn,.002,.998),mix(3.2,0.,water)).rgb; radiance=mix(radiance,rf,max(water,wetA*.55)*smoothstep(.1,.4,V0.x)); }`});
 const ob=m.onBeforeCompile;m.onBeforeCompile=s=>{ob(s);s.fragmentShader=s.fragmentShader.replace('void main() {','vec2 gRip=vec2(0.);\nvoid main() {')};
 const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;mesh.name='ground';return mesh}
