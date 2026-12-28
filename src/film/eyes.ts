import * as T from 'three';
/** Eyelids in front of everything: two soft dark edges that meet a little below the middle. */
export class Lids{
  readonly mesh:T.Mesh;private readonly u={uShut:{value:0},uWet:{value:0}};
  constructor(){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:this.u,vertexShader:'varying vec2 vP;void main(){vP=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 vP;uniform float uShut;void main(){float x=vP.x*vP.x,top=mix(1.55,-.22,uShut)-x*(.32-.22*uShut),low=mix(-1.6,-.24,uShut*uShut)+x*(.26-.14*uShut);
        /* lashes and the wet edge blur what is near them */
        float s=mix(.34,.10,uShut),lash=.02*sin(vP.x*61.+sin(vP.x*17.)*3.)*uShut;float a=max(smoothstep(top-s,top+.02,vP.y+lash),smoothstep(low+s*.7,low-.02,vP.y));gl_FragColor=vec4(vec3(.010,.004,.003)*(1.-uShut),a*step(.004,uShut));}`}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=99;
  }
  set(shut:number){this.u.uShut.value=Math.min(1,Math.max(0,shut));this.mesh.visible=shut>.004;}
}
