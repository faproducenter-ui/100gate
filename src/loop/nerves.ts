/** Fear, pulse, breath and strength of the player. No three.js and no DOM: numbers in, numbers and events out. */
import {BREATH,FEAR,PULSE,SHAKE,STRENGTH,TEA} from './tuning';

export type Room='lock'|'duty'|'';
export type Surroundings={
  /** it is dark here and his lamp is off */dark:boolean;/** nothing hunts him, nothing has just happened */quiet:boolean;room:Room;
  running:boolean;moving:boolean;/** a heavy thing in both hands */heavy:boolean;/** he keeps a door shut with his weight */door:boolean;
  chase:boolean;/** metres to a monster he sees */monster:number|null;/** the V key */breathe:boolean;/** he is in a hiding place */hidden:boolean;/** the setting "softer" */soft:boolean};
export type NerveEvent='in'|'full'|'broke'|'out'|'breathed'|'opened'|'hold'|'gasp'|'stupor'|'spent';
export type Nerves={fear:number;strength:number;tea:number;
  /** left of the time without running */spent:number;/** since strength was last used */idle:number;/** left of the stupor */stupor:number;
  breath:{phase:'no'|'in'|'full'|'out'|'stay'|'hold';t:number;/** even breaths in a row */n:number;/** the first breath of a panic has already failed */broke:boolean};
  /** the key has to be let go before it counts again */released:boolean};

export const newNerves=(fear=0,strength=100,tea=TEA):Nerves=>({fear:clamp(fear),strength:clamp(strength),tea:Math.max(0,Math.min(TEA,Math.floor(tea))),spent:0,idle:9,stupor:0,breath:{phase:'no',t:0,n:0,broke:false},released:true});
const clamp=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(100,v)):0;

/** 0 calm, 1 wary, 2 scared, 3 panic */
export const level=(fear:number):0|1|2|3=>fear>=FEAR.panic?3:fear>=FEAR.scared?2:fear>=FEAR.wary?1:0;
/** what the bracelet shows */
export const pulse=(n:Nerves,running=0)=>Math.round(PULSE.rest+PULSE.fear*n.fear+PULSE.run*running);
/** how far his breath is heard, metres */
export const breathHeard=(n:Nerves)=>n.breath.phase==='hold'?0:Math.max(FEAR.heard[level(n.fear)]!,n.spent>0?6:0);
export const eyesShut=(n:Nerves)=>['in','full','out','stay'].includes(n.breath.phase);
export const canRun=(n:Nerves,heavy=false)=>!heavy&&n.spent<=0&&n.strength>0&&n.stupor<=0;
export const canWalk=(n:Nerves)=>n.stupor<=0;
/** how much longer a key has to be held by a hand that shakes */
export const holdFactor=(n:Nerves)=>n.fear>=FEAR.scared?SHAKE.hold:1;
/** small work fails now and then in a panic; `luck` is 0..1 */
export const slips=(n:Nerves,luck:number)=>n.fear>=FEAR.panic&&luck<SHAKE.slip;

export function frighten(n:Nerves,by:number,soft=false):Nerves{return by?{...n,fear:clamp(n.fear+(by>0&&soft?by*FEAR.soft:by))}:n;}
export function drinkTea(n:Nerves):Nerves{return n.tea>0?{...n,tea:n.tea-1,fear:clamp(n.fear+FEAR.tea)}:n;}
export const holdLimit=(n:Nerves)=>pulse(n)>BREATH.fast?BREATH.holdFast:BREATH.hold;

export function tick(was:Nerves,dt:number,s:Surroundings):{n:Nerves;events:NerveEvent[]}{
  const events:NerveEvent[]=[],n:Nerves={...was,breath:{...was.breath}},b=n.breath;
  if(!(dt>0))return {n,events};
  // --- what the place does to him
  let up=0,down=0;
  if(s.monster!==null&&s.monster<FEAR.nearAt)up+=FEAR.near;
  if(s.chase)up+=FEAR.chase;
  if(s.dark&&n.fear<FEAR.darkTop)up+=FEAR.dark;
  if(s.room==='lock')down+=FEAR.lock;else if(s.quiet&&!s.chase&&s.monster===null){if(s.room==='duty'&&!s.dark)down+=FEAR.duty;else if(!s.dark)down+=FEAR.calm;}
  const dark=s.dark&&up===FEAR.dark&&!down;
  n.fear=clamp(n.fear+(up*(s.soft?FEAR.soft:1)+down)*dt);if(dark&&was.fear<FEAR.darkTop)n.fear=Math.min(n.fear,FEAR.darkTop);
  // --- too much at once: he stands and cannot move, then it lets go a little
  if(n.stupor>0){n.stupor=Math.max(0,n.stupor-dt);if(!n.stupor)n.fear=Math.min(n.fear,FEAR.stuporTo);else n.fear=100;}
  else if(n.fear>=100){n.stupor=FEAR.stupor;events.push('stupor');}
  // --- strength
  const use=(s.running&&n.spent<=0?STRENGTH.run:0)+(s.door?STRENGTH.door:0)+(s.heavy&&s.moving?STRENGTH.heavy:0);
  if(n.spent>0)n.spent=Math.max(0,n.spent-dt);
  if(use){n.idle=0;const old=n.strength;n.strength=clamp(n.strength-use*dt);if(old>0&&!n.strength){n.spent=STRENGTH.empty;events.push('spent');}}
  else{n.idle+=dt;if(n.idle>STRENGTH.restAfter)n.strength=clamp(n.strength+(s.moving?STRENGTH.walk:STRENGTH.stand)*(n.fear>=FEAR.scared?STRENGTH.tired:1)*dt);}
  // --- breath
  if(!s.breathe)n.released=true;
  const still=!s.moving&&!s.running&&n.stupor<=0&&!s.heavy&&!s.door,stop=(e?:NerveEvent)=>{b.phase='no';b.t=0;if(e)events.push(e);};
  b.t+=dt;if(!still||n.fear<FEAR.wary)b.broke=false;
  if(b.phase==='hold'){
    if(!s.breathe)stop();else if(b.t>=holdLimit(n)){n.released=false;stop('gasp');}
  }else if(b.phase!=='no'&&!still){const seen=b.n;b.n=0;stop(seen?'opened':undefined);n.released=!s.breathe;}
  else switch(b.phase){
    case 'no':case 'stay':
      if(s.breathe&&n.released&&still){
        if(b.phase==='no')b.n=0;
        b.t=0;if(s.hidden){b.phase='hold';events.push('hold');}else{b.phase='in';events.push('in');}
      }else if(b.phase==='stay'&&b.t>=BREATH.stay){b.n=0;stop('opened');}
      break;
    case 'in':
      if(!s.breathe){b.n?(b.phase='stay',b.t=0):stop();}
      else if(b.t>=BREATH.in){
        // in a panic the first breath comes to nothing
        if(n.fear>=FEAR.panic&&!b.n&&!b.broke){b.broke=true;b.phase='stay';b.t=-.6;n.released=false;events.push('broke');}
        else{b.phase='full';b.t=0;events.push('full');}
      }
      break;
    case 'full':if(!s.breathe){b.phase='out';b.t=0;events.push('out');}break;
    case 'out':if(b.t>=BREATH.out){b.n++;b.phase='stay';b.t=0;n.fear=clamp(n.fear+FEAR.breath);events.push('breathed');}break;
  }
  return {n,events};
}
