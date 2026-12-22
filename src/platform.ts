/**
 * Where the game is running. The same code serves two homes:
 *  - 100gate.online: nothing here talks to anyone, every call is a no-op;
 *  - Yandex Games (`vite build --mode yandex`): the page loads /sdk.js, and the platform is told when play starts and stops,
 *    can pause the game (its own ads, its own menus), and keeps a copy of the saves in the player's cloud.
 */
export const YANDEX=import.meta.env.MODE==='yandex';

type Player={getData:(keys?:string[])=>Promise<Record<string,unknown>>;setData:(d:Record<string,unknown>,flush?:boolean)=>Promise<unknown>};
type Sdk={
  features?:{LoadingAPI?:{ready?:()=>void};GameplayAPI?:{start?:()=>void;stop?:()=>void}};
  on?:(event:string,fn:()=>void)=>void;
  getPlayer?:(o?:{scopes?:boolean})=>Promise<Player>;
};
declare global{interface Window{ysdk?:Sdk;YaGames?:{init:()=>Promise<Sdk>}}}

/** Everything the game keeps: the administration, the station and the settings. */
export const CLOUD_KEYS=['100gate.isometric.save.v1','100gate-station-v1','100gate.isometric.settings.v1'] as const;
const within=<V,>(p:Promise<V>,ms:number)=>Promise.race([p,new Promise<never>((_,no)=>setTimeout(()=>no(new Error('timed out')),ms))]);

let player:Player|undefined,sent='',playing=false,held=false;
const listeners=new Set<(paused:boolean)=>void>();
/** The platform (or the browser tab) asks for silence and a pause, or gives the game back. */
export function onPlatformPause(fn:(paused:boolean)=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};}
export const platformPaused=()=>held;
const hold=(on:boolean)=>{if(held===on)return;held=on;for(const f of listeners)f(on);report();};

const local=()=>{const o:Record<string,string>={};for(const k of CLOUD_KEYS){try{const v=localStorage.getItem(k);if(v)o[k]=v;}catch{/* storage unavailable */}}return o;};
/** What this device lacks is taken from the cloud; what it has is newer or the same, and stays. */
export function mergeCloud(here:Record<string,string>,cloud:Record<string,unknown>){
  const out:Record<string,string>={};
  for(const k of CLOUD_KEYS){const v=cloud[k];if(!(k in here)&&typeof v==='string')out[k]=v;}
  return out;
}
function sync(flush=false){
  if(!player)return;
  const data=local(),key=JSON.stringify(data);if(key===sent)return;sent=key;
  void player.setData(data,flush).catch(e=>{sent='';console.warn('[100GATE] cloud save failed',e);});
}

/** Before the game is built. Never throws and never keeps the player waiting long: without the platform the game simply runs. */
export async function initPlatform(){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)sync(true);});
  // a game is not a page to select from or right-click on
  document.addEventListener('contextmenu',e=>e.preventDefault());
  if(!YANDEX||!window.YaGames)return;
  try{
    const sdk=window.ysdk=await within(window.YaGames.init(),6000);
    sdk.on?.('game_api_pause',()=>hold(true));sdk.on?.('game_api_resume',()=>hold(false));
    const p:Player=await within(sdk.getPlayer?.({scopes:false})??Promise.reject<Player>(new Error('no player')),4000);player=p;
    const cloud=await within(p.getData([...CLOUD_KEYS]),4000);
    for(const [k,v] of Object.entries(mergeCloud(local(),cloud)))try{localStorage.setItem(k,v);}catch{/* storage unavailable */}
    setInterval(()=>sync(),15000);
  }catch(e){console.warn('[100GATE] platform is not available, playing without it',e);}
}

let told=false;
function report(){
  const now=playing&&!held&&!document.hidden;if(now===told)return;told=now;
  try{const g=window.ysdk?.features?.GameplayAPI;if(now)g?.start?.();else{g?.stop?.();sync();}}catch(e){console.warn('[100GATE] gameplay signal failed',e);}
}
/** Called every frame: true while the player is really playing (no menu, no panel, no cutscene). */
export function gameplay(on:boolean){if(on!==playing){playing=on;report();}}

type FsElement=HTMLElement&{webkitRequestFullscreen?:()=>void};
type FsDocument=Document&{webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>void;webkitFullscreenEnabled?:boolean};
export const isFullscreen=()=>!!(document.fullscreenElement??(document as FsDocument).webkitFullscreenElement);
/** iPhones have no full screen for pages: the button is not offered there (the page itself already fills the screen). */
export const canFullscreen=()=>typeof document!=='undefined'&&!!(document.fullscreenEnabled||(document as FsDocument).webkitFullscreenEnabled);
/** The whole page, so that it survives going from the building out to the street. On a phone the picture is turned to landscape. */
export async function enterFullscreen(){
  try{
    const el=document.documentElement as FsElement;
    if(!isFullscreen()){if(el.requestFullscreen)await el.requestFullscreen({navigationUI:'hide'});else el.webkitRequestFullscreen?.();}
    await (screen.orientation as unknown as {lock?:(o:string)=>Promise<void>}|undefined)?.lock?.('landscape');
  }catch{/* refused, or the orientation cannot be locked: the game plays on in the window */}
}
export function toggleFullscreen(){
  if(!isFullscreen()){void enterFullscreen();return;}
  try{if(document.exitFullscreen)void document.exitFullscreen().catch(()=>{});else (document as FsDocument).webkitExitFullscreen?.();}catch{/* already out */}
}
