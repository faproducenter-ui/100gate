// CC0 scans (Poly Haven) -> one small .glb each: fewer triangles, webp textures. Usage: node tools/zone/models.mjs <source game folder>
import fs from 'node:fs';import path from 'node:path';import {MeshoptSimplifier as MS} from 'meshoptimizer/simplifier';import {MeshoptEncoder as ME} from 'meshoptimizer/encoder';import {spawnSync} from 'node:child_process';
await MS.ready;await ME.ready;
const SRC=process.argv[2],TMP=process.argv[3],ONLY=process.argv[4]?new RegExp(process.argv[4]):/./;   // third argument: only the names that match, so that parts can run side by side
const P=(tris,size=512,keep)=>({tris,size,keep});
const LIST={rusted_wheel_rim_01:P(1500,512),SchoolDesk_01:P(1800,512),SchoolChair_01:P(1900,512),Television_01:P(1900,512),old_gas_mask:P(2600,512),can_rusted:P(700,256),concrete_road_barrier:P(1500,512),covered_car:P(6500,1024),
  dead_tree_trunk_02:P(7000,1024),tree_stump_01:P(4500,512),old_tyre:P(1800,512),Barrel_01:P(2000,512),trashbag:P(1800,512),metal_trash_can:P(2600,512),wheelchair_01:P(8000,512),utility_box_02:P(3500,512),
  standing_chalkboard_01:P(1900,512),wooden_crate_01:P(2600,512),book_encyclopedia_set_01:P(5200,512),vintage_suitcase:P(4200,512),
  grass_medium_01:P(9000,512,/tall_[abc]|mid_a/),grass_medium_02:P(5000,512,/_(c|e)$/),shrub_02:P(14000,512),shrub_03:P(5000,512,/_(a|b)$/),nettle_plant:P(9000,512,/tall/),dandelion_01:P(5000,512,/_(c|e)_/),weed_plant_02:P(4000,512,/_(b|c)_/),fern_02:P(4000,512,/_(a|b)$/)};
// props made for the game: painted by vertex colour, no textures
const PROPS={bumpers:P(14000),ferris:P(18000),pavilion:P(14000),play:P(9552),sedan:P(13000),street:P(8164),tram:P(17000)};
const ALL=[...Object.entries(LIST).map(([n,o])=>[n,o,path.join(SRC,'public/assets/models',n,n+'.gltf'),'public/assets/zone/models']),...Object.entries(PROPS).map(([n,o])=>[n,{...o,prop:true},path.join(SRC,'public/assets/props',n+'.glb'),'public/assets/zone/props'])].filter(a=>ONLY.test(a[0]));
const N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},B={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
for(const [name,o,file,OUT] of ALL){
  const dir=path.dirname(file);let j,bin;
  if(o.prop){const f=fs.readFileSync(file),L=f.readUInt32LE(12);j=JSON.parse(f.subarray(20,20+L));bin=f.subarray(28+L);}else{j=JSON.parse(fs.readFileSync(file));bin=fs.readFileSync(path.join(dir,j.buffers[0].uri));}
  const chunks=[];let at=0,raw=0;const views=[],accs=[];
  const push=b=>{const v={buffer:0,byteOffset:at,byteLength:b.length};views.push(v);chunks.push(b);at+=b.length;const pad=(4-at%4)%4;if(pad){chunks.push(Buffer.alloc(pad));at+=pad;}return views.length-1;};
  // geometry goes in packed (EXT_meshopt_compression); the unpacked size is only declared
  const pack=(b,count,stride,mode)=>{const e=Buffer.from(ME.encodeGltfBuffer(new Uint8Array(b),count,stride,mode));const i=push(e),v=views[i];views[i]={buffer:1,byteOffset:raw,byteLength:b.length,...(mode==='ATTRIBUTES'?{byteStride:stride}:{}),extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:v.byteOffset,byteLength:e.length,byteStride:stride,count,mode}}};raw+=b.length+(4-b.length%4)%4;return i;};
  const round={POSITION:4096,NORMAL:256,TEXCOORD_0:4096,TEXCOORD_1:128};
  const read=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],sz=N[a.type]*B[a.componentType],st=v.byteStride||sz,b0=(v.byteOffset||0)+(a.byteOffset||0),out=Buffer.alloc(a.count*sz);for(let k=0;k<a.count;k++)bin.copy(out,k*sz,b0+k*st,b0+k*st+sz);return{a,sz,out};};
  // only the meshes the game plants
  const used=new Set();j.nodes.forEach(n=>{if(n.mesh!==undefined&&(!o.keep||o.keep.test(n.name)))used.add(n.mesh);else if(n.mesh!==undefined)delete n.mesh;});
  let total=0;used.forEach(m=>j.meshes[m].primitives.forEach(p=>total+=j.accessors[p.indices].count/3));const f=Math.min(1,o.tris/total);let made=0;
  const map={},meshes=[];
  for(const m of used){const M=j.meshes[m];map[m]=meshes.length;
    const prims=M.primitives.map(p=>{
      const I=read(p.indices),ix=I.a.componentType===5125?new Uint32Array(I.out.buffer,I.out.byteOffset,I.a.count):Uint32Array.from(I.a.componentType===5123?new Uint16Array(I.out.buffer,I.out.byteOffset,I.a.count):I.out);
      const pos=read(p.attributes.POSITION),fp=new Float32Array(pos.out.buffer.slice(pos.out.byteOffset,pos.out.byteOffset+pos.out.length));
      let idx=Uint32Array.from(ix);if(f<1)idx=MS.simplify(idx,fp,3,Math.min(idx.length,Math.max(12,Math.floor(idx.length/3*f))*3),o.keep||/shrub/.test(name)?.2:.035,[])[0];
      made+=idx.length/3;const [remap,n]=MS.compactMesh(idx);
      const at2={};for(const [k,i] of Object.entries(p.attributes)){if(o.prop?/TANGENT/.test(k):/COLOR|TEXCOORD_1|TANGENT/.test(k))continue;const r=read(i),out=Buffer.alloc(n*r.sz);for(let v=0;v<r.a.count;v++)if(remap[v]!==0xffffffff)r.out.copy(out,remap[v]*r.sz,v*r.sz,(v+1)*r.sz);
        if(r.a.componentType===5126&&round[k]){const F=new Float32Array(out.buffer,out.byteOffset,out.length/4);for(let q=0;q<F.length;q++)F[q]=Math.round(F[q]*round[k])/round[k];}
        const acc={bufferView:pack(out,n,r.sz,'ATTRIBUTES'),componentType:r.a.componentType,count:n,type:r.a.type};if(r.a.normalized)acc.normalized=true;if(k==='POSITION'){const F=new Float32Array(out.buffer.slice(out.byteOffset,out.byteOffset+out.length)),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let q=0;q<F.length;q++){lo[q%3]=Math.min(lo[q%3],F[q]);hi[q%3]=Math.max(hi[q%3],F[q]);}acc.min=lo;acc.max=hi;}
        at2[k]=accs.push(acc)-1;}
      const small=n<65536,ib=Buffer.from((small?Uint16Array.from(idx):idx).buffer);
      return{attributes:at2,indices:accs.push({bufferView:pack(ib,idx.length,small?2:4,'TRIANGLES'),componentType:small?5123:5125,count:idx.length,type:'SCALAR'})-1,material:p.material};});
    meshes.push({name:M.name,primitives:prims});}
  j.nodes.forEach(n=>{if(n.mesh!==undefined)n.mesh=map[n.mesh];});
  // textures: colour, normal, roughness only
  const imgs=(j.images||[]).map((im,i)=>{const src=path.join(dir,im.uri),dst=path.join(TMP,name+i+'.webp'),nor=/_nor/.test(im.uri),arm=/_arm|_rough|_metal/.test(im.uri);const s=arm?Math.min(256,o.size):o.size;
    const r=spawnSync('ffmpeg',['-y','-v','error','-i',src,'-vf',`scale=${s}:${s}:flags=lanczos`,'-c:v','libwebp','-pix_fmt',/alpha|\.png$/.test(im.uri)?'bgra':'yuv420p','-quality',nor?'86':'80',dst]);if(r.status)throw new Error(String(r.stderr));return{bufferView:push(fs.readFileSync(dst)),mimeType:'image/webp'};});
  const textures=(j.textures||[]).map(t=>({sampler:t.sampler,extensions:{EXT_texture_webp:{source:t.source}}}));
  const out={asset:{version:'2.0',generator:'100GATE tools/zone/models.mjs'},extensionsUsed:['EXT_texture_webp','EXT_meshopt_compression'],extensionsRequired:['EXT_texture_webp','EXT_meshopt_compression'],scene:0,scenes:j.scenes,nodes:j.nodes,meshes,accessors:accs,bufferViews:views,buffers:[{byteLength:at},{byteLength:raw,extensions:{EXT_meshopt_compression:{fallback:true}}}],materials:(j.materials||[]).map(m=>{delete m.extensions;return m;}),textures,images:imgs,samplers:j.samplers||[{}]};if(!imgs.length)for(const k of ['images','textures','samplers'])delete out[k];
  let js=Buffer.from(JSON.stringify(out));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);const body=Buffer.concat(chunks),h=Buffer.alloc(12),h1=Buffer.alloc(8),h2=Buffer.alloc(8);
  h.writeUInt32LE(0x46546C67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+body.length,8);h1.writeUInt32LE(js.length,0);h1.writeUInt32LE(0x4E4F534A,4);h2.writeUInt32LE(body.length,0);h2.writeUInt32LE(0x004E4942,4);
  fs.writeFileSync(path.join(OUT,name+'.glb'),Buffer.concat([h,h1,js,h2,body]));console.log(name.padEnd(26),Math.round(total),'->',Math.round(made),((28+js.length+body.length)/1024|0)+' KB');
}
