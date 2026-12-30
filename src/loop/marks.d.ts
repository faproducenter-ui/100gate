import type * as T from 'three';
export const MARK_AT:Record<'soles'|'roll'|'glass'|'shape'|'palm',[number,number,number]>;
export type Marks={/** the things of the first ten gates */first:T.Object3D[];/** where the corners of the camera catch hold */at:Record<string,T.Vector3>;/** the wall a man has leaned on */shapeAt:{p:T.Vector3;yaw:number}};
export function buildMarks(scene:T.Scene):Marks;
