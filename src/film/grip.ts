import * as T from 'three';

/**
 * How a hand really closes on a thing. The thing is seated against the palm first, then every finger folds joint by joint until its own
 * pad meets the surface, and the thumb looks for the place on the other side where it can press back. Nothing here is animated by hand:
 * a thicker mug opens the fingers, a thin bottle neck lets them fold right round.
 *
 * Everything is in the hand's own frame, metres: origin at the wrist, z along the fingers, y out of the palm, x across the knuckles.
 */
export const FINGERS=['index','middle','ring','pinky','thumb'] as const;
export type FingerName=typeof FINGERS[number];
export type Chain={/** three joints and the tip, straight hand */points:T.Vector3[];hinges:T.Vector3[];radius:number};
export type HandShape={fingers:Record<FingerName,Chain>;/** distance from the bones to the skin of the palm */palm:number;/** wrist to the middle knuckle */length:number;/** +1 when x points to the index finger (left hand), -1 for the right */index:1|-1};
export type Solid={kind:'cylinder';radius:number;half:number}|{kind:'box';half:T.Vector3};
/** wrap: a round thing in the fist of an upright hand. top: taken from above, fingers down one side, thumb down the other. pinch: between the finger tips. */
export type GripKind='wrap'|'top'|'pinch';
/** Joint angles in radians; the thumb's own first joint also swings across the palm. */
export type Pose={curl:Record<FingerName,[number,number,number]>;oppose:number};

/** Signed distance from the surface: negative inside. p is in the solid's own frame (a cylinder stands along y). */
export function distance(s:Solid,p:T.Vector3){
  const [a,b,c]=s.kind==='cylinder'?[Math.hypot(p.x,p.z)-s.radius,Math.abs(p.y)-s.half,-1]:[Math.abs(p.x)-s.half.x,Math.abs(p.y)-s.half.y,Math.abs(p.z)-s.half.z];
  return Math.min(Math.max(a,b,c),0)+Math.hypot(Math.max(a,0),Math.max(b,0),Math.max(c,0));
}

/** Where the thing sits in the hand, before the fingers close. */
export function seat(s:Solid,kind:GripKind,hand:HandShape){
  const r=s.kind==='cylinder'?s.radius:s.half.z,h=s.kind==='cylinder'?s.half:s.half.y,mid=(hand.fingers.index.points[0]!.x+hand.fingers.pinky.points[0]!.x)/2;
  const m=new T.Matrix4(),i=hand.index;
  // the thing's own up goes across the knuckles, to the index side
  if(kind==='wrap')return m.makeBasis(new T.Vector3(0,i,0),new T.Vector3(i,0,0),new T.Vector3(0,0,-1)).setPosition(mid,hand.palm+r,hand.length*.80);
  // its top lies against the palm
  if(kind==='top')return m.makeBasis(new T.Vector3(1,0,0),new T.Vector3(0,-1,0),new T.Vector3(0,0,-1)).setPosition(mid,hand.palm+h+.004,Math.max(hand.length+.030-r,.055));
  return m.makeTranslation(hand.fingers.index.points[0]!.x*.6,.036,hand.length+.052);
}

const q=new T.Quaternion(),v=new T.Vector3();
/** Points along the finger for the given angles: [position, radius] pairs, from the knuckle to the pad of the tip. */
export function samples(c:Chain,a:readonly number[],oppose=0,from=0){
  const pts=c.points.map(p=>p.clone()),out:T.Vector3[]=[];
  // outermost joint first: every inner joint then carries the ones after it
  for(let j=2;j>=0;j--){
    q.setFromAxisAngle(c.hinges[j]!,a[j]!);
    for(let k=j+1;k<pts.length;k++)pts[k]!.sub(pts[j]!).applyQuaternion(q).add(pts[j]!);
  }
  if(oppose){q.setFromAxisAngle(v.set(0,0,1),oppose);for(let k=1;k<pts.length;k++)pts[k]!.sub(pts[0]!).applyQuaternion(q).add(pts[0]!);}
  for(let k=from;k<3;k++)for(const t of k===2?[.35,.7,.92]:[.4,.8])out.push(pts[k]!.clone().lerp(pts[k+1]!,t));
  return out;
}

export function close(s:Solid,at:T.Matrix4,hand:HandShape,kind:GripKind):Pose{
  const inv=at.clone().invert(),d=(p:T.Vector3)=>distance(s,p.applyMatrix4(inv));
  const curl={} as Pose['curl'];
  FINGERS.forEach((name,row)=>{
    if(name==='thumb')return;
    const c=hand.fingers[name],a:[number,number,number]=[0,0,0];
    // a pinch is the business of two fingers, the others fold out of the way a little
    if(kind==='pinch'&&row>1){curl[name]=[.62+.12*row,.80,.5];return;}
    const gap=(from:number)=>Math.min(...samples(c,a,0,from).map(d))-c.radius;
    const limit=[1.45,1.75,1.15];
    // the knuckle leads with the joints after it already a little bent, as a relaxed finger is; then the next one folds on, then the tip
    a[1]=kind==='top'?.12:.30;a[2]=.18;
    for(let j=0;j<3;j++){
      const start=a[j]!;let turned=false;
      for(let x=start;x<=limit[j]!;x+=.02){a[j]=x;if(gap(j)<=0){a[j]=Math.max(start-.3,x-.02);turned=true;break;}}
      // never met it: a finger past the end of the thing just rests, half folded
      if(!turned&&gap(0)>.03)a[j]=[.75,.85,.45][j]!;
    }
    curl[name]=a;
  });
  // The thumb: of every way it can lie, the one whose pad presses on the thing, whose bones stay outside it and which goes furthest round.
  const c=hand.fingers.thumb;let best=Infinity,oppose=0;curl.thumb=[.2,.2,.2];
  for(let o=0;o<=1.5;o+=.1)for(let f=-.5;f<=.9;f+=.1)for(let t=0;t<=1.1;t+=.1){
    const pts=samples(c,[f,t,t*.8],o*hand.index),ds=pts.map(p=>d(p)-c.radius),tip=ds[ds.length-1]!;
    let cost=Math.abs(tip)*60+.12*Math.abs(f)+.10*t+.03*o;for(const x of ds)if(x<-.0005)cost+=-x*400;
    if(cost<best){best=cost;oppose=o*hand.index;curl.thumb=[f,t,t*.8];}
  }
  return{curl,oppose};
}
