import spans from './clips.json';
/** The recordings of the shifts (scripts/audio/shift1.py) and the voices, one file for each line. A file that has not come is only missing: what is said is written on the screen as well. */
export type Clip=keyof typeof spans;
type Out={ctx:AudioContext;to:AudioNode};
export type ClipShot={v?:number;rate?:number;at?:number;lp?:number;take?:number;loose?:number};
const takes=spans as unknown as Record<string,[number,number][]>;
export class Clips{
  private buffer?:AudioBuffer;private voices=new Map<string,Promise<AudioBuffer|undefined>>();private last:Record<string,number>={};private speaking?:AudioBufferSourceNode;private loops=new Map<string,{g:GainNode;s:AudioBufferSourceNode}>();
  constructor(private readonly out:Out,private readonly place:(p:{x:number;y:number;z:number})=>AudioNode){
    void this.get('./assets/loop/audio/shift-1.mp3').then(b=>{this.buffer=b;});
  }
  private get(url:string){return fetch(url).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();}).then(b=>this.out.ctx.decodeAudioData(b)).catch(e=>{console.warn('[100GATE] sound',url,String(e));return undefined;});}
  play(name:Clip,{v=1,rate=1,at=0,lp=0,take,loose=1}:ClipShot={},from?:{x:number;y:number;z:number}){
    const {ctx,to}=this.out,list=takes[name]!;if(!this.buffer||ctx.state!=='running')return;
    let i=take??Math.floor(Math.random()*list.length);if(take===undefined&&list.length>1&&this.last[name]===i)i=(i+1)%list.length;this.last[name]=i;
    const [a,len]=list[i]!,s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=this.buffer;s.playbackRate.value=rate*(1+(Math.random()-.5)*.08*loose);g.gain.value=v*(1+(Math.random()-.5)*.2*loose);
    let q:AudioNode=s;if(lp){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;q=s.connect(f);}
    q.connect(g).connect(from?this.place(from):to);s.start(ctx.currentTime+at,a,len);s.onended=()=>g.disconnect();
  }
  /** a bed that goes on: 0 stops it */
  bed(name:Clip,v:number){
    const {ctx,to}=this.out,l=this.loops.get(name);if(l){l.g.gain.setTargetAtTime(v,ctx.currentTime,.25);return;}if(!v||!this.buffer)return;
    const [a,len]=takes[name]![0]!,s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=this.buffer;s.loop=true;s.loopStart=a+.05;s.loopEnd=a+len-.05;g.gain.value=0;s.connect(g).connect(to);s.start(0,a+.05);g.gain.setTargetAtTime(v,ctx.currentTime,.25);this.loops.set(name,{g,s});
  }
  /** brings a line before it is needed */
  fetchVoice(id:string){let p=this.voices.get(id);if(!p)this.voices.set(id,p=this.get(`./assets/loop/audio/voice/${id}.mp3`));return p;}
  /** says a line; one voice at a time */
  async say(id:string,v:number,from?:{x:number;y:number;z:number}){
    const b=await this.fetchVoice(id),{ctx,to}=this.out;if(!b||ctx.state!=='running')return;try{this.speaking?.stop();}catch{/* has ended */}
    const s=this.speaking=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=v;s.connect(g).connect(from?this.place(from):to);s.start();s.onended=()=>g.disconnect();
  }
}
