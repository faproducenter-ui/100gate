// The reference pictures and the measurements of section 16: 12 places, both engines, three qualities, everything frozen.
// node scripts/loop/baseline.mjs <out dir> <site|lite> <low|medium|high> [weak|strong] [only=names]
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch,open} from './lib.mjs';
const [out,engine,quality,gpu='weak',only='']=process.argv.slice(2);mkdirSync(out,{recursive:true});
/** eye and target in the world */
const P={
  square:[[6.2,1.62,57.5],[2,2.2,20]],puddles:[[3,1.3,30],[2,0,20]],wheel:[[2,1.6,-8],[-9,9,-33]],institute:[[30,1.7,22],[54,5,4]],
  hall:[[50.2,2.2,2.2],[56,1.9,7]],corridor:[[55.8,2.2,-16],[55.8,1.9,20]],stairs:[[56.2,2.2,3.4],[60.5,3.6,1.5]],switch:[[58,2.2,-11],[61.5,1.5,-18]],
  control:[[58.6,5.35,-3.4],[55.2,4.6,-9]],tram:[[-34.5,1.8,-3.5],[-44,1.7,-9]],autodrome:[[12,1.7,-3],[23,1.2,-10]],gate:[[4,1.7,-50],[4,2.6,-65]],lecture:[[49.4,1.62,17.8],[52.8,1.45,9.5]]};
/** LAMP=1: with the camera lamp on */
const torch=process.env.LAMP?1:0;
const b=await launch(gpu),{page,errors}=await open(b,{query:engine==='lite'?'?engine=lite':'',quality});
const card=await page.evaluate(()=>{window.requestAnimationFrame=()=>0;const w=window.zone.w,g=w.r.getContext(),d=g.getExtension('WEBGL_debug_renderer_info');w.auto=1e9;w.wi=1;w.weather(0);for(let i=0;i<40;i++)w.weather(5);w.setPower(true,true);w.setFeeders?.([true,true,true],true);w.setScale(1);return g.getParameter(d.UNMASKED_RENDERER_WEBGL);});
await page.addStyleTag({content:'.ui{display:none!important}'});
const rows={};
for(const [name,[eye,to]] of Object.entries(P)){
  if(only&&!only.split(',').includes(name))continue;
  const r=await page.evaluate(([eye,to,torch])=>{
    const w=window.zone.w,g=w.r.getContext(),px=new Uint8Array(4);w.t=100;w.n=0;w.ex=undefined;w.first=true;
    const shot=c=>{c.position.set(...eye);c.lookAt(...to);},done=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);
    for(let i=0;i<30;i++){w.auto=1e9;w.render(1/60,{shot,fov:70,cut:i===0,torch});}done();
    const t=[];for(let i=0;i<36;i++){const a=performance.now();w.auto=1e9;w.render(1/60,{shot,fov:70,torch});done();t.push(performance.now()-a);}
    t.sort((x,y)=>x-y);const i=w.r.info;w.auto=1e9;w.render(1/60,{shot,fov:70,torch});
    window.__png=w.canvas.toDataURL('image/png');
    return{ms:+t[18].toFixed(1),worst:+t[34].toFixed(1),calls:i.render.calls,tris:i.render.triangles,textures:i.memory.textures,programs:i.programs.length};
  },[eye,to,torch]);
  rows[name]=r;writeFileSync(`${out}/${engine}-${quality}-${name}.png`,Buffer.from((await page.evaluate(()=>window.__png)).split(',')[1],'base64'));
}
const heap=await page.evaluate(()=>performance.memory?.usedJSHeapSize/1e6|0);
writeFileSync(`${out}/${engine}-${quality}-${gpu}.json`,JSON.stringify({card,engine,quality,gpu,size:'1280x720',heap,rows,errors},null,1));
console.log(engine,quality,card.slice(0,60),'heap',heap,'errors',errors.length,errors[0]??'');for(const n in rows)console.log(n.padEnd(10),JSON.stringify(rows[n]));
await b.close();
