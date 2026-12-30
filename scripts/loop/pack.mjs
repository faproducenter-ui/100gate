// Makes a model several times smaller (its pictures stay as they are): normals and colours as bytes, places rounded to 0.05 mm, everything packed with meshopt.
// node scripts/loop/pack.mjs public/assets/loop/props/doors.glb
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptEncoder as E} from 'meshoptimizer';
await E.ready;
for(const file of process.argv.slice(2)){
const b=readFileSync(file),jl=b.readUInt32LE(12),J=JSON.parse(b.subarray(20,20+jl)),bin=b.subarray(20+jl+8);
if(J.extensionsUsed?.includes('EXT_meshopt_compression')){console.log(file,'packed already');continue;}
const parts=[],views=[];let at=0,full=0;
const add=(data,count,stride,mode,target)=>{const pad=(4-data.length%4)%4;views.push({buffer:1,byteOffset:full,byteLength:count*stride,...(mode==='ATTRIBUTES'?{byteStride:stride}:{}),target,extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:at,byteLength:data.length,byteStride:stride,count,mode}}});parts.push(Buffer.from(data),Buffer.alloc(pad));at+=data.length+pad;full+=Math.ceil(count*stride/4)*4;return views.length-1;};
const N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4},T={5120:[Int8Array,1],5121:[Uint8Array,1],5123:[Uint16Array,2],5125:[Uint32Array,4],5126:[Float32Array,4]};
const read=a=>{const v=J.bufferViews[a.bufferView],n=N[a.type],[A,s]=T[a.componentType],out=new A(a.count*n),st=v.byteStride||n*s,o=(v.byteOffset||0)+(a.byteOffset||0);for(let i=0;i<a.count;i++)for(let k=0;k<n;k++){const p=o+i*st+k*s;out[i*n+k]=s===1?bin.readUInt8(p):s===2?bin.readUInt16LE(p):a.componentType===5126?bin.readFloatLE(p):bin.readUInt32LE(p);}return out;};
/** floats whose last bits say nothing are cut off: they pack well */
const round=(f,step)=>{const u=new Uint32Array(1),g=new Float32Array(u.buffer);return Float32Array.from(f,x=>{const keep=Math.max(0,Math.min(23,Math.ceil(Math.log2(Math.max(Math.abs(x),step)/step))));g[0]=x;const d=23-keep;if(d>0)u[0]=(u[0]+(1<<(d-1))>>>d<<d)>>>0;return g[0];});};
for(const m of J.meshes)for(const p of m.primitives){
  let ix=Uint32Array.from(read(J.accessors[p.indices]));const names=Object.keys(p.attributes),count=J.accessors[p.attributes.POSITION].count,[re,uniq]=E.reorderMesh(ix,true,true),src={};
  for(const n of names)src[n]=read(J.accessors[p.attributes[n]]);
  for(const n of names){
    const acc=J.accessors[p.attributes[n]],k=N[acc.type],q=new src[n].constructor(uniq*k);for(let i=0;i<count;i++)if(re[i]!==0xffffffff)for(let c=0;c<k;c++)q[re[i]*k+c]=src[n][i*k+c];
    let raw,stride;
    if(n==='NORMAL'){raw=new Int8Array(uniq*4);for(let i=0;i<uniq;i++)for(let c=0;c<3;c++)raw[i*4+c]=Math.round(q[i*3+c]*127);stride=4;Object.assign(acc,{componentType:5120,normalized:true});}
    else if(n.startsWith('COLOR')){const top=acc.componentType===5123?65535:acc.componentType===5121?255:1;raw=new Uint8Array(uniq*4);for(let i=0;i<uniq;i++)for(let c=0;c<4;c++)raw[i*4+c]=c<k?Math.round(q[i*k+c]/top*255):255;stride=4;Object.assign(acc,{componentType:5121,normalized:true,type:'VEC4'});}
    else{const f=round(q,n==='POSITION'?.00005:.0001);raw=new Uint8Array(f.buffer);stride=k*4;if(n==='POSITION'){acc.min=[9,9,9].map((_,c)=>Math.min(...Array.from({length:uniq},(_,i)=>f[i*3+c])));acc.max=[0,0,0].map((_,c)=>Math.max(...Array.from({length:uniq},(_,i)=>f[i*3+c])));}}
    acc.count=uniq;delete acc.byteOffset;acc.bufferView=add(E.encodeGltfBuffer(new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength),uniq,stride,'ATTRIBUTES'),uniq,stride,'ATTRIBUTES',34962);
  }
  // shapes the mesh can take (a finger lifted): differences, in the same order as the points
  for(const t of p.targets||[])for(const n of Object.keys(t)){const acc=J.accessors[t[n]],d=read(acc),q=new Float32Array(uniq*3);for(let i=0;i<count;i++)if(re[i]!==0xffffffff)for(let c=0;c<3;c++)q[re[i]*3+c]=d[i*3+c];const f=round(q,.00002),raw=new Uint8Array(f.buffer);if(n==='POSITION'){acc.min=[0,1,2].map(c=>f.reduce((m,v,i)=>i%3===c?Math.min(m,v):m,9));acc.max=[0,1,2].map(c=>f.reduce((m,v,i)=>i%3===c?Math.max(m,v):m,-9));}acc.count=uniq;delete acc.byteOffset;acc.bufferView=add(E.encodeGltfBuffer(raw,uniq,12,'ATTRIBUTES'),uniq,12,'ATTRIBUTES',34962);}
  const a=J.accessors[p.indices],small=uniq<65535,o=small?Uint16Array.from(ix):ix;Object.assign(a,{componentType:small?5123:5125});delete a.byteOffset;a.bufferView=add(E.encodeGltfBuffer(new Uint8Array(o.buffer),o.length,small?2:4,'TRIANGLES'),o.length,small?2:4,'TRIANGLES',34963);
}
for(const im of J.images||[]){const v=J.bufferViews[im.bufferView],d=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),pad=(4-d.length%4)%4;views.push({buffer:0,byteOffset:at,byteLength:d.length});im.bufferView=views.length-1;parts.push(Buffer.from(d),Buffer.alloc(pad));at+=d.length+pad;}
J.bufferViews=views;J.buffers=[{byteLength:at},{byteLength:full,extensions:{EXT_meshopt_compression:{fallback:true}}}];
J.extensionsUsed=[...new Set([...(J.extensionsUsed||[]),'EXT_meshopt_compression','KHR_mesh_quantization'])];J.extensionsRequired=[...new Set([...(J.extensionsRequired||[]),'EXT_meshopt_compression','KHR_mesh_quantization'])];
let js=Buffer.from(JSON.stringify(J));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);const body=Buffer.concat(parts),h=Buffer.alloc(20),c=Buffer.alloc(8);
h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(20+js.length+8+body.length,8);h.writeUInt32LE(js.length,12);h.writeUInt32LE(0x4e4f534a,16);c.writeUInt32LE(body.length,0);c.writeUInt32LE(0x004e4942,4);
writeFileSync(file,Buffer.concat([h,js,c,body]));console.log(file,(b.length/1024).toFixed(0),'->',((28+js.length+body.length)/1024).toFixed(0),'KB');
}
