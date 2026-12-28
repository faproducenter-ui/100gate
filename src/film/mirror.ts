import * as T from 'three';
/**
 * A looking glass in a car. The eye is put behind the glass and looks out through it exactly as through a window, so not a pixel is wasted and
 * the picture is right from every side. Small, and drawn in turns: one glass a frame.
 */
export class Mirrors{
  private readonly cam=new T.PerspectiveCamera();private next=0;readonly glasses:{mesh:T.Mesh;/** where the driver has turned it: the way he sees in it, in the frame of the glass */aim:T.Vector3;rt:T.WebGLRenderTarget;half:T.Vector2;centre:T.Vector3;normal:T.Vector3;bend:number}[]=[];
  readonly drops={value:0};
  constructor(meshes:{mesh:T.Mesh;/** a curved glass shows more: how much */bend:number;aim:T.Vector3}[],small=false){
    for(const {mesh,bend,aim} of meshes){
      const g=mesh.geometry,P=g.getAttribute('position'),N=g.getAttribute('normal'),n=new T.Vector3(),a=new T.Vector3();for(let i=0;i<N.count;i++)n.add(a.fromBufferAttribute(N,i));n.normalize();
      // the sheet was laid out in Blender: its picture runs along these two directions
      const r=new T.Vector3(0,1,0).cross(n).normalize(),u=n.clone().cross(r),lo=new T.Vector2(9,9),hi=new T.Vector2(-9,-9);for(let i=0;i<P.count;i++){a.fromBufferAttribute(P,i);const x=a.dot(r),y=a.dot(u);lo.min(new T.Vector2(x,y));hi.max(new T.Vector2(x,y));}
      const mid=new T.Vector3();for(let i=0;i<P.count;i++)mid.add(a.fromBufferAttribute(P,i));mid.multiplyScalar(1/P.count);const centre=r.clone().multiplyScalar((lo.x+hi.x)/2).addScaledVector(u,(lo.y+hi.y)/2).addScaledVector(n,mid.dot(n));
      const rt=new T.WebGLRenderTarget(small?160:320,small?80:160,{type:T.HalfFloatType,samples:small?0:2});rt.texture.wrapS=T.RepeatWrapping;
      const m=new T.MeshBasicMaterial({map:rt.texture,toneMapped:false});m.onBeforeCompile=sh=>{sh.uniforms.uDrops=this.drops;sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
        uniform float uDrops;vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}`).replace('#include <map_fragment>',`
        vec2 q=vMapUv,off=vec2(0.);float shine=0.;for(int k=0;k<2;k++){vec2 g=q*vec2(26.,14.)*(1.+float(k)*.9)+float(k)*3.7,id=floor(g),f=fract(g)-.5,z=h2(id+float(k)*17.);float rad=.12+.26*z.x;vec2 c=(f-(h2(id+5.)-.5)*.4)/rad;float d=length(c);if(z.y<uDrops*.6&&d<1.){off=-c*(1.-d*.4)*vec2(.10,.16);shine+=smoothstep(.5,0.,length(c-vec2(-.3,.4)))*.05;}}
        vec2 e=abs(vMapUv-.5)*2.;float rim=smoothstep(1.,.93,max(e.x,e.y));diffuseColor.rgb=texture2D(map,vec2(1.-q.x-off.x,1.-q.y-off.y)).rgb*.82*(.35+.65*rim)+shine;`);};
      mesh.material=m;this.glasses.push({mesh,aim,rt,half:new T.Vector2((hi.x-lo.x)/2,(hi.y-lo.y)/2),centre,normal:n,bend});
    }
  }
  /** hide: what a glass this small does without */
  update(r:T.WebGLRenderer,scene:T.Scene,eye:T.Vector3,hide:T.Object3D[],all=false){
    const before=r.getRenderTarget(),was=hide.map(o=>o.visible),shadow=r.shadowMap.autoUpdate;for(const o of hide)o.visible=false;r.shadowMap.autoUpdate=false;
    for(let k=0;k<(all?this.glasses.length:1);k++){
      const g=this.glasses[this.next++%this.glasses.length]!,M=g.mesh.matrixWorld,c=g.centre.clone().applyMatrix4(M),n=eye.clone().sub(c).normalize().add(g.aim.clone().transformDirection(M)).normalize(),R=new T.Vector3(0,1,0).transformDirection(M).cross(n).normalize(),U=n.clone().cross(R),cam=this.cam;
      const far=eye.clone().sub(c).dot(n);if(far<=.01)continue;const at=eye.clone().addScaledVector(n,-2*far),d=c.clone().sub(at),x=d.dot(R),y=d.dot(U),z=Math.max(.02,d.dot(n)),w=g.half.x*g.bend,h=g.half.y*g.bend;
      // looks along +n, so its own right is -R
      cam.position.copy(at);cam.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(R.clone().negate(),U,n.clone().negate()));cam.updateMatrixWorld(true);cam.projectionMatrix.makePerspective(-x-w,-x+w,y+h,y-h,z,180);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      g.mesh.visible=false;r.setRenderTarget(g.rt);r.clear();r.render(scene,cam);g.mesh.visible=true;
    }
    r.setRenderTarget(before);r.shadowMap.autoUpdate=shadow;hide.forEach((o,i)=>{o.visible=was[i]!;});
  }
  dispose(){for(const g of this.glasses){g.rt.dispose();(g.mesh.material as T.Material).dispose();}}
}
