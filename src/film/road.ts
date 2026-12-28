import * as T from 'three';
import {at,CUTS,HALF,heading,LENGTH,noise2,RAIL,SIGN} from './path';

/** The night road of the opening: one strip of ground with wet asphalt, markings and shoulders, a guard rail, spruces and grass. */
export type Surfaces=Record<'asphalt'|'asphaltD'|'ground'|'groundD'|'spruce'|'grass',T.Texture>;
export async function loadSurfaces(base=''):Promise<Surfaces>{
  const l=new T.TextureLoader(),files={asphalt:'asphalt-1',asphaltD:'asphalt-d1',ground:'ground-1',groundD:'ground-d1',spruce:'spruce-1',grass:'grass-1'} as const;
  const entries=await Promise.all(Object.entries(files).map(async([k,f])=>{
    const t=await l.loadAsync(`${base}assets/iso/film/${f}.webp`);t.wrapS=t.wrapT=k==='spruce'||k==='grass'?T.ClampToEdgeWrapping:T.RepeatWrapping;t.anisotropy=8;
    if(!k.endsWith('D'))t.colorSpace=T.SRGBColorSpace;return[k,t] as const;}));
  return Object.fromEntries(entries) as Surfaces;
}
const random=(seed:number)=>{let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};};
/** Value noise looked up in a small picture instead of being computed: the ground asks for it a dozen times in every pixel. */
const NOISE=`uniform sampler2D uN;
  float h21(vec2 p){return texture2D(uN,(floor(p)+.5)/256.).r;}
  float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(uN,(i+f+.5)/256.).r;}`;
function noiseTexture(){
  const r=random(91),d=new Uint8Array(256*256);for(let i=0;i<d.length;i++)d[i]=r()*256;const t=new T.DataTexture(d,256,256,T.RedFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}

function groundMaterial(t:Surfaces,time:{value:number}){
  const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.9,metalness:0,envMapIntensity:.55});
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uA:{value:t.asphalt},uAd:{value:t.asphaltD},uG:{value:t.ground},uGd:{value:t.groundD},uTime:time,uN:{value:noiseTexture()}});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 lay;attribute vec3 across;varying vec2 vLay;varying vec3 vAcross;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvLay=lay;vAcross=normalize(normalMatrix*across);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 vLay;varying vec3 vAcross;uniform sampler2D uA,uAd,uG,uGd;uniform float uTime;${NOISE}
      float gRoad,gWet,gRough,gPaint;vec2 gBend;
      /* a line of paint, sharp at any distance */
      float stripe(float x,float half_,float px){return clamp((half_-abs(x))/max(px,1e-4)+.5,0.,1.);}
      vec2 ring(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float r=h21(i),a=fract(t+r);vec2 c=(vec2(h21(i+7.),h21(i+13.))-.5)*.5;f-=c;float d=length(f),w=sin((d-a*.45)*42.)*smoothstep(.09,.0,abs(d-a*.45))*(1.-a);return f/max(d,.02)*w;}`)
    .replace('#include <map_fragment>',`
      {
        float s=vLay.x,d=vLay.y,a=abs(d),far=length(vViewPosition);
        vec2 u=vLay/2.4;float big=vn(vLay*.22),mid=vn(vLay*.9+5.);
        gRoad=1.-smoothstep(-.05,.05,a-${HALF.toFixed(2)}-(vn(vLay*vec2(1.7,1.))-.5)*.34);
        vec3 tar=texture2D(uA,u).rgb,earth=texture2D(uG,vLay/2.1).rgb;vec3 td=texture2D(uAd,u).rgb,gd=texture2D(uGd,vLay/2.1).rgb;
        /* where the wheels run the chips are polished and the water lies in a thin film */
        float lane=abs(a-1.78),track=smoothstep(.42,.12,abs(lane-.74));
        float patch_=step(.70,vn(floor(vLay*vec2(.16,.55)+.5)*3.7))*step(a,3.3);
        float seam=smoothstep(.035,.0,abs(vn(vLay*.65+31.)-.5))*smoothstep(.45,.7,big);
        float water=smoothstep(.61,.70,vn(vLay*vec2(.30,.85)+17.)*.62+mid*.22+track*.14+(a>2.9?.07:0.))*gRoad;
        tar*=mix(1.,.80,track)*(.82+.36*big);tar=mix(tar,vec3(.020),seam*.8);tar=mix(tar,tar*.80,patch_);
        /* paint, worn by the wheels */
        float px=fwidth(d)*.75,wear=smoothstep(.20,.58,td.b*.55+mid*.6);
        float dash=smoothstep(-.03,.03,1.5-abs(mod(s,9.)-4.5));
        gPaint=(stripe(a-3.32,.065,px)+stripe(d,.065,px)*dash)*gRoad*mix(.35,1.,wear);
        tar=mix(tar,vec3(.52,.52,.48),clamp(gPaint,0.,1.)*.85);
        /* the shoulder is gravel, further out the forest floor with moss on it */
        float moss=smoothstep(.42,.70,vn(vLay*.55+40.)*.7+mid*.3)*smoothstep(5.2,7.5,a);
        earth=mix(earth,vec3(dot(earth,vec3(.33))),.55-.25*moss);earth=mix(earth,vec3(.055,.075,.030)*(.5+gd.b),moss*.75);earth*=.72*(.7+.6*big);
        vec3 c=mix(earth*.62,tar*mix(.72,.50,water),gRoad);
        gBend=mix((gd.xy-.5)*2.4,(td.xy-.5)*1.9*(1.-.55*track)*(1.-gPaint*.5),gRoad);
        float calm=smoothstep(26.,5.,far);gBend*=mix(.25,1.,calm);
        gBend=mix(gBend,ring(vLay*5.,uTime*1.4)*.35*calm+ring(vLay*3.3+9.,uTime*1.1)*.3*calm,water);
        gRough=mix(.86,mix(mix(.50,.36,track),.07,water),gRoad);
        /* what a pixel can no longer resolve becomes roughness instead of glitter */
        gRough=sqrt(gRough*gRough+(1.-calm)*.035*gRoad*(1.-water*.6));
        diffuseColor.rgb=c;
      }`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=gRough;')
    .replace('#include <normal_fragment_maps>',`{vec3 r=normalize(vAcross),f=normalize(cross(normal,r));normal=normalize(normal-r*gBend.y-f*gBend.x*.9);}`);
  };
  m.customProgramCacheKey=()=>'film-ground';return m;
}

function strip(step:number){
  const rows=Math.floor(LENGTH/step)+1,n=CUTS.length,pos=new Float32Array(rows*n*3),lay=new Float32Array(rows*n*2),across=new Float32Array(rows*n*3),idx:number[]=[];
  for(let i=0;i<rows;i++)for(let j=0;j<n;j++){
    const s=Math.min(LENGTH,i*step),d=CUTS[j]!,p=at(s,d),k=i*n+j;pos.set([p.x,p.y,p.z],k*3);lay.set([s,d],k*2);across.set([-Math.cos(p.h),0,Math.sin(p.h)],k*3);
    if(i<rows-1&&j<n-1)idx.push(k,k+n,k+1,k+1,k+n,k+n+1);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('lay',new T.BufferAttribute(lay,2));g.setAttribute('across',new T.BufferAttribute(across,3));
  g.setIndex(idx);g.computeVertexNormals();
  if(g.getAttribute('normal').getY(Math.floor(rows/2)*n+n/2|0)<0){for(let i=0;i<idx.length;i+=3){const t=idx[i+1]!;idx[i+1]=idx[i+2]!;idx[i+2]=t;}g.setIndex(idx);g.computeVertexNormals();}
  return g;
}

/** A spruce: a trunk and whorls of drooping branches, each one folded along its stem so that it has a body from every side. */
export function spruce(seed:number,whorls:number,arms:number,tall=11){
  const r=random(seed),p:number[]=[],n:number[]=[],uv:number[]=[],trunk:number[]=[];
  const quad=(a:T.Vector3[],t:number[][],up:T.Vector3[])=>{for(const k of [0,1,2,2,1,3]){p.push(a[k]!.x,a[k]!.y,a[k]!.z);uv.push(...t[k]!);n.push(up[k]!.x,up[k]!.y,up[k]!.z);}};
  for(let w=0;w<whorls;w++){
    const y=1.3+(tall-1.5)*Math.pow(w/whorls,.92),L=(2.75*Math.pow(1-y/(tall+.4),.78)+.28);
    for(let k=0;k<arms;k++){
      const yaw=k/arms*Math.PI*2+w*1.9+(r()-.5)*.7,len=L*(.78+.4*r()),wide=len*.46,drop=.20+.35*(1-w/whorls)+.12*r(),out=new T.Vector3(Math.cos(yaw),0,Math.sin(yaw)),side=new T.Vector3(-out.z,0,out.x),base=y+(r()-.5)*.35;
      const stem=(t:number)=>out.clone().multiplyScalar(.05+len*t).setY(base+len*(.10*t-drop*t*t));
      for(let q=0;q<2;q++){const a=q*.5,b=a+.5;
        for(const h of [-1,1]){
          const edge=(t:number)=>stem(t).addScaledVector(side,h*wide).add(new T.Vector3(0,-wide*.55,0)),v=(t:number)=>1-(1-t),face=out.clone().multiplyScalar(.55).addScaledVector(side,h*.45).setY(.72).normalize(),mid=out.clone().multiplyScalar(.5).setY(.86).normalize();
          quad([stem(a),stem(b),edge(a),edge(b)],[[.5,v(a)],[.5,v(b)],[.5+h*.5,v(a)],[.5+h*.5,v(b)]],[mid,mid,face,face]);
        }}
    }
  }
  const sides=6;for(let i=0;i<sides;i++){const a=i/sides*Math.PI*2,b=(i+1)/sides*Math.PI*2,P=(x:number,y:number,R:number)=>[Math.cos(x)*R,y,Math.sin(x)*R];
    for(const q of [P(a,-.4,.17),P(a,tall*.97,.02),P(b,-.4,.17),P(b,-.4,.17),P(a,tall*.97,.02),P(b,tall*.97,.02)])trunk.push(...q);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const tg=new T.BufferGeometry();tg.setAttribute('position',new T.Float32BufferAttribute(trunk,3));tg.computeVertexNormals();return{branches:g,trunk:tg};
}

/** Three crossed cards of grass. */
export function tuft(){
  const blade=new T.BufferGeometry(),bp:number[]=[],bu:number[]=[],bn:number[]=[];
  for(const a of [0,1.05,2.1]){const x=Math.cos(a)*.5,z=Math.sin(a)*.5;for(const [k,v] of [[-1,0],[1,0],[-1,1],[-1,1],[1,0],[1,1]] as const){bp.push(x*k,v*.72,z*k);bu.push(k*.5+.5,v);bn.push(0,1,0);}}
  blade.setAttribute('position',new T.Float32BufferAttribute(bp,3));blade.setAttribute('uv',new T.Float32BufferAttribute(bu,2));blade.setAttribute('normal',new T.Float32BufferAttribute(bn,3));return blade;
}

function rail(){
  const pos:number[]=[],idx:number[]=[],prof=[[0,.50],[.055,.54],[.055,.60],[0,.65],[.055,.70],[.055,.76],[0,.80]],steps=Math.round((RAIL.to-RAIL.from)/2);
  for(let i=0;i<=steps;i++){const s=RAIL.from+i*2,p=at(s,RAIL.d),c=Math.cos(p.h),z=Math.sin(p.h),sink=i===0||i===steps?.45:0;for(const [o,y] of prof)pos.push(p.x+c*o!,p.y+y!-sink,p.z-z*o!);}
  const n=prof.length;for(let i=0;i<steps;i++)for(let j=0;j<n-1;j++){const k=i*n+j;idx.push(k,k+1,k+n,k+1,k+n+1,k+n);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const zinc=new T.MeshStandardMaterial({color:0x6d7476,roughness:.42,metalness:.75,side:T.DoubleSide}),root=new T.Group();root.add(new T.Mesh(g,zinc));
  const posts=new T.InstancedMesh(new T.BoxGeometry(.10,1.05,.14).translate(0,.28,0),zinc,steps+1),eyes=new T.InstancedMesh(new T.BoxGeometry(.012,.055,.10),new T.MeshStandardMaterial({color:0xff7a2a,roughness:.3,emissive:0xff5a10,emissiveIntensity:.05}),Math.ceil(steps/3)),m=new T.Matrix4(),q=new T.Quaternion(),one=new T.Vector3(1,1,1);let e=0;
  for(let i=0;i<=steps;i++){const s=RAIL.from+i*2,p=at(s,RAIL.d+.09),t=at(s,RAIL.d-.062);q.setFromAxisAngle(new T.Vector3(0,1,0),p.h);posts.setMatrixAt(i,m.compose(new T.Vector3(p.x,p.y,p.z),q,one));if(i%3===1&&e<eyes.count)eyes.setMatrixAt(e++,m.compose(new T.Vector3(t.x,p.y+.65,t.z),q,one));}
  root.add(posts,eyes);return{root,eyes:eyes.material as T.MeshStandardMaterial};
}

/** where the camera stands: over the road before the first bend, and across the guard rail from the place where the cars meet */
const clear=(s:number,d:number)=>s>366&&s<384&&d>0&&d<15||s>78&&s<100&&d<0&&d>-9.5;
export type Road={root:T.Group;time:{value:number};/** cat's eyes and the sign answer the headlights */reflect(k:number):void};
export function buildRoad(t:Surfaces,lite=false):Road{
  const root=new T.Group(),time={value:0},r=random(5);
  const ground=new T.Mesh(strip(lite?1.6:1),groundMaterial(t,time));ground.name='ground';ground.frustumCulled=false;root.add(ground);
  const {root:railRoot,eyes}=rail();root.add(railRoot);

  // the forest: thick, right up to the ditch on the hill side, down the slope on the other
  const needles=new T.MeshLambertMaterial({map:t.spruce,alphaTest:.42,side:T.DoubleSide,color:0x7f8680}),bark=new T.MeshLambertMaterial({color:0x2a221c});
  needles.alphaToCoverage=!lite;
  // a branch is dark near the trunk and under the one above it, and light falls through its needles: no flat green card
  needles.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTree;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTree=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vTree;float th(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453);}float tn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(th(i),th(i+vec3(1,0,0)),f.x),mix(th(i+vec3(0,1,0)),th(i+vec3(1,1,0)),f.x),f.y),mix(mix(th(i+vec3(0,0,1)),th(i+vec3(1,0,1)),f.x),mix(th(i+vec3(0,1,1)),th(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <map_fragment>',`#include <map_fragment>
      {float out_=smoothstep(.15,1.9,length(vTree.xz)),n=tn(vTree*2.6)*.6+tn(vTree*7.)*.4;float g=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(g)*vec3(.92,1.,.90),.55)*mix(.22,1.15,out_)*mix(.35,1.25,n);}`);};
  // the second row stands behind the first and in the fog: fewer, larger branches
  const kinds=[spruce(3,lite?10:14,lite?4:5),spruce(8,lite?9:12,lite?4:5),spruce(21,lite?8:11,lite?4:5,8.5),spruce(3,7,4),spruce(8,7,3),spruce(21,6,4,8.5)],spots:T.Matrix4[][]=[[],[],[],[],[],[]],want=lite?260:500;
  for(let i=0,tries=0;i<want&&tries<want*20;tries++){
    const s=r()*LENGTH,left=r()<.56,d=left?-(8.4+Math.pow(r(),1.35)*24):7.2+Math.pow(r(),1.3)*24;
    if(Math.hypot((s-SIGN.s+6)/16,(d-SIGN.d)/5)<1||clear(s,d))continue;
    const p=at(s,d),k=.62+.75*r();spots[Math.floor(r()*3)+(Math.abs(d)>13?3:0)]!.push(new T.Matrix4().compose(new T.Vector3(p.x,p.y-.15,p.z),new T.Quaternion().setFromEuler(new T.Euler((r()-.5)*.07,r()*6.28,(r()-.5)*.07)),new T.Vector3(k*(.85+.3*r()),k,k)));i++;
  }
  // in pieces along the road, so that what is behind the camera is not drawn
  kinds.forEach((kind,i)=>{
    const cells=new Map<number,T.Matrix4[]>();for(const m of spots[i]!){const key=Math.floor(m.elements[14]!/45)*100+Math.floor(m.elements[12]!/45);(cells.get(key)??cells.set(key,[]).get(key)!).push(m);}
    for(const list of cells.values())for(const [g,mat] of [[kind.branches,needles],[kind.trunk,bark]] as const){const im=new T.InstancedMesh(g,mat,list.length);list.forEach((m,k)=>im.setMatrixAt(k,m));im.computeBoundingSphere();root.add(im);}
  });

  const blade=tuft();
  const grass=new T.MeshLambertMaterial({map:t.grass,alphaTest:.38,side:T.DoubleSide,color:0x7d8068});grass.alphaToCoverage=!lite;
  const tufts=lite?900:2600,cells=new Map<number,T.Matrix4[]>();
  for(let i=0;i<tufts;i++){
    const s=r()*LENGTH,left=r()<.5,d=(left?-1:1)*(4.35+Math.pow(r(),1.7)*5.5);if(noise2(s*.33,d*.5+(left?0:50))<.34)continue;
    const p=at(s,d),k=.45+.8*r(),m=new T.Matrix4().compose(new T.Vector3(p.x,p.y-.05,p.z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),r()*6.28),new T.Vector3(k,k*(.6+.6*r()),k)),key=Math.floor(s/40);
    (cells.get(key)??cells.set(key,[]).get(key)!).push(m);
  }
  for(const list of cells.values()){const im=new T.InstancedMesh(blade,grass,list.length);list.forEach((m,k)=>im.setMatrixAt(k,m));im.computeBoundingSphere();root.add(im);}

  const sign=makeSign();const sp=at(SIGN.s,SIGN.d);sign.root.position.set(sp.x,sp.y,sp.z);sign.root.rotation.y=heading(SIGN.s)+Math.PI+.10;root.add(sign.root);
  return{root,time,reflect(k){eyes.emissiveIntensity=.05+3*k;sign.face.emissiveIntensity=.05+.75*k;}};
}

/** The reserve's sign: a drawn plate on two posts that answers the headlights. */
function makeSign(){
  const c=document.createElement('canvas');c.width=1024;c.height=640;const g=c.getContext('2d')!,r=random(4);
  g.fillStyle='#d5d6cf';g.fillRect(0,0,1024,640);g.strokeStyle='#1a1b1b';g.lineWidth=16;g.beginPath();g.roundRect(26,26,972,588,34);g.stroke();g.fillStyle='#1a1b1b';g.textAlign='center';g.textBaseline='middle';
  g.font='700 196px "PT Sans Narrow","Arial Narrow",Arial';g.fillText('ЗАРНИЦА',470,250,730);g.fillText('2',916,250,90);g.fillRect(90,392,844,8);g.font='700 78px "PT Sans Narrow","Arial Narrow",Arial';g.fillText('ПРОЕЗДА НЕТ',512,492,820);
  // somebody has painted the name out: two strokes of a wide brush, and what ran down from them
  g.strokeStyle='rgba(96,20,14,.93)';g.lineCap='round';for(const [x0,y0,x1,y1] of [[70,350,960,168],[96,176,940,336]] as const){for(let k=0;k<26;k++){const o=(k-13)*2.3,w=2+r()*4;g.lineWidth=w;g.globalAlpha=.55+.45*r();g.beginPath();g.moveTo(x0+r()*24,y0+o);g.quadraticCurveTo(512,(y0+y1)/2+o+(r()-.5)*12,x1-r()*40,y1+o);g.stroke();}}
  g.globalAlpha=1;for(let k=0;k<13;k++){const x=120+r()*800,y=230+r()*90,l=40+r()*190,q=g.createLinearGradient(0,y,0,y+l);q.addColorStop(0,'rgba(96,20,14,.9)');q.addColorStop(1,'rgba(96,20,14,.25)');g.strokeStyle=q;g.lineWidth=3+r()*5;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*4,y+l);g.stroke();}
  // rust from the bolts and dirt thrown up by the cars
  for(const [x,y] of [[70,60],[954,60],[70,580],[954,580]] as const){const q=g.createLinearGradient(x,y,x,y+150);q.addColorStop(0,'rgba(96,48,20,.75)');q.addColorStop(1,'rgba(96,48,20,0)');g.fillStyle=q;g.fillRect(x-7,y,14,150);}
  for(let i=0;i<900;i++){g.fillStyle=`rgba(26,24,18,${r()*.28})`;g.beginPath();g.arc(r()*1024,640-Math.pow(r(),2)*640,1+r()*5,0,7);g.fill();}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  const face=new T.MeshStandardMaterial({map:tex,roughness:.5,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.05}),steel=new T.MeshStandardMaterial({color:0x3a3f40,roughness:.6,metalness:.7}),root=new T.Group();
  const plate=new T.Mesh(new T.PlaneGeometry(1.9,1.19),face);plate.position.set(0,2.35,.045);root.add(plate);
  const back=new T.Mesh(new T.BoxGeometry(1.92,1.21,.03),steel);back.position.set(0,2.35,.02);root.add(back);
  for(const x of [-.65,.65]){const p=new T.Mesh(new T.CylinderGeometry(.038,.038,3.6,8),steel);p.position.set(x,1.2,-.03);root.add(p);}
  return{root,face};
}
