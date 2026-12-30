import type * as T from 'three';
import type {LoadingController} from '../boot/loading';
import type {TitleMenu} from './titleMenu';
import type {Door,DoorSound} from '../loop/door';
import type {Lamp,Place} from '../loop/place';
import type {Beasts} from '../loop/monsters/beasts';
import type {Camcorder} from '../loop/camcorder';
import type {Handheld} from '../loop/handheld';

/** What the page uses of the world (world.js and what it builds). */
export type Thing={o:T.Object3D;mass:number;metal?:number;last:number};
export type Look={e?:Thing;/** a leaf within reach of the hand */door?:Door;h:{timeOfImpact:number}};
export type Screen={canvas:HTMLCanvasElement;tex:T.CanvasTexture;mat:T.ShaderMaterial};
export type Callbacks={step:(run:boolean,crouch?:boolean)=>void;land:(v:number)=>void;jump:()=>void;hit:(a:Thing,f:number)=>void};
export type Picture={torch?:number;shot?:(cam:T.PerspectiveCamera,t:number)=>void;pose?:(cam:T.PerspectiveCamera,t:number)=>void;fov?:number;/** how much the glass bends the edges, 0 .. FISH */fish?:number;feed?:{id:string;man:boolean};fade?:number;vhs?:number;/** the tape struck by rays, no air: 0..1 */spoil?:number;air?:number;/** round whom the picture runs in rings */echo?:{at:T.Vector3;k:number};cut?:boolean};
export class ZoneWorld{
  constructor(canvas:HTMLCanvasElement);
  readonly r:T.WebGLRenderer;readonly scene:T.Scene;readonly cam:T.PerspectiveCamera;readonly t:number;
  readonly quality:'low'|'medium'|'high';/** sun shadows, read once by load() */shadows?:boolean;/** no flicker when the current comes */calm?:boolean;
  readonly pl:{readonly c:{handle:number};pos:T.Vector3;v:T.Vector3;yaw:number;pitch:number;readonly feet:number;/** crouches, runs, metres a second */readonly cr:boolean;readonly run:boolean;readonly speed:number;/** top speed, and whether he can run */pace:number;mayRun:boolean;readonly prev:T.Vector3;readonly b:{setTranslation(p:T.Vector3,wake:boolean):void};input:{f:number;s:number;run:boolean;crouch:boolean;jump:boolean};place(x:number,y:number,z:number,yaw?:number):void;/** leans back: he pulls a door */tug():void;view(a:number,dt:number,t:number):void};
  readonly items:{take:Record<string,T.Object3D>;spots:Record<string,T.Vector3>};
  readonly inn:{fuse:T.Object3D;lever:T.Object3D;guardNote?:T.Object3D;readonly lights:Lamp[];doors:Record<'switch'|'control',Door>;/** every door of the house, those two as well */leaves:Door[];onDoor?:(d:Door,s:DoorSound)=>void};
  readonly A:{/** pushes the wheel */kick(v:number):void;mgr:{o:T.Object3D;push(k:number):void};/** Ilya's car at the tree */wreck:{root:T.Group;part:Record<'door'|'doorr'|'trunk'|'wiper'|'steer',T.Group>&{lamp_r?:T.Mesh;dash?:T.Mesh};steam:number}};
  /** which of the four weathers, and how long it stays */wi:number;auto:number;weather(dt:number):void;
  /** the shifts: locks, porch, key cabinet */readonly place:Place;/** the room he is in: locka, lockb, a room below, hall, up, or the open air */readonly here:string;readonly leafOf:Record<string,Door|undefined>;/** the physics: world, engine, loose things, doors by the handle of their shape */readonly P:{readonly dyn:(Thing&{b:any})[];readonly w:any;readonly R:any;readonly doors:ReadonlyMap<number,Door>;ray(from:{x:number;y:number;z:number},dir:{x:number;y:number;z:number},max:number,not?:unknown):{timeOfImpact:number}|null};/** the thin one and the ghost; not in the light engine */readonly beasts?:Beasts;/** the camera in his hand; not in the light engine */readonly hand?:Camcorder;/** the instrument and the cross */readonly hands?:Handheld;/** 0 day .. 1 dark */dusk:number;indoors(p:T.Vector3):boolean;/** 1: the corridor is black */dimTo:number;readonly lockYaw:number;
  level(l:Lamp):number;lampTo(l:Lamp,on:boolean,now?:boolean):void;lit(p:T.Vector3):number;roomOf(p:T.Vector3):string;under():boolean;free(x:number,z:number):boolean;ground0(x:number,z:number):number;jump():void;
  /** the weather now */readonly W:{wet:number;rain:number};
  readonly wx:{rain:T.Object3D;dust:T.Object3D};
  readonly con:{mouse:T.Object3D;screens:{id:string;screen:T.Mesh}[]};
  readonly screens:Record<'main'|'log'|'state'|'term',Screen>;
  readonly menu:TitleMenu;readonly held:Thing|null|undefined;readonly near:number;readonly inside:boolean;
  load(quality:string,ctl:LoadingController):Promise<void>;/** what the menu does not wait for: the camera in his hand, the thin one and the ghost */readonly late:Promise<unknown>;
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
