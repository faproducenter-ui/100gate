import * as T from 'three';

/** Every door of the game. It opens to its own side only, by one press of E from either side; it moves a person who stands in its way aside and never shuts on him.
 * The rules (DoorMotion) know nothing of the picture or the physics engine: they are what door.test.ts tries. */

/** how far it opens, radians; the time is about 0.75 s for the whole way */
export const DOOR_OPEN=105*Math.PI/180;
const V=4,A=18,BRAKE=11,PUSH=1,HANDLE=.1;
/** The leaf seen from above, hung on (0,0): closed it lies along +x, the room it opens into is +z. */
export type Leaf={/** first and last edge along the leaf */x0:number;x1:number;/** back (corridor) and front (room) face */z0:number;z1:number};
/** the person: place, radius, and where he wants to go, m/s */
export type Body={x:number;z:number;r:number;vx:number;vz:number};
export type DoorSound='handle'|'latch'|'move'|'shut'|'stop'|'bump'|'slam';

export class DoorMotion{
  a=0;v=0;/** thrown shut with all his strength */fast=false;/** where it was asked to go; undefined: it rests where it is */goal?:'open'|'shut';
  private wait=0;private p=0;private stopped=false;
  constructor(readonly leaf:Leaf,public limit=DOOR_OPEN,private say:(s:DoorSound)=>void=()=>{}){}
  /** open wide enough to walk through: then the next press shuts it */
  get isOpen(){return this.goal?this.goal==='open':this.a>=Math.min(1.2,this.limit-.05);}
  /** 0..1, the turn of the handle */
  get handle(){return this.wait>0?1-this.wait/HANDLE:this.goal&&this.a<.35?1-this.a/.35:0;}
  press(){if(this.isOpen)this.shut();else this.open();return this.isOpen;}
  open(){if(this.goal==='open'||!this.goal&&this.a>=this.limit-.01)return;if(this.a<.01){this.wait=HANDLE;this.say('handle');}else this.say('move');this.goal='open';this.v=0;this.stopped=this.fast=false;}
  /** Shift+E */
  slam(){if(!this.goal&&this.a<=0||this.goal==='shut'&&this.fast)return;this.goal='shut';this.fast=true;this.v=2.2;this.wait=0;}
  shut(){if(this.goal==='shut'||!this.goal&&this.a<=0)return;this.goal='shut';this.fast=false;this.v=0;this.wait=0;this.say('move');}
  /** at once, without a sound: from a save */
  set(a:number){this.a=Math.max(0,Math.min(this.limit,a));this.v=0;this.wait=0;this.goal=undefined;}
  /** from the nearest point of the leaf at the angle `a` to the point, and which way that is */
  near(a:number,x:number,z:number){
    const c=Math.cos(a),s=Math.sin(a),L=this.leaf,u=x*c+z*s,n=-x*s+z*c,du=u-Math.max(L.x0,Math.min(L.x1,u)),dn=n-Math.max(L.z0,Math.min(L.z1,n)),d=Math.hypot(du,dn);
    return{d,u,n,ox:d>1e-6?(du*c-dn*s)/d:-s,oz:d>1e-6?(du*s+dn*c)/d:c};
  }
  /** One step. `free`: nothing heavy is jammed at that angle. Returns the speed the person is to be moved with, or nothing. */
  step(dt:number,body?:Body,free:(a:number)=>boolean=()=>true):{x:number;z:number}|undefined{
    // --- a shoulder against a door that stands ajar moves it, but only the way it opens
    if(body&&this.a>.02&&this.a<this.limit-.001&&this.goal!=='open'){
      const q=this.near(this.a,body.x,body.z),into=-body.vx*Math.sin(this.a)+body.vz*Math.cos(this.a);
      if(q.n<this.leaf.z0&&q.u>.12&&q.u<this.leaf.x1+.1&&q.d<body.r+.045&&into>.15){
        const da=Math.min(this.limit-this.a,Math.min(into,1.6)*dt/Math.max(.35,Math.min(q.u,this.leaf.x1)));
        if(free(this.a+da)){if(!this.v&&!this.goal)this.say('move');this.goal=undefined;this.a+=da;this.v=da/dt;}
        return;
      }
    }
    if(!this.goal){this.v=0;return;}
    if(this.wait>0){this.wait-=dt;if(this.wait<=0){this.say('latch');this.say('move');}return;}
    const to=this.goal==='open'?this.limit:0,sign=to>this.a?1:-1,rest=Math.abs(to-this.a);
    this.v=this.fast&&sign<0?Math.min(V*2.1,this.v+A*2.2*dt):Math.min(V,this.v+A*dt,Math.max(.12,Math.sqrt(2*BRAKE*rest)));let da=Math.min(rest,this.v*dt),push:{x:number;z:number}|undefined;
    const ok=(k:number)=>(!body||this.near(this.a+sign*k,body.x,body.z).d>=body.r)&&free(this.a+sign*k);
    if(body&&this.goal==='open'){
      // it leans on him and he steps back; the faster the longer it goes on, never faster than a slow walk
      const q=this.near(Math.min(this.limit,this.a+da+.02),body.x,body.z);
      if(q.d<body.r+.004){this.p=Math.min(PUSH,Math.max(.35,this.p)+dt*3);push={x:q.ox*this.p,z:q.oz*this.p};this.v=Math.min(this.v,1.3/Math.max(.3,Math.hypot(q.u,q.n)));}else this.p=0;
    }
    if(!ok(da)){
      let lo=0,hi=da;for(let i=0;i<6;i++){const m=(lo+hi)/2;if(ok(m))lo=m;else hi=m;}
      da=lo;if(!push)this.v=da/dt;
    }
    this.a+=sign*da;
    if(Math.abs(to-this.a)<1e-4){this.a=to;this.v=0;const was=this.goal;this.goal=undefined;if(was==='shut')this.say(this.fast?'slam':'shut');else if(!this.stopped)this.say(this.limit<DOOR_OPEN-.02?'bump':'stop');}
    return push;
  }
}

/** what the door needs of the physics (engine/physics.js) */
type Physics={w:any;R:any;surf:Map<number,string>;doors:Map<number,Door>};
export type Walk={pos:{x:number;y:number;z:number};r:number;want:{x:number;z:number};nudge?:{x:number;z:number}|null;c:{handle:number}};
export type DoorSpec={id:string;/** the hinge, at the floor */at:T.Vector3;/** turns +x along the closed leaf and +z into the room */yaw:number;w:number;h:number;/** nodes: leaf, and `handle` in it */leaf:T.Object3D;metal?:boolean;start?:number;say?:(d:Door,s:DoorSound)=>void};
/** gap under the leaf */
const UNDER=.008;

export class Door{
  readonly m:DoorMotion;readonly o:T.Object3D;readonly id:string;readonly metal:boolean;readonly w:number;readonly h:number;private b:any;readonly c:any;private q=new T.Quaternion();private e=new T.Vector3(0,1,0);private grip:T.Object3D[]=[];private shown=-1;/** how it stands in a new game */start:number;
  constructor(private P:Physics,private spec:DoorSpec){
    const {R}=P,{w,h,at,yaw}=spec;this.id=spec.id;this.o=spec.leaf;this.metal=!!spec.metal;this.w=w;this.h=h;this.start=spec.start??0;
    this.m=new DoorMotion({x0:.003,x1:.003+w,z0:-.046,z1:-.006},DOOR_OPEN,s=>spec.say?.(this,s));
    this.o.position.copy(at);this.o.traverse(n=>{if(n.name.startsWith('handle'))this.grip.push(n);});
    this.b=P.w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(at.x,at.y,at.z).setRotation(this.q.setFromAxisAngle(this.e,yaw)));
    this.c=P.w.createCollider(R.ColliderDesc.cuboid(w/2,h/2,.02).setTranslation(.003+w/2,UNDER+h/2,-.026).setFriction(.6),this.b);
    P.surf.set(this.c.handle,this.metal?'metal':'wood');P.doors.set(this.c.handle,this);this.pose();
  }
  get isOpen(){return this.m.isOpen;}
  get yaw(){return this.spec.yaw;}
  get moving(){return !!this.m.goal;}
  /** `by`: whoever does it, the player or something else */
  open(_by?:unknown){this.m.open();}
  shut(_by?:unknown){this.m.shut();}
  slam(){this.m.slam();}
  /** somebody leans on it from the other side: the leaf jumps in its lock, 0..1 */
  jerk(k:number){if(!this.m.goal&&this.m.a<=0){const y=this.spec.yaw-k*.022;this.o.rotation.y=y;this.shown=-1;}}
  toggle(){return this.m.press();}
  /** does he who stands there pull it towards himself? */
  pulls(p:{x:number;z:number}){const y=this.spec.yaw;return (p.x-this.o.position.x)*Math.sin(y)+(p.z-this.o.position.z)*Math.cos(y)>0;}
  get angle(){return this.m.a;}
  set(a:number){this.m.set(a);this.pose();this.b.setRotation(this.q,true);}
  /** the middle of the leaf at the height of the handle */
  place(out:T.Vector3){const a=this.spec.yaw-this.m.a;return out.set(this.w*.8,1.0,0).applyAxisAngle(this.e,a).add(this.o.position);}
  /** the fixed things of the room decide how far it opens: asked once, when everything stands */
  measure(){
    const {R}=this.P,s=new R.Cuboid((this.w-.10)/2,(this.h-.22)/2,.018),f=R.QueryFilterFlags;let a=.12;
    for(;a<DOOR_OPEN;a+=.03)if(this.hits(a,s,f.EXCLUDE_DYNAMIC|f.EXCLUDE_KINEMATIC))break;
    this.m.limit=Math.min(DOOR_OPEN,a>=DOOR_OPEN?a:a-.05);this.set(this.start);
  }
  private hits(a:number,shape:unknown,flags:number){
    const y=this.spec.yaw-a,p=new T.Vector3(.003+this.w/2+.03,UNDER+this.h/2+.05,-.026).applyAxisAngle(this.e,y).add(this.o.position),q=new T.Quaternion().setFromAxisAngle(this.e,y);
    return !!this.P.w.intersectionWithShape(p,q,shape,flags,undefined,this.c);
  }
  private thin:unknown;
  fixed(dt:number,pl?:Walk){
    if(!this.m.goal&&(!pl||Math.abs(pl.pos.x-this.o.position.x)+Math.abs(pl.pos.z-this.o.position.z)>2.4))return;
    const o=this.o.position,c=Math.cos(this.spec.yaw),s=Math.sin(this.spec.yaw);let body:Body|undefined;
    // world -> the frame of the closed leaf
    if(pl&&Math.abs(pl.pos.y-o.y-1)<1.5){const x=pl.pos.x-o.x,z=pl.pos.z-o.z;body={x:x*c-z*s,z:x*s+z*c,r:pl.r+.013,vx:pl.want.x*c-pl.want.z*s,vz:pl.want.x*s+pl.want.z*c};}
    const f=this.P.R.QueryFilterFlags;this.thin??=new this.P.R.Cuboid((this.w-.12)/2,(this.h-.3)/2,.004);
    const push=this.m.step(dt,body,a=>!this.hits(a,this.thin,f.EXCLUDE_FIXED|f.EXCLUDE_KINEMATIC));
    if(push&&pl)pl.nudge={x:push.x*c+push.z*s,z:-push.x*s+push.z*c};
    this.pose();
  }
  /** how near the leaf is to a point of the world, and which way is off it; far: nothing */
  from(p:{x:number;y:number;z:number}):{d:number;x:number;z:number}|undefined{
    const o=this.o.position,X=p.x-o.x,Z=p.z-o.z;if(Math.abs(X)+Math.abs(Z)>2.4||Math.abs(p.y-o.y-1)>1.5)return;
    const c=Math.cos(this.spec.yaw),s=Math.sin(this.spec.yaw),n=this.m.near(this.m.a,X*c-Z*s,X*s+Z*c);return{d:n.d,x:n.ox*c+n.oz*s,z:-n.ox*s+n.oz*c};
  }
  private pose(){
    const k=this.m.a+this.m.handle*10;if(k===this.shown)return;this.shown=k;
    const y=this.spec.yaw-this.m.a;this.o.rotation.y=y;this.b?.setNextKinematicRotation(this.q.setFromAxisAngle(this.e,y));for(const g of this.grip)g.rotation.z=this.m.handle*.62;
  }
}
