/** The slide projector of the story: a running machine, a slide that changes. Cut from recordings of a real antique projector and a film camera (scripts/audio/projector.py). */
const FAN=[.05,9] as const,SLIDE=[[9.11,.7861],[9.9561,.7561]] as const,ON=[10.7722,1.6] as const,OFF=[12.4322,1.9] as const;
export class Projector{
  private buffer?:AudioBuffer;private fan?:AudioBufferSourceNode;private turn=0;private want=false;private readonly out:GainNode;
  constructor(private readonly ctx:AudioContext,to:AudioNode,level:number){
    this.out=ctx.createGain();this.out.gain.value=level;this.out.connect(to);
    void fetch('./assets/loop/start/projector.mp3').then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{this.buffer=b;if(this.want)this.run();}).catch(e=>console.warn('[100GATE] projector sounds',e));
  }
  private one([from,len]:readonly [number,number],v:number){
    if(!this.buffer||this.ctx.state==='closed')return;const s=this.ctx.createBufferSource(),g=this.ctx.createGain();s.buffer=this.buffer;s.playbackRate.value=.97+Math.random()*.06;g.gain.value=v;s.connect(g).connect(this.out);s.start(0,from,len);s.onended=()=>g.disconnect();
  }
  run(){
    this.want=true;if(!this.buffer||this.fan)return;this.one(ON,.5);
    const s=this.fan=this.ctx.createBufferSource(),g=this.ctx.createGain(),t=this.ctx.currentTime;s.buffer=this.buffer;s.loop=true;s.loopStart=FAN[0]+.03;s.loopEnd=FAN[0]+FAN[1]-.03;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.30,t+1.1);s.connect(g).connect(this.out);s.start(0,s.loopStart);
  }
  slide(){this.one(SLIDE[this.turn++%2]!,.75);}
  /** the machine goes out */
  stop(){this.want=false;if(this.fan){const t=this.ctx.currentTime;this.one(OFF,.45);this.out.gain.setTargetAtTime(this.out.gain.value,t,.01);this.fan.stop(t+.12);this.fan=undefined;}window.setTimeout(()=>this.out.disconnect(),2600);}
}
