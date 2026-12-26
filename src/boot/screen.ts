import type {LoadingController,Snapshot} from './loading';
import {tr} from '../zone/lang';

/**
 * LoadingScreen: drives the static #boot element that index.html paints before any script has run.
 *
 * A corridor with ten lamps. The controller's value is the number on the plate, 001 to 100; every ten of it puts out a lamp, the
 * farthest first, and with each lamp the one who stands in the dark is nearer. Nothing here runs in a frame loop: a class or a
 * style is set once, and the browser carries the change out by itself (opacity and transform only), even while the page's own
 * thread is busy with shaders. finish() is called by the game once its first frame is on the canvas.
 */
type YandexWindow=Window&{ysdk?:{features?:{LoadingAPI?:{ready?:()=>void}}}};
type BootWindow=Window&{/** in index.html */__boot?:(root:HTMLElement)=>void};
/** metres to him when so many lamps are out */
const NEAR:Record<number,number>={4:18,5:13.5,6:9.5,7:6.5,8:4.2,9:2.2};
/** the darkness after the last lamp, s */
export const DARK=.7;

export class LoadingScreen{
  private readonly digits:HTMLElement[];
  private readonly lamps:HTMLElement[];
  private readonly he:HTMLElement;
  private readonly line:HTMLElement;
  private readonly errorBox:HTMLElement;
  private readonly message:HTMLElement;
  private readonly retry:HTMLButtonElement;
  private readonly calm:boolean;
  private pct=0;
  /** lamps that are out */
  private out=0;
  private unsubscribe?:()=>void;
  private onRetry?:()=>void;
  private finishing=false;
  private gone=false;
  private timers:number[]=[];

  private constructor(private readonly root:HTMLElement){
    const q=<E extends HTMLElement>(s:string)=>root.querySelector<E>(s)!;
    this.digits=[...root.querySelectorAll<HTMLElement>('.b-num i')];this.lamps=[...root.querySelectorAll<HTMLElement>('.b-l')];this.he=q('.b-he');this.line=q('.b-line');
    this.errorBox=q('.b-error');this.message=q('.b-msg');this.retry=q<HTMLButtonElement>('.b-retry');this.calm=root.dataset.calm==='true';
    this.retry.addEventListener('click',this.clickRetry);
    root.dataset.state='loading';this.show(0);this.tired();
  }
  /** The screen of this page, or null where there is none (tests, or after it has gone). */
  static attach():LoadingScreen|null{
    if(current)return current.gone?null:current;
    const root=typeof document!=='undefined'?document.getElementById('boot'):null;
    if(!root)return null;
    template??=root.cloneNode(true) as HTMLElement;
    return current=new LoadingScreen(root);
  }
  /** The place is built anew inside the page: the same screen comes back for the next load. */
  static again(){
    if(!template||current&&!current.gone)return;
    current=null;const root=template.cloneNode(true) as HTMLElement;document.body.prepend(root);(window as BootWindow).__boot?.(root);
  }
  get active(){return !this.gone;}

  bind(controller:LoadingController){
    this.unsubscribe?.();
    this.unsubscribe=controller.subscribe(s=>this.update(s));
  }
  private update(s:Snapshot){
    if(this.gone||this.finishing||s.error)return; // the error view is shown by error(); the lamps stay as they were
    this.say(s.stage);
    this.show(Math.min(99,Math.floor(s.progress*100+1e-6)));
  }
  private say(russian:string){
    const text=tr(russian);
    if(!text||this.line.textContent===text)return;
    this.line.textContent=text;
    if(!this.calm)this.line.animate?.([{opacity:0},{opacity:1}],{duration:260});
  }
  /** The number only grows: a second try goes on from where the first one stopped. */
  private show(p:number){
    p=Math.max(1,p);if(p<=this.pct)return;this.pct=p;
    const s=String(p).padStart(3,'0');this.digits.forEach((d,i)=>{d.style.transform=`translateY(${-10*Number(s[i])}%)`;});
    this.root.setAttribute('aria-valuenow',String(p));this.dark(Math.min(9,Math.floor(p/10)),.12);
  }
  /** Lamps go out up to the count, `gap` seconds apart; a single one dies hard, several just go one after another. */
  private dark(count:number,gap:number){
    const n=count-this.out;if(n<=0)return;const hard=n===1&&!this.calm;
    for(let k=this.out+1;k<=count;k++)for(const l of this.lamps)if(Number(l.dataset.n)===11-k){l.classList.remove('b-tired');l.style.setProperty('--d',`${((k-this.out-1)*gap).toFixed(2)}s`);l.classList.add(hard?'b-die':'b-off');}
    this.out=count;this.tired();
    const d=NEAR[count]??(this.root.dataset.who==='night'?18:undefined);
    if(d&&this.root.dataset.who!=='none'){this.he.style.setProperty('--d',`${((n-1)*gap+(hard?.24:.08)).toFixed(2)}s`);this.he.style.transform=`scale(${(2.2/d).toFixed(3)})`;this.he.style.opacity=d>12?'.92':'1';}
  }
  /** the next lamp to go is a tired one */
  private tired(){for(const l of this.lamps)if(Number(l.dataset.n)===10-this.out)l.classList.add('b-tired');}

  /** Something required failed: the lamps stop, the reason in plain words, one way to try again. */
  error(message:string,onRetry:()=>void){
    if(this.gone)return;
    this.onRetry=onRetry;
    this.root.dataset.state='error';
    this.message.textContent=tr(message);
    this.errorBox.hidden=false;
    this.retry.disabled=false;
    this.retry.focus({preventScroll:true});
  }
  private readonly clickRetry=()=>{
    const run=this.onRetry;if(!run||this.retry.disabled)return;
    this.retry.disabled=true;this.onRetry=undefined; // one retry per failure, never a loop
    this.errorBox.hidden=true;this.root.dataset.state='loading';
    run();
  };

  /** The first frame is drawn: the lamps that are left go quickly, the last one blinks and dies, and it is dark. `next` is called in the dark; it says true when it has covered the page itself. */
  finish(next?:()=>boolean|void){
    if(this.gone||this.finishing)return;
    this.finishing=true;const rest=9-this.out,gap=Math.min(.09,.36/Math.max(1,rest));this.dark(9,gap);
    this.timers.push(window.setTimeout(()=>{
      this.digits.forEach((d,i)=>{d.style.transform=`translateY(${i?0:-10}%)`;});this.root.setAttribute('aria-valuenow','100');
      for(const l of this.lamps)if(l.dataset.n==='1'){l.classList.remove('b-tired');l.style.setProperty('--d','0s');l.classList.add(this.calm?'b-off':'b-die');}
      this.timers.push(window.setTimeout(()=>{
        this.root.dataset.state='done';this.root.classList.add('b-black');
        // the platform may start counting the session from here: the game is ready
        try{(window as YandexWindow).ysdk?.features?.LoadingAPI?.ready?.();}catch(e){console.warn('[100GATE] platform ready signal failed',e);}
        this.timers.push(window.setTimeout(()=>{
          if(next?.()){this.remove();return;}
          this.root.classList.add('b-gone');this.timers.push(window.setTimeout(()=>this.remove(),720));
        },DARK*1000));
      },this.calm?600:300));
    },rest*gap*1000));
  }
  private remove(){
    if(this.gone)return;this.gone=true;
    for(const t of this.timers)window.clearTimeout(t);
    this.unsubscribe?.();this.unsubscribe=undefined;
    this.retry.removeEventListener('click',this.clickRetry);this.root.remove();
  }
}
let current:LoadingScreen|null=null;
let template:HTMLElement|undefined;
