/** What the Thin one does, second by second (docs/specs/GATE-100-MONSTERS.md, section 3, and GATE-100-DESIGN.md, 5.2-5.4). Numbers in, numbers out: no three.js, no physics. */
export const THIN={
  /** m/s */walk:.95,run:3.1,
  /** seconds */alert:2.3,notice:2.1,lost:3,search:5,weak:2.5,weakAgain:20,face:1,lie:3.4,grab:.6,sign:2.4,
  /** metres */grabAt:1.05,faceAt:5,seesLit:14,seesDark:6,/** the screen of the camera lights his face */seesScreen:9,appear:6,
  /** he looks 110 degrees to each side of nothing: what is behind him he only hears */cone:Math.cos(65*Math.PI/180),
  /** what makes him come: seconds of a loop, loud noises within a minute */slow:240,louds:3,
};
export type ThinState='away'|'sign'|'stand'|'roam'|'alert'|'notice'|'chase'|'search'|'weak'|'fallen'|'grab'|'leave';
export type Thin={state:ThinState;t:number;/** seconds the lamp has been in his face */lamp:number;/** left until the lamp works again */tired:number;/** seconds without seeing or hearing him */lost:number;/** after three times he is slower and duller */mild:boolean};
export type Sense={sees:boolean;hears:boolean;/** metres to the player */dist:number;/** the lamp shines in his face */lamp:boolean;/** he may not touch the player yet */safe:boolean;/** he is seen by the player */seen:boolean};
export type ThinEvent='alert'|'notice'|'chase'|'weak'|'grab'|'caught'|'up'|'lost'|'gone';
export const newThin=(state:ThinState='away',mild=false):Thin=>({state,t:0,lamp:0,tired:0,lost:0,mild});
export const thinSpeed=(b:Thin)=>(b.state==='chase'?THIN.run:b.state==='roam'||b.state==='search'||b.state==='leave'?THIN.walk:0)*(b.mild?.9:1);
/** knocked down by a door or a heavy thing */
export const knock=(b:Thin):Thin=>['away','sign','fallen'].includes(b.state)?b:{...b,state:'fallen',t:0,lamp:0};
/** Does he come? Gate 6 has its own scene; 7-9 and later when the player dawdles or makes a noise. Never at the last gate of a shift, never at the first five. */
export const thinComes=(n:number,loop:number,louds:number,lastGate:number)=>n>=7&&n%10!==0&&(n<10||n-lastGate>=3)&&(loop>THIN.slow||louds>=THIN.louds);

export function thinTick(was:Thin,dt:number,s:Sense):{b:Thin;events:ThinEvent[]}{
  const b={...was,t:was.t+dt,tired:Math.max(0,was.tired-dt)},events:ThinEvent[]=[],to=(q:ThinState,e?:ThinEvent)=>{b.state=q;b.t=0;b.lamp=0;b.lost=0;if(e)events.push(e);};
  const contact=s.sees||s.hears;
  // the lamp held on his face for a whole second
  if(['roam','alert','notice','chase','search'].includes(b.state)){b.lamp=s.lamp&&s.dist<THIN.faceAt&&!b.tired?b.lamp+dt:Math.max(0,b.lamp-dt*2);if(b.lamp>=THIN.face){to('weak','weak');b.tired=THIN.weakAgain;return{b,events};}}
  switch(b.state){
    case 'away':case 'stand':case 'grab':if(b.state==='grab'&&b.t>=THIN.grab)to('away','caught');break;
    case 'sign':if(b.t>=THIN.sign)to('roam');break;
    case 'roam':if(contact)to('alert','alert');break;
    case 'alert':if(b.t>=THIN.alert)to(contact?'notice':'roam',contact?'notice':undefined);break;
    case 'notice':if(b.t>=THIN.notice)to('chase','chase');break;
    case 'chase':b.lost=contact?0:b.lost+dt;if(s.sees&&s.dist<THIN.grabAt&&!s.safe)to('grab','grab');else if(b.lost>=THIN.lost)to('search','lost');break;
    case 'search':if(s.sees&&b.t>.8)to('notice','notice');else if(b.t>=THIN.search)to('leave');break;
    case 'weak':if(b.t>=THIN.weak)to('search');break;
    case 'fallen':if(b.t>=THIN.lie)to('alert','up');break;
    case 'leave':if(s.sees&&s.dist<4)to('alert','alert');else if(!s.seen&&s.dist>THIN.appear)to('away','gone');break;
  }
  return{b,events};
}

/** The ghost: when he may be there at all. He frightens and never harms, so he comes seldom and never on top of something else. */
export const GHOST={rest:45,first:25,later:15,laugh:25,laughFrom:6,mock:.35,flash:.3};
export type GhostAsk={n:number;/** seconds since the last scare */since:number;/** how often in this loop */times:number;/** 1 or 2, for this loop */quota:number;fear:number;/** the last gate at which he was */last:number;/** a lock, the start, a scene of its own, somebody hunts */taboo:boolean};
export function ghostMay(a:GhostAsk):'no'|'yes'|'flash'{
  if(a.taboo||a.n<3)return'no';
  if(a.fear>=75)return a.times<=a.quota&&a.since>12?'flash':'no';
  if(a.since<GHOST.rest||a.times>=a.quota)return'no';
  return a.n<=10||a.n-a.last>=2||a.n===a.last?'yes':'no';
}
