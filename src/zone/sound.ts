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
  private texture?:AudioBuffer;
  async unlock(){
    if(!this.context){
      const ctx=this.context=new AudioContext();
      this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination);
      this.room=ctx.createGain();this.room.gain.value=0;this.room.connect(this.master);
      this.hum=ctx.createGain();this.hum.gain.value=0;this.hum.connect(this.room);
      // the transformer behind the wall: a recorded coil (scripts/audio/shift1.py), eight seconds that go round
      void fetch('./assets/loop/audio/shift-1.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>{const [a,len]=clips.hum[0]!,s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=a!+.05;s.loopEnd=a!+len!-.05;s.connect(this.hum!);s.start(0,a!+.05);}).catch(()=>{});
      this.texture=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const n=this.texture.getChannelData(0);for(let i=0;i<n.length;i++)n[i]=Math.random()*2-1;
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
  private one(name:string,level:number,o:Shot={}){if(this.context&&this.master)shot(this.context,this.master,name,{...o,v:(o.v??1)*level});}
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
  private introBuf:Record<string,AudioBuffer>={};
  /** Real recordings for the opening (CC0, OpenGameArt; see CREDITS.md): loaded once, decoded, kept. Missing files fall back to the synthesized sounds. */
  async prepareIntroAudio(base=''){
    const ctx=this.context;
    if(!ctx)return;
    await Promise.all(['rain','engine','crash','heart','gravel','dooropen','doorclose'].map(async n=>{
      if(this.introBuf[n])return;
      try{const r=await fetch(`${base}assets/iso/trailer-audio/${n}.mp3`);if(!r.ok)return;this.introBuf[n]=await ctx.decodeAudioData(await r.arrayBuffer());}catch{/* keep the synthesized fallback */}
    }));
  }
  /** The sound of the opening, scheduled against the audio clock so it stays in step with the picture (30 s, see intro.ts). */
  private introT0=-1;
  /** seconds into the opening by the audio clock (-1 when it is not playing): the picture follows this, so a stalled frame can never put the sound ahead of it */
  introClock(){return this.context&&this.context.state==='running'&&this.introT0>=0?this.context.currentTime-this.introT0:-1;}
  intro(s:Settings,from=0,crash=12.1){
    const C=crash;
    const ctx=this.context,master=this.master,tex=this.texture;
    if(!ctx||!master||!tex)return;
    this.stopIntro();
    const bus=this.introBus=ctx.createGain();bus.gain.value=Math.max(.05,s.effects*1.3);bus.connect(master);
    const t0=ctx.currentTime-from;this.introT0=t0;const at=(t:number)=>Math.max(ctx.currentTime,t0+t);
    const noise=(start:number,len:number,type:BiquadFilterType,f0:number,f1:number,q:number,gain:(g:GainNode)=>void)=>{
      if(start+len<ctx.currentTime)return;
      const src=ctx.createBufferSource();src.buffer=tex;src.loop=true;
      const fl=ctx.createBiquadFilter();fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f0,at(start));fl.frequency.linearRampToValueAtTime(f1,at(start+len));
      const g=ctx.createGain();g.gain.value=0;gain(g);src.connect(fl).connect(g).connect(bus);
      src.start(at(start),Math.random()*1.5);src.stop(at(start+len+.1));
    };
    const tone=(type:OscillatorType,f0:number,f1:number,start:number,len:number,gain:(g:GainNode)=>void,lp=0)=>{
      if(start+len<ctx.currentTime)return;
      const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,at(start));o.frequency.linearRampToValueAtTime(f1,at(start+len));
      const g=ctx.createGain();g.gain.value=0;gain(g);
      if(lp){const fl=ctx.createBiquadFilter();fl.type='lowpass';fl.frequency.value=lp;o.connect(fl).connect(g);}else o.connect(g);
      g.connect(bus);o.start(at(start));o.stop(at(start+len+.1));
    };
    const env=(pts:[number,number][])=>(g:GainNode)=>{g.gain.setValueAtTime(0,at(pts[0]![0]));for(const [t,v] of pts)g.gain.linearRampToValueAtTime(v,at(t));};
    const B=this.introBuf;
    /** play a recording: when, gain, rate, optional loop until `until`, filter, slice of the file */
    const sample=(name:string,when:number,gain:number,opt:{rate?:number;until?:number;lp?:number;hp?:number;offset?:number;dur?:number;fadeIn?:number;fadeOut?:number}={})=>{
      const buf=B[name];if(!buf)return false;
      const end=opt.until??when+(opt.dur??buf.duration)/(opt.rate??1);
      if(end<ctx.currentTime-t0)return true;
      const src=ctx.createBufferSource();src.buffer=buf;src.playbackRate.value=opt.rate??1;
      if(opt.until!==undefined)src.loop=true;
      const g=ctx.createGain();g.gain.setValueAtTime(0,at(when));
      g.gain.linearRampToValueAtTime(gain,at(when+(opt.fadeIn??.02)));
      g.gain.setValueAtTime(gain,at(Math.max(when+.03,end-(opt.fadeOut??.05))));g.gain.linearRampToValueAtTime(0,at(end));
      let node:AudioNode=src;
      if(opt.lp){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=opt.lp;node.connect(f);node=f;}
      if(opt.hp){const f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=opt.hp;node.connect(f);node=f;}
      node.connect(g).connect(bus);
      src.start(at(when),opt.offset??0,opt.until!==undefined?undefined:opt.dur);src.stop(at(end)+.05);
      return true;
    };
    // the rain: all the way through, muffled by the roof while we are in the car, open air after we get out
    sample('rain',0,1.0,{until:6.65,fadeIn:1.5,fadeOut:.1});
    sample('rain',6.6,.85,{until:19.6,lp:2600,fadeIn:.1,fadeOut:.6});
    // the car goes past the roadside camera: a rush of air and spray
    noise(4.2,2.4,'bandpass',420,1500,.8,env([[4.2,0],[5.45,.10],[5.7,.26],[6.0,.1],[6.6,0]]));
    sample('rain',19.5,1.1,{until:30,fadeIn:1.2,fadeOut:1.2});
    // the engine, a real recording slowed down and darkened, the revs follow the braking
    sample('engine',0.3,.42,{rate:.58,until:C-.1,lp:520,fadeIn:1.2,fadeOut:.12});
    // the drive: engine, road, the tyres screaming when it brakes
    tone('sawtooth',46,54,0,C-1.1,env([[0,0],[1.2,.09],[C-1.1,.12]]),240);
    tone('sawtooth',54,40,C-1.1,1.5,env([[C-1.1,.12],[C-.05,.1],[C+.05,0]]),240);
    tone('triangle',92,108,0,C-1.1,env([[0,0],[1.2,.035],[C-1.1,.05]]),400);
    noise(0,C+.1,'lowpass',700,900,.7,env([[0,0],[1.4,.07],[11,.1],[C,.1],[C+.1,0]]));
    noise(C-.42,.5,'bandpass',1900,1150,9,env([[C-.42,0],[C-.3,.13],[C-.04,.16],[C+.03,0]]));
    // the other driver leans on the horn, too late
    for(const [f,v] of [[402,.05],[506,.04]] as const)tone('sawtooth',f,f*1.03,C-.95,1.0,env([[C-.95,0],[C-.90,v*.6],[C-.1,v],[C+.02,v],[C+.05,0]]),1500);
    // the impact: a blow, glass, then everything stops
    if(!sample('crash',C,.85,{fadeOut:.4})){
    noise(C,.7,'lowpass',2600,300,.5,env([[C,.0],[C+.02,.95],[C+.7,0]]));
    tone('sine',70,28,C,.9,env([[C,0],[C+.03,.9],[C+.9,0]]));
    }
    tone('sine',62,30,C,1.1,env([[C,0],[C+.03,.5],[C+1.1,0]]));
    if(!B.crash)for(let i=0;i<9;i++)noise(C+.1+i*.05+Math.random()*.1,.12,'highpass',5200,6500,.6,env([[C+.1+i*.05,0],[C+.12+i*.05,.16],[C+.22+i*.05,0]]));
    // the ringing in the ears, fading while the heart beats
    tone('sine',3150,3100,C+.1,8.5,env([[C+.1,0],[C+.2,.075],[16,.05],[21.2,0]]));
    tone('sine',4210,4180,C+.1,6,env([[C+.1,0],[C+.2,.03],[17,.012],[18.7,0]]));
    for(let k=0;k<(B.heart?0:7);k++){const b=C+.9+k*.92,v=.34*(1-k*.08);
      tone('sine',60,38,b,.2,env([[b,0],[b+.03,v],[b+.18,0]]));tone('sine',52,34,b+.26,.2,env([[b+.26,0],[b+.29,v*.7],[b+.44,0]]));}
    sample('heart',C+.9,2.4,{until:19.4,fadeIn:.6,fadeOut:1.2,lp:900});
    // the forest at night, muffled at first
    noise(15.6,14.5,'bandpass',420,700,.7,env([[15.6,0],[19,.035],[28.5,.05],[30,0]]));
    noise(15.8,14,'highpass',4500,5200,.5,env([[15.8,0],[20,.008],[29,.01],[30,0]]));
    // the door, the steps along the car
    if(!sample('dooropen',19.3,.75,{lp:3500}))tone('sawtooth',170,255,19.35,.9,env([[19.35,0],[19.6,.05],[20.1,.04],[20.25,0]]),600);
    let stepN=0;
    const step=(t:number,v:number)=>{const k=stepN++;if(!sample('gravel',t,2.0+.7*Math.random(),{rate:.92+.16*Math.random(),offset:(k%2)*.34,dur:.32,fadeIn:.004,fadeOut:.1}))noise(t,.2,'lowpass',2600,900,.9,env([[t,0],[t+.015,v],[t+.2,0]]));};
    for(let t=20;t<22.7;t+=.56)step(t,.2);
    // the trunk: latch, hinge, the bag
    noise(22.7,.08,'bandpass',3200,3200,3,env([[22.7,0],[22.72,.2],[22.78,0]]));
    sample('dooropen',22.8,.7,{rate:.62,lp:2200});
    tone('sawtooth',130,330,22.85,1.5,env([[22.85,0],[23.3,.045],[24.2,.05],[24.4,0]]),500);
    noise(24.3,1.25,'bandpass',3000,2200,1.2,env([[24.3,0],[24.45,.07],[24.7,.02],[24.9,.09],[25.2,.03],[25.55,0]]));
    tone('sine',90,50,25.05,.25,env([[25.05,0],[25.07,.2],[25.3,0]]));
    for(let t=26.6;t<29.3;t+=.52)step(t,.2);
    bus.gain.setValueAtTime(bus.gain.value,at(28.8));bus.gain.linearRampToValueAtTime(0,at(30));
  }
  stopIntro(){
    this.introT0=-1;
    const bus=this.introBus,ctx=this.context;
    if(!bus||!ctx)return;
    bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setTargetAtTime(0,ctx.currentTime,.05);
    window.setTimeout(()=>bus.disconnect(),600);this.introBus=undefined;
  }
  dispose(){void this.context?.close();this.context=undefined;}
}
