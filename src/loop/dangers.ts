import * as T from 'three';
import {CLEAN,LIMIT,clicks,dose,field,follow,mix,suffer,type Air,type Harm,type Reading,type Source} from './hazards';
import {EMPTY,main,type App} from './scanner';
import {inHouse,Y0,FH} from '../zone/build.js';
import type {ZoneWorld} from '../zone/world.js';
/** The invisible dangers in the real rooms: where they are, how the open doors let the air through, what the block of sensors hears of it and what it does to him. The rules are in hazards.ts. */
type Mark={at:T.Vector3;power:number;name:string;/** a loose thing it goes with */with?:T.Object3D;walls:number};
/** what a shut room breathes */
const OWN:Record<string,Partial<Air>>={workshop:{o2:18.4,co:130},archive:{dust:6}};
/** a room without a leaf stands open to the halls */
const ROOMS=['workshop','archive','store','switch','guard','canteen','lecture','machines'];
export const NEAR_REACH=3,FAR_REACH=12;
export class Dangers{
  shown:Reading={...EMPTY};harm:Harm={film:0,lungs:0};dose=0;readonly past:[number[],number[],number[]]=[[],[],[]];readonly wave:number[]=Array.from({length:64},()=>0);/** micro-sieverts an hour where he stands, and what he breathes */rad=0;air:Air={...CLEAN};
  /** a place where nothing harmed him, for the winding back */readonly last=new T.Vector3();private lastYaw=0;private have=false;
  private rooms:Record<string,Air>;private marks:Mark[]=[];private fields:Source[]=[];private ask=0;private turn=0;private second=0;private readonly v=new T.Vector3();private readonly d=new T.Vector3();
  constructor(private readonly w:ZoneWorld){
    this.rooms=Object.fromEntries(ROOMS.map(r=>[r,{...CLEAN,...OWN[r]}]));
    // the barrels can be pushed: the danger goes with them
    for(const [x,z,p] of [[20.2,4.5,55],[19.4,4.7,40]] as const){const at=inHouse(x,Y0+.45,z);let best:T.Object3D|undefined,q=.8;for(const e of w.P.dyn){const l=Math.hypot(e.o.position.x-at.x,e.o.position.z-at.z);if(l<q){q=l;best=e.o;}}this.marks.push({at,power:p,name:'barrel',with:best,walls:0});}
    // the dead tram: its far end
    this.marks.push({at:new T.Vector3(-46.2,1.1,-13.6),power:70,name:'tram',walls:0});
  }
  private wall(a:T.Vector3,b:T.Vector3){const {P,pl}=this.w,R=P.R,d=this.d.copy(b).sub(a),l=d.length();if(l<.3)return 0;d.divideScalar(l);const f=R.QueryFilterFlags.EXCLUDE_DYNAMIC,h=P.w.castRay(new R.Ray(a,d),l-.25,true,f,undefined,pl.c);if(!h)return 0;
    const k=P.w.castRay(new R.Ray(b,d.negate()),l-.25,true,f,undefined,pl.c);return k&&l-h.timeOfImpact-k.timeOfImpact>.6?2:1;}
  private feel(power:boolean){
    const {w}=this,c=w.cam.position,f=this.fields;f.length=0;
    if(power)f.push({at:inHouse(-20.4,Y0+1.2,-8.5),power:70,name:'panel'});
    for(const l of w.inn.lights as unknown as {at:T.Vector3}[]){if(l.at.distanceToSquared(c)>30)continue;const k=w.level(l as never);if(k>.2)f.push({at:l.at,power:20*k,name:'lamp'});}
    // nothing is there. It answers all the same
    f.push({at:inHouse(22.6,Y0+FH+1.3,-1.8),power:34,name:'nobody'});
    const g=w.beasts?.haunt;if(g?.state==='there'){const p=w.beasts!.ghost.root.position;f.push({at:new T.Vector3(p.x,p.y+1.2,p.z),power:520,name:'ghost'});}
  }
  /** `sensor`: the block is on the phone and the phone is out; `near`: 0 held out, 1 before the eyes */
  tick(dt:number,o:{power:boolean;sensor:boolean;near:number;app:App;safe:boolean;soft:boolean}):'film'|'lungs'|''{
    const {w}=this,c=w.cam.position,look=w.cam.getWorldDirection(this.v).clone();this.ask-=dt;
    if(this.ask<=0){this.ask=.25/this.marks.length;const m=this.marks[this.turn=(this.turn+1)%this.marks.length]!;if(m.with)m.at.copy(m.with.position).setY(m.with.position.y+.4);m.walls=m.at.distanceToSquared(c)<900?this.wall(m.at,c):2;if(!this.turn)this.feel(o.power);}
    const open=(r:string)=>{const d=w.leafOf[r];return d?Math.min(1,d.angle/.5):1;};
    this.rooms=mix(this.rooms,ROOMS.map(r=>[r,'hall',open(r)] as const),dt,OWN);
    this.rad=dose(c,this.marks as unknown as Source[],(a)=>this.marks.find(m=>m.at===a)?.walls??0);this.air=this.rooms[w.here]??CLEAN;
    // held out it hears a dozen metres, before the face only what is right here
    const reach=FAR_REACH+(NEAR_REACH-FAR_REACH)*o.near,hears=<S extends {at:{x:number;y:number;z:number}}>(l:readonly S[])=>l.filter(s=>Math.hypot(s.at.x-c.x,s.at.y-c.y,s.at.z-c.z)<reach);
    const thin=w.beasts?.thin.root,far=thin?.visible?Math.hypot(thin.position.x-c.x,thin.position.z-c.z):99,rot=far<6?1-far/6:0;
    const now:Reading=o.sensor?{rad:dose(c,hears(this.marks) as unknown as Source[],a=>this.marks.find(m=>m.at===a)?.walls??0),emf:field(c,look,hears(this.fields)),o2:this.air.o2-rot*.6,co:this.air.co,h2s:this.air.h2s+rot*22,dust:this.air.dust}:{...EMPTY};
    this.shown=follow(this.shown,now,dt);const s=this.shown;this.dose+=this.rad*dt/3600;
    this.wave.push(Math.max(-1,Math.min(1,(Math.random()-.5)*2*Math.min(1,.06+s.emf/26))));this.wave.shift();
    this.second+=dt;if(this.second>=1){this.second=0;for(const a of [0,1,2] as const){const p=this.past[a];p.push(main(a,s));if(p.length>60)p.shift();}}
    if(o.safe){this.harm={film:Math.max(0,this.harm.film-dt/6),lungs:Math.max(0,this.harm.lungs-dt/6)};return'';}
    const r=suffer(this.harm,this.rad,this.air,o.soft?dt*.6:dt);this.harm=r.harm;
    if(!r.out&&this.harm.film===0&&this.harm.lungs===0&&this.rad<LIMIT.radRed*.2&&w.pl.speed<5){this.last.set(w.pl.pos.x,w.pl.feet,w.pl.pos.z);this.lastYaw=w.pl.yaw;this.have=true;}
    if(r.out)this.harm={film:0,lungs:0};return r.out;
  }
  /** how many clicks fall into this frame */
  click(dt:number){return clicks(this.shown.rad,dt,Math.random());}
  /** the shown value with the small unrest of a real instrument */
  get now():Reading{const s=this.shown,q=Math.sin(this.w.t*3.1)*.5+Math.sin(this.w.t*7.7)*.5;return{...s,rad:s.rad*(1+.06*q),emf:s.emf*(1+.05*q),co:Math.max(0,s.co*(1+.02*q))};}
  back(){const {w}=this;if(!this.have)return false;w.pl.place(this.last.x,this.last.y,this.last.z,this.lastYaw+Math.PI);w.jump();return true;}
}
