import first from './clips.json';
import beasts from './beasts.json';
import device from './device.json';
import camera from './camera.json';
/** ?2: a question asked before the file was published is remembered with its «not found» for hours; another address is another question.
 * The recordings of the shifts (scripts/audio/shift1.py, beasts.py) and the voices, one file for each line. A file that has not come is only missing: what is said is written on the screen as well. */
export type Clip=keyof typeof first|keyof typeof beasts|keyof typeof device|keyof typeof camera;
type Out={ctx:AudioContext;to:AudioNode};
export type ClipShot={v?:number;rate?:number;at?:number;lp?:number;take?:number;loose?:number};
const takes={...first,...beasts,...device,...camera} as unknown as Record<string,[number,number][]>;
export class Clips{
  private bank:Partial<Record<'shift-1'|'beasts-1'|'device-1'|'camera-1',AudioBuffer>>={};private voices=new Map<string,Promise<AudioBuffer|undefined>>();private last:Record<string,number>={};private speaking?:AudioBufferSourceNode;private loops=new Map<string,{g:GainNode;s:AudioBufferSourceNode}>();
  constructor(private readonly out:Out,private readonly place:(p:{x:number;y:number;z:number})=>AudioNode){
<<<<<<< HEAD
    for(const k of ['shift-1','beasts-1','device-1','camera-1'] as const)void this.get(`./assets/loop/audio/${k}.mp3`).then(b=>{this.bank[k]=b;});
=======
    for(const k of ['shift-1','beasts-1','device-1'] as const)void this.get(`./assets/loop/audio/${k}.mp3${k==='shift-1'?'?2':''}`).then(b=>{this.bank[k]=b;});
>>>>>>> 83d2db1d87602be8df11844862d78f91a4f32a6a
  }
  private get(url:string){return fetch(url).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer();}).then(b=>this.out.ctx.decodeAudioData(b)).catch(e=>{console.warn('[100GATE] sound',url,String(e));return undefined;});}
  private of(name:Clip){return this.bank[name in beasts?'beasts-1':name in device?'device-1':name in camera?'camera-1':'shift-1'];}
  play(name:Clip,{v=1,rate=1,at=0,lp=0,take,loose=1}:ClipShot={},from?:{x:number;y:number;z:number}){
    const {ctx,to}=this.out,list=takes[name]!,buffer=this.of(name);if(!buffer||ctx.state!=='running')return;
    let i=take??Math.floor(Math.random()*list.length);if(take===undefined&&list.length>1&&this.last[name]===i)i=(i+1)%list.length;this.last[name]=i;
    const [a,len]=list[i]!,s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buffer;s.playbackRate.value=rate*(1+(Math.random()-.5)*.08*loose);g.gain.value=v*(1+(Math.random()-.5)*.2*loose);
    let q:AudioNode=s;if(lp){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;q=s.connect(f);}
    q.connect(g).connect(from?this.place(from):to);s.start(ctx.currentTime+at,a,len);s.onended=()=>g.disconnect();return s;
  }
  /** as play, but the caller can stop it */
  async playing(name:Clip,o:ClipShot,from?:{x:number;y:number;z:number}){return this.play(name,o,from);}
  /** a bed that goes on: 0 stops it */
  bed(name:Clip,v:number){
    const {ctx,to}=this.out,l=this.loops.get(name);if(l){l.g.gain.setTargetAtTime(v,ctx.currentTime,.25);return;}const buffer=this.of(name);if(!v||!buffer)return;
    const [a,len]=takes[name]![0]!,s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buffer;s.loop=true;s.loopStart=a+.05;s.loopEnd=a+len-.05;g.gain.value=0;s.connect(g).connect(to);s.start(0,a+.05);g.gain.setTargetAtTime(v,ctx.currentTime,.25);this.loops.set(name,{g,s});
  }
  /** brings a line before it is needed */
  fetchVoice(id:string){let p=this.voices.get(id);if(!p)this.voices.set(id,p=this.get(`./assets/loop/audio/voice/${id}.mp3`));return p;}
  /** says a line; one voice at a time */
  async say(id:string,v:number,from?:{x:number;y:number;z:number}){
    const b=await this.fetchVoice(id),{ctx,to}=this.out;if(!b||ctx.state!=='running')return;try{this.speaking?.stop();}catch{/* has ended */}
    const s=this.speaking=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;g.gain.value=v;s.connect(g).connect(from?this.place(from):to);s.start();s.onended=()=>g.disconnect();
  }
}
