import clips from '../loop/clips.json';
import type {Settings} from './settings';
import {loadBank,shot,type Shot} from './bank';
import {Vcr,type VcrKey} from '../loop/vcr';

/** The sounds of the player's own hands and of the house, all of them recordings (bank.ts), the room tone under them, and the sound of the opening film. */
export class IsoSound {
  private context?:AudioContext;
  private master?:GainNode;
  private room?:GainNode;
  private hum?:GainNode;
  async unlock(){
    if(!this.context){
      const ctx=this.context=new AudioContext();
      this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination);
      this.room=ctx.createGain();this.room.gain.value=0;this.room.connect(this.master);
      this.hum=ctx.createGain();this.hum.gain.value=0;this.hum.connect(this.room);
      // the transformer behind the wall: a recorded coil (scripts/audio/shift1.py), eight seconds that go round
      void fetch('./assets/loop/audio/shift-1.mp3?2').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>{const [a,len]=clips.hum[0]!,s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=a!+.05;s.loopEnd=a!+len!-.05;s.connect(this.hum!);s.start(0,a!+.05);}).catch(()=>{});
      void loadBank(ctx);this.deck=new Vcr(ctx,this.master);
      // inside the institute: a recorded track, very low, only where there is a roof
      void fetch('assets/zone/audio/halls.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>{const s=ctx.createBufferSource(),g=this.halls=ctx.createGain();g.gain.value=0;s.buffer=b;s.loop=true;s.connect(g).connect(this.room!);s.start();}).catch(()=>{});
    }
    if(this.context.state==='suspended')await this.context.resume();
  }
  private halls?:GainNode;private deck?:Vcr;
  /** what stands before the menu sounds through the same output */
  get output(){return this.context&&this.master?{ctx:this.context,out:this.master as AudioNode}:undefined;}
  /** a key of the recorder: the menu */
  vcr(key:VcrKey,s:Settings){this.deck?.press(key,s.ui);}
  /** Silence while the tab is hidden or the platform shows its own screen; comes back where it was. */
  hush(on:boolean){const c=this.context;if(!c)return;if(on){if(c.state==='running')void c.suspend().catch(()=>{});}else if(c.state==='suspended')void c.resume().catch(()=>{});}
  mix(s:Settings,{paused,power,menu,inside}:{paused:boolean;power:boolean;menu:boolean;inside:boolean}){
    if(!this.context||!this.master||!this.room||!this.hum)return;
    const t=this.context.currentTime;
    this.master.gain.setTargetAtTime(s.volume,t,.035);
    this.room.gain.setTargetAtTime(paused?0:s.ambience,t,.09);
    this.hum.gain.setTargetAtTime(menu?.02:power?.03:0,t,.12);
    this.halls?.gain.setTargetAtTime(menu?.9:inside?.55:0,t,1.6);
  }
  one(name:string,level:number,o:Shot={}){if(this.context&&this.master)shot(this.context,this.master,name,{...o,v:(o.v??1)*level});}
  /** keys taken, thrown or put into a lock */
  jingle(s:Settings){this.one('keys',s.effects,{v:.5});}
  cue(kind:'switch'|'ui'|'take'|'paper'|'bag'|'put'|'cassette'|'locked'|'key',s:Settings){
    const e=s.effects;
    if(kind==='switch')this.one('button',e,{v:.5});
    else if(kind==='ui')this.one('button',s.ui,{v:.16,rate:1.35,loose:.3});
    else if(kind==='take')this.one('pick',e,{v:.22,rate:.92});
    else if(kind==='paper')this.one('paper',e,{v:.5});
    else if(kind==='bag'){this.one('paper',e,{v:.42,rate:.66,lp:1500});this.one('leaves',e,{v:.16,rate:.7,at:.16,lp:1800});}
    else if(kind==='put')this.one('whit',e,{v:.22,lp:2400});
    else if(kind==='cassette'){this.one('type',e,{v:.4,rate:.7});this.one('latch',e,{v:.14,rate:1.5,at:.1});}
    else if(kind==='locked')this.one('stuck',e,{v:.6});
    else if(kind==='key'){this.one('key',e,{v:.5});this.one('lock',e,{v:.35,at:.22});}
  }
  /** A knife switch or the door of a line box: iron on iron. When the network will not take it, the contacts only knock. */
  lever(s:Settings,ok:boolean){
    if(ok){this.one('lever',s.effects,{v:.62});this.one('clack',s.effects,{v:.26,at:.09});}
    else{this.one('clack',s.effects,{v:.30,rate:.7,lp:1800});this.one('stuck',s.effects,{v:.3,at:.07});}
  }
  /** A key of the keyboard; the mouse has its own click. */
  deckKey(s:Settings){this.one('type',s.effects,{v:.24,lp:5200});}
  mouse(s:Settings){this.one('button',s.effects,{v:.30,rate:1.25,loose:.4});}
  /** A piece of the line turned on the diagram: a relay answers in the rack behind the wall. */
  relay(s:Settings){this.one('type',s.effects,{v:.2,lp:5200});this.one('relay',s.effects,{v:.13,rate:.9,at:.06,lp:2400});}
  /** The current reaches the lines: the contactors fall in one after another, further and further down the corridor. */
  powerOn(s:Settings){[.35,.52,.86,1.2,1.62,2.1].forEach((at,i)=>this.one(i%2?'relay':'clack',s.effects,{v:.34-i*.045,rate:.8,at,lp:3400-i*420}));}
  /** The cover of the camera, the old battery out, the new one in, the cover shut. */
  batterySwap(s:Settings){this.one('latch',s.effects,{v:.3,rate:1.5});this.one('pick',s.effects,{v:.16,at:.36});this.one('type',s.effects,{v:.4,rate:.8,at:.72});this.one('latch',s.effects,{v:.34,rate:1.3,at:.98});}
  private introBus?:GainNode;
  private film?:AudioBuffer;
  /** The whole sound of the opening, mixed from recordings (scripts/audio/trailer.py); without it the film is silent. */
  async prepareIntroAudio(base=''){
    const ctx=this.context;if(!ctx||this.film)return;
    try{const r=await fetch(`${base}assets/loop/audio/film-1.mp3`);if(r.ok)this.film=await ctx.decodeAudioData(await r.arrayBuffer());}catch{/* the film is silent */}
  }
  /** The sound of the opening runs by the audio clock, and the picture follows it. */
  private introT0=-1;
  /** seconds into the opening by the audio clock (-1 when it is not playing): the picture follows this, so a stalled frame can never put the sound ahead of it */
  introClock(){return this.context&&this.context.state==='running'&&this.introT0>=0?this.context.currentTime-this.introT0:-1;}
  intro(s:Settings,from=0){
    const ctx=this.context,master=this.master;if(!ctx||!master)return;
    this.stopIntro();const bus=this.introBus=ctx.createGain();bus.gain.value=Math.max(.05,s.effects/.8);bus.connect(master);this.introT0=ctx.currentTime-from;
    if(!this.film||from>=this.film.duration)return;
    const src=ctx.createBufferSource();src.buffer=this.film;src.connect(bus);src.start(ctx.currentTime,Math.max(0,from));src.onended=()=>{if(this.introBus===bus){this.introBus=undefined;this.introT0=-1;}bus.disconnect();};
  }
  /** the film is over and will not be shown again soon: its sound takes twenty megabytes; the last step is still heard */
  forgetIntro(){this.film=undefined;}
  stopIntro(){
    this.introT0=-1;
    const bus=this.introBus,ctx=this.context;
    if(!bus||!ctx)return;
    bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setTargetAtTime(0,ctx.currentTime,.05);
    window.setTimeout(()=>bus.disconnect(),600);this.introBus=undefined;
  }
  dispose(){void this.context?.close();this.context=undefined;}
}
