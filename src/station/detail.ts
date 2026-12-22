import * as T from 'three';

/**
 * Fine surface detail for the station's large meshes. Their textures are stretched over tens of metres and look like blurred paint up close, so
 * grain, stains and small bumps are computed from the world position: no extra download, no visible tiling, and it fades out with distance.
 */
export type DetailKind='ground'|'asphalt'|'wall';
const KIND:Record<DetailKind,{scale:number;grain:number;stain:number;bump:number}>={
  ground:{scale:5.5,grain:.75,stain:.5,bump:.55},
  asphalt:{scale:26,grain:.55,stain:.42,bump:.28},
  wall:{scale:9,grain:.30,stain:.34,bump:.16},
};
export function addDetail(m:T.MeshStandardMaterial,kind:DetailKind){
  if(m.userData.detail)return;
  m.userData.detail=kind;const k=KIND[kind],f=(n:number)=>n.toFixed(3);
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDet;varying vec3 vDetN;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvDet=(modelMatrix*vec4(position,1.)).xyz;vDetN=mat3(modelMatrix)*normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vDet;varying vec3 vDetN;
      float dh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float dn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(i+vec2(1,0)),f.x),mix(dh(i+vec2(0,1)),dh(i+1.),f.x),f.y);}
      float detH=0.;float detFade=0.;`)
      .replace('#include <map_fragment>',`#include <map_fragment>
      {
        vec3 a=abs(vDetN);vec2 p=a.y>a.x&&a.y>a.z?vDet.xz:a.x>a.z?vDet.zy:vDet.xy;
        detFade=1.-smoothstep(9.,34.,length(vViewPosition));
        float fine=detFade>0.?dn(p*${f(k.scale)})*.6+dn(p*${f(k.scale*2.7)}+7.)*.4:.5;
        float stain=dn(p*.55)*.6+dn(p*1.7+3.)*.4;
        detH=fine;
        diffuseColor.rgb*=1.+(fine-.5)*${f(k.grain*2)}*detFade+(stain-.5)*${f(k.stain*2)};
      }`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if(detFade>.02){
        vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition);vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);float det=dot(dpx,r1);
        vec3 g=sign(det)*(dFdx(detH)*r1+dFdy(detH)*r2);
        normal=normalize(abs(det)*normal-g*${f(k.bump*.045)}*detFade);
      }`);
  };
  m.customProgramCacheKey=()=>'detail-'+kind;m.needsUpdate=true;
}

/** A clear night with a glow over the horizon, so that roofs, pines and mountains stand out as shapes instead of sinking into black. */
export function nightSky(moon:T.Vector3){
  const m=new T.Mesh(new T.SphereGeometry(390,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uMoon:{value:moon.clone().normalize()}},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform vec3 uMoon;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 c=mix(vec3(.030,.046,.070),vec3(.004,.008,.020),pow(y,.42));
        c+=vec3(.030,.018,.008)*exp(-y*9.);
        vec2 p=v.xz/(y+.16);float cl=n(p*1.3)*.55+n(p*2.9+4.)*.3+n(p*6.1+9.)*.15;
        float mg=max(dot(v,uMoon),0.);
        c+=smoothstep(.48,.85,cl)*vec3(.020,.026,.036)*(1.+2.5*pow(mg,6.));
        c+=vec3(.05,.065,.10)*pow(mg,24.);
        gl_FragColor=vec4(c,1.);}`}));
  m.frustumCulled=false;m.renderOrder=-3;return m;
}
