import {shade} from './car';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {AnalogPass} from './analog';
import {Intro,loadTrailerAssets} from './intro';

/** For the checks only (scripts/loop/film-look.mjs, verify-hands.mjs): the film without the game around it. */
export async function createFilm(w=1280,h=720){
  const r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});r.setSize(w,h,false);
  const [assets,arms]=await Promise.all([loadTrailerAssets('/'),new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/iso/viewmodel-9.glb')]);
  const intro=new Intro(assets,{arms:arms.scene}),pass=new AnalogPass();pass.resize(w,h,900);
  return{intro,r,shot(t:string|number){
    const {fade,flash}=intro.update(Number(t),w/h);pass.setExposure(1.7);pass.setBlack(.002);pass.setSoft(intro.soft);intro.reflect(r,true);pass.render(r,()=>r.render(intro.scene,intro.camera),Number(t),1,Math.max(fade,.0),flash);return r.domElement.toDataURL('image/jpeg',.92);
  }};
}
/** The cabin and the hands alone in plain light. spec: `<wheel degrees>` settled, `<degrees>@<seconds>` in the middle of a long turn, + `x` seen from outside */
export async function createBench(w=1280,h=720){
  const {loadCar,FilmCar,raw}=await import('./car'),{Driver}=await import('./driver'),{drive,at}=await import('./wheel'),{flareTexture,nightSky}=await import('./weather'),{Mirrors}=await import('./mirror');
  const load=(u:string)=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(u).then(g=>g.scene),[kit,arms]=await Promise.all([loadCar(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),'/'),load('/assets/iso/viewmodel-9.glb')]);
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(w,h,false);r.toneMapping=T.ACESFilmicToneMapping;
  const s=new T.Scene();s.background=new T.Color(0x8a9096);s.environment=nightSky();const c=new T.PerspectiveCamera(62,w/h,.03,50);s.add(new T.HemisphereLight(0xffffff,0x666666,2.2));const sun=new T.DirectionalLight(0xffffff,1.6);sun.position.set(1,3,-2);s.add(sun);
  const f=new FilmCar(kit,{flare:flareTexture(),spots:0});f.shared.outside.value=.8;s.add(f.root);const d=new Driver(arms,m=>shade(m,f.shared));s.add(d.root);const glass=new Mirrors(f.glasses),R=Math.PI/180;{const g=new T.Mesh(new T.PlaneGeometry(80,80).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x30343a}));s.add(g);for(let i=0;i<14;i++){const b=new T.Mesh(new T.BoxGeometry(.5,3,.5),new T.MeshStandardMaterial({color:[0xc04030,0x40a050,0x4060c0][i%3]}));b.position.set((i%2?1:-1)*3.4,1.5,-4-i*3);s.add(b);}}
  return{shot(spec:string){
    const zoom=/^z(.*)$/.exec(spec);if(zoom)spec=zoom[1]!;const only=/^=(-?\d+)$/.exec(spec),m=/^(-?\d+)(?:@([\d.]+))?(x?)$/.exec(only?'0':spec)!,deg=Number(m[1])*R,sm=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);},turn=(t:number)=>deg*sm(t/2.4),t=m[2]?Number(m[2]):60,plan=drive(turn,0,60),wheel=turn(t);
    f.pose({p:[0,0,0],q:[0,0,0,1],travel:[0,0,0,0],spin:[0,0,0,0],steer:0,speed:0,crush:0},{t:0,wheel});f.hideBeams();f.root.updateMatrixWorld(true);
    d.pose(f.root.matrixWorld,raw(.335,.285,-.06),d.wheel(only?{l:{angle:Number(only[1])*R,lift:0,hold:1},r:{angle:-Number(only[1])*R,lift:0,hold:1}}:at(plan,t)));
    const eye=raw(.335,.505,-.03);if(m[3]&&!zoom){c.position.set(1.7,1.5,-.55);c.lookAt(.35,1.0,.35);}else{c.position.copy(eye);c.lookAt(eye.x-.03,eye.y-.36,1.3);}
    c.fov=zoom?26:62;c.updateProjectionMatrix();if(zoom)c.lookAt(...(m[3]?[eye.x-.33,eye.y+.10,.55]:[eye.x+.36,eye.y-.20,.75]) as [number,number,number]);c.updateMatrixWorld(true);
    f.dash?.draw({speed:78,revs:2.3,clock:189,light:1,hazard:false,dead:false,fuel:.4,odo:84312});glass.update(r,s,c.getWorldPosition(new T.Vector3()),[d.root],true);
    r.render(s,c);return JSON.stringify({pic:r.domElement.toDataURL('image/jpeg',.9),spec,joints:d.joints,hands:at(plan,t)});
  }};
}
