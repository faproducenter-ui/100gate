import type * as T from 'three';
type Clip='idle'|'walk'|'run'|'alert'|'scream'|'attack'|'weak'|'stand'|'peek_l'|'peek_r'|'lift'|'reach'|'laugh';
declare class Creature{root:T.Group;model:T.Object3D;bones:Record<string,T.Bone>;meshes:T.SkinnedMesh[];near:T.SkinnedMesh;far?:T.SkinnedMesh;name:string;clips:Record<string,T.AnimationAction>;play(name:Clip,o?:{fade?:number;once?:boolean;then?:Clip|null;speed?:number;from?:number}):void;dispose():void}
export class Monster extends Creature{
  constructor(THREE:unknown,gltf:unknown,o:{RAPIER?:unknown;world?:unknown;ground?:(x:number,z:number,y:number)=>number|null;groups?:number;prepare?:(m:T.Material)=>void});
  mode:'alive'|'fallen'|'rising';asleep?:boolean;parts:Record<string,{rb:any}>|null;speed:number;
  locomote(v:number,dt:number):void;hit(dir:T.Vector3,power?:number):void;fall(push?:{dir:T.Vector3;power?:number;up?:number;at?:string}|null):boolean;stand(o?:{time?:number;clip?:Clip}):void;limits():void;
  update(dt:number,o?:{target?:T.Vector3|null;camera?:T.Camera|null;attention?:number}):void;
}
export class Ghost extends Creature{constructor(THREE:unknown,gltf:unknown,o?:{prepare?:(m:T.Material)=>void});readonly gone:boolean;fade:number;put(x:number,y:number,z:number,yaw:number):void;show(s?:number):void;hide(s?:number):void;update(dt:number,o?:{target?:T.Vector3|null;camera?:T.Camera|null}):void}
export type Place={x:number;y:number;z:number;side:string;half:boolean;lean:string;dist:number};
export class Haunt{
  constructor(THREE:unknown,ghost:Ghost,o:{blocked:(a:T.Vector3,b:T.Vector3)=>boolean;free?:(x:number,z:number,y:number)=>boolean;floor?:(x:number,z:number,y:number)=>number|null;spots?:{x:number;y:number;z:number}[];mock?:number;on?:{appear?:(s:Place)=>void;seen?:(s:Place)=>void;laugh?:(s:Place)=>void;vanish?:(s:Place,eyed:number)=>void}});
  active:boolean;state:'gone'|'there';wait:number;hold:[number,number];mock:number;eyed:number;t:number;limit:number;spot:Place;side:string;last:string;seen(eye:T.Vector3,x:number,y:number,z:number):{l:number;m:number;r:number;all:number};update(dt:number,cam:T.Camera):void;
}
export class Mover{constructor(RAPIER:unknown,world:unknown,o?:{radius?:number;half?:number;groups?:number});real:number;vy:number;b:any;c:any;place(p:{x:number;y:number;z:number}):void;step(pos:T.Vector3,vx:number,vz:number,dt:number):number}
