/** The keys of the recorder: what the menu sounds like. Cut from recordings of a real cassette deck and of handled tapes (scripts/audio/vcr.py). */
export type VcrKey='stop'|'play'|'step'|'pick';
const SPANS:Record<VcrKey,readonly (readonly [number,number])[]>={stop:[[.05,.9228]],play:[[1.0328,1.3985]],step:[[2.4913,.1251],[2.6764,.1179],[2.8543,.1112]],pick:[[3.0255,.1676]]};
const LOUD:Record<VcrKey,number>={stop:.85,play:.8,step:.20,pick:.42};
export class Vcr{
  private buffer?:AudioBuffer;private turn=0;private last=-1;
  constructor(private readonly ctx:AudioContext,private readonly out:AudioNode){
    void fetch('./assets/loop/ui/vcr.mp3').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{this.buffer=b;}).catch(e=>console.warn('[100GATE] menu sounds',e));
  }
  press(key:VcrKey,level:number){
    const {ctx,buffer}=this,t=ctx.currentTime;if(!buffer||ctx.state!=='running'||key==='step'&&t-this.last<.045)return;this.last=t;
    const list=SPANS[key],[from,len]=list[this.turn++%list.length]!,s=ctx.createBufferSource(),g=ctx.createGain();
    s.buffer=buffer;s.playbackRate.value=key==='step'?.97+Math.random()*.06:1;g.gain.value=LOUD[key]*level;s.connect(g).connect(this.out);s.start(t,from,len);s.onended=()=>g.disconnect();
  }
}
