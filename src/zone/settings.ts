/** The player's settings (kept on the device) and what the page's buttons can ask for. */
export type Settings={
  quality:'low'|'medium'|'high';scale:number;shadows:boolean;ambient:boolean;motion:boolean;reducedFlicker:boolean;
  volume:number;ambience:number;effects:number;ui:number;textScale:number;/** 0.7..1.4 */bright:number;hints:boolean;/** no sudden hits, half the fear, slower monsters */soft:boolean;sensitivity:number;invert:boolean;lang:'auto'|'ru'|'en';
  keys:{up:string;down:string;left:string;right:string;interact:string;sprint:string;crouch:string;jump:string;light:string;/** the order before the eyes */order:string;/** eyes shut, breath */breathe:string;/** the camera before the eyes; the right button does the same */film:string;/** the phone with the sensors; the cross */phone:string;charm:string};
};
export const DEFAULTS:Settings={
  quality:'medium',scale:1,shadows:true,ambient:true,motion:true,reducedFlicker:false,
  volume:.8,ambience:.55,effects:.65,ui:.6,textScale:1,bright:1,hints:true,soft:false,sensitivity:1,invert:false,lang:'auto',
  keys:{up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',interact:'KeyE',sprint:'ShiftLeft',crouch:'KeyC',jump:'Space',light:'KeyF',order:'KeyR',breathe:'KeyV',film:'KeyQ',phone:'Digit1',charm:'Digit2'},
};
export type Panel='pause'|'inventory'|'task'|'settings'|'controls'|'credits'|'new-confirm';
/** where the menu goes back to; nothing: into the game or to the title */
export const above=(p:Panel,playing:boolean):Panel|null=>!playing?null:p==='credits'?'settings':p==='task'||p==='settings'||p==='controls'?'pause':null;
export type UIAction=
  |{type:'torch'}|{type:'throw'}|{type:'battery'}|{type:'skip-intro'}
  |{type:'touch';move?:{x:number;z:number};look?:{dx:number;dy:number};sprint?:boolean;crouch?:boolean;jump?:boolean}
  |{type:'start'|'continue'|'story'|'resume'|'title'|'fullscreen'|'close'|'interact'|/** the next word of the menu, heard */'step'}
  |{type:'order';on?:boolean}|{type:'breathe';on:boolean}|{type:'film';on:boolean}|{/** takes a thing in his hand or puts it away */type:'hand';what:'phone'|'charm'}|{/** the cross before him */type:'show';on:boolean}|{/** the next program of the instrument */type:'app'}|{/** the shutter */type:'snap'}|{/** a photograph is wiped, its frame is free again */type:'wipe';n:number}|{type:'tea'}
  |{/** what he does with the things on the cloth (loop/bag.ts) */type:'bag';do:'take'|'use'|'back'|'close'}
  |{type:'panel';panel:Panel}|{type:'settings';patch:Partial<Settings>};

export const SETTINGS_KEY='100gate.isometric.settings.v1';
/** keys the game itself uses */
const RESERVED=['KeyB','Tab','Escape'];
export function read(key:string):unknown{try{return JSON.parse(localStorage.getItem(key)??'null');}catch{return null;}}
export function write(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
export function sanitizeSettings(value:unknown):Settings{
  const p=value as Partial<Settings>|null;
  if(!p||typeof p!=='object')return {...DEFAULTS};
  const n=(key:'scale'|'volume'|'ambience'|'effects'|'ui'|'textScale'|'bright'|'sensitivity',min:number,max:number)=>
    typeof p[key]==='number'&&Number.isFinite(p[key])?Math.min(max,Math.max(min,p[key]!)):DEFAULTS[key];
  const flag=(key:'shadows'|'ambient'|'motion'|'reducedFlicker'|'hints'|'invert'|'soft')=>typeof p[key]==='boolean'?p[key]!:DEFAULTS[key];
  const codes=Object.keys(DEFAULTS.keys) as (keyof Settings['keys'])[],keys={...DEFAULTS.keys};
  for(const key of codes){
    const code=p.keys?.[key];
    if(typeof code==='string'&&/^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Digit[0-9]|Shift(Left|Right)|Control(Left|Right)|Space)$/.test(code)&&!RESERVED.includes(code))keys[key]=code;
  }
  // keys that came later must not throw away the ones he has chosen
  for(const key of ['order','breathe','film','phone','charm'] as const)if(p.keys&&!p.keys[key]&&codes.some(c=>c!==key&&keys[c]===keys[key]))keys[key]=['KeyT','KeyG','KeyH','KeyY','KeyU','KeyN','KeyM','KeyJ'].find(f=>!Object.values(keys).includes(f))!;
  return {quality:p.quality==='low'||p.quality==='medium'||p.quality==='high'?p.quality:DEFAULTS.quality,scale:n('scale',.55,1.25),shadows:flag('shadows'),
    ambient:flag('ambient'),motion:flag('motion'),reducedFlicker:flag('reducedFlicker'),hints:flag('hints'),soft:flag('soft'),sensitivity:n('sensitivity',.3,2.5),invert:flag('invert'),lang:p.lang==='ru'||p.lang==='en'?p.lang:'auto',
    volume:n('volume',0,1),ambience:n('ambience',0,1),effects:n('effects',0,1),ui:n('ui',0,1),textScale:n('textScale',.8,1.5),bright:n('bright',.7,1.4),
    keys:new Set(Object.values(keys)).size===codes.length?keys:DEFAULTS.keys};
}
export const readSettings=()=>sanitizeSettings(read(SETTINGS_KEY));
/** the quality was chosen by the player (otherwise the graphics card decides) */
export const qualityChosen=()=>{const p=read(SETTINGS_KEY) as Partial<Settings>&{picked?:boolean}|null;return !!p?.picked;};
