// How loud a door is over the place it hangs in, heard from a metre: the handle, the hinge, the slam, each door kind by itself. Every one has to be 8 dB over the background.
// node scripts/loop/verify-door-sound.mjs [rounds]
import {launch,open} from './lib.mjs';import {taps} from './tape.mjs';
const b=await launch('strong'),old=b.newContext.bind(b);b.newContext=async o=>{const c=await old(o);await c.addInitScript(taps);return c};
const save={v:1,x:55.8,y:3.62,z:-2,yaw:0,pitch:0,items:['camera','switchKey'],taken:['switchKey','fuse'],read:[],doors:{switch:false,control:false},fuse:true,power:true,login:false,feeders:[false,false,false],line:false,gate:false,cut:false,arms:null,charge:100,light:false,ended:false};
const {page,errors}=await open(b,{save,width:640,height:360,quality:'low'});await page.getByTestId('iso-continue').click();await page.waitForFunction(()=>window.zone.state.mode==='play');await page.mouse.click(320,180);await page.waitForTimeout(2500);
const r=await page.evaluate(async rounds=>{const z=window.zone,w=z.w,{stream,contexts}=window.__sound(),m=window.__mix,src=m.createMediaStreamSource(stream);
  // the level by the clock of the mix, 20 ms at a time, with the hearing's own weight of low and high tones
  await m.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('lvl',class extends AudioWorkletProcessor{constructor(){super();this.e=0;this.n=0}process([i]){const a=i[0];if(a)for(let k=0;k<a.length;k++){let s=0;for(const c of i)s+=c[k]*c[k];this.e+=s/i.length;if(++this.n>=960){this.port.postMessage([currentTime,this.e/this.n]);this.e=this.n=0}}return true}})`],{type:'text/javascript'})));
  const hp=m.createBiquadFilter();hp.type='highpass';hp.frequency.value=200;const sh=m.createBiquadFilter();sh.type='highshelf';sh.frequency.value=1500;sh.gain.value=4;const n=new AudioWorkletNode(m,'lvl'),L=[];n.port.onmessage=e=>L.push(e.data);src.connect(hp).connect(sh).connect(n);
  const ev=[],was=w.inn.onDoor;w.inn.onDoor=(d,s)=>{ev.push([m.currentTime,d.id,!!d.metal,s]);was(d,s)};const wait=t=>new Promise(r=>setTimeout(r,t)),out=[];
  const say=(k,x)=>out.push([k,x]);
  for(const id of ['wood','switch']){const d=id==='wood'?w.inn.leaves.find(l=>!l.metal):w.inn.leaves.find(l=>l.id===id);
    for(let i=0;i<rounds;i++){d.set(0);const c=d.spec.yaw,o=d.o.position,at=(x,q)=>[o.x+x*Math.cos(c)+q*Math.sin(c),o.z-x*Math.sin(c)+q*Math.cos(c)],[X,Z]=at(.5,-1);w.pl.place(X,o.y+.01,Z,Math.atan2(X-at(.5,0)[0],Z-at(.5,0)[1]));await wait(1500);
      const t0=m.currentTime;await wait(900);const t1=m.currentTime;ev.length=0;d.open('player');await wait(1700);const e1=[...ev];ev.length=0;d.shut('player');await wait(1900);const all=[...e1,...ev];
      const bg=L.filter(l=>l[0]>t0&&l[0]<t1).map(l=>l[1]),B=bg.reduce((a,b)=>a+b,0)/bg.length;
      for(const [t,,,s] of all){const len=s==='move'?.9:.25,q=L.filter(l=>l[0]>t&&l[0]<t+len+.1).map(l=>l[1]).sort((a,b)=>b-a);if(!q.length)continue;/* the loud part: the best 100 ms, of the long hinge the best 300 */const k=Math.min(q.length,s==='move'?15:5),v=q.slice(0,k).reduce((a,b)=>a+b,0)/k;say((d.metal?'steel ':'wood ')+s,10*Math.log10(v/B))}
      say((d.metal?'steel ':'wood ')+'background dBFS',10*Math.log10(B))}}
  return{contexts,out}},+(process.argv[2]??3));
const by={};for(const [k,v] of r.out)(by[k]??=[]).push(v);let bad=0;console.log('audio contexts on the tape:',r.contexts);
for(const [k,v] of Object.entries(by)){const m=v.reduce((a,b)=>a+b,0)/v.length,min=Math.min(...v),need=/ (handle|move|shut)$/.test(k);if(need&&min<8)bad++;console.log(need?min<8?'LOW ':'OK  ':'    ',k.padEnd(24),m.toFixed(1),'dB, least',min.toFixed(1));}
await b.close();console.log(bad?bad+' TOO QUIET':'ALL OK',errors.slice(0,2));process.exit(bad?1:0);
