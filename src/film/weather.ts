import * as T from 'three';
/** Rain, steam, glass and the small lights of the film. */
const rnd=(seed:number)=>{let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};};
export function flareTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!,q=g.createRadialGradient(64,64,0,64,64,64);
  q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.10,'rgba(255,255,255,.75)');q.addColorStop(.28,'rgba(255,255,255,.20)');q.addColorStop(.6,'rgba(255,255,255,.05)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
/** A night sky for the reflections: a little paler low over the forest. */
export function nightSky(){
  const w=64,h=32,d=new Float32Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const e=y/(h-1)*2-1,up=Math.max(0,e),band=Math.exp(-Math.pow((e-.18)*4.2,2)),k=e<0?.010:.028+.11*band+.03*up,i=(y*w+x)*4;d[i]=k*.72;d[i+1]=k*.90;d[i+2]=k*1.12;d[i+3]=1;}
  const t=new T.DataTexture(d,w,h,T.RGBAFormat,T.FloatType);t.mapping=T.EquirectangularReflectionMapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
export class Rain{
  readonly lines:T.LineSegments;private readonly u={uT:{value:0},uEye:{value:new T.Vector3()},uK:{value:.2}};
  constructor(n:number){
    const r=rnd(21),p=new Float32Array(n*6),e=new Float32Array(n*2);for(let i=0;i<n;i++){const a=[r(),r(),r()];p.set([...a,...a],i*6);e[i*2+1]=1;}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('end',new T.BufferAttribute(e,1));
    this.lines=new T.LineSegments(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:this.u,
      vertexShader:`attribute float end;uniform float uT;uniform vec3 uEye;varying float vA;void main(){vec3 box=vec3(18.,11.,18.);float sp=8.+3.*fract(position.x*37.);
        vec3 p=position*box;p.y-=uT*sp;p.x+=uT*.9;p=mod(p-uEye+box*.5,box)-box*.5+uEye;p+=vec3(-.012,.13,0.)*end*(sp*.11);vec4 m=viewMatrix*vec4(p,1.);float d=-m.z;vA=smoothstep(.7,2.2,d)*smoothstep(9.,4.,d)*(1.-end*.8);gl_Position=projectionMatrix*m;}`,
      fragmentShader:'uniform float uK;varying float vA;void main(){gl_FragColor=vec4(vec3(.62,.74,.84)*vA*uK,1.);}'}));
    this.lines.frustumCulled=false;
  }
  update(t:number,eye:T.Vector3,k:number){this.u.uT.value=t;this.u.uEye.value.copy(eye);this.u.uK.value=k;this.lines.visible=k>0;}
}
/** Soft puffs that rise, widen and thin out: the steam of a broken radiator, the spray behind a wheel. */
export class Steam{
  readonly points:T.Points;private readonly u={uT:{value:0},uK:{value:0},uH:{value:500},uC:{value:new T.Color(.30,.34,.37)}};
  constructor(n:number,spread=.45){
    const r=rnd(33),p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=r();const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));
    this.points=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...this.u,uS:{value:spread}},
      vertexShader:`uniform float uT,uH,uS;varying float vA,vR;void main(){float a=fract(position.x+uT*(.16+.10*position.y));vR=position.z*6.28;vec3 p=vec3((position.y-.5)*uS*2.+a*a*.7*(position.z-.2),a*1.9,(position.z-.5)*uS+a*.3*(position.x-.5));
        vec4 m=modelViewMatrix*vec4(p,1.);vA=smoothstep(0.,.12,a)*(1.-a)*(1.-a)*smoothstep(.4,1.3,-m.z);gl_PointSize=(.35+a*1.5)*uH/max(.4,-m.z);gl_Position=projectionMatrix*m;}`,
      fragmentShader:`uniform float uK;uniform vec3 uC;varying float vA,vR;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        void main(){vec2 p=gl_PointCoord-.5;float d=length(p),a=smoothstep(.5,.08,d)*(.35+.9*n(p*5.+vR)*n(p*9.-vR))*vA*uK;gl_FragColor=vec4(uC,a);}`}));
    this.points.frustumCulled=false;this.points.renderOrder=5;
  }
  update(t:number,k:number,lines=700){this.u.uT.value=t;this.u.uK.value=k;this.u.uH.value=lines*.6;this.points.visible=k>.01;}
  light(r:number,g:number,b:number){this.u.uC.value.setRGB(r,g,b);}
}
/** The windscreen: beads of rain the wiper takes off, and after the blow the cracks. A sheet in the car's frame. */
export class Glass{
  readonly mesh:T.Mesh;private readonly u={uT:{value:0},uGlare:{value:0},uCrack:{value:0},uSweep:{value:1},uUp:{value:1}};
  constructor(low:T.Vector3,high:T.Vector3,half:number,pivot:T.Vector2){
    const g=new T.BufferGeometry(),h=high.clone().sub(low),L=h.length();
    g.setAttribute('position',new T.Float32BufferAttribute([half,low.y,low.z,-half,low.y,low.z,half*.86,high.y,high.z,-half*.86,high.y,high.z],3));g.setAttribute('uv',new T.Float32BufferAttribute([-half,0,half,0,-half*.86,L,half*.86,L],2));g.setIndex([0,1,2,2,1,3]);
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...this.u,uPivot:{value:pivot}},
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 vUv;uniform float uT,uGlare,uCrack,uSweep,uUp;uniform vec2 uPivot;
        vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
        float seg(vec2 p,vec2 a,vec2 b){vec2 e=b-a;return length(p-a-e*clamp(dot(p-a,e)/dot(e,e),0.,1.));}
        void main(){vec2 p=vUv;vec3 col=vec3(0.);float alpha=0.;
          float w=${SWEEP.toFixed(2)},T=6.2831853/w,a=atan(p.x-uPivot.x,p.y-uPivot.y+.02),x=clamp(a/.86,-.999,.999),r=length(p-uPivot);
          float t1=asin(x)/w,t2=(3.1415927-asin(x))/w,age=min(mod(uT-t1,T),mod(uT-t2,T));if(abs(a)>.87||r>.60||uSweep<.5)age=9.;
          for(int k=0;k<3;k++){float sc=k==0?62.:k==1?105.:170.;vec2 g=p*sc+float(k)*7.3;g.y+=k<2?uT*(k==0?.05:.03)*uUp*h22(vec2(floor(g.x),3.)).x:0.;vec2 id=floor(g),f=fract(g),q=h22(id+float(k)*31.7),z=h22(id+91.);
            float grow=smoothstep(0.,1.4,age-q.x*3.2),rad=(k==0?.30:.24)*(.35+.65*z.x)*grow*step(k==0?.80:.55,z.y);if(rad<.03)continue;
            vec2 c=(f-(.3+.4*q))/rad;c.y*=.86;float d=length(c);if(d>1.)continue;
            /* a bead shows the world upside down: dark above, the lit road below turned to its top */
            float rim=smoothstep(.45,1.,d),up=c.y*.5+.5,hi=pow(max(0.,1.-length(c-vec2(-.28,.34))*1.9),2.);
            col=vec3(.012,.018,.024)+vec3(.10,.125,.14)*up*(1.-rim)*(.45+uGlare*2.2)+vec3(.55,.62,.68)*hi*(.10+uGlare*1.1);alpha=mix(.30,.75,rim)*smoothstep(1.,.86,d)*.8;}
          float film=.018+.05*smoothstep(.10,.0,p.y)+uGlare*.055;if(alpha<.01){col=vec3(.30,.36,.40)*(.2+uGlare);alpha=film;}
          if(uCrack>.01){vec2 o=vec2(-.13,.30);vec2 q=p-o;float ang=atan(q.y,q.x),rr=length(q),best=1.;
            for(int i=0;i<13;i++){float an=float(i)*.4833+h22(vec2(float(i),2.)).x*.35,len=.18+.55*h22(vec2(float(i),5.)).y;vec2 a0=vec2(0.);float dir=an;
              for(int j=0;j<4;j++){vec2 b0=a0+vec2(cos(dir),sin(dir))*len*.27;best=min(best,seg(q,a0,b0));a0=b0;dir+=(h22(vec2(float(i),float(j)+9.)).x-.5)*.75;}}
            for(int i=1;i<5;i++){float R=float(i*i)*.011+.018,sectors=9.+float(i)*2.,s=floor((ang+3.1416)/6.2832*sectors),br=h22(vec2(s,float(i))).x;if(br>.35)best=min(best,abs(rr-R*(.8+.4*br))+.0004);}
            float l=smoothstep(.0013,.0003,best)*(.35+.65*smoothstep(.65,.05,rr)),halo=smoothstep(.007,.0,best)*.10;float crushd=smoothstep(.035,.0,rr)*.6;float k=clamp((l+halo+crushd)*uCrack,0.,1.);col=mix(col,vec3(.50,.58,.62)*(.35+uGlare),k);alpha=max(alpha,k*.85);}
          gl_FragColor=vec4(col,alpha);}`}));
    this.mesh.renderOrder=8;this.mesh.frustumCulled=false;
  }
  /** up: 1 the drops run down, below 0 they creep up */
  update(t:number,glare:number,crack:number,sweep:boolean,up=1){this.u.uUp.value=up;this.u.uT.value=t;this.u.uGlare.value=glare;this.u.uCrack.value=crack;this.u.uSweep.value=sweep?1:0;}
}
export const SWEEP=3.4;
