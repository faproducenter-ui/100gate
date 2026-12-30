import * as T from 'three';
/** The corners on the glass of the camera: they sit down upon what can prove something, by themselves and without a word. */
export type Aim={id:string;at:T.Vector3};
export type Finder={find(p:T.Vector3,eye:T.PerspectiveCamera):{x:number;y:number}|null};
export const FOCUS={reach:3.5,/** the point must be so near to the middle of the glass, 0..1 */x:.17,y:.20,/** seconds until it has caught */time:.4,tight:.7};
/** the corners go after something that is not there: from where to where, in how many seconds */
type Empty={from:T.Vector3;to:T.Vector3;time:number;t:number;done:()=>void};
const TALL=.86;
export class Viewfinder{
  /** what is drawn: see Signs.focus */readonly focus={x:.5,y:.5,s:1};/** what it has caught */caught='';
  private t=0;private at='';private empty?:Empty;private readonly p=new T.Vector3();
  constructor(private readonly hand:Finder,/** nothing stands between the eyes and the point */private readonly clear:(p:T.Vector3)=>boolean){}
  get haunted(){return !!this.empty;}
  /** They leave the middle and hold on to something as tall as a man. Then they tear themselves off. */
  chase(from:T.Vector3,to:T.Vector3,time:number){this.empty?.done();return new Promise<void>(done=>{this.empty={from:from.clone(),to:to.clone(),time,t:0,done};});}
  /** the camera is down: nothing is caught, what was seen is over */
  rest(){this.t=0;this.at=this.caught='';this.focus.x=this.focus.y=.5;this.focus.s=1;const e=this.empty;this.empty=undefined;e?.done();}
  /** true in the moment it has caught something */
  update(dt:number,eye:T.PerspectiveCamera,aims:readonly Aim[]):boolean{
    const f=this.focus,e=this.empty;let to={x:.5,y:.5,s:1},pull=9,just=false;
    if(e){
      e.t+=dt;const k=Math.min(1,e.t/e.time);this.p.lerpVectors(e.from,e.to,k*k*(3-2*k));const mid=this.look(this.p,eye),top=this.look(this.p.setY(this.p.y+TALL),eye);
      if(k>=1){this.empty=undefined;e.done();}else if(mid){to={...mid,s:top?T.MathUtils.clamp(Math.abs(top.y-mid.y)/.106,.30,2.4):.5};pull=e.t<.5?5:14;}
      this.t=0;this.at=this.caught='';
    }else{
      let best:Aim|undefined,near=9,q={x:.5,y:.5};
      for(const a of aims){if(eye.position.distanceTo(a.at)>FOCUS.reach)continue;const g=this.hand.find(a.at,eye);if(!g)continue;const x=Math.abs(g.x-.5)/FOCUS.x,y=Math.abs(g.y-.5)/FOCUS.y,d=Math.hypot(x,y),hold=a.id===this.caught?1.35:1;if(x>hold||y>hold||d>=near||!this.clear(a.at))continue;near=d;best=a;q=g;}
      if(best&&best.id===this.at)this.t+=dt;else{this.t=0;this.at=best?.id??'';}
      if(best&&this.t>=FOCUS.time){just=this.caught!==best.id;this.caught=best.id;to={...q,s:FOCUS.tight};pull=12;}else this.caught='';
    }
    const k=1-Math.exp(-dt*pull);f.x+=(to.x-f.x)*k;f.y+=(to.y-f.y)*k;f.s+=(to.s-f.s)*k;return just;
  }
  /** where a point is on the glass, also when it is past its edge: the corners wait at the edge */
  private look(p:T.Vector3,eye:T.PerspectiveCamera){const g=this.hand.find(p,eye);if(g)return g;const v=p.clone().project(eye);if(v.z>=1)return null;return{x:T.MathUtils.clamp(.5+v.x*.6,.12,.88),y:T.MathUtils.clamp(.5-v.y*.6,.14,.86)};}
}
