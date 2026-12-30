// The rooms as they stand now, for the count of the light: node scripts/loop/light-export.mjs <out.bin.gz>. The dev server must be running.
import {writeFileSync} from 'node:fs';import {gzipSync} from 'node:zlib';import {launch,open} from './lib.mjs';
const out=process.argv[2]??'light-scene.bin.gz',b=await launch('strong');
const ctx=b.newContext.bind(b);b.newContext=async o=>{const c=await ctx(o);await c.addInitScript(()=>{window.__light=true;});return c;};
const {page,errors}=await open(b,{quality:'low'});
const r=await page.evaluate(async()=>{const L=window.__light,b64=a=>new Promise(q=>{const f=new FileReader();f.onload=()=>q(f.result.split(',')[1]);f.readAsDataURL(new Blob([a]));});
  // half a millimetre is enough for what only stands in the way of the light
  const lo=[40,-.6,-4],q=new Int16Array(L.pos.length);for(let i=0;i<q.length;i++)q[i]=Math.max(-32768,Math.min(32767,Math.round((L.pos[i]-lo[i%3])*800)));
  return{head:{...L.head,lo,step:1/800,tris:L.tri.length,lit:L.lmPos.length/9},parts:[await b64(q),await b64(L.tri),await b64(L.lmPos),await b64(L.lmUv)]};});
const head=Buffer.from(JSON.stringify(r.head)),len=Buffer.alloc(4);len.writeUInt32LE(head.length);
const raw=Buffer.concat([len,head,...r.parts.map(p=>Buffer.from(p,'base64'))]),gz=gzipSync(raw,{level:9});writeFileSync(out,gz);
const top=Object.entries(r.head.left).sort((a,b)=>b[1]-a[1]).slice(0,14);
console.log('hash',r.head.hash,'triangles',r.head.tris,'on the map',r.head.lit,'MB',(raw.length/1e6).toFixed(1),(gz.length/1e6).toFixed(2),'errors',errors.length,errors[0]?.slice(0,500)??'');console.log(JSON.stringify(top));
await b.close();
