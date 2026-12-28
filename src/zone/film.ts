import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {AnalogPass} from '../film/analog';
import {disposeTrailerAssets,INTRO_DURATION,Intro,loadTrailerAssets} from '../film/intro';
import {pictureLines} from './quality';
import type {Settings} from './settings';

export {INTRO_DURATION};
/** The opening film, drawn by the game's own renderer: loaded only when a new game starts and thrown away when it ends. */
export class Film{
  private intro?:Intro;private readonly pass=new AnalogPass();private stopped=false;private readonly before:{shadow:boolean;exposure:number;auto:boolean};
  constructor(private readonly r:T.WebGLRenderer){this.before={shadow:r.shadowMap.enabled,exposure:r.toneMappingExposure,auto:r.shadowMap.autoUpdate};}
  get ready(){return !!this.intro&&this.warm;}
  private n=0;private warm=false;private compiling=false;
  get crash(){return this.intro?.crash??28;}
  prompt(t:number){return this.intro?.prompt(t)??'';}
  caption(t:number){return this.intro?.caption(t)??'';}
  /** Loads the road, the cars and the arms, and builds everything the film shows, so that nothing stalls in the middle of it. */
  async prepare(lite:boolean,aspect:number){
    const arms=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/iso/viewmodel-9.glb').then(g=>g.scene,()=>undefined);
    const [assets,rig]=await Promise.race([Promise.all([loadTrailerAssets('',lite),arms]),new Promise<never>((_,no)=>setTimeout(()=>no(new Error('opening assets timed out')),45000))]);
    if(this.stopped){disposeTrailerAssets(assets);return;}
    const r=this.r;r.shadowMap.enabled=false;   // the film brings its own soft contact shadows
    const intro=this.intro=new Intro(assets,{lite,arms:rig});
    // everything that appears later is made visible once here: its shaders and textures are built now
    intro.update(intro.crash+.5,aspect);this.compiling=true;try{await this.pass.compile(r,intro.scene,intro.camera);}finally{this.compiling=false;}if(this.stopped){this.free();return;}
    intro.scene.traverse(o=>{for(const mat of [(o as T.Mesh).material].flat())if(mat)for(const v of Object.values(mat as unknown as Record<string,unknown>))if(v instanceof T.Texture)r.initTexture(v);});
    // reading a pixel back makes the driver finish its own compiling here; otherwise it puts it off until the frame is on the screen
    const gl=r.getContext(),px=new Uint8Array(4),C=intro.crash;
    for(const at of [2,5.6,6.6,9.6,12,14.6,19.5,23.7,26,C-.2,C+.05,C+.2,C+.6,C+1,0]){
      if(this.stopped)return;
      intro.update(at,aspect);intro.reflect(r,true);this.pass.render(r,()=>r.render(intro.scene,intro.camera),0,1,0,0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      await new Promise(q=>setTimeout(q,0));
    }
    this.warm=true;
  }
  render(t:number,w:number,h:number,settings:Settings,time:number,perf:number,coarse:boolean){
    const r=this.r,intro=this.intro;this.size(w,h);
    if(!intro||!this.warm){this.pass.render(r,()=>{},time,1,0,0);return;}
    this.pass.resize(w,h,Math.min(coarse?540:900,pictureLines(settings,h,perf)));
    const {fade,flash}=intro.update(t,w/Math.max(1,h));this.pass.setExposure(1.7);this.pass.setBlack(.002);this.pass.setSoft(intro.soft);if(perf<2||++this.n%4===0)intro.reflect(r);
    this.pass.render(r,()=>r.render(intro.scene,intro.camera),time,1,fade*settings.bright,flash);
  }
  private size(w:number,h:number){const s=this.r.getSize(new T.Vector2());if(Math.abs(s.x-w)>1||Math.abs(s.y-h)>1)this.r.setSize(w,h,false);}
  /** While the driver still compiles, three.js keeps asking every material whether it is ready: they may only go when it has finished. */
  private free(){this.intro?.dispose();this.intro=undefined;this.pass.dispose();}
  dispose(){this.stopped=true;if(!this.compiling)this.free();this.r.shadowMap.enabled=this.before.shadow;this.r.shadowMap.autoUpdate=this.before.auto;this.r.toneMappingExposure=this.before.exposure;}
}
