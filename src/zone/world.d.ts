import type * as T from 'three';
import type {LoadingController} from '../boot/loading';
import type {TitleMenu} from './titleMenu';
import type {Door,DoorSound} from '../loop/door';

/** What the page uses of the world (world.js and what it builds). */
export type Thing={o:T.Object3D;mass:number;metal?:number;last:number};
export type Look={e?:Thing;/** a leaf within reach of the hand */door?:Door;h:{timeOfImpact:number}};
export type Screen={canvas:HTMLCanvasElement;tex:T.CanvasTexture;mat:T.ShaderMaterial};
export type Callbacks={step:(run:boolean,crouch?:boolean)=>void;land:(v:number)=>void;jump:()=>void;hit:(a:Thing,f:number)=>void};
export type Picture={torch?:number;shot?:(cam:T.PerspectiveCamera,t:number)=>void;pose?:(cam:T.PerspectiveCamera,t:number)=>void;fov?:number;feed?:{id:string;man:boolean};fade?:number;vhs?:number;cut?:boolean};
export class ZoneWorld{
  constructor(canvas:HTMLCanvasElement);
  readonly r:T.WebGLRenderer;readonly scene:T.Scene;readonly cam:T.PerspectiveCamera;readonly t:number;
  readonly quality:'low'|'medium'|'high';/** sun shadows, read once by load() */shadows?:boolean;/** no flicker when the current comes */calm?:boolean;
  readonly pl:{pos:T.Vector3;v:T.Vector3;yaw:number;pitch:number;readonly feet:number;input:{f:number;s:number;run:boolean;crouch:boolean;jump:boolean};place(x:number,y:number,z:number,yaw?:number):void;/** leans back: he pulls a door */tug():void;view(a:number,dt:number,t:number):void};
  readonly items:{take:Record<string,T.Object3D>;spots:Record<string,T.Vector3>};
  readonly inn:{fuse:T.Object3D;lever:T.Object3D;doors:Record<'switch'|'control',Door>;/** every door of the house, those two as well */leaves:Door[];onDoor?:(d:Door,s:DoorSound)=>void};
  readonly A:{mgr:{o:T.Object3D;push(k:number):void};/** Ilya's car at the tree */wreck:{root:T.Group;part:Record<'door'|'doorr'|'trunk'|'wiper'|'steer',T.Group>&{lamp_r?:T.Mesh;dash?:T.Mesh};steam:number}};
  /** which of the four weathers, and how long it stays */wi:number;auto:number;weather(dt:number):void;
  readonly wx:{rain:T.Object3D;dust:T.Object3D};
  readonly con:{mouse:T.Object3D;screens:{id:string;screen:T.Mesh}[]};
  readonly screens:Record<'main'|'log'|'state'|'term',Screen>;
  readonly menu:TitleMenu;readonly held:Thing|null|undefined;readonly near:number;readonly inside:boolean;
  load(quality:string,ctl:LoadingController):Promise<void>;
  resize(w:number,h:number):void;/** sets every buffer again, after someone else has drawn with the same renderer */size():void;setScale(k:number):void;setPower(on:boolean,now?:boolean):void;setGate(on:boolean,now?:boolean):void;
  setFeeders(on:readonly boolean[],now?:boolean):void;feederEvent(i:number):void;feederPlace(i:number):T.Vector3;
  look(max?:number):Look|null;clear(p:T.Vector3,slack?:number):boolean;swing():{sw?:{o:T.Object3D;v:number};mg?:boolean}|null;
  grab(e:Thing):void;release(throwIt:boolean):void;push(l:Look,k?:number):void;surface():string;
  physics(dt:number,cb:Callbacks):number;render(dt:number,view:Picture):void;dispose():void;
}
export function guessQuality(gl:WebGLRenderingContext|WebGL2RenderingContext,coarse:boolean):'low'|'medium'|'high';
/** drawn by the light engine (Yandex Games) */
export const LITE:boolean;
export const START:{x:number;y:number;z:number;yaw:number};
export const SCREEN:{x:number;y:number;z:number;w:number;h:number};
export const DESK:{x:number;z:number;top:number};
export const GATE:{x:number;z:number;half:number;h:number};
export const FLOOR:number;
