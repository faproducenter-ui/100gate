import * as T from 'three';
import {Ghost,Haunt,Monster,Mover,type Place} from './creatures.js';
import {Nav,type Spot} from './nav';
import {ghostMay,GHOST,knock,newThin,THIN,thinSpeed,thinTick,type Sense,type Thin,type ThinEvent} from './thin';
import type {Door} from '../door';
import type {ZoneWorld} from '../../zone/world.js';

/** The two that are not one of the ten monsters of the shifts: the one who stands and frightens, and the thin one who comes to those who dawdle or make a noise (docs/specs/GATE-100-MONSTERS.md).
 * What they decide is in thin.ts; here they stand on the real floor, see through the real doors and are heard. The models and their movements are creatures.js. */
export type Player={head:T.Vector3;/** the screen of the camera shines in his face */screen?:boolean;/** a lamp falls on him, or his own burns */lit:boolean;/** metres his running, breath and hands are heard */heard:number;/** nobody may touch him */safe:boolean;torch:number;/** he leans on the door that is pushed */brace:boolean;/** he sits still under something or in a shut room */quiet:boolean};
export type BeastSound='rustle'|'click'|'laugh'|'step'|'scream'|'breath'|'rattle'|'blow'|'fall';
export type BeastHost={sound:(s:BeastSound,p:T.Vector3)=>void;/** he has looked at the ghost: fear */seen:(laugh:boolean)=>void;thin:(e:ThinEvent)=>void;/** a door is being pushed against the player, or no longer */pushed:(id:string)=>void};
/** the ground floor of the institute, in the world */
const AREA={x0:48.5,z0:-20.2,x1:63.2,z1:28.2,cell:.25};
const V=()=>new T.Vector3();

export class Beasts{
  readonly thin:Monster;readonly ghost:Ghost;readonly haunt:Haunt;readonly mover:Mover;readonly nav:Nav;
  b:Thin=newThin();host?:BeastHost;/** the noises of the last minute, seconds ago */noises:number[]=[];
  /** the ghost in this loop */private times=0;private quota=1;private rest=0;private gate=0;private last=0;private mocked=false;private wantFlash=false;private away=0;
  private way:Spot[]=[];private asked=0;private goal=V();private eye=0;private saw=false;private known=V();private door?:{d:Door;t:number;held:number;beat:number};private stuck=0;private foot=0;private yaw=0;private v=[V(),V(),V(),V()] as const;private body:unknown;private slim:unknown;private stands?:number;
  constructor(private readonly w:ZoneWorld,gltf:{monster:unknown;ghost:unknown},prepare:(m:T.Material,fill:{value:number})=>void,small=false){
    const P=w.P,R=P.R;this.body=new R.Capsule(.52,.27);this.slim=new R.Capsule(.5,.2);
    this.thin=new Monster(T,gltf.monster,{RAPIER:R,world:P.w,ground:(x,z,y)=>this.floor(x,z,y),prepare:m=>prepare(m,this.fill[0])});this.ghost=new Ghost(T,gltf.ghost,{prepare:m=>prepare(m,this.fill[1])});this.mover=new Mover(R,P.w,{});this.thin.root.visible=false;this.park();
    this.haunt=new Haunt(T,this.ghost,{blocked:(a,b)=>this.blocked(a,b),free:(x,z,y)=>this.free(x,z,y),floor:(x,z,y)=>this.stand(x,z,y),on:{
      appear:s=>{if(!this.inSight(s))this.host?.sound('rustle',this.v[3].set(s.x,s.y+1.1,s.z));},
      seen:()=>{if(this.met)return;this.met=true;this.times++;this.last=this.gate;this.rest=GHOST.rest;this.host?.seen(false);},
      laugh:s=>{this.mocked=true;this.haunt.mock=0;this.laughing=true;this.host?.sound('laugh',this.v[3].set(s.x,s.y+1.6,s.z));this.host?.seen(true);},
      vanish:s=>{this.laughing=false;if(this.met)this.host?.sound('click',this.v[3].set(s.x,s.y+1.2,s.z));else this.rest=Math.max(this.rest,9);this.haunt.active=false;this.met=this.wantFlash=false;this.haunt.hold=[1.5,3.8];}}});
    this.haunt.active=false;for(const c of [this.thin,this.ghost])this.dress(c.near.material as T.MeshStandardMaterial,small);
    this.nav=new Nav(AREA.x0,AREA.z0,Math.ceil((AREA.x1-AREA.x0)/AREA.cell),Math.ceil((AREA.z1-AREA.z0)/AREA.cell),AREA.cell,(x,z)=>this.roomy(x,z));
  }
  /** sharp from the side; on a weak card a quarter of the memory */
  private dress(m:T.MeshStandardMaterial,small:boolean){for(const t of new Set([m.map,m.normalMap,m.roughnessMap,m.aoMap])){if(!t)continue;t.anisotropy=4;const i=t.image as ImageBitmap;if(!small||i.width<=1024)continue;const c=document.createElement('canvas');c.width=c.height=1024;c.getContext('2d')!.drawImage(i,0,0,1024,1024);t.image=c;t.needsUpdate=true;}}
  /** what the walls round a burning lamp give back: only two or three real lamps follow the player */private readonly fill:[{value:number},{value:number}]=[{value:0},{value:0}];
  /** before every picture */
  shade(dt:number){[this.thin,this.ghost].forEach((q,i)=>{if(!q.root.visible)return;const p=this.v[0].copy(q.root.position);p.y+=1.2;const to=Math.min(1,this.w.lit(p)/3)*(i?1.5:.18),f=this.fill[i as 0|1];f.value+=(to-f.value)*Math.min(1,dt*8);});}
  /** where on the screen one of them moves and how fast, 0..1: there the picture must not be smoothed with what was before */
  quick(out:T.Vector4){
    const m=this.thin,g=this.ghost,c=this.w.cam,q=m.root.visible?m.root:g.root;if(!q.visible)return 0;
    const p=this.v[0].copy(q.position);if(m.root.visible&&m.mode!=='alive')p.y-=.35;p.y+=.95;const far=p.distanceTo(c.position);p.project(c);if(p.z>1||far<.3)return 0;
    const h=1.75/(far*Math.tan(c.fov*Math.PI/360)*2);out.set(p.x*.5+.5,p.y*.5+.5,h*.8/c.aspect*1.1,h*.75);
    return q===g.root?(g.name==='laugh'?.16:.07):m.mode!=='alive'?.34:m.name==='idle'?.05:m.name==='walk'?.12:.24;
  }
  /** the lamps nearest to the ghost sag while he is there: light tells of him, and he is seen better */
  private sag(dt:number){const on=this.haunt.state==='there',g=this.ghost.root.position;for(const l of [...this.w.inn.lights,...this.w.place.lights] as {at:T.Vector3;sag?:number}[]){const d=on?Math.hypot(l.at.x-g.x,l.at.z-g.z):99,to=d<7&&Math.abs(l.at.y-g.y)<3.4?.34+.09*Math.sin(performance.now()*.013)*Math.sin(performance.now()*.0047):1;if(to===1&&(l.sag??1)===1)continue;const s=l.sag??1;l.sag=to===1&&s>.995?1:s+(to-s)*Math.min(1,dt*(to<1?7:3));}}
  private met=false;/** he laughs right now */laughing=false;
  get objects(){return[this.thin.root,this.ghost.root];}
  get hunts(){return!['away','sign','stand','leave'].includes(this.b.state);}

  // ---- what they ask of the world
  private get still(){const f=this.w.P.R.QueryFilterFlags;return f.EXCLUDE_DYNAMIC as number;}
  /** height of what is right under a point, or nothing */
  floor(x:number,z:number,y:number):number|null{const {P,pl}=this.w,h=P.w.castRay(new P.R.Ray({x,y:y+.75,z},{x:0,y:-1,z:0}),1.6,true,this.still,undefined,pl.c,undefined,(c:{handle:number})=>c.handle!==this.mover?.c.handle&&!P.doors.has(c.handle));return h?y+.75-h.timeOfImpact:null;}
  /** where the ghost may stand: on the floor of the same storey, inside, never on a table and never in a lock */
  private stand(x:number,z:number,_y:number){const {w}=this,feet=w.pl.feet,p=this.v[2].set(x,feet+1,z);if(!w.indoors(p)||w.roomOf(p).startsWith('lock'))return null;const y=this.floor(x,z,feet);return y===null||Math.abs(y-feet)>.12?null:y;}
  /** nothing touches a body that stands there, loose things and doors included */
  free(x:number,z:number,y:number){const {P,pl}=this.w,p={x,y:y+.95,z};return!P.w.intersectionWithShape(p,{x:0,y:0,z:0,w:1},this.slim,undefined,undefined,pl.c,undefined,(c:{handle:number})=>c.handle!==this.mover.c.handle);}
  /** may he walk there: only walls and heavy furniture count, a door can be opened and a chair kicked aside */
  private roomy(x:number,z:number){const {P,pl}=this.w,f=P.R.QueryFilterFlags,y=this.floorAt(x,z);return y!==null&&!P.w.intersectionWithShape({x,y:y+1.12,z},{x:0,y:0,z:0,w:1},this.body,f.EXCLUDE_DYNAMIC|f.EXCLUDE_KINEMATIC,undefined,pl.c);}
  private floorAt(x:number,z:number){this.stands??=this.floor(52,2.5,.14)??.14;const y=this.floor(x,z,this.stands);return y===null||Math.abs(y-this.stands)>.2?null:y;}
  /** a wall, a shut door or a cupboard between two points */
  blocked(a:T.Vector3,b:T.Vector3){const {P,pl}=this.w,d=this.v[0].copy(b).sub(a),l=d.length();return l>.05&&!!P.w.castRay(new P.R.Ray(a,d.divideScalar(l)),l-.02,true,this.still,undefined,pl.c,undefined,(c:{handle:number})=>c.handle!==this.mover.c.handle);}
  private inSight(p:{x:number;y:number;z:number}){const q=this.v[1].set(p.x,p.y+1.2,p.z).project(this.w.cam);return q.z<1&&Math.abs(q.x)<1&&Math.abs(q.y)<1.1;}
  /** the player sees him now */
  seenNow(){const p=this.thin.root.position;return this.thin.root.visible&&this.inSight(p)&&!this.blocked(this.w.cam.position,this.v[2].set(p.x,p.y+1.5,p.z));}
  private park(){this.mover.place({x:0,y:-60,z:0});this.mover.b.setTranslation({x:0,y:-60,z:0},true);}

  // ---- the course of a loop
  /** a new loop, a save, or the tape wound back: nobody is there */
  reset(n:number,mild=false){this.gate=n;this.times=0;this.quota=Math.random()<.5?1:2;this.rest=12+Math.random()*18;this.noises=[];this.haunt.active=false;this.ghost.hide(.05);this.banish(false);this.b=newThin('away',mild);}
  shiftStarts(){this.mocked=false;}
  noise(){this.noises.push(0);}
  /** he is gone at once, wherever he is */
  banish(sound=true){if(this.thin.mode!=='alive'){this.thin.stand({time:.01});}if(sound&&this.thin.root.visible)this.host?.sound('click',this.thin.root.position);this.thin.root.visible=false;this.b=newThin('away',this.b.mild);this.leaveDoor();this.park();}
  /** who stands before the thing he shows: near, about the middle of the picture, with nothing in between */
  before(reach:number,cone:number):{kind:'ghost'|'body';at:T.Vector3}|undefined{
    const c=this.w.cam,look=this.w.cam.getWorldDirection(new T.Vector3()),try_=(p:T.Vector3,h:number)=>{const at=new T.Vector3(p.x,p.y+h,p.z),d=at.clone().sub(c.position),l=d.length();return l<reach&&d.divideScalar(l).dot(look)>cone&&!this.blocked(c.position,at)?at:undefined;};
    if(this.haunt.state==='there'){const at=try_(this.ghost.root.position,1.35);if(at)return{kind:'ghost',at};}
    if(this.thin.root.visible&&this.thin.mode==='alive'){const at=try_(this.thin.root.position,1.45);if(at)return{kind:'body',at};}return;
  }
  /** held by the cross he can neither come nor go */
  keep(){this.haunt.eyed=0;this.haunt.t=0;}
  private puzzled=0;
  /** the thin one is shown what does not concern him: half a second he stands with his head on one side */
  puzzle(){this.puzzled=.9;}
  /** the cross */
  cross(){if(this.haunt.state==='there'){this.ghost.hide(.12);this.haunt.active=false;}this.away=60;}
  put(p:{x:number;y?:number;z:number},yaw:number,state:Thin['state']='sign'){const y=p.y??this.floorAt(p.x,p.z)??.14;this.thin.root.position.set(p.x,y,p.z);this.yaw=yaw;this.thin.root.rotation.y=yaw;this.thin.root.visible=true;this.thin.play('idle',{fade:0});this.mover.vy=0;this.b=newThin(state,this.b.mild);this.way=[];this.asked=0;this.known.copy(this.thin.root.position);}
  /** he comes: out of sight, not nearer than six metres, on the floor of the corridor */
  come(){
    const c=this.w.cam.position;let best:[number,number]|undefined,q0=-1;
    for(let i=0;i<60;i++){const z=4+(Math.random()*44-22),x=54+1.8+(Math.random()-.5)*.8,d=Math.hypot(x-c.x,z-c.z);if(d<THIN.appear+2||this.nav.cell(x,z)<0)continue;const p=this.v[3].set(x,1.6,z),hid=this.blocked(c,p)||!this.inSight({x,y:.2,z}),q=(hid?10:0)-Math.abs(d-12)*.3;if(q>q0&&hid){q0=q;best=[x,z];}}
    if(!best)return false;this.put({x:best[0],z:best[1]},Math.atan2(c.x-best[0],c.z-best[1]));return true;
  }

  /** the ghost comes and goes by the rules of thin.ts */
  private spook(dt:number,o:{since:number;fear:number;taboo:boolean}){
    this.rest=Math.max(0,this.rest-dt);this.away=Math.max(0,this.away-dt);const h=this.haunt;
    if(o.taboo||this.away>0){if(h.active){h.active=false;this.met=this.wantFlash=this.laughing=false;}}
    else if(!h.active&&h.state==='gone'){
      const m=ghostMay({n:this.gate,since:Math.min(o.since,GHOST.rest-this.rest),times:this.times,quota:this.quota,fear:o.fear,last:this.last,taboo:false});
      if(m!=='no'){h.active=true;h.wait=Math.random()*3;this.wantFlash=m==='flash';h.hold=m==='flash'?[GHOST.flash,GHOST.flash]:[1.5,3.8];h.mock=!this.mocked&&this.gate>=GHOST.laughFrom&&m==='yes'?GHOST.mock:0;}
    }
    h.update(dt,this.w.cam);
  }

  private leaveDoor(){if(this.door){this.door.d.jerk(0);this.host?.pushed('');this.door=undefined;}}
  /** a shut door on his way */
  private inWay(to:Spot){const p=this.thin.root.position;for(const d of this.w.inn.leaves as unknown as Door[]){if(d.angle>.95||Math.abs(d.o.position.y-p.y)>.6)continue;const y=d.o.rotation.y+d.angle,x=d.o.position.x+Math.cos(y)*d.w/2,z=d.o.position.z-Math.sin(y)*d.w/2,l=Math.hypot(to[0]-p.x,to[1]-p.z)||1,k=T.MathUtils.clamp(((x-p.x)*(to[0]-p.x)+(z-p.z)*(to[1]-p.z))/l,0,Math.min(l,1.15));if(Math.hypot(p.x+(to[0]-p.x)/l*k-x,p.z+(to[1]-p.z)/l*k-z)<.42&&Math.hypot(x-p.x,z-p.z)<1.15)return d;}return;}

  private event(e:ThinEvent){
    const m=this.thin,p=m.root.position;
    switch(e){
      case 'alert':m.play('alert',{once:true,then:'idle'});this.host?.sound('breath',p);break;
      case 'notice':m.play('scream',{once:true,then:'idle',fade:.18});this.host?.sound('scream',p);break;
      case 'weak':m.play('weak',{once:true,then:'idle',fade:.12});this.host?.sound('breath',p);break;
      case 'grab':m.play('attack',{once:true,fade:.08});break;
      case 'caught':case 'gone':this.banish(false);break;
      case 'up':m.stand({});this.host?.sound('rattle',p);break;
    }
    if(e!=='chase'&&e!=='lost')this.leaveDoor();this.way=[];this.asked=0;this.host?.thin(e);
  }
  /** knocked over: by a leaf that is slammed on him, or by a heavy thing that flies */
  fell(dir:T.Vector3,power=95){this.clear();if(!this.thin.fall({dir,power}))return;this.b=knock(this.b);this.leaveDoor();this.host?.sound('fall',this.thin.root.position);this.host?.thin('weak');this.mover.b.setTranslation({x:0,y:-60,z:0},true);}
  /** long arms: before he falls no hand, foot or skull may be inside a wall, or it hangs there */
  private clear(){
    const m=this.thin,p=m.root.position,{P,pl}=this.w,F=P.R.QueryFilterFlags,q=new T.Vector3(),mid=new T.Vector3();if(m.mode!=='alive')return;
    for(let k=0;k<3;k++){let most=0,nx=0,nz=0;m.root.updateMatrixWorld(true);
      for(const n of ['hand_l','hand_r','lowerarm_l','lowerarm_r','foot_l','foot_r','head']){const b=m.bones[n];if(!b)continue;q.setFromMatrixPosition(b.matrixWorld);mid.set(p.x,q.y,p.z);const d=q.clone().sub(mid),l=d.length();if(l<.05)continue;d.divideScalar(l);
        const h=P.w.castRayAndGetNormal(new P.R.Ray(mid,d),l+.13,true,F.EXCLUDE_DYNAMIC,undefined,pl.c,undefined,(c:{handle:number})=>c.handle!==this.mover.c.handle);if(!h||h.timeOfImpact<=0)continue;const deep=(l+.13-h.timeOfImpact)*Math.abs(d.x*h.normal.x+d.z*h.normal.z);if(deep>most){most=deep;nx=h.normal.x;nz=h.normal.z;}}
      if(most<.01)break;const l=Math.hypot(nx,nz)||1;p.x+=nx/l*Math.min(most,.35);p.z+=nz/l*Math.min(most,.35);}
    m.root.updateMatrixWorld(true);
  }
  private blows(){
    const p=this.thin.root.position,d=this.v[1];
    for(const l of this.w.inn.leaves as unknown as Door[])if(l.m.fast&&l.m.v>1){const q=l.from({x:p.x,y:p.y+1,z:p.z});if(q&&q.d<.36){this.fell(d.set(q.x,0,q.z),110);return;}}
    for(const e of this.w.P.dyn){if(e.b.isSleeping())continue;const o=e.b.translation(),v=e.b.linvel(),s=Math.hypot(v.x,v.y,v.z);if(s<2.6||e===this.w.held||Math.hypot(o.x-p.x,o.z-p.z)>.55||o.y<p.y+.2||o.y>p.y+2)continue;d.set(v.x,0,v.z).normalize();if(e.mass*s>14){this.fell(d,Math.min(120,60+e.mass*s*.8));return;}this.thin.hit(d,Math.min(1,e.mass*s/10));}
  }

  /** before every step of the physics */
  limits(){this.thin.limits();}
  /** One frame. `loop`: seconds in this loop; `taboo`: a lock, the start, a scene of its own. */
  tick(dt:number,pl:Player,o:{since:number;fear:number;taboo:boolean}){
    const {w}=this,m=this.thin,p=m.root.position;this.nav.fill(160);for(let i=0;i<this.noises.length;i++)this.noises[i]!+=dt;this.noises=this.noises.filter(t=>t<60);
    this.sag(dt);this.spook(dt,{...o,taboo:o.taboo||this.b.state!=='away'||w.here===''||w.here.startsWith('lock')});
    if(this.b.state==='away'){if(m.root.visible)m.root.visible=false;return;}
    // --- what he knows
    const head=this.v[3].copy(p);head.y+=1.72;const to=this.v[1].copy(pl.head).sub(head),dist=Math.hypot(to.x,to.z);this.eye-=dt;
    const reach=this.b.mild?.75:1,hears=pl.heard*reach>dist&&Math.abs(to.y)<2.4;
    if(this.eye<=0){this.eye=.1;const f=(to.x*Math.sin(this.yaw)+to.z*Math.cos(this.yaw))/Math.max(.01,dist);this.saw=dist<(pl.lit?THIN.seesLit:pl.screen?THIN.seesScreen:THIN.seesDark)*reach&&(f>THIN.cone||this.b.state==='chase'||dist<1.2)&&!this.blocked(head,pl.head);}
    const contact=this.saw||hears;if(contact)this.known.copy(pl.head);
    const face=this.v[2].copy(head).sub(pl.head).normalize().dot(w.cam.getWorldDirection(this.v[0]))>.955&&pl.torch>.35&&!this.blocked(pl.head,head)&&this.toward(pl.head);
    const s:Sense={sees:this.saw,hears,dist,lamp:face,safe:pl.safe,seen:this.seenNow()};
    if(this.door&&this.b.state==='chase')s.hears=true;   // he knows who is behind the door
    const r=thinTick(this.b,dt,s);this.b=r.b;for(const e of r.events)this.event(e);if(this.b.state==='away')return;
    // --- where to
    this.puzzled=Math.max(0,this.puzzled-dt);let speed=m.mode==='alive'&&this.puzzled<.4?thinSpeed(this.b):0,vx=0,vz=0,look=this.yaw;
    if(this.b.state==='alert'||this.b.state==='notice'||this.b.state==='grab')look=Math.atan2(this.known.x-p.x,this.known.z-p.z);
    if(speed&&this.nav.ready){
      this.asked-=dt;if(this.asked<=0||!this.way.length){this.asked=this.b.state==='chase'?.35:1.6;this.route(pl);}
      while(this.way.length&&Math.hypot(this.way[0]![0]-p.x,this.way[0]![1]-p.z)<.22)this.way.shift();
      while(this.way.length>1&&this.nav.clear([p.x,p.z],this.way[1]!))this.way.shift();
      const n=this.way[0];
      if(n){const d=this.inWay(n);if(d||this.door){if(!this.push(dt,d,pl))speed=0;}const l=Math.hypot(n[0]-p.x,n[1]-p.z)||1;look=Math.atan2(n[0]-p.x,n[1]-p.z);vx=(n[0]-p.x)/l*speed;vz=(n[1]-p.z)/l*speed;}else speed=0;
    }
    if(m.mode==='fallen'){m.update(dt,{camera:w.cam});return;}
    // he does not turn on the spot like a door: the faster he goes the wider he turns
    let da=Math.atan2(Math.sin(look-this.yaw),Math.cos(look-this.yaw));const turn=(speed>1?5.5:3)*dt;this.yaw+=T.MathUtils.clamp(da,-turn,turn);m.root.rotation.y=this.yaw;da=Math.abs(da);const slow=da>1.2?.15:1;
    const real=m.mode==='alive'&&this.b.state!=='grab'?this.mover.step(p,vx*slow,vz*slow,dt):0;
    if(speed&&!this.door&&slow===1&&real<speed*.25){this.stuck+=dt;if(this.stuck>.8){this.stuck=0;this.way=[];this.asked=0;this.goal.copy(p);}}else this.stuck=0;
    m.locomote(real,dt);m.update(dt,{target:contact||this.b.state==='alert'?pl.head:null,camera:w.cam});if(this.puzzled>0&&m.bones.head)m.bones.head.rotateZ(.42*Math.sin(Math.PI*Math.min(1,this.puzzled/.9)));this.steps(dt,real);this.blows();
  }
  private toward(q:T.Vector3){const p=this.thin.root.position;return Math.sin(this.yaw)*(q.x-p.x)+Math.cos(this.yaw)*(q.z-p.z)>0;}
  private route(pl:Player){
    const p=this.thin.root.position,b=this.b,to=b.state==='chase'||b.state==='search'?this.known:this.goal;
    if(b.state==='roam'||b.state==='leave'){if(!this.way.length){for(let i=0;i<14;i++){const near=b.state==='roam'&&Math.random()<.55,x=near?pl.head.x+(Math.random()-.5)*5:55.8,z=near?pl.head.z+(Math.random()-.5)*8:4+(Math.random()*42-21);if(this.nav.cell(x,z)>=0&&Math.hypot(x-p.x,z-p.z)>3&&(b.state==='roam'||Math.hypot(x-pl.head.x,z-pl.head.z)>9)){this.goal.set(x,0,z);break;}}}else return;}
    const shut=b.state==='chase'||b.state==='search'?undefined:(x:number,z:number)=>(this.w.inn.leaves as unknown as Door[]).some(d=>{if(d.angle>.95||d.o.position.y>2)return false;const y=d.o.rotation.y+d.angle;return Math.hypot(d.o.position.x+Math.cos(y)*d.w/2-x,d.o.position.z-Math.sin(y)*d.w/2-z)<.5;});
    this.way=this.nav.way([p.x,p.z],[to.x,to.z],shut)??[];if(this.way.length>1)this.way.shift();
  }
  /** at a shut door: he listens, tries it and pushes. True when it is open. */
  private push(dt:number,d:Door|undefined,pl:Player){
    if(!d){this.leaveDoor();return true;}const q=this.door??={d,t:0,held:0,beat:0};q.t+=dt;if(d.m.goal==='open')return false;
    const at=d.place(this.v[2]),near=pl.head.distanceTo(at)<2,hold=pl.brace&&near;q.beat-=dt;
    if(q.t<1.6&&near){if(q.t-dt<=0)this.host?.sound('rattle',at);return false;}
    if(near&&pl.quiet&&!hold){if(q.t>3.4){this.leaveDoor();this.b={...this.b,state:'leave',t:0};this.way=[];this.host?.thin('lost');}return false;}
    if(near){this.host?.pushed(d.id);d.jerk(Math.max(0,Math.sin(q.t*21))*(hold?.6:1));if(q.beat<=0){q.beat=.9;this.host?.sound('blow',at);}}
    if(hold){q.held+=dt;if(q.held>3){this.leaveDoor();this.b={...this.b,state:'leave',t:0};this.way=[];this.host?.thin('lost');}return false;}
    if(!near||q.t-q.held>4.2){this.leaveDoor();d.open();}return false;
  }
  private steps(dt:number,v:number){if(v<.2)return;this.foot-=dt*v;if(this.foot<=0){this.foot=v>2?1.25:.68;this.host?.sound('step',this.thin.root.position);}}
  dispose(){this.thin.dispose();this.ghost.dispose();}
}
