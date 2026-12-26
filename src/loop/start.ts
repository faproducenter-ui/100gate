import {tr} from '../zone/lang';
import {readSettings,read,write,type Settings} from '../zone/settings';
import {SLIDES} from './slides';
import {Projector} from './projector';
import './start.css';

/** What the player meets before the menu: the warning, and once the story in slides. Plain elements over the page: the game behind it stands still. */
const KEY='100gate-start-seen-v1';
type Seen={warn?:boolean;story?:boolean;/** for the checks, in development only */skip?:boolean};
const seen=():Seen=>{const v=read(KEY);return v&&typeof v==='object'?v as Seen:{};};
const remember=(s:Seen)=>write(KEY,{...seen(),...s});
export type StartPlan={warn:'ask'|'pass'|null;story:boolean};
/** The table of the assignment: everything the first time, the warning alone and by itself later, no story for the one who has a game to go on with. */
export const planStart=(s:Seen,saved:boolean):StartPlan=>s.skip?{warn:null,story:false}:{warn:s.warn?'pass':'ask',story:!s.story&&!saved};
export const nextStart=(saved:boolean)=>{const s=seen();if(!import.meta.env.DEV)delete s.skip;return planStart(s,saved);};

export type StartHooks={/** a press: from here on the browser lets us sound */wake():void;/** the output of the sound, when there is one */audio():{ctx:AudioContext;out:AudioNode}|undefined;patch(p:Partial<Settings>):void;/** the way to the menu is free: it is dark, and the dark goes away by itself */done():void};
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e;};
const ARROW='<svg viewBox="0 0 104 60" aria-hidden="true"><path d="M4 32C22 29 41 31 60 29S88 31 99 29"/><path d="M72 7C80 15 89 23 100 29 90 34 81 43 74 54"/></svg>';

/** Runs the plan; returns what takes it away at once. */
export function runStart(plan:StartPlan,hooks:StartHooks):()=>void{
  const root=el('div','','<div class="st-grain"></div>');root.id='start';root.lang=document.documentElement.lang;const s0=readSettings();root.style.setProperty('--ts',String(s0.textScale));
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;let calm=s0.reducedFlicker;root.dataset.calm=String(calm||still);
  document.body.append(root);const page=document.getElementById('root');if(page)page.inert=true;
  let over=false;const timers=new Set<number>(),after=(s:number,f:()=>void)=>{const id=window.setTimeout(()=>{timers.delete(id);f();},s*1000);timers.add(id);return id;};
  let press:(e:KeyboardEvent)=>void=()=>{};
  // nothing that is pressed here belongs to the game under it
  const key=(e:KeyboardEvent)=>{if(e.ctrlKey||e.metaKey||e.altKey||/^F\d/.test(e.key))return;e.stopImmediatePropagation();if(e.type==='keydown'&&!e.repeat)press(e);};
  addEventListener('keydown',key,true);addEventListener('keyup',key,true);
  let light=0,projector:Projector|undefined;
  const clear=()=>{if(over)return;over=true;removeEventListener('keydown',key,true);removeEventListener('keyup',key,true);cancelAnimationFrame(light);for(const t of timers)clearTimeout(t);if(page)page.inert=false;};
  const leave=()=>{if(over)return;clear();hooks.done();root.classList.add('st-out');setTimeout(()=>root.remove(),950);};
  if(plan.story)for(const n of [0,1])preload(n);

  // ---- the warning
  const warn=(ask:boolean,next:()=>void)=>{
    const box=el('section','st-warn',`<div><div class="st-age" aria-label="16+"><svg viewBox="0 0 238 238" aria-hidden="true"><defs><filter id="st-worn" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".034" numOctaves="4" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".11 .15" numOctaves="4" seed="3"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 5.35" result="m"/><feComposite in="d" in2="m" operator="in"/></filter></defs><circle cx="119" cy="119" r="104" fill="none" stroke="#7a2117" stroke-width="17" filter="url(#st-worn)"/></svg><span>16+</span></div>
      <div><h1>${tr('Внимание')}</h1><p>${tr('В игре есть пугающие сцены, резкие звуки и мерцающий свет. Если вспышки вызывают у вас приступы, играть не стоит.')}</p><p>${tr('Город, институт и люди вымышлены.')}</p>
      <button type="button" class="st-calm" role="switch"><span>${tr('Меньше мерцания')}:</span><i>‹</i><b></b><i>›</i></button><p class="st-press">${tr(matchMedia('(pointer: coarse)').matches?'Коснитесь экрана':'Нажмите любую клавишу')}</p></div></div>`);
    root.append(box);const flick=box.querySelector<HTMLButtonElement>('.st-calm')!,word=flick.querySelector('b')!;let ready=false,left=false,wait=0;
    const show=()=>{word.textContent=tr(calm?'включено':'выключено');flick.setAttribute('aria-checked',String(calm));};show();
    const go=(pressed:boolean)=>{if(left||pressed&&!ready)return;left=true;clearTimeout(wait);if(pressed)hooks.wake();remember({warn:true});box.classList.add('st-off');press=()=>{};after(.9,()=>{box.remove();next();});};
    const arm=()=>{if(!ask){clearTimeout(wait);wait=after(2.5,()=>go(false));}};
    const toggle=()=>{calm=!calm;root.dataset.calm=String(calm||still);show();hooks.patch({reducedFlicker:calm});arm();};
    flick.addEventListener('click',e=>{e.stopPropagation();toggle();});box.addEventListener('click',()=>go(true));
    press=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')toggle();else if(e.key==='Tab'||e.key==='Shift'){/* the browser moves the focus */}else if(document.activeElement===flick&&(e.key===' '||e.key==='Enter')){e.preventDefault();toggle();}else{e.preventDefault();go(true);}};
    void box.offsetWidth;box.classList.add('st-on');after(.6,()=>{ready=true;});arm();
  };

  // ---- the story
  const story=()=>{
    const box=el('section','st-story',`<div class="st-slide"></div><div class="st-dark"></div><div class="st-foot"></div><div class="st-top"><button type="button" class="st-skip"><kbd>Esc</kbd><span>${tr('пропустить')}</span></button><span class="st-count"></span></div>
      <div class="st-text" aria-live="polite"><h2></h2><p></p></div><button type="button" class="st-go st-prev" aria-label="${tr('Предыдущее')}"><span style="display:block;transform:scaleX(-1)">${ARROW}</span></button><button type="button" class="st-go st-next"></button>`);
    root.append(box);const q=<E extends HTMLElement>(s:string)=>box.querySelector<E>(s)!,slide=q('.st-slide'),dark=q('.st-dark'),text=q('.st-text'),prev=q<HTMLButtonElement>('.st-prev'),next=q<HTMLButtonElement>('.st-next');
    for(let n=2;n<SLIDES.length;n++)preload(n);
    const a=hooks.audio();if(a){projector=new Projector(a.ctx,a.out,readSettings().effects/.65);projector.run();}
    let at=-1,busy=false,X=innerWidth*.36,Y=innerHeight*.42,tx=X,ty=Y,moved=-9,seenIt=0,gone=false,before=performance.now(),hid:HTMLImageElement|undefined;
    const put=(n:number)=>{
      const s=SLIDES[n]!;at=n;seenIt=0;gone=false;slide.replaceChildren();const back=new Image();back.alt='';back.src=src(n,'');slide.append(back);
      hid=new Image();hid.alt='';hid.src=src(n,'h');Object.assign(hid.style,{left:s.at[0]+'%',top:s.at[1]+'%',width:s.at[2]+'%',height:s.at[3]+'%'});slide.append(hid);
      q('.st-count').textContent=`${n+1} / ${SLIDES.length}`;q('h2').textContent=tr(s.title);q('p').textContent=tr(s.text);prev.hidden=n===0;
      const last=n===SLIDES.length-1;next.className='st-go st-next'+(last?' st-begin':'');next.innerHTML=last?`<span>${tr('Начать')}</span>`:ARROW;next.setAttribute('aria-label',tr(last?'Начать':'Следующее'));
      let lit=false;const on=()=>{if(lit||over)return;lit=true;box.classList.remove('st-gone');text.style.opacity='';slide.classList.add('st-lit');after(.5,()=>{busy=false;});};
      void Promise.all([back.decode(),hid.decode()]).then(on,on);after(4,on);
    };
    const go=(n:number)=>{if(busy||over||n<0)return;if(n>=SLIDES.length){end();return;}busy=true;slide.classList.remove('st-lit');text.style.opacity='0';after(.25,()=>{projector?.slide();after(.32,()=>put(n));});};
    const end=()=>{if(busy&&at<0||over)return;busy=true;remember({story:true});press=()=>{};slide.classList.remove('st-lit');box.classList.add('st-gone');projector?.stop();projector=undefined;after(.5,leave);};
    press=e=>{const c=e.code;if(c==='Tab')return;if((c==='Enter'||c==='Space')&&document.activeElement instanceof HTMLButtonElement&&root.contains(document.activeElement))return;e.preventDefault();if(c==='Escape')end();else if(c==='ArrowRight'||c==='KeyD'||c==='Enter'||c==='Space')go(at+1);else if(c==='ArrowLeft'||c==='KeyA')go(at-1);};
    prev.addEventListener('click',()=>go(at-1));next.addEventListener('click',()=>go(at+1));q('.st-skip').addEventListener('click',end);
    // a quick stroke across the glass changes the slide, a slow one carries the light
    let from:{x:number;y:number;t:number}|undefined;const aim=(e:PointerEvent)=>{tx=e.clientX;ty=e.clientY;moved=performance.now();};
    box.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||from)aim(e);});box.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'){from={x:e.clientX,y:e.clientY,t:performance.now()};aim(e);}});
    const up=(e:PointerEvent)=>{if(from&&performance.now()-from.t<380&&Math.abs(e.clientX-from.x)>60&&Math.abs(e.clientX-from.x)>2*Math.abs(e.clientY-from.y))go(at+(e.clientX<from.x?1:-1));from=undefined;};box.addEventListener('pointerup',up);box.addEventListener('pointercancel',()=>{from=undefined;});
    const step=(now:number)=>{
      light=requestAnimationFrame(step);const dt=Math.min(.05,(now-before)/1000);before=now;const w=innerWidth,h=innerHeight;
      if(now-moved>4000){const t=now/1000;tx=w*(.5+.36*Math.sin(t*.23));ty=h*(.42+.24*Math.sin(t*.31+1));}
      const k=1-Math.exp(-dt*(now-moved>4000?.9:4.2));X+=(tx-X)*k;Y+=(ty-Y)*k;dark.style.transform=`translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`;
      // the man at the wheel: the second time the light comes, nobody is there
      if(hid&&SLIDES[at]?.once&&!gone){const r=hid.getBoundingClientRect(),d=Math.hypot(X-r.left-r.width/2,Y-r.top-r.height/2)/Math.max(w,h);if(d<.09)seenIt+=dt;else if(seenIt>.35&&d>.26){gone=true;hid.style.visibility='hidden';}}
    };
    light=requestAnimationFrame(step);busy=true;put(0);
  };
  const story_=()=>plan.story?story():leave();
  if(plan.warn)warn(plan.warn==='ask',story_);else story_();
  return()=>{projector?.stop();clear();root.remove();};
}
const src=(n:number,part:''|'h')=>`./assets/loop/start/s${n+1}${part}.webp`;
function preload(n:number){for(const p of ['','h'] as const)new Image().src=src(n,p);}
