// The other way round from pack.mjs: opens a glb packed with meshopt, so that Blender can read it. node scripts/loop/unpack.mjs <in.glb> <out.glb>
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptDecoder as D} from 'meshoptimizer';
await D.ready;
const [from,to]=process.argv.slice(2),b=readFileSync(from),jl=b.readUInt32LE(12),J=JSON.parse(b.subarray(20,20+jl)),bin=b.subarray(20+jl+8),parts=[];let at=0;
J.bufferViews=(J.bufferViews??[]).map(v=>{
  const x=v.extensions?.EXT_meshopt_compression;let d;
  if(x){d=new Uint8Array(x.count*x.byteStride);D.decodeGltfBuffer(d,x.count,x.byteStride,bin.subarray(x.byteOffset??0,(x.byteOffset??0)+x.byteLength),x.mode,x.filter);}
  else d=bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);
  const out={...v,buffer:0,byteOffset:at,byteLength:d.length};delete out.extensions;const pad=(4-d.length%4)%4;parts.push(Buffer.from(d),Buffer.alloc(pad));at+=d.length+pad;return out;
});
J.buffers=[{byteLength:at}];for(const k of ['extensionsUsed','extensionsRequired'])if(J[k])J[k]=J[k].filter(e=>e!=='EXT_meshopt_compression');
let js=Buffer.from(JSON.stringify(J));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);const h=Buffer.alloc(20),c=Buffer.alloc(8);
h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+at,8);h.writeUInt32LE(js.length,12);h.writeUInt32LE(0x4e4f534a,16);c.writeUInt32LE(at,0);c.writeUInt32LE(0x004e4942,4);
writeFileSync(to,Buffer.concat([h,js,c,...parts]));console.log(to,((28+js.length+at)/1e6).toFixed(1),'MB',JSON.stringify(J.extensionsUsed??[]));
