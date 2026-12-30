import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {buildInstitute} from '../../zone/build.js';
import {MAP} from './charts.js';
import maps from './maps.json';

const house=()=>{const m=new T.MeshBasicMaterial();return (buildInstitute(new Proxy({},{get:()=>m}),new T.Scene()) as unknown as {light:{hash:string;px:number;charts:{x:number;y:number;w:number;h:number}[]}}).light;};
describe('places of the walls on the map of light',()=>{
  const L=house();
  it('is the same every time',()=>expect(house().hash).toBe(L.hash));
  // the walls were changed after the light was counted: node scripts/loop/light-export.mjs scripts/light/scene.bin.gz, commit, push, wait for the workflow "light"
  it('was counted for these very walls',()=>expect(maps.hash,'the maps of light are for other walls, count them again').toBe(L.hash));
  it('fits, with enough texels in a metre',()=>{expect(L.px).toBeGreaterThanOrEqual(30);for(const c of L.charts){expect(c.x+c.w).toBeLessThanOrEqual(MAP.w);expect(c.y+c.h).toBeLessThanOrEqual(MAP.h);}});
  it('has no two sides in one place',()=>{for(const a of L.charts)for(const b of L.charts)if(a!==b)expect(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h).toBe(false);});
  it('tells how full it is',()=>console.log('px/m',L.px,'charts',L.charts.length,'filled',(L.charts.reduce((s:number,c:{w:number;h:number})=>s+c.w*c.h,0)/MAP.w/MAP.h).toFixed(2),L.hash));
});
