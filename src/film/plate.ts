import * as T from 'three';
/** «03-12 ЗАР»: the same number on both cars of the dream and on the one at the tree. */
export function plateTexture(){
  const w=520,h=112,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d')!;let s=12;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
  g.fillStyle='#d8d8d0';g.fillRect(0,0,w,h);g.strokeStyle='#17181a';g.lineWidth=5;g.strokeRect(6,6,w-12,h-12);g.fillStyle='#141517';g.font='700 88px "PT Sans Narrow","Arial Narrow",Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('03-12 ЗАР',w/2,h/2+6,w-50);
  for(let i=0;i<420;i++){g.fillStyle=`rgba(58,50,38,${r()*.34})`;g.beginPath();g.arc(r()*w,h-r()*r()*h,1+r()*4,0,7);g.fill();}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
export const plateShape=()=>new T.PlaneGeometry(.52,.112);
/** where a plate lies on the bodywork: the skin of the car hit from in front or from behind at this height */
export function plateAt(body:T.Mesh,y:number,way:1|-1){
  const ray=new T.Raycaster(new T.Vector3(0,y,way*4),new T.Vector3(0,0,-way)),was=(body.material as T.Material).side;(body.material as T.Material).side=T.DoubleSide;
  let z=-1e9;for(const x of [-.2,0,.2]){ray.ray.origin.x=x;const h=ray.intersectObject(new T.Mesh(body.geometry,body.material),false)[0];if(h)z=Math.max(z,h.point.z*way);}
  (body.material as T.Material).side=was;return z<-100?undefined:way*(z+.012);
}
