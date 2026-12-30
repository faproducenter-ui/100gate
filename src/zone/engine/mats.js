import * as THREE from 'three';
import {fbm} from './util.js';
// a lamp that is out, out of reach or beside its cone costs nothing, and at night neither does the sun with its shadow
{const C=THREE.ShaderChunk,[a,b]=C.lights_fragment_begin.split('#if ( NUM_DIR_LIGHTS > 0 )'),wrap=(s,on)=>s.replace(/RE_Direct\( directLight[^;]+;/g,m=>`if( ${on} ) { ${m} }`);
 if(b)C.lights_fragment_begin=wrap(a,'directLight.visible')+'#if ( NUM_DIR_LIGHTS > 0 )'+wrap(b.replace('( directLight.visible && receiveShadow )','( directionalLight.color.g > 0.0 && receiveShadow )'),'directionalLight.color.g > 0.0')}
// Uniforms shared by every surface: weather, fog, sky visibility volume
export const U={uTime:{value:0},uWet:{value:.5},uLevel:{value:.0},uRain:{value:0},uWind:{value:.5},
 uFogD:{value:.012},uFogC:{value:new THREE.Color(.56,.6,.62)},uSky:{value:new THREE.Color(.6,.64,.68)},
 uVis:{value:null},uVisMin:{value:new THREE.Vector3()},uVisSize:{value:new THREE.Vector3(1,1,1)},uNoise:{value:null},uH:{value:null},
 uRefl:{value:null},uReflM:{value:new THREE.Matrix4()},uReflOn:{value:0},uRes:{value:new THREE.Vector2(1,1)},uSpec:{value:1},uFrame:{value:0},uBias:{value:0},/* 1: he stands in a lock with both doors shut, and no light of the place outside is seen */uLock:{value:0},/* the sky inside: less than 1 where the lamps of the corridor have gone out */uDim:{value:1},
 /* the light counted beforehand (loop/light): how much of the sky and of the lamps falls on the walls of the trial rooms, from which side; the same in the air for all that moves */
 uLm:{value:null},uLs:{value:null},uPv:{value:null},uLOn:{value:0},uZa:{value:new THREE.Vector3},uZb:{value:new THREE.Vector3},uZ0:{value:new THREE.Matrix3},uZ1:{value:new THREE.Matrix3},uTube:{value:new THREE.Color(.86,1,.88)},
 /* what the camera lamp throws back from the place it falls on */uBnc:{value:new THREE.Vector3},uBncC:{value:new THREE.Color(0,0,0)},
 /* the room the pictures of reflections were taken in: its middle, half its size; w: is there one */uBoxC:{value:new THREE.Vector4},uBoxH:{value:new THREE.Vector3()},
 /* loose things and living ones: a soft dark patch on the floor under each (middle, size) */uCap:{value:Array.from({length:14},()=>new THREE.Vector4)},uCapN:{value:0},
 /* where the camera lamp is and which way it shines (w: how strongly): grains of dust are seen only there */uBmP:{value:new THREE.Vector4},uBmD:{value:new THREE.Vector4(0,0,-1,.77)}};
export const HSPAN=150;
export function makeNoise(){const n=256,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,u=x/n,v=y/n;
  d[i]=255*fbm(u*8,v*8,5,8);d[i+1]=255*fbm(u*16+40,v*16+80,4,16);d[i+2]=255*fbm(u*64,v*64,2,64);d[i+3]=255*fbm(u*4+20,v*4+4,6,4)}
 const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;U.uNoise.value=t}
export const COMMON=`
uniform float uTime,uWet,uLevel,uRain,uWind,uFogD,uSpec,uFrame,uBias,uLock,uDim; uniform vec3 uFogC,uSky,uVisMin,uVisSize; uniform highp sampler3D uVis; uniform sampler2D uNoise;
vec4 visAt(vec3 p,float l){ vec3 q=(p-uVisMin)/uVisSize; vec3 e=smoothstep(vec3(0.),vec3(.03),q)*smoothstep(vec3(0.),vec3(.03),1.-q); float k=e.x*e.z*smoothstep(0.,.04,1.-q.y);
  return mix(vec4(1.,0.,.55,0.),textureLod(uVis,clamp(q,.001,.999),l),k);}
vec3 fogApply(vec3 c,vec3 wp,vec3 cam){ vec3 v=wp-cam; float d=length(v); float H=38.; float a=exp(-max(cam.y,0.)/H); float dy=v.y/H; float I=abs(dy)>1e-3?(1.-exp(-dy))/dy:1.;
  float n=texture(uNoise,wp.xz*.006+vec2(uTime*.0035,uTime*.0012)).a; float low=exp(-max(wp.y,0.)*.35)*.5; float od=uFogD*d*a*I*(.72+.7*n)+uFogD*low*smoothstep(8.,60.,d)*n*5.;
  float f=1.-exp(-od); return mix(c,uFogC*(1.+.10*clamp(v.y/max(d,1.),-.2,1.)),f);}
`;
/** light counted beforehand. Every value is a share of the open sky or of a burning lamp; E: flat .5*V.x + V.yzw along the normal, as in visAt */
const LIGHT=`
uniform highp sampler3D uPv; uniform float uLOn; uniform vec3 uZa,uZb,uTube,uBnc,uBncC; uniform mat3 uZ0,uZ1; uniform vec4 uBoxC; uniform vec3 uBoxH;
// two grids lie side by side in one block of 18 x 14 x 39 points: the room, the corridor; below the sky, above the lamps
void pvAt(vec3 p,out vec4 S,out vec4 L){ bool room=p.x<54.70; mat3 Z=room?uZ0:uZ1; vec3 q=clamp((p-Z[0])/Z[1],0.,1.),t=q*(Z[2]-1.)+.5; if(!room)t.x+=13.; vec3 d=vec3(18.,14.,39.); S=textureLod(uPv,t/d,0.); t.y+=7.; L=textureLod(uPv,t/d,0.); }
vec3 boxed(vec3 r){ vec3 p=vWp-uBoxC.xyz; if(uBoxH.x<=0.||any(greaterThan(abs(p),uBoxH*1.04)))return r; vec3 t=(sign(r)*uBoxH*1.05-p)/(abs(r)+1e-4)*sign(r); return normalize(p+r*min(t.x,min(t.y,t.z))); }
float inZone(vec3 p){ if(uLOn<.5||any(lessThan(p,uZa))||any(greaterThan(p,uZb)))return 0.; return p.x<54.70?step(9.,p.z)*step(p.z,19.1):smoothstep(6.,9.,p.z); }
`;
const VERT_HEAD=`varying vec3 vWp; varying vec3 vWn; varying vec3 vOp; varying float vIid; uniform float uTime,uWind;
`;
const VERT_POS=`
{ vec4 wp4=vec4(transformed,1.); vec3 wn=objectNormal; vOp=position; vIid=0.;
#ifdef USE_INSTANCING
 wp4=instanceMatrix*wp4; wn=mat3(instanceMatrix)*wn; vIid=fract(instanceMatrix[3].x*.371+instanceMatrix[3].z*.713);
#endif
 wp4=modelMatrix*wp4; vWp=wp4.xyz; vWn=normalize(mat3(modelMatrix)*wn);
#ifdef WIND
 float fl=FLEX; vec3 wo=vWp; float g=.5+.5*sin(uTime*.35+wo.x*.05+wo.z*.03);
 vec3 dsp=vec3(sin(uTime*1.3+wo.x*.35+wo.y*.2)+.6*sin(uTime*2.9+wo.z*.9+wo.x),.25*sin(uTime*2.1+wo.x*1.3),.6*cos(uTime*1.1+wo.z*.4))*fl*uWind*(.35+g)*WAMP; dsp.x+=fl*uWind*g*WAMP*1.2;
 vWp+=dsp; mvPosition=viewMatrix*vec4(vWp,1.); gl_Position=projectionMatrix*mvPosition;
#endif
}
`;
/** Patch a MeshStandardMaterial: o={color,rough,normal,vhead,vert,head,uniforms,wind,flex,foliage,porous,wetK,key} */
/** the light engine (Yandex Games; `?engine=lite` while developing): no picture is built up over frames, so nothing may be drawn as moving noise */
/** what a material was made with, for its twin that takes its light from the map */
const MADE=new WeakMap;
/** the same surface for a wall that has its place on the map of light */
export const lit=m=>{const o=MADE.get(m);return o?LITS.get(m)??(LITS.set(m,patch(new THREE.MeshStandardMaterial({map:m.map,normalMap:m.normalMap,roughnessMap:m.roughnessMap,roughness:m.roughness,normalScale:m.normalScale,color:m.color,metalness:m.metalness}),{...o,lm:true})),LITS.get(m)):m};
const LITS=new WeakMap;
export const LITE=import.meta.env.MODE==='yandex'||import.meta.env.DEV&&typeof location!=='undefined'&&location.search.includes('engine=lite');
export function patch(m,o={}){
 MADE.set(m,o);m.defines={...(m.defines||{})};if(o.lm)m.defines.LM=''; if(o.wind){m.defines.WIND='';m.defines.WAMP=o.wind.toFixed(4);m.defines.FLEX=o.flex||'max(position.y,0.)'}
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,o.uniforms||{});
  s.vertexShader=VERT_HEAD+(o.lm?'attribute vec2 uvl; varying vec2 vUl;\n':'')+(o.vhead||'')+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(o.lm?'vUl=uvl;':'')+(o.vert||'')).replace('#include <project_vertex>','#include <project_vertex>'+VERT_POS);
  let f='precision highp sampler3D;\nvarying vec3 vWp; varying vec3 vWn; varying vec3 vOp; varying float vIid;\n'+COMMON+(LITE?'':LIGHT)+(o.lm?'varying vec2 vUl; uniform sampler2D uLm,uLs; uniform vec4 uCap[14]; uniform int uCapN;\n':'')+(o.head||'')+'\n'+s.fragmentShader;
  if(o.a2c)f=f.replace('#include <alphatest_fragment>',`{ float md=${o.texSize||'1024.'}; vec2 dx=dFdx(vMapUv*md),dy=dFdy(vMapUv*md); float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); float al=diffuseColor.a; float sh=(al-.4)/max(fwidth(al),.02)+.5; ${LITE?'float ig=.5; al=clamp((al*(1.+.12*lod)-.45)/max(fwidth(al),.25)+.5,0.,1.);':`al=mix(clamp(sh,0.,1.),clamp(al*(1.05+.10*lod),0.,1.),smoothstep(.0,1.2,lod)); float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*uFrame,vec2(.06711056,.00583715))));`} al=clamp(al+(ig-.5)*.24*step(.02,al),0.,1.); if(al<${o.hard?'ig*.9+.05':'.09'})discard; diffuseColor.a=${o.hard?'1.':'al'}; }`);
  f=f.replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace('vMapUv )','vMapUv, uBias )')).replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replaceAll('vNormalMapUv )','vNormalMapUv, uBias )')+'\n#include <normal_fragment_maps>');
  // the camera lamp: no edge to its circle, and round it the faint light its glass throws aside
  f=f.replace('#include <lights_pars_begin>',THREE.ShaderChunk.lights_pars_begin.replace('return smoothstep( coneCosine, penumbraCosine, angleCosine );','float core=smoothstep(coneCosine,penumbraCosine,angleCosine),side=smoothstep(.25,1.,angleCosine); float ring=1.+.03*sin(angleCosine*angleCosine*190.)*core*(1.-core)*4.; return ring*(core*core*(1.3-.3*core)+.35*core*core*core*core*core*core)+.022*side*side;'));
  if(!LITE)f=f.replace('#include <envmap_physical_pars_fragment>',THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );','reflectVec = boxed( inverseTransformDirection( reflectVec, viewMatrix ) );'));
  // the lamps of the house give their spread light through the map; what is left of them here is the gleam
  if(!LITE)f=f.replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace(/(getPointLightInfo\([^;]+;)([\s\S]*?)(RE_Direct\([^;]+;)/,'$1$2 { vec3 dd=reflectedLight.directDiffuse,ds=reflectedLight.directSpecular; $3 if(abs(pointLight.distance-9.5)<.01){ reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,dd,LW); reflectedLight.directSpecular=mix(reflectedLight.directSpecular,mix(ds,reflectedLight.directSpecular,LG),LW); } }')
   // the sun does not come into the counted rooms past their maps; the shadow of the camera lamp is read five times in a turning ring, the gathering over time makes it smooth
   .replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap','( directLight.visible && receiveShadow && LW<.999 ) ? getShadow( directionalShadowMap')
   .replace(/getShadow\( spotShadowMap\[ i \][^?]*?vSpotLightCoord\[ i \] \)/,'lampShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] )')
   .replace('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\n\t}\n\t#pragma unroll_loop_end\n\n#endif\n\n#if ( NUM_RECT','directLight.color*=1.-LW; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\n\t}\n\t#pragma unroll_loop_end\n\n#endif\n\n#if ( NUM_RECT'))
   .replace('#include <shadowmap_pars_fragment>',`${/* a plain reading inside a condition is done on Windows whether it is needed or not */THREE.ShaderChunk.shadowmap_pars_fragment.replace('texture2D( depths, uv )','textureLod( depths, uv, 0. )')}
#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
float lampShadow(sampler2D m,vec2 size,float bias,float rad,vec4 k){ vec3 c=k.xyz/k.w; c.z+=bias; if(k.w<=0.||c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
 float a=6.28318*fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*uFrame,vec2(.06711056,.00583715)))),s=0.; for(int i=0;i<5;i++){ float r=sqrt((float(i)+.5)*.2)*rad; s+=texture2DCompare(m,c.xy+vec2(cos(a),sin(a))*r/size,c.z); a+=2.39996; } return s*.2; }
#endif
`);
  const por=(o.porous??.45).toFixed(3), wk=(o.wetK??1).toFixed(3);
  f=f.replace('#include <color_fragment>',(o.noVC?'':'#include <color_fragment>')+(o.foliage?'\n{float nd=distance(vWp,cameraPosition);if(nd<1.15&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=smoothstep(.45,1.15,nd))discard;}':'')+`\nfloat gRough=-1.,gMetal=-1.; ${LITE?'':`
#ifdef FAR
 float LW=0.;
#else
 float LW=inZone(vWp);
#endif
 float LG=1.; vec4 PS=vec4(0.),PL=vec4(0.); ${o.lm?'vec4 L0=vec4(0.),L1=vec4(0.); if(LW>0.){L0=textureLod(uLm,vUl,0.);L1=textureLod(uLs,vUl,0.);LG=clamp(L0.y*2.5,0.,1.);}':'if(LW>0.){pvAt(vWp+normalize(vWn)*.08,PS,PL);LG=clamp(PL.x*1.2,0.,1.);}'} `}vec4 V0=vec4(0.),V1=vec4(0.); ${LITE?'':'if(LW<.999)'}{ V0=visAt(vWp+vWn*.62,0.); V1=visAt(vWp+vWn*1.2,2.6); } V0=mix(V0,vec4(.055,0.,.014,0.),uLock); V1=mix(V1,vec4(.055,0.,.014,0.),uLock); float wetG=uWet*smoothstep(.12,.6,V0.x)*${wk}; vec3 WN=normalize(vWn)*(${o.foliage?'true':'gl_FrontFacing'}?1.:-1.);\n`+(o.color||'')+`\n diffuseColor.rgb*=mix(1.,1.-${por},wetG);`);
  f=f.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\n if(gRough>=0.)roughnessFactor=gRough; ${o.rough||''} roughnessFactor=mix(roughnessFactor,roughnessFactor*.42+.04,wetG*(.45+.55*clamp(WN.y,0.,1.)));`);
  f=f.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>\n if(gMetal>=0.)metalnessFactor=gMetal;`);
  f=f.replace('#include <normal_fragment_maps>',`\n${o.foliage?'normal=normalize((viewMatrix*vec4(normalize(vWn),0.)).xyz);':''}${o.normal||''}`);
  f=f.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
  { vec3 nw=inverseTransformDirection(geometryNormal,viewMatrix); ${o.foliage?'nw=normalize(mix(normalize(vWn),vec3(0.,1.,0.),.45));':''}
    float E=max(0.,.5*V0.x+dot(V0.yzw,nw)); float up=.5-.5*nw.y;
    vec3 bounce=vec3(.15,.145,.13)*(V0.x*.7+.2*V1.x)*(.35+up)+vec3(.040,.041,.042)*V1.x;
    float gao=1.; ${o.lm?'if(WN.y>.5)for(int i=0;i<uCapN;i++){ vec3 q=uCap[i].xyz-vWp; float d2=dot(q,q),r=uCap[i].w; gao*=1.-min(.85,max(0.,q.y)/sqrt(d2)*r*r/d2); }':''} ${o.ao||''}
    iblIrradiance=PI*uDim*uSky*(E+bounce+.0035)*gao; irradiance*=0.;
${LITE?'':`    vec3 LE=vec3(0.); if(LW>0.){ ${o.lm?`
      // three sides of a wall: from each of them the share of the light that comes is known
      vec3 a=abs(WN),N=a.y>.5?vec3(0.,sign(WN.y),0.):a.x>a.z?vec3(sign(WN.x),0.,0.):vec3(0.,0.,sign(WN.z)),tt=abs(N.y)>.5?vec3(1.,0.,0.):vec3(0.,1.,0.),ss=cross(N,tt); float u=dot(nw,N)*.57735,v=dot(nw,tt),w=dot(nw,ss);
      vec3 b=max(vec3(u+v*.8165,u-v*.40825+w*.70711,u-v*.40825-w*.70711),0.); b*=b; b/=max(b.x+b.y+b.z,1e-3);
      float es=3.*L0.x*dot(b,vec3(L1.xy,1.-L1.x-L1.y)),el=3.*L0.y*dot(b,vec3(L1.zw,1.-L1.z-L1.w)); LE=uSky*uDim*es*mix(vec3(1.),vec3(.88,1.06,.95),L0.z)+uTube*el*mix(vec3(1.),vec3(.86,1.08,.92),L0.w);`:`
      LE=uSky*uDim*max(0.,.5*PS.x+dot(PS.yzw,nw))+uTube*max(0.,.5*PL.x+dot(PL.yzw,nw));`}
      LE+=vec3(.013,.016,.017)${o.lm?'':'*2.2'}; /* black is never flat: the outline of things stays */ iblIrradiance=mix(iblIrradiance,PI*LE*gao,LW); }
    { vec3 q=uBnc-vWp; float d2=dot(q,q); iblIrradiance+=uBncC*max(0.,(dot(nw,q)/sqrt(d2+.01)+.25)/1.25)/(.6+d2); }`}
    vec3 rw=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); float so=clamp(.5*V0.x+dot(V0.yzw,rw)*1.05,0.,1.); so=mix(so,so*so,.35); radiance*=(so*gao+.02*V1.x)*uSpec*mix(.35,1.,smoothstep(-.35,.15,rw.y))${LITE?'':'*(1.-LW)+LW*uSpec*min(dot(LE,vec3(.33))*uBoxC.w,6.)*gao'}; ${o.foliage?'radiance*=.3;':''}${o.spec||''} }`);
  f=f.replace('#include <fog_fragment>','').replace('#include <opaque_fragment>',`#include <opaque_fragment>\n gl_FragColor.rgb=fogApply(gl_FragColor.rgb,vWp,cameraPosition);`);
  s.fragmentShader=f; m.userData.shader=s;};
 const k=JSON.stringify([o.color,o.rough,o.normal,o.vert,o.head,o.wind,o.flex,o.foliage,o.porous,o.wetK,o.ao,o.spec,o.a2c,o.hard,o.noVC,o.texSize,o.lm]); m.customProgramCacheKey=()=>k; m.fog=false; return m}

const TL=new THREE.TextureLoader(); 
/** Every picture the world waits for. What did not come (the network broke) is asked for again at the next try instead of failing for ever. */
const wanted=[];export const want=f=>{const o={p:null,go(){return o.p??=f().catch(e=>{o.p=null;throw e;});}};o.go().catch(()=>{});wanted.push(o);};
export const arrived=()=>Promise.all(wanted.map(o=>o.go()));
export function tex(n,srgb,size=1){const t=new THREE.Texture();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.repeat.set(1/size,1/size);
 want(()=>TL.loadAsync('assets/zone/tex/'+n).then(l=>{t.image=l.image;t.needsUpdate=true}));return t}
export const set=(n,size)=>({map:tex(n+'_d.webp',1,size),normalMap:tex(n+'_n.webp',0,size),roughnessMap:tex(n+'_arm.webp',0,size)});
const std=p=>new THREE.MeshStandardMaterial({roughness:1,metalness:0,...p});
const NZ=`vec4 nA=texture(uNoise,P2*.07+vIid*7.),nB=texture(uNoise,P2*.31+.37);`;
const WALLP=`vec2 P2=vec2(vWp.x+vWp.z,vWp.y);`;
export function buildMats(){
 const M={}; const pl=set('worn_mossy_plasterwall',3.2),cr=set('cracked_concrete_wall',3),cw=set('concrete_wall_008',3.4),cl=set('concrete_layers_02',2.6),pp=set('peeling_painted_wall',2.2),dp=set('damaged_plaster',2.6),fl=set('worn_tile_floor',2),wf=set('old_wood_floor',2.2),deb=set('concrete_debris',1.6);
 const r1=set('rust_coarse_01',.9),r2=tex('rusty_metal_02_d.webp',1,1.4),wd=set('old_wood_floor',1.1);
 // exterior plaster: exposed brick/concrete patches, water streaks, moss at the base
 M.plaster=patch(std({...pl,normalScale:new THREE.Vector2(1.2,1.2)}),{uniforms:{tB:{value:dp.map}},head:'uniform sampler2D tB;',color:WALLP+NZ+`
  vec3 b=texture(tB,vMapUv*1.13+.2).rgb; float k=smoothstep(.56,.62,nA.r*.62+nB.g*.38+.05*smoothstep(3.,0.,vWp.y)); diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.02,1.,.96),b*.95,k*step(abs(WN.y),.5));
  float st=texture(uNoise,vec2(P2.x*.55,P2.y*.035)).g*.6+texture(uNoise,vec2(P2.x*1.9,P2.y*.05)).r*.5; diffuseColor.rgb*=mix(1.,.42,smoothstep(.5,.78,st)*.8);
  float ms=smoothstep(1.6,0.,vWp.y+nB.r*1.6-.8); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.065,.03)*(.6+nB.b),ms*.75); diffuseColor.rgb*=.86;`});
 M.concrete=patch(std({...cw}),{color:WALLP+NZ+`diffuseColor.rgb*=mix(.55,1.1,smoothstep(.25,.75,nA.r)); float mo=smoothstep(.52,.72,nA.g*.5+nB.r*.5)*smoothstep(.2,.9,WN.y+.25); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.075,.025)*(.5+nB.b),mo*.85);`});
 M.panel=patch(std({...cr}),{color:WALLP+NZ+`float st=texture(uNoise,vec2(P2.x*.5,P2.y*.02)).g; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.42,.40),.5)*mix(1.,.5,smoothstep(.45,.75,st)); vec2 gr=abs(fract(vec2(P2.x/3.2,vWp.y/2.8))-.5); diffuseColor.rgb*=1.-.45*smoothstep(.485,.497,max(gr.x,gr.y));`});
 // Soviet interior: oil paint to shoulder height, whitewash above, everything peeling
 M.inner=patch(std({...pp}),{uniforms:{tB:{value:dp.map},uTint:{value:new THREE.Color(.125,.185,.15)}},head:'uniform sampler2D tB; uniform vec3 uTint; varying vec2 vUm;',vhead:'varying vec2 vUm;',vert:'vUm=uv;',color:`vec2 P2=vUm+vWp.xz*.13;`+NZ+`
  float L=dot(diffuseColor.rgb,vec3(.3,.5,.2)); float red=clamp((diffuseColor.r-diffuseColor.g)*6.,0.,1.); vec3 tint=mix(uTint,vec3(.13,.17,.20),step(3.55,vWp.y)); vec3 paint=tint*(.55+L*3.2); vec3 bare=vec3(.33,.31,.27)*(.5+L*2.4); vec3 low=mix(bare,paint,red);
  vec3 wh=mix(vec3(.50,.49,.44),texture(tB,vMapUv*.8+.4).rgb,smoothstep(.45,.62,nA.r))*(.75+.4*nB.r); float ln=1.55+.006*sin(vUm.x*9.); vec3 c=mix(low,wh,smoothstep(ln-.004,ln+.004,vUm.y)); c=mix(c,vec3(.10,.16,.19),smoothstep(.02,.012,abs(vUm.y-ln-.02))*step(.42,nB.g)*.8);
  float dm=smoothstep(.55,.8,texture(uNoise,vec2(vUm.x*.35,vUm.y*.05)).g*.6+nA.g*.5); c*=mix(1.,.42,dm); c*=mix(.55,1.,smoothstep(0.,.5,vUm.y));
#ifdef LM
  // water runs from under the sills
  if(vWp.x<48.75&&vUm.y<.9){ float z=mod(vWp.z-10.,3.)-1.5,r1=texture(uNoise,vec2(vWp.z*1.1,vWp.y*.035)).r,r2=texture(uNoise,vec2(vWp.z*3.7,vWp.y*.06)).g,q=smoothstep(.47,.66,r1*.6+r2*.45)*smoothstep(1.28,1.05,abs(z))*smoothstep(.0,.75,vUm.y+.25*r2); c=mix(c,c*vec3(.34,.30,.24)+vec3(.012,.007,.003),q*.85); }
#endif
 diffuseColor.rgb=abs(WN.y)>.5?wh*.8:c; gRough=mix(.85,.5,red*step(vUm.y,ln));`,wetK:.35});
 M.ceil=patch(std({...dp}),{color:`vec2 P2=vWp.xz;`+NZ+`diffuseColor.rgb=mix(vec3(.52,.51,.47)*(.7+.5*nB.r),diffuseColor.rgb*.8,smoothstep(.42,.56,nA.r)); diffuseColor.rgb*=mix(1.,.38,smoothstep(.56,.75,nA.g));`,wetK:.3});
 M.floor=patch(std({...fl}),{uniforms:{tB:{value:deb.map}},head:'uniform sampler2D tB;',color:`vec2 P2=vWp.xz;`+NZ+`vec3 d=texture(tB,vMapUv*1.3).rgb; float k=smoothstep(.42,.6,nA.r*.6+nB.g*.4); diffuseColor.rgb=mix(diffuseColor.rgb*.8,d*.62,k); diffuseColor.rgb*=mix(.55,1.,nB.r); gRough=mix(.75,.95,k);
#ifdef LM
 // the lecture room: dust lies along the walls, the way from the door to the window is trodden, rain has come in under the middle window
 float gPud=0.; if(vWp.x<54.7){ vec2 p=vWp.xz; float dw=min(min(p.x-48.6,54.62-p.x),min(p.y-9.08,18.92-p.y)),n1=(nA.r-.5)*.8+(nB.r-.5)*.25;
  vec2 a=vec2(54.8,10.6),b=vec2(52.9,11.2),c=vec2(50.5,13.6),e=b-a,g=c-b; float w1=length(p-a-e*clamp(dot(p-a,e)/dot(e,e),0.,1.)),w2=length(p-b-g*clamp(dot(p-b,g)/dot(g,g),0.,1.)),way=smoothstep(.62,.16,min(w1,w2)+n1*.45);
  float dust=(smoothstep(.95,.05,dw+n1*.6)*.75+.22*nA.g)*(1.-way); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.175,.165,.14)*(.7+.6*nB.b),dust*.62); diffuseColor.rgb*=mix(1.,.70,way);
  float pd=length((p-vec2(49.45,14.6))*vec2(1.,.60))+n1*.75,damp=smoothstep(1.35,.55,pd); gPud=smoothstep(.72,.58,pd); diffuseColor.rgb*=1.-.58*damp; gRough=mix(mix(gRough,.55,damp),.05,gPud); diffuseColor.rgb*=1.35; }
#endif
`,normal:`
#ifdef LM
 normal=normalize(mix(normal,nonPerturbedNormal,gPud*.96));
#endif
`,wetK:.5});
 M.deck=patch(std({...set('rusty_metal_04',2.6)}),{color:`vec2 P2=vWp.xz;`+NZ+`vec2 g=abs(fract(vWp.xz/2.)-.5); float s=smoothstep(.485,.496,max(g.x,g.y)); diffuseColor.rgb*=.55; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.045,.022),smoothstep(.45,.6,nA.r)*.7); float mo=smoothstep(.50,.62,nA.g*.55+nB.r*.45+s*.12); diffuseColor.rgb=mix(diffuseColor.rgb*(1.-s*.7),vec3(.075,.085,.028)*(.5+nB.b*1.2),mo); gRough=mix(.55,.95,mo); wetG=min(1.,wetG*(1.+smoothstep(.55,.3,nA.b)));`});
 M.glass=new THREE.MeshStandardMaterial({color:0x9fb0ae,roughness:.12,metalness:0,transparent:true,opacity:.34,side:2,depthWrite:false}); patch(M.glass,{color:`vec2 P2=vWp.xy+vWp.z;`+NZ+`diffuseColor.rgb=mix(vec3(.10,.12,.12),vec3(.3,.29,.25),nB.r); diffuseColor.a=mix(.16,.8,smoothstep(.35,.8,nA.g*.6+nB.r*.4)); gRough=mix(.06,.7,smoothstep(.4,.7,nB.r));`,porous:0});
 M.darkglass=patch(std({color:0x0b0e0f,roughness:.15}),{color:`diffuseColor.rgb*=.6+.8*fract(vIid*17.); gRough=.1+.3*fract(vIid*7.);`,porous:0});
 M.frame=patch(std({...wd}),{color:`vec2 P2=vWp.xy+vWp.z;`+NZ+`float L=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=mix(vec3(.46,.45,.40)*(.7+.5*nB.g),diffuseColor.rgb*.75,smoothstep(.44,.52,nB.r*.7+L*.5));`});
 M.debris=patch(std({...deb}),{color:'diffuseColor.rgb*=.8;'});
 M.curb=patch(std({...cl}),{color:`vec2 P2=vWp.xz+vWp.y;`+NZ+`diffuseColor.rgb*=.75; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.07,.022)*(.5+nB.b),smoothstep(.45,.65,nB.r+.12*WN.y)*.85);`});
 // Blender props: vertex colour = paint, alpha = rust amount, uv1 = (occlusion, edge)
 const VH='attribute vec2 uv1; varying vec2 vAoe;',VV='vAoe=uv1;',FH='varying vec2 vAoe; uniform sampler2D tR;';
 const mkMetal=holes=>patch(std({...r1,vertexColors:true,side:2,normalScale:new THREE.Vector2(.7,.7)}),{noVC:true,vhead:VH,vert:VV,head:FH,uniforms:{tR:{value:r2}},ao:'gao=mix(.25,1.,vAoe.x);',color:`
  vec3 q=vOp+vIid*13.; vec2 P2=abs(vWn.y)>.7?q.xz:(abs(vWn.x)>.7?q.zy:q.xy); vec4 nA=texture(uNoise,P2*.21),nB=texture(uNoise,P2*.9+.3); vec3 rust=diffuseColor.rgb; vec3 ph=texture(tR,vMapUv*.72+vIid).rgb;
  float pr=1.-smoothstep(.12,.42,ph.b); float run=texture(uNoise,vec2(P2.x*1.6,P2.y*.12)).g; float k=vColor.a*1.02+(vAoe.y-.5)*.55+(1.-vAoe.x)*.32+(nA.r-.5)*1.15+(nB.g-.5)*.55+(run-.5)*.5+pr*.16; ${holes?'if(vColor.a>.5&&vAoe.y<.62&&k>1.20+.1*nB.b)discard;':''} float rk=smoothstep(.60,.68,k); float halo=smoothstep(.42,.64,k);
  vec3 paint=vColor.rgb*(.62+.55*dot(ph,vec3(.33))); paint=mix(paint,vec3(dot(paint,vec3(.33)))*1.15+.02,.22+.2*max(WN.y,0.)); paint=mix(paint,vec3(.17,.075,.03),halo*.55); rust=mix(rust*vec3(.85,.72,.62),vec3(.16,.062,.022)*(.5+nB.r*1.3),.45);
  diffuseColor.rgb=mix(paint,rust,rk); diffuseColor.rgb*=mix(.42,1.,vAoe.x)*mix(.72,1.05,nB.b); float mo=smoothstep(.55,.72,nA.g*.6+nB.r*.45)*smoothstep(.35,.95,WN.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.065,.08,.022)*(.5+nB.b),mo*.8); gRough=mix(mix(.42,.7,halo),.92,max(rk,mo)); gMetal=0.;`,porous:.3}); M.metal=mkMetal(0);M.sheet=mkMetal(1);
 const tint=(s,extra='',r=.9,por=.45)=>patch(std({...s,vertexColors:true,side:2}),{noVC:true,vhead:VH,vert:VV,head:'varying vec2 vAoe;',porous:por,ao:'gao=mix(.3,1.,vAoe.x);',color:`vec2 P2=vOp.xz+vOp.y+vIid*9.;`+NZ.replace('vIid*7.','0.')+`float L=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=vColor.rgb*(.45+L*2.2)*mix(.45,1.,vAoe.x)*(.7+.5*nB.r); gRough=${r.toFixed(2)}; ${extra}`});
 M.wood=tint(wd,`diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.07,.025),smoothstep(.55,.75,nB.r)*smoothstep(.4,1.,WN.y)*.6);`); M.pconcrete=tint(cw,`float mo=smoothstep(.48,.68,nA.g*.6+nB.r*.4+.12*smoothstep(1.2,0.,vOp.y)+.08*WN.y); float st=texture(uNoise,vec2(vOp.x*.7+vIid,vOp.y*.05)).g; diffuseColor.rgb*=mix(1.,.45,smoothstep(.45,.75,st)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.068,.022)*(.5+nB.b),mo*.8);`); M.cloth=tint(cr,'diffuseColor.rgb*=.8;',.95);
 M.rubber=patch(std({vertexColors:true,side:2}),{noVC:true,vhead:VH,vert:VV,head:'varying vec2 vAoe;',ao:'gao=mix(.3,1.,vAoe.x);',color:`vec2 P2=vOp.xz*3.+vOp.y+vIid*9.; vec4 nB=texture(uNoise,P2*.31); diffuseColor.rgb=mix(vColor.rgb,vec3(.16,.14,.11),.18+.5*smoothstep(.45,.75,nB.r)*max(WN.y,.15))*mix(.5,1.,vAoe.x); gRough=.62+.3*nB.g;`,porous:.25});
 M.lamp=patch(std({vertexColors:true,side:2}),{noVC:true,vhead:VH,vert:VV,head:'varying vec2 vAoe;',color:`vec4 nB=texture(uNoise,vOp.xy*2.+vOp.z); diffuseColor.rgb=vColor.rgb*mix(.35,.8,nB.r); gRough=mix(.08,.55,smoothstep(.45,.6,nB.g));`,porous:0});
 // painted sheet steel without vertex colours: cabinets, gate, railings
 M.steel=patch(std({...r1,normalScale:new THREE.Vector2(.45,.45)}),{color:`vec2 P2=abs(vWn.y)>.7?vWp.xz:(abs(vWn.x)>.7?vWp.zy:vWp.xy);`+NZ+`float L=dot(diffuseColor.rgb,vec3(.33)); vec3 rust=mix(diffuseColor.rgb*vec3(.85,.72,.62),vec3(.16,.062,.022)*(.5+nB.r),.4); float run=texture(uNoise,vec2(P2.x*1.6,P2.y*.12)).g; float k=nA.r*.7+nB.g*.45+(run-.5)*.5; float rk=smoothstep(.62,.72,k),halo=smoothstep(.46,.64,k); vec3 paint=mix(vec3(.13,.15,.135)*(.7+.6*nB.b),vec3(.15,.075,.035),halo*.5); diffuseColor.rgb=mix(paint,rust,rk); gRough=mix(mix(.45,.7,halo),.92,rk);`,porous:.3});
 M.props={metal:M.metal,rubber:M.rubber,glass:M.glass,cloth:M.cloth,wood:M.wood,concrete:M.pconcrete,chrome:M.metal,lamp:M.lamp};
 return M}
