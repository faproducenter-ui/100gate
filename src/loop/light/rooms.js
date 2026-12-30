import * as T from 'three';
import {U} from '../../zone/engine/mats.js';

/** What shines in the lacquer of the desks and in the puddles: the room itself, taken once with its counted light, and not the sky of the street. */
export const SIZE=128;
/** the eye lifts the dim shine as it lifts the shade (SOFT in baked.js) */
const LIFT=4;
const ROOMS={lecture:{at:[51.4,1.55,14],half:[2.98,1.68,4.95],mid:[51.61,1.77,14]},hall:{at:[55.8,1.6,16],half:[1.03,1.68,9.6],mid:[55.8,1.77,15.4]}};
export class Rooms{
 constructor(w){this.w=w;this.street=w.scene.environment;this.env={};}
 /** `light(room)`: how bright that place is now, to compare with later */
 take(light){const {r,scene}=this.w,p=new T.PMREMGenerator(r),rt=new T.WebGLCubeRenderTarget(SIZE,{type:T.HalfFloatType}),c=new T.CubeCamera(.08,60,rt),sm=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;scene.add(c);
  for(const id in ROOMS){c.position.set(...ROOMS[id].at);c.updateMatrixWorld();c.update(r,scene);this.env[id]={map:p.fromCubemap(rt.texture),ref:Math.max(.02,light(c.position))};}
  c.removeFromParent();rt.dispose();p.dispose();r.shadowMap.autoUpdate=sm;}
 /** the room he stands in is the one that is reflected */
 set(here,p){const id=here==='lecture'?'lecture':here==='hall'&&p.z>8&&p.x>54.7?'hall':'';if(id===this.now||id&&!this.env[id])return;this.now=id;const e=this.env[id],q=ROOMS[id];this.w.scene.environment=e?e.map.texture:this.street;U.uBoxC.value.set(...q?q.mid:[0,0,0],e?LIFT/e.ref:2.5);U.uBoxH.value.set(...q?q.half:[0,0,0]);}
 dispose(){for(const k in this.env)this.env[k].map.dispose();}
}
