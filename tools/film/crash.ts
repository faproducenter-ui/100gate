/**
 * The crash of the opening, solved once and written to public/assets/iso/film/crash-1.bin.
 *   npx vite-node tools/film/crash.ts
 * Two 1150 kg cars on springs and tyres drive on the very triangles the film draws. The noses are crushed: from the first touch a plane between
 * the cars pushes both back with the force it takes to fold sheet metal, and the film flattens each nose behind that same plane, so neither car is
 * ever seen inside the other. The rail, the ground and the debris are ordinary rigid contacts.
 */
import RAPIER from '@dimforge/rapier3d-compat';
import {writeFileSync} from 'node:fs';
import {at,crest,CUTS,heading,locate,RAIL} from '../../src/film/path';
import {BODY,CAR,PIECES,RATE} from '../../src/film/motion';

const START=6,END=20,HZ=240,DT=1/HZ,MASS=1150;
/** when the other car begins to drift over, when the hero sees it for what it is */
const DRIFT=9.35,REACT=10.95;
const LEAN=Number(process.env.LEAN??.15),FOLD=Number(process.env.FOLD??50000),STIFF=Number(process.env.STIFF??220000),WET=Number(process.env.WET??.42);
const say=(...a:unknown[])=>console.log(...a);
await RAPIER.init();
const world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=DT;
const GROUND=1,OUTER=2,CORE=4,BITS=8,groups=(member:number,filter:number)=>(member<<16)|filter;
{ // ground
  const v:number[]=[],idx:number[]=[],n=CUTS.length,s0=80,s1=300;
  for(let s=s0;s<=s1;s++)for(let j=0;j<n;j++){const p=at(s,CUTS[j]!),k=(s-s0)*n+j;v.push(p.x,p.y,p.z);if(s<s1&&j<n-1)idx.push(k,k+n,k+1,k+1,k+n,k+n+1);}
  world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(v),new Uint32Array(idx)).setFriction(.9).setCollisionGroups(groups(GROUND,OUTER|BITS)));
  for(let s=RAIL.from;s<RAIL.to;s+=2){const p=at(s+1,RAIL.d+.05);
    world.createCollider(RAPIER.ColliderDesc.cuboid(.06,.42,1.02).setTranslation(p.x,p.y+.42,p.z).setRotation({x:0,y:Math.sin(p.h/2),z:0,w:Math.cos(p.h/2)}).setFriction(.35).setRestitution(.12).setCollisionGroups(groups(GROUND,OUTER|BITS)));}
}
type V3={x:number;y:number;z:number};
const add=(a:V3,b:V3,k=1)=>({x:a.x+b.x*k,y:a.y+b.y*k,z:a.z+b.z*k}),dot=(a:V3,b:V3)=>a.x*b.x+a.y*b.y+a.z*b.z,cross=(a:V3,b:V3)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
const turn=(q:{x:number;y:number;z:number;w:number},v:V3)=>{const t=cross(q,v),u={x:t.x*2,y:t.y*2,z:t.z*2};return add(add(v,u,q.w),cross(q,u));};
const back=(q:{x:number;y:number;z:number;w:number},v:V3)=>turn({x:-q.x,y:-q.y,z:-q.z,w:q.w},v);

function car(s:number,d:number,dir:1|-1,v:number){
  const p=at(s,d),yaw=heading(s)+(dir<0?Math.PI:0);
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y+.03,p.z).setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}).setLinvel(Math.sin(yaw)*v,0,Math.cos(yaw)*v)
    .setAngularDamping(.12).setLinearDamping(.01).setCcdEnabled(true).setCanSleep(false));
  body.setAdditionalMassProperties(MASS,{x:0,y:.52,z:.12},{x:1500,y:1750,z:430},{x:0,y:0,z:0,w:1},true);
  const block=(cx:number,cy:number,cz:number,hx:number,hy:number,hz:number,g:number)=>world.createCollider(RAPIER.ColliderDesc.roundCuboid(hx-.08,hy-.08,hz-.08,.08).setTranslation(cx,cy,cz).setDensity(0).setFriction(.38).setRestitution(.08).setCollisionGroups(g),body);
  const mid=(CAR.nose+CAR.tail)/2,half=(CAR.nose-CAR.tail)/2;
  block(0,.60,mid,CAR.side,.34,half,groups(OUTER,GROUND|BITS));block(0,1.18,-.25,.66,.36,1.05,groups(OUTER,GROUND|BITS));
  // between the cars only what does not fold: the cabin and the engine
  block(0,.70,mid-.42,CAR.side-.03,.40,half-.42,groups(CORE,CORE));
  const w=world.createVehicleController(body);w.indexUpAxis=1;w.setIndexForwardAxis=2;
  for(const [x,z] of [[1,CAR.front],[-1,CAR.front],[1,CAR.rear],[-1,CAR.rear]] as const)w.addWheel({x:x*CAR.track,y:CAR.wheel+.22,z},{x:0,y:-1,z:0},{x:-1,y:0,z:0},.24,CAR.wheel);
  for(let i=0;i<4;i++){w.setWheelSuspensionStiffness(i,34);w.setWheelSuspensionCompression(i,2.6);w.setWheelSuspensionRelaxation(i,3.6);w.setWheelMaxSuspensionTravel(i,.17);w.setWheelMaxSuspensionForce(i,14000);w.setWheelFrictionSlip(i,1.25);w.setWheelSideFrictionStiffness(i,.9);}
  return{body,w,dir,s,steer:0,want:0,dead:false,plane:undefined as undefined|{n:V3;from:number},crush:0,spin:[0,0,0,0]};
}
type Car=ReturnType<typeof car>;
const hero=car(Number(process.env.HERO??102),1.78,1,15),other=car(Number(process.env.OTHER??282),-1.78,-1,18.5);

/** A driver: looks some way ahead for the place across the road it wants to be, turns the wheel there at a human speed, keeps the pace. */
function drive(c:Car,lane:number,pace:number,brake:number,rate:number,look=.75){
  const p=c.body.translation(),q=c.body.rotation(),v=c.w.currentVehicleSpeed(),here=locate(p.x,p.z,c.s);c.s=here.s;
  const ahead=at(here.s+c.dir*Math.max(6,v*look),lane),f=turn(q,{x:0,y:0,z:1}),l=turn(q,{x:1,y:0,z:0}),to={x:ahead.x-p.x,y:0,z:ahead.z-p.z},dist=Math.hypot(to.x,to.z);
  c.want=Math.atan2(2*(CAR.front-CAR.rear)*(dot(to,l)/dist),dist);c.want=Math.max(-.5,Math.min(.5,c.want));
  c.steer+=Math.max(-rate*DT,Math.min(rate*DT,c.want-c.steer));
  for(const i of [0,1])c.w.setWheelSteering(i,c.steer);
  const push=brake?0:Math.max(-900,Math.min(1500,(pace-v)*900));for(const i of [0,1])c.w.setWheelEngineForce(i,push);
  for(let i=0;i<4;i++)c.w.setWheelBrake(i,brake*(i<2?1:.7));void f;
}
const corners=[[CAR.side,CAR.nose-.16],[CAR.side-.30,CAR.nose],[-CAR.side+.30,CAR.nose],[-CAR.side,CAR.nose-.16],[CAR.side,CAR.tail],[-CAR.side,CAR.tail]];
/** The furthest the outline of a car reaches along n: [distance, point]. */
const reachOf=(c:Car,n:V3):[number,V3]=>{const p=c.body.translation(),q=c.body.rotation();let best=-1e9,at_:V3=p;for(const [x,z] of corners){const w=add(p,turn(q,{x:x!,y:.62,z:z!})),r=dot(w,n);if(r>best){best=r;at_=w;}}return[best,at_];};
let touched=-1,deepest=0,normal:V3={x:0,y:0,z:0};
function fold(t:number){
  const a=hero.body,b=other.body,fa=turn(a.rotation(),{x:0,y:0,z:1}),fb=turn(b.rotation(),{x:0,y:0,z:1});
  if(touched<0){
    // offset frontal: the plane between them leans toward the corners that meet, the left ones of both
    const m=Math.hypot(fa.x-fb.x,fa.z-fb.z),fx=(fa.x-fb.x)/m,fz=(fa.z-fb.z)/m,k=LEAN;normal={x:fx*Math.cos(k)+fz*Math.sin(k),y:0,z:fz*Math.cos(k)-fx*Math.sin(k)};
  }
  const minus={x:-normal.x,y:0,z:-normal.z},[ra,pa]=reachOf(hero,normal),[rb,pb]=reachOf(other,minus),over=ra+rb;
  // beside each other already: their outlines overlap along the normal without touching
  const side={x:normal.z,y:0,z:-normal.x},gap=Math.abs(dot(add(pa,pb,-1),side));
  if(over<=0||gap>1.5||touched>=0&&t-touched>.45)return;
  if(touched<0){
    touched=t;for(const [c,n] of [[hero,normal],[other,minus]] as const)c.plane={n:back(c.body.rotation(),n),from:reachOf(c,n)[0]-dot(c.body.translation(),n)};
    say('contact at',t.toFixed(3),'speeds',hero.w.currentVehicleSpeed().toFixed(1),other.w.currentVehicleSpeed().toFixed(1),'hero s,d',locate(a.translation().x,a.translation().z,hero.s));
  }
  const point={x:(pa.x+pb.x)/2,y:pa.y,z:(pa.z+pb.z)/2},va=a.velocityAtPoint(point),vb=b.velocityAtPoint(point),rel=add(vb,va,-1),closing=-dot(rel,normal);
  if(over>deepest||closing>0){
    deepest=Math.max(deepest,over);
    const force=Math.min(620000,FOLD+STIFF*over)*(closing>0?1:.12),slide=dot(rel,side),grip=Math.max(-1,Math.min(1,slide/2))*.42*force;
    const f={x:(minus.x*force+side.x*grip)*DT,y:0,z:(minus.z*force+side.z*grip)*DT};a.applyImpulseAtPoint({...f,y:force*.035*DT},point,true);b.applyImpulseAtPoint({x:-f.x,y:force*.035*DT,z:-f.z},point,true);
  }
  // half of the fold in each nose
  for(const c of [hero,other])c.crush=Math.max(c.crush,over/2);
}
let seed=77;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const bits:RAPIER.RigidBody[]=[];
/** half sizes; the film draws the same boxes (cabin.ts, PIECE_SIZE) */
export const SIZES=Array.from({length:PIECES},(_,i)=>i===0?[.42,.05,.09]:i===1?[.30,.04,.12]:i===2?[.19,.02,.19]:[.03+.09*((i*37%11)/11),.012+.02*((i*53%7)/7),.03+.06*((i*29%13)/13)]);
function shatter(){
  const pa=reachOf(hero,normal)[1],va=hero.body.linvel(),vb=other.body.linvel();
  SIZES.forEach(([x,y,z])=>{
    const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pa.x+(rnd()-.5)*.8,pa.y+(rnd()-.3)*.5,pa.z+(rnd()-.5)*.8).setLinvel((va.x+vb.x)*.35+(rnd()-.5)*9,1.5+rnd()*4.5,(va.z+vb.z)*.35+(rnd()-.5)*9)
      .setAngvel({x:(rnd()-.5)*24,y:(rnd()-.5)*24,z:(rnd()-.5)*24}).setCcdEnabled(true).setAngularDamping(.5));
    world.createCollider(RAPIER.ColliderDesc.cuboid(x!,y!,z!).setMass(.3+x!*6).setFriction(.55).setRestitution(.28).setCollisionGroups(groups(BITS,GROUND|OUTER)),b);bits.push(b);
  });
}
const frames:number[]=[],debris:number[]=[];let next=0;
const steps=Math.round((END-START)*HZ);
for(let i=0;i<=steps;i++){
  const t=START+i*DT;
  if(i%(HZ/RATE)===0){
    for(const c of [hero,other]){const p=c.body.translation(),q=c.body.rotation();frames.push(p.x,p.y,p.z,q.x,q.y,q.z,q.w);for(let k=0;k<4;k++)frames.push((c.w.wheelSuspensionLength(k)??.24)-.22);frames.push(...c.spin,c.steer,c.w.currentVehicleSpeed(),c.crush);}
    if(touched>=0&&debris.length<PIECES*7*RATE*4)for(const b of bits){const p=b.translation(),q=b.rotation();debris.push(p.x,p.y,p.z,q.x,q.y,q.z,q.w);}
    if(t>=next-1e-6){while(next<=t+1e-6)next+=next>=11&&next<13?.125:1;const h=hero.body.translation(),o=other.body.translation(),hs=locate(h.x,h.z,hero.s),os=locate(o.x,o.z,other.s),up=(c:Car)=>turn(c.body.rotation(),{x:0,y:1,z:0}).y.toFixed(2),face=(c:Car)=>{const f=turn(c.body.rotation(),{x:0,y:0,z:1});return ((Math.atan2(f.x,f.z)-heading(c.s))*57.3).toFixed(0);};
      say(t.toFixed(2),'hero',hs.s.toFixed(1),hs.d.toFixed(2),'y',(h.y-at(hs.s,hs.d).y).toFixed(2),'v',hero.w.currentVehicleSpeed().toFixed(1),'st',hero.steer.toFixed(2),'yaw',face(hero),'up',up(hero),'| other',os.s.toFixed(1),os.d.toFixed(2),'y',(o.y-at(os.s,os.d).y).toFixed(2),'v',other.w.currentVehicleSpeed().toFixed(1),'yaw',face(other),'up',up(other),'crush',hero.crush.toFixed(2));}
  }
  if(touched<0){
    const seen=t-REACT;drive(hero,seen<0?1.78:3.1,seen<0?15:0,seen>.28?9:0,seen<0?.5:2.1,seen<0?.75:.55);
    drive(other,t<DRIFT?-1.78:t<REACT+.35?1.35:-.4,18.5,t>REACT+.45?7:0,t<REACT?.35:1.4);
  }else for(const c of [hero,other]){
    const after=t-touched;for(const i of [0,1]){c.w.setWheelEngineForce(i,0);c.w.setWheelSteering(i,c.steer);}
    // the crushed corner drags, the others roll against a foot still on the brake
    for(let k=0;k<4;k++)c.w.setWheelBrake(k,k===0?14:after<.4?3:c===hero?7:5);
    for(let k=0;k<4;k++){c.w.setWheelFrictionSlip(k,WET*(k===0?.8:1));c.w.setWheelSideFrictionStiffness(k,.55);}
  }
  for(const c of [hero,other])c.w.updateVehicle(DT,undefined,groups(OUTER,GROUND));
  const was=touched;fold(t);if(was<0&&touched>=0)shatter();
  world.step();
  for(const c of [hero,other])for(let k=0;k<4;k++)c.spin[k]=c.w.wheelRotation(k)??0;
}
if(touched<0)throw Error('they never met');
const planes=[hero,other].flatMap(c=>[c.plane!.n.x,c.plane!.n.y,c.plane!.n.z,c.plane!.from]),count=frames.length/(2*BODY);
const head=[START,Math.ceil(touched*RATE)/RATE,count,debris.length/(PIECES*7),...planes,0,0,0,0];
writeFileSync(new URL('../../public/assets/iso/film/crash-1.bin',import.meta.url),Buffer.from(new Float32Array([...head,...frames,...debris]).buffer));
say('frames',count,'debris frames',debris.length/(PIECES*7),'planes',planes.map(x=>+x.toFixed(2)),'bytes',(16+frames.length+debris.length)*4);void crest;
