// Recordings only (../bank.ts, recorded weather); what is computed here is the echo of the rooms
import {loadBank,shot} from '../bank';
export class Sound{
 constructor(){/* 0..1: how far away the world sounds */this.muffle=0;const A=this.a=new AudioContext;this.m=A.createGain();this.m.gain.value=0;const cp=A.createDynamicsCompressor();cp.threshold.value=-14;this.m.connect(cp).connect(A.destination);
  const ir=A.createBuffer(2,A.sampleRate*1.7,A.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let p=0;for(let i=0;i<d.length;i++){const t=i/A.sampleRate;p+=((Math.random()*2-1)-p)*(.75*Math.exp(-t*2.2)+.08);d[i]=p*Math.exp(-t*4.2)}}this.rev=A.createConvolver();this.rev.buffer=ir;this.rg=A.createGain();this.rg.gain.value=0;this.rev.connect(this.rg).connect(this.m);
  this.out=A.createGain();this.outF=A.createBiquadFilter();this.outF.type='lowpass';this.outF.frequency.value=18000;this.out.connect(this.outF).connect(this.m);
  this.B={};void this.load();this.next={crow:4,creak:3,groan:14,far:20,tick:0}}
 async load(){const A=this.a;await Promise.all([loadBank(A),...['rain','forest','wind1','wind2'].map(async n=>{try{this.B[n]=await A.decodeAudioData(await(await fetch(`assets/zone/audio/${n}.mp3`)).arrayBuffer())}catch(e){console.warn('sound',n,e)}})]);this.beds={};for(const [n,x] of[['rain',1.2],['forest',1.5],['wind1',1.4],['wind2',1.4]])if(this.B[n])this.beds[n]=this.bed(this.B[n],x)}
 /** seamless loop: the tail is folded over the head */
 bed(b,x){const A=this.a,r=b.sampleRate,k=x*r|0,n=b.length-k,o=A.createBuffer(b.numberOfChannels,n,r);for(let c=0;c<b.numberOfChannels;c++){const s=b.getChannelData(c),d=o.getChannelData(c);for(let i=0;i<n;i++)d[i]=i<k?s[i]*Math.sin(i/k*1.5708)+s[n+i]*Math.cos(i/k*1.5708):s[i]}const s=A.createBufferSource();s.buffer=o;s.loop=true;const g=A.createGain();g.gain.value=0;s.connect(g).connect(this.out);s.start(0,Math.random()*o.duration);return{g,s}}
 /** one recording: into the air of the place, or into `dst` */
 play(name,v=1,o={},dst){if(!shot(this.a,dst||this.m,name,{...o,v}))return false;if(!dst&&this.wetRoom)shot(this.a,this.rev,name,{...o,v:v*.8});return true}
 /** a heavy door and sheet iron, played four times slower and rolling away */
 thunder(near){const v=near?.9:.35,f=near?900:320;this.play('boom',v,{rate:near?.24:.16,lp:f});this.play('sheet',near?.10:.03,{rate:.2,at:.1,lp:500});let t=.35;for(let i=0;i<5;i++){t+=.25+Math.random()*.8;this.play('boom',v*(.7-i*.11)*(.6+Math.random()*.6),{rate:.13+Math.random()*.06,at:t,lp:f*(.7-i*.1)})}}
 pan(pos){const p=this.a.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=5;p.rolloffFactor=1.1;p.positionX.value=pos.x;p.positionY.value=pos.y;p.positionZ.value=pos.z;p.connect(this.out);p.connect(this.rev);return p}
 listen(cam,f,u){const l=this.a.listener,p=cam.position;if(l.positionX){const t=this.a.currentTime;l.positionX.setTargetAtTime(p.x,t,.02);l.positionY.setTargetAtTime(p.y,t,.02);l.positionZ.setTargetAtTime(p.z,t,.02);l.forwardX.setTargetAtTime(f.x,t,.02);l.forwardY.setTargetAtTime(f.y,t,.02);l.forwardZ.setTargetAtTime(f.z,t,.02);l.upX.value=u.x;l.upY.value=u.y;l.upZ.value=u.z}}
 env(g,a,h,r,v){const t=this.a.currentTime;g.setValueAtTime(0,t);g.linearRampToValueAtTime(v,t+a);g.setValueAtTime(v,t+a+h);g.exponentialRampToValueAtTime(1e-4,t+a+h+r)}
 /** One footfall: the heel, the ground itself and what lies on it, each a recording. Running lands harder and lower. */
 step(sf,run,wet){const v=(run?1.5:1)*.8,r=run?.94:1,P=(n,k,o)=>this.play(n,k*v,{rate:r,...o});
  if(sf=='metal'){P('plate',.34);P('heel',.20)}
  else if(sf=='soft'){P(Math.random()<.6?'grass':'sand',.40);if(wet>.6)P('mud',.20);P('heel',.10,{lp:700})}
  else if(sf=='inside'){P('tile',.34);if(Math.random()<.45)P('grit',.10,{at:.02});if(Math.random()<.05)P('crack',.07)}
  else{P('hard',.36);P('heel',.16,{lp:2400});if(Math.random()<.5)P('grit',.08,{at:.015});if(wet>.45)P('water',.07*wet,{at:.01})}
  if(run)P('thud',.10,{lp:420})}
 splash(){this.play('water',.42);this.play('splash',.16)}
 land(v){const k=Math.min(1,v*.16);this.play('thud',.5*k,{lp:700});this.play('heel',.5*k)}
 /** cloth and breath of a jump */
 jump(){this.play('paper',.10,{rate:.6,lp:1300});this.play('heel',.12)}
 hit(pos,v,metal){const p=this.pan(pos);p.refDistance=2.5;this.play(metal?(v>1&&Math.random()<.5?'sheet':'mhit'):'whit',Math.min(1,v*.7),{rate:metal?.85:.95},p)}
 /** the bell of the telephone booth */
 ring(pos){const p=this.pan(pos);p.refDistance=3.2;p.rolloffFactor=.7;for(const at of[0,1.9])this.play('bell',.55,{at,loose:0},p)}
 at(pos,name,v=1,o={}){const p=this.pan(pos);p.refDistance=3;this.play(name,v,o,p)}
 /** Old iron moving: a recorded hinge played slow, the lower and longer the heavier the thing is. */
 creak(pos,v=.5,base=260,dur=1.4){const p=this.pan(pos),r=Math.max(.16,Math.min(1,base/470)),n=Math.max(1,Math.round(dur*r/.5));for(let i=0;i<n;i++)this.play('creak',v*(base<150?.9:.55),{rate:r*(1+.08*Math.sin(i*2.1)),at:i*.36/r,lp:900+base*7},p)}
 crow(pos){const p=this.pan(pos);p.refDistance=12;const n=1+Math.random()*3|0;for(let i=0;i<n;i++)this.play('crow',.8,{at:i*(.6+Math.random()*.15)},p)}
 update(dt,s){const t=this.a.currentTime,S=(p,v,k=.6)=>p.setTargetAtTime(v,t,k);const g=.55+.45*Math.sin(s.t*.31)*Math.sin(s.t*.113+1),b=this.beds||{};this.wetRoom=s.inside>.5;const B=(n,v)=>b[n]&&S(b[n].g.gain,v);B('rain',.56*Math.min(1,s.rain*1.4));B('forest',.10*(1-s.rain));B('wind1',.46*s.wind*(.3+g));B('wind2',.36*s.wind*s.wind*(1.3-g));S(this.outF.frequency,(s.inside>.5?1500:18000)*(1-(this.muffle??0)),.25);S(this.out.gain,s.inside>.5?.72:1,.25);S(this.rg.gain,s.inside>.5?.55:.05,.25);
  for(const k in this.next)this.next[k]-=dt;const R=Math.random;if(this.next.crow<0){this.next.crow=9+R()*24;const a=R()*6.28;this.crow({x:s.p.x+Math.cos(a)*(30+R()*40),y:14,z:s.p.z+Math.sin(a)*(30+R()*40)})}if(this.next.creak<0){this.next.creak=(3+R()*8)/(.4+s.wind);this.creak(R()<.55?{x:-8,y:12,z:-33}:{x:-26,y:2.2,z:8},.5+R()*.4,R()<.5?210:430,.9+R()*1.3)}if(this.next.groan<0){this.next.groan=20+R()*36;this.creak({x:-8,y:14,z:-33},1,95,3.6)}if(this.next.far<0){this.next.far=30+R()*50;const p=this.pan({x:s.p.x+40*(R()-.5),y:3,z:s.p.z-50});p.refDistance=9;this.play('fall',.5,{rate:.6,lp:600},p)}}}
